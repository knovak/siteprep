// Run with Node --experimental-strip-types after npm ci in ../work/app.
// Disposable local D1 only. No Sites credentials, host, or browser required.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { digest } from '../work/app/lib/access.ts';
import { seed } from '../work/app/lib/fixtures.ts';
import { handle } from '../work/app/lib/http.ts';
import { checkRecoveryFile } from '../work/app/lib/recovery-check.ts';
import { RecoveryRestoreStore } from '../work/app/lib/recovery-restore.ts';

const { Miniflare } = createRequire(
  new URL('../work/app/package.json', import.meta.url),
)('miniflare');
const dir = new URL('../work/app/drizzle/', import.meta.url);
const migrations = (await readdir(dir))
  .filter((name) => name.endsWith('.sql'))
  .sort();
const org = { kind: 'organizer', id: 'a' };
const secret = crypto.randomUUID();
let now = Date.UTC(2026, 11, 19);
const root = await mkdtemp(join(tmpdir(), 'flings-restart-'));

async function run(name, check) {
  const mf = new Miniflare({
    modules: true,
    cf: false,
    compatibilityDate: '2026-05-15',
    script: 'export default {fetch(){return new Response("local")}}',
    d1Databases: ['DB'],
    d1Persist: join(root, name),
  });
  try {
    const store = new RecoveryRestoreStore(
      await mf.getD1Database('DB'),
      secret,
      () => now,
    );
    return await check(store);
  } finally {
    await mf.dispose();
  }
}

async function migrate(store, name, injectFailure = false) {
  const sql = await readFile(new URL(name, dir), 'utf8');
  const statements = sql
    .split('--> statement-breakpoint')
    .filter((s) => s.trim())
    .map((s) => store.q(s));
  // Force a CHECK failure after all ALTERs have run in this same batch.
  if (injectFailure)
    statements.push(store.q("INSERT INTO guards(id,ok) VALUES('failure',0)"));
  await store.db.batch(statements);
}

const exportFile = async (s, id) =>
  (await s.exportRecovery(org, id, { confirm_unencrypted: true })).file;

async function verifyRoster(s, file, credentialCount) {
  assert.ok(checkRecoveryFile(file).valid);
  const { activities, members, invitations } = file.records;
  assert.equal(activities.length, 1);
  const a = activities[0];
  assert.equal(a.fling, file.fling_id);
  assert.deepEqual(
    [a.capacity, a.cascading, a.timeout_minutes, a.allow_late],
    [1, 1, 10, 0],
  );
  const names = new Map(members.map((m) => [m.id, m.name]));
  assert.deepEqual(
    a.invitation_order.map((id) => names.get(id)),
    ['Robin Reed', 'Alex Morgan'],
  );
  assert.equal(invitations.length, 1);
  const invite = invitations[0];
  assert.equal(invite.member, a.invitation_order[0]);
  assert.equal(invite.activity, a.id);
  assert.equal(invite.state, 'accepted');
  for (const table of ['codes', 'sessions']) {
    const row = await s
      .q(`SELECT COUNT(*) n FROM ${table} WHERE fling=?`, file.fling_id)
      .first();
    assert.equal(row.n, credentialCount);
    assert.ok(!Object.hasOwn(file.records, table));
  }
  assert.deepEqual((await s.q('PRAGMA foreign_key_check').all()).results, []);
}

async function restartAndRestore() {
  const path = join(root, 'backup.json');
  await run('recovery', async (s) => {
    for (const name of migrations) await migrate(s, name);
    await seed(s);
    await s.q("DELETE FROM invitations WHERE activity='movie'").run();
    const revision = async () =>
      (await s.q("SELECT revision FROM flings WHERE id='outing'").first())
        .revision;
    const member = 'another-outing';
    await s.author(org, 'outing', 'participation', {
      id: 'movie',
      revision: await revision(),
      capacity: 1,
      cascading: true,
      timeout_minutes: 10,
      allow_late: false,
      member_ids: [member, 'alex-outing'],
    });
    const { code } = await s.issue(org, 'outing', member);
    const { token } = await s.exchange('outing', code);
    const actor = { kind: 'member', member, digest: await digest(token) };
    await s.respond(actor, 'outing', member, {
      activity: 'movie',
      state: 'accepted',
      revision: await revision(),
    });
    const file = await exportFile(s, 'outing');
    await verifyRoster(s, file, 1);
    const json = JSON.stringify(file, null, 2) + '\n';
    for (const value of [secret, code, token, await digest(code), actor.digest])
      assert.ok(!json.includes(value), 'Sensitive value in exported file');
    await writeFile(path, json, { mode: 0o600 });
    console.log(
      'Source verified:',
      Object.values(file.counts).reduce((a, b) => a + b, 0),
      'records,',
      Buffer.byteLength(json),
      'bytes',
    );
  });

  // The 10-minute deadline has passed but the first invitation was accepted.
  now += 11 * 60_000;
  const file = JSON.parse(await readFile(path, 'utf8'));
  const restored = await run('recovery', async (s) => {
    const source = await exportFile(s, 'outing');
    assert.deepEqual(source.records, file.records);
    await verifyRoster(s, source, 1);
    const input = {
      file,
      organizer_mapping: file.records.organizers.map((r) => ({
        source: r.id,
        target: null,
      })),
    };
    const preview = await s.recoveryPreview(org, 'outing', input);
    assert.ok(preview.plan);
    const { id } = await s.restoreRecovery(org, 'outing', {
      ...input,
      ticket: preview.confirmation.ticket,
      confirm_restore: true,
    });
    assert.notEqual(id, 'outing');
    const copy = await exportFile(s, id);
    const oldIds = new Set(
      Object.values(file.records)
        .flat()
        .map((row) => row.id)
        .filter(Boolean),
    );
    for (const [table, rows] of Object.entries(copy.records)) {
      if (table === 'organizers') continue; // Existing importer retains authority.
      for (const row of rows) if (row.id) assert.ok(!oldIds.has(row.id), table);
    }
    await verifyRoster(s, copy, 0);
    assert.deepEqual((await exportFile(s, 'outing')).records, file.records);
    return copy;
  });

  await run('recovery', async (s) => {
    for (const expected of [file, restored]) {
      const current = await exportFile(s, expected.fling_id);
      assert.deepEqual(current.records, expected.records);
      await verifyRoster(s, current, current.fling_id === 'outing' ? 1 : 0);
    }
  });
  console.log(
    'PASS: two runtime restarts, accepted roster, unchanged source, fresh credential-free copy',
  );
}

async function migrationRollback() {
  const target = '0011_cloudy_freak.sql';
  assert.ok(migrations.includes(target));
  const snapshot = async (s) =>
    Promise.all(
      [
        'PRAGMA table_info(activities)',
        'PRAGMA table_info(invitations)',
        'SELECT * FROM activities ORDER BY id',
        'SELECT * FROM invitations ORDER BY activity, member',
      ].map(async (sql) => (await s.q(sql).all()).results),
    );
  const before = await run('migration', async (s) => {
    for (const name of migrations.filter((n) => n < target))
      await migrate(s, name);
    await seed(s);
    const original = await snapshot(s);
    await assert.rejects(
      migrate(s, target, true),
      /CHECK constraint failed: required_precondition/,
    );
    assert.deepEqual(await snapshot(s), original);
    return original;
  });
  await run('migration', async (s) => {
    assert.deepEqual(await snapshot(s), before);
    await migrate(s, target);
    const [, , activities, invitations] = await snapshot(s);
    assert.deepEqual(
      activities,
      before[2].map((row) => ({
        ...row,
        capacity: null,
        cascading: 0,
        timeout_minutes: null,
        allow_late: 0,
        invitation_order: '[]',
      })),
    );
    assert.deepEqual(
      invitations,
      before[3].map((row) => ({ ...row, invited_at: null, timed_out: 0 })),
    );
    assert.deepEqual((await s.q('PRAGMA foreign_key_check').all()).results, []);
    console.log(
      'PASS: 0011 rollback, reopen, clean retry;',
      activities.length,
      'activities,',
      invitations.length,
      'invitations',
    );
  });
}

// Only the in-process handler sees these fictional platform identities.
const origin = 'https://flings.example.invalid';
const people = [
  { name: 'Casey', email: 'one@example.invalid' },
  { name: 'Rowan', email: 'two@example.invalid' },
];
function client(store, person) {
  const headers = {
    Origin: origin,
    'Content-Type': 'application/json',
    'oai-authenticated-user-id': 'fictional-' + person.name,
    'oai-authenticated-user-email': person.email,
  };
  return async (path, body, expected = 200) => {
    const response = await handle(
      new Request(origin + '/api/flings/' + path, {
        method: body ? 'POST' : 'GET',
        headers:
          path === 'native/open'
            ? { ...headers, 'x-flings-native': '1' }
            : headers,
        body: JSON.stringify(body),
      }),
      {
        DB: store.db,
        FLINGS_SECRET: secret,
        FLINGS_MODE: 'chatgpt',
        FLINGS_ORIGIN: origin,
        FLINGS_ORGANIZERS: JSON.stringify(people),
      },
    );
    assert.equal(response.status, expected, path + ': ' + response.status);
    assert.equal(response.headers.get('cache-control'), 'no-store, private');
    const data = await response.json();
    if (!response.ok) assert.deepEqual(Object.keys(data), ['error']);
    if (response.ok && path === 'workspace/organizer' && !body) {
      headers['x-flings-organizer'] = data.organizer;
      headers['x-flings-csrf'] = data.csrf;
    }
    return data;
  };
}

async function snapshot(store) {
  const tables = await store
    .q(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT GLOB '_cf_*' ORDER BY name",
    )
    .all();
  const rows = {};
  for (const { name } of tables.results)
    rows[name] = (
      await store.q(`SELECT * FROM "${name}" ORDER BY rowid`).all()
    ).results;
  assert.deepEqual(
    (await store.q('PRAGMA foreign_key_check').all()).results,
    [],
  );
  return rows;
}

const workspace = 'workspace/organizer';
const clients = (store) => people.map((person) => client(store, person));
const exampleFile = async () =>
  JSON.parse(
    await readFile(
      new URL('../work/app/public/recovery/example-v1.json', import.meta.url),
      'utf8',
    ),
  );

async function sharedOriginal(s) {
  for (const name of migrations) await migrate(s, name);
  const [a, b] = clients(s);
  await a('native/open', {});
  await b('native/open', {});
  const first = await a(workspace);
  const second = await b(workspace);
  assert.notEqual(first.organizer, second.organizer);
  const { id: source } = await a(workspace, { title: 'Shared original' }, 201);
  await a(source + '/organizer/assignments', {
    organizer: second.organizer,
    confirm: true,
  });
  return { a, first, second, source };
}

async function interruptedRestore() {
  const file = await exampleFile();
  const input = {
    file,
    organizer_mapping: file.records.organizers.map(({ id }) => ({
      source: id,
      target: null,
    })),
  };
  const { source, confirm, before } = await run('interrupted', async (s) => {
    const { a, first, source } = await sharedOriginal(s);
    const before = await snapshot(s);
    const preview = await a(
      source + '/organizer/recovery/restore-preview',
      input,
    );
    assert.equal(preview.plan.total, 46);
    assert.deepEqual(
      preview.plan.organizers.map((o) => o.id),
      [first.organizer],
    );
    const confirm = {
      ...input,
      ticket: preview.confirmation.ticket,
      confirm_restore: true,
    };
    // Fail after inserting the imported business rows and assignments.
    await s
      .q(`CREATE TRIGGER interrupt_import BEFORE INSERT ON recovery_imports
      BEGIN SELECT RAISE(ABORT, 'test interruption'); END`)
      .run();
    const failed = await a(
      source + '/organizer/recovery/restore',
      confirm,
      409,
    );
    assert.match(failed.error, /No new gathering/);
    assert.deepEqual(await snapshot(s), before);
    return { source, confirm, before };
  });

  const restore = source + '/organizer/recovery/restore';
  await run('interrupted', async (s) => {
    assert.deepEqual(await snapshot(s), before);
    await s.q('DROP TRIGGER interrupt_import').run();
    const [a, b] = clients(s);
    await a(workspace);
    await b(workspace);
    assert.match((await b(restore, confirm, 409)).error, /changed or expired/);
    assert.deepEqual(await snapshot(s), before);
    // Simulate losing the result after commit. Discover the copy by reloading.
    await a(restore, confirm, 201);
  });

  const afterDeletion = await run('interrupted', async (s) => {
    const [a, b] = clients(s);
    const list = (await a(workspace)).flings;
    assert.equal(list.length, 2);
    const copy = list.find((row) => row.id !== source);
    assert.equal(copy.title, file.records.flings[0].title);
    assert.deepEqual(
      (await b(workspace)).flings.map((row) => row.id),
      [source],
    );
    const saved = await snapshot(s);
    assert.equal(saved.recovery_imports.length, 1);
    assert.equal(saved.recovery_imports[0].fling, copy.id);
    assert.equal(saved.codes.length, 0);
    assert.equal(saved.sessions.length, 0);
    assert.equal(saved.recovery_tokens.length, 1);
    await b(copy.id + '/organizer', undefined, 409);
    assert.match((await a(restore, confirm, 409)).error, /already used/);
    assert.deepEqual(await snapshot(s), saved);
    const { title, revision } = (await a(copy.id + '/organizer')).fling;
    await a(copy.id + '/organizer/recovery/delete', {
      title,
      revision,
      confirm_delete: true,
    });
    const current = await snapshot(s);
    assert.deepEqual(current, {
      ...before,
      recovery_tokens: saved.recovery_tokens,
    });
    return current;
  });

  await run('interrupted', async (s) => {
    const [a] = clients(s);
    assert.deepEqual(
      (await a(workspace)).flings.map((row) => row.id),
      [source],
    );
    const [used] = afterDeletion.recovery_tokens;
    assert.equal(used.expires, now + 10 * 60_000);
    now = used.expires - 1;
    assert.match((await a(restore, confirm, 409)).error, /already used/);
    now++;
    assert.match((await a(restore, confirm, 409)).error, /expired/);
    assert.deepEqual(await snapshot(s), afterDeletion);

    // An intentional new review issues a new ticket. Only its use should remain.
    const fresh = await a(restore + '-preview', input);
    const next = await a(
      restore,
      { ...confirm, ticket: fresh.confirmation.ticket },
      201,
    );
    const current = await snapshot(s);
    assert.equal(current.recovery_tokens.length, 1);
    assert.notEqual(current.recovery_tokens[0].id, used.id);
    assert.equal(current.recovery_imports.length, 1);
    assert.equal(current.recovery_imports[0].id, current.recovery_tokens[0].id);
    assert.equal(current.recovery_imports[0].fling, next.id);
    assert.match((await a(restore, confirm, 409)).error, /expired/);
    assert.deepEqual(await snapshot(s), current);
  });
  console.log(
    'PASS: interrupted restore, three restarts, two simulated organizers, retry, deletion, expiry and cleanup;',
    Object.keys(before).length,
    'tables',
  );
}

// Restore twice from successive exports. The historical names match the
// live accounts, but only explicit choices should grant access to each copy.
async function repeatedRestore() {
  const byId = (a, b) => a.localeCompare(b);
  const file = await exampleFile();
  const backup = async (actor, id) => {
    const { file } = await actor(id + '/organizer/recovery/export', {
      confirm_unencrypted: true,
    });
    const check = checkRecoveryFile(file);
    assert.ok(check.valid, JSON.stringify(check.issues));
    return file;
  };
  const review = async (actor, source, input, accounts) => {
    const preview = await actor(
      source + '/organizer/recovery/restore-preview',
      input,
    );
    assert.deepEqual(
      preview.plan.organizers.map((o) => o.id).sort(),
      accounts.toSorted(),
    );
    return {
      ...input,
      ticket: preview.confirmation.ticket,
      confirm_restore: true,
    };
  };
  const { source, first, second, stale, before } = await run(
    'mapping',
    async (s) => {
      const { a, source, first, second } = await sharedOriginal(s);
      const input = {
        file,
        organizer_mapping: file.records.organizers.map(({ id }) => ({
          source: id,
          target: first.organizer,
        })),
      };
      const stale = await review(a, source, input, [first.organizer]);
      await a(source + '/organizer/assignments/remove', {
        organizer: second.organizer,
        confirm: true,
      });
      return { source, first, second, stale, before: await snapshot(s) };
    },
  );

  const restore = source + '/organizer/recovery/restore';
  const { id, saved } = await run('mapping', async (s) => {
    const [a, b] = clients(s);
    await a(workspace);
    await b(workspace);
    assert.match((await a(restore, stale, 409)).error, /changed or expired/);
    assert.deepEqual(await snapshot(s), before);
    const input = { file, organizer_mapping: stale.organizer_mapping };
    const confirmation = await review(a, source, input, [first.organizer]);
    const copy = await a(restore, confirmation, 201);
    const next = await backup(a, copy.id);
    assert.deepEqual(next.records.assignments, [
      { fling: copy.id, organizer: first.organizer },
    ]);
    const history = next.records.organizers.filter(
      (o) => o.id !== first.organizer,
    );
    assert.deepEqual(history.map((o) => o.name).sort(), ['Casey', 'Rowan']);
    assert.deepEqual(
      next.records.message_batches[0].discussion.organizers
        .map((o) => o.id)
        .sort(),
      history.map((o) => o.id).sort(),
    );

    // Make Rowan eligible again on the original. The existing copy stays private.
    await a(source + '/organizer/assignments', {
      organizer: second.organizer,
      confirm: true,
    });
    const prior = await snapshot(s);
    await b(copy.id + '/organizer', undefined, 409);
    assert.deepEqual(await snapshot(s), prior);
    const mapping = next.records.organizers.map(({ id }) => ({
      source: id,
      target: id === first.organizer ? second.organizer : null,
    }));
    const invalid = structuredClone(mapping);
    invalid.find((row) => row.source === history[0].id).target =
      first.organizer;
    await a(
      restore + '-preview',
      { file: next, organizer_mapping: invalid },
      400,
    );
    assert.deepEqual(await snapshot(s), prior);
    const fresh = await review(
      a,
      source,
      { file: next, organizer_mapping: mapping },
      [first.organizer, second.organizer],
    );
    const { id } = await a(restore, fresh, 201);
    const saved = await backup(b, id);
    assert.deepEqual(
      saved.records.assignments.map((r) => r.organizer).sort(byId),
      [first.organizer, second.organizer].sort(byId),
    );
    assert.deepEqual((await backup(a, copy.id)).records, next.records);
    const { title, revision } = (await a(copy.id + '/organizer')).fling;
    await a(copy.id + '/organizer/recovery/delete', {
      title,
      revision,
      confirm_delete: true,
    });
    return { id, saved };
  });

  await run('mapping', async (s) => {
    for (const actor of clients(s)) {
      assert.deepEqual(
        (await actor(workspace)).flings.map((row) => row.id).sort(byId),
        [source, id].sort(byId),
      );
      assert.deepEqual((await backup(actor, id)).records, saved.records);
    }
    const current = await snapshot(s);
    assert.equal(current.recovery_imports.length, 1);
    assert.equal(current.recovery_imports[0].fling, id);
    assert.equal(current.codes.length, 0);
    assert.equal(current.sessions.length, 0);
  });
  console.log(
    'PASS: two restores, stale roster, historical names, shared re-export after deletion and two restarts',
  );
}

// Rehearse recovery without any original database or previous sign-in.
// Only use fictional exports. Never print the records in assertion diffs.
async function emptyWorkspaceRestore(file) {
  const checked = checkRecoveryFile(file);
  assert.ok(checked.valid, 'Invalid rehearsal backup');
  const input = {
    file,
    organizer_mapping: file.records.organizers.map(({ id }) => ({
      source: id,
      target: null,
    })),
  };
  const restorePath = (id) => id + '/organizer/recovery/restore';
  const { source, ticket, expires } = await run('empty', async (s) => {
    for (const name of migrations) await migrate(s, name);
    const [a] = clients(s);
    await a('native/open', {});
    assert.equal((await a(workspace)).flings.length, 0);
    // The recovery form lives inside an assigned gathering.
    const { id } = await a(workspace, { title: 'Temporary workspace' }, 201);
    const preview = await a(restorePath(id) + '-preview', input);
    assert.equal(preview.plan.total, checked.summary.total);
    return { source: id, ...preview.confirmation };
  });
  now = expires;
  const path = restorePath(source);
  const { id, records } = await run('empty', async (s) => {
    const [a] = clients(s);
    const { organizer } = await a(workspace);
    const before = await snapshot(s);
    const rejected = await a(
      path,
      { ...input, ticket, confirm_restore: true },
      409,
    );
    assert.match(rejected.error, /expired/);
    assert.ok(
      isDeepStrictEqual(await snapshot(s), before),
      'Expired restore wrote data',
    );

    const preview = await a(path + '-preview', input);
    const { id } = await a(
      path,
      {
        ...input,
        ticket: preview.confirmation.ticket,
        confirm_restore: true,
      },
      201,
    );
    assert.ok(id !== source && id !== file.fling_id);
    const { title, revision } = (await a(source + '/organizer')).fling;
    await a(source + '/organizer/recovery/delete', {
      title,
      revision,
      confirm_delete: true,
    });
    const { file: copy } = await a(id + '/organizer/recovery/export', {
      confirm_unencrypted: true,
    });
    assert.ok(
      checkRecoveryFile(copy).valid,
      'Recovered export failed validation',
    );
    assert.ok(
      isDeepStrictEqual(copy.records.assignments, [{ fling: id, organizer }]),
    );
    // Only the importer has access. The import itself adds an audit entry.
    for (const [table, count] of Object.entries(file.counts)) {
      if (table === 'assignments' || table === 'organizers') continue;
      assert.equal(
        copy.counts[table],
        count + (table === 'audit' ? 1 : 0),
        table,
      );
    }
    const current = await snapshot(s);
    assert.equal(current.organizers.length, file.counts.organizers + 1);
    assert.equal(current.codes.length + current.sessions.length, 0);
    assert.ok(
      current.message_batches.every(
        (b) => b.imported_at != null && b.ciphertext === null,
      ),
    );
    assert.ok(current.message_deliveries.every((d) => d.code === null));
    return { id, records: copy.records };
  });

  await run('empty', async (s) => {
    const [a] = clients(s);
    const w = await a(workspace);
    assert.ok(w.flings.length === 1 && w.flings[0].id === id);
    const { file: reopened } = await a(id + '/organizer/recovery/export', {
      confirm_unencrypted: true,
    });
    assert.ok(
      isDeepStrictEqual(reopened.records, records),
      'Restart changed recovered records',
    );
    assert.equal((await snapshot(s)).recovery_imports.length, 1);
  });
  console.log(
    'PASS: empty workspace, expired review, fresh restore, temporary gathering removed, restart,',
    checked.summary.total,
    'input records',
  );
}

// T8–T10: force the last approval write to fail, then retry using the same
// review. Everything stays in the disposable database and process memory.
async function interruptedApproval() {
  const elapsed = {};
  const timed = async (label, check) => {
    const start = performance.now();
    const result = await check();
    elapsed[label] = Math.round(performance.now() - start);
    return result;
  };
  const { source, before, identity, deadline, approvedInput } = await run(
    'approval',
    async (s) => {
      const { a, source } = await sharedOriginal(s);
      const organizer = source + '/organizer';
      for (const name of ['Alex', 'Robin'])
        await a(
          organizer + '/members',
          {
            name,
            preference: name === 'Alex' ? 'both' : 'email',
            phone: name === 'Alex' ? '+12025550123' : '',
            email: name.toLowerCase() + '@example.invalid',
          },
          201,
        );
      const { revision } = (await a(organizer)).fling;
      const path = organizer + '/messages';
      const review = await timed('review', () =>
        a(path + '/prepare', {
          revision,
          subject: 'Fictional outing',
          core_text: 'Dinner at six',
          discussion: { body: 'Dinner plans are ready.' },
        }),
      );
      const { batch_id, deliveries, send_before } = review.manifest;
      assert.equal(deliveries.length, 3);
      const deadline = Date.parse(send_before);
      assert.equal(deadline, now + 14 * 86400000);
      const identity = {
        batch_id,
        revision: 1,
        fingerprint: review.fingerprint,
      };
      const approvedInput = {
        ...identity,
        confirm: true,
        confirm_discussion: true,
      };
      const before = await snapshot(s);
      assert.equal(before.codes.length, 2);
      assert.equal(before.message_batches[0].approved, null);
      assert.equal(before.posts.length, 0);
      await s
        .q(`CREATE TRIGGER interrupt_approval BEFORE INSERT ON audit
        WHEN NEW.action='approve-message'
        BEGIN SELECT RAISE(ABORT, 'test interruption'); END`)
        .run();
      await a(path + '/approve', approvedInput, 409);
      assert.ok(
        isDeepStrictEqual(await snapshot(s), before),
        'Partial approval persisted',
      );
      return { source, before, identity, deadline, approvedInput };
    },
  );
  const path = source + '/organizer/messages';
  const promptDigest = await run('approval', async (s) => {
    assert.ok(
      isDeepStrictEqual(await snapshot(s), before),
      'Rollback lost on restart',
    );
    await s.q('DROP TRIGGER interrupt_approval').run();
    const [a, b] = clients(s);
    await a(workspace);
    await b(workspace);
    await b(path + '/approve', approvedInput, 409);
    assert.ok(
      isDeepStrictEqual(await snapshot(s), before),
      'Other organizer approved the review',
    );
    await timed('approval', () => a(path + '/approve', approvedInput));
    const exported = await timed('export', () => a(path + '/export', identity));
    assert.equal(exported.state, 'exported for sending');
    return digest(exported.prompt);
  });

  now = deadline - 1;
  const expired = await run('approval', async (s) => {
    const [a, b] = clients(s);
    await a(workspace);
    await b(workspace);
    const saved = await snapshot(s);
    assert.equal(saved.posts.length, 1);
    assert.equal(saved.message_discussions.length, 1);
    assert.equal(saved.message_deliveries.length, 3);
    assert.equal(
      saved.audit.filter((r) => r.action === 'approve-message').length,
      1,
    );
    assert.ok(saved.codes.every((r) => r.ciphertext));
    assert.ok(saved.message_batches[0].ciphertext);
    await a(path + '/approve', approvedInput, 409);
    await b(path + '/export', identity, 409);
    const copy = await timed('recopy', () => a(path + '/export', identity));
    assert.equal(await digest(copy.prompt), promptDigest);
    assert.ok(
      isDeepStrictEqual(await snapshot(s), saved),
      'Repeat changed the approved batch',
    );
    now = deadline;
    await a(path + '/export', identity, 409);
    const current = await snapshot(s);
    const expected = structuredClone(saved);
    for (const row of [...expected.codes, ...expected.message_batches])
      row.ciphertext = null;
    assert.ok(
      isDeepStrictEqual(current, expected),
      'Expiry did not clear just the recoverable secrets',
    );
    return current;
  });

  await run('approval', async (s) => {
    const [a] = clients(s);
    await a(workspace);
    await a(path + '/export', identity, 409);
    const { batches } = await a(path);
    assert.equal(batches.length, 1);
    assert.equal(batches[0].outcome, 'unknown');
    assert.ok(batches[0].needs_renewed_review);
    assert.ok(!JSON.stringify(batches).includes('#code='));
    assert.ok(
      isDeepStrictEqual(await snapshot(s), expired),
      'Expired handoff changed after restart',
    );
  });
  console.log(
    'PASS: interrupted approval, three restarts, two organizers, three deliveries, one post, 14-day purge, no sending;',
    Object.keys(before).length,
    'tables. Local elapsed milliseconds:',
    elapsed,
  );
}

try {
  await restartAndRestore();
  await migrationRollback();
  mock.method(Date, 'now', () => now);
  await interruptedRestore();
  await repeatedRestore();
  await emptyWorkspaceRestore(
    process.argv[2]
      ? JSON.parse(await readFile(process.argv[2], 'utf8'))
      : await exampleFile(),
  );
  await interruptedApproval();
} finally {
  mock.restoreAll();
  await rm(root, { recursive: true, force: true });
}
