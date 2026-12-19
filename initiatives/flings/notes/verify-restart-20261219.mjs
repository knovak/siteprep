// Run with Node --experimental-strip-types after npm ci in ../work/app.
// Disposable local D1 only. No Sites credentials, host, or browser required.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { digest } from '../work/app/lib/access.ts';
import { seed } from '../work/app/lib/fixtures.ts';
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

try {
  await restartAndRestore();
  await migrationRollback();
} finally {
  await rm(root, { recursive: true, force: true });
}
