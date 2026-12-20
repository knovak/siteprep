// In-process Worker requests and disposable local D1 only. See COORDINATION_TECHDOC.md.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock } from 'node:test';
import { seed } from '../work/app/lib/fixtures.ts';
import { handle } from '../work/app/lib/http.ts';
import { RecoveryRestoreStore } from '../work/app/lib/recovery-restore.ts';
import { checkRecoveryFile } from '../work/app/lib/recovery-check.ts';

const { Miniflare } = createRequire(
  new URL('../work/app/package.json', import.meta.url),
)('miniflare');
const root = await mkdtemp(join(tmpdir(), 'flings-member-'));
const origin = 'https://flings.example.invalid';
const secret = crypto.randomUUID();
const org = { kind: 'organizer', id: 'a' };
const other = { kind: 'organizer', id: 'c' };
const DAY = 86_400_000;
const start = Date.UTC(2026, 11, 19);
let now = start;
const jar = new Map();
const csrf = new Map();
const statuses = new Map();
const outing = 'outing/member/alex-outing/coordination';
const concerts = 'concerts/member/alex-concerts/coordination';
const scope = { activity: 'movie', event: 'dinner' };

async function runtime(check) {
  const mf = new Miniflare({
    modules: true,
    cf: false,
    compatibilityDate: '2026-05-15',
    script: 'export default {fetch(){return new Response("local")}}',
    d1Databases: ['DB'],
    d1Persist: root,
  });
  try {
    const DB = await mf.getD1Database('DB');
    const env = {
      DB,
      FLINGS_SECRET: secret,
      FLINGS_MODE: 'chatgpt',
      FLINGS_ORIGIN: origin,
    };
    const store = new RecoveryRestoreStore(DB, secret, () => now);

    // Model a single client returning both cookies. No organizer identity or preview.
    async function request(path, input, expected = 200) {
      const [fling, action] = path.split('/');
      const headers = { cookie: [...jar.values()].join('; ') };
      if (input) {
        headers.Origin = origin;
        headers['Content-Type'] = 'application/json';
        if (action === 'exchange') {
          headers['x-flings-exchange'] = '1';
          headers['cf-connecting-ip'] = '192.0.2.1';
        } else headers['x-flings-csrf'] = csrf.get(fling);
      }
      const response = await handle(
        new Request(origin + '/api/flings/' + path, {
          method: input ? 'POST' : 'GET',
          headers,
          body: JSON.stringify(input),
        }),
        env,
      );
      statuses.set(response.status, (statuses.get(response.status) || 0) + 1);
      assert.equal(response.headers.get('cache-control'), 'no-store, private');
      const body = await response.json();
      if (expected !== null)
        assert.equal(
          response.status,
          expected,
          path + ' returned ' + response.status + ' ' + (body.error || ''),
        );
      const cookie = response.headers.get('set-cookie');
      if (action === 'exchange' && response.ok) {
        assert.ok(cookie?.startsWith('flings_' + fling + '='));
        assert.equal(body.member, 'alex-' + fling);
        jar.set(fling, cookie.split(';')[0]);
        csrf.set(fling, body.csrf);
      } else assert.ok(!cookie);
      if (!response.ok) assert.deepEqual(Object.keys(body), ['error']);
      return expected === null ? response.status : body;
    }
    await check(store, request);
  } finally {
    await mf.dispose();
  }
}

async function initialize(store) {
  const dir = new URL('../work/app/drizzle/', import.meta.url);
  for (const file of (await readdir(dir))
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    const sql = await readFile(new URL(file, dir), 'utf8');
    await store.db.batch(
      sql
        .split('--> statement-breakpoint')
        .filter((s) => s.trim())
        .map((s) => store.q(s)),
    );
  }
  await seed(store);
}

async function backup(s) {
  const { file } = await s.exportRecovery(org, 'outing', {
    confirm_unencrypted: true,
  });
  assert.ok(checkRecoveryFile(file).valid);
  assert.equal(file.records.posts.length, 1);
  assert.equal(file.records.votes.length, 1);
  assert.equal(file.records.payment_ledger.length, 1);
  return file.records;
}

const signedOut = async (request) =>
  assert.deepEqual(await request('native/status'), {
    native: true,
    rehearsal: false,
    signedIn: false,
    email: '',
  });
const session = async (request, fling) => {
  const current = await request(fling + '/session');
  assert.equal(current.member, 'alex-' + fling);
  assert.ok(current.csrf && current.csrf === csrf.get(fling));
};

let outingLink, concertsLink, saved, baseline, records;
try {
  mock.method(Date, 'now', () => now);
  await runtime(async (s, request) => {
    await initialize(s);
    const revision = async () => (await s.coordination(org, 'outing')).revision;
    const poll = await s.poll(org, 'outing', {
      ...scope,
      revision: await revision(),
      title: 'Meal choice',
      options: ['Soup', 'Salad'],
      multiple: false,
      members: ['alex-outing'],
    });
    const bill = await s.payment(org, 'outing', {
      ...scope,
      revision: await revision(),
      title: 'Meal',
      member: 'alex-outing',
      currency: 'USD',
      amount: 1000,
      link: '',
    });
    outingLink = await s.issue(org, 'outing', 'alex-outing');
    concertsLink = await s.issue(other, 'concerts', 'alex-concerts');
    await signedOut(request);
    now += 34 * DAY;
    await request('outing/exchange', { code: outingLink.code });
    await request('concerts/exchange', { code: concertsLink.code });
    assert.equal(jar.size, 2);
    assert.ok(csrf.get('outing') !== csrf.get('concerts'));
    await session(request, 'outing');
    await session(request, 'concerts');
    const originalConcerts = await request(concerts);
    await request(concerts, {
      kind: 'post',
      revision: originalConcerts.revision,
      activity: 'autumn',
      event: 'october',
      body: 'Meet after the concert.',
    });
    baseline = await request(concerts);
    assert.deepEqual(
      baseline.posts.map((p) => [p.actor, p.body]),
      [['alex-concerts', 'Meet after the concert.']],
    );
    assert.deepEqual(baseline.polls, []);
    assert.deepEqual(baseline.payments, []);
    const before = await request(outing);
    await request(outing, {
      kind: 'post',
      revision: before.revision,
      ...scope,
      body: 'Meet after the film.',
    });
    await request(outing, {
      kind: 'vote',
      revision: before.revision + 1,
      poll: poll.id,
      choices: [1],
    });
    // Two saves of the same partial report must not append two ledger entries.
    const report = {
      kind: 'ledger',
      entry_kind: 'report',
      revision: before.revision + 2,
      request: bill.id,
      amount: 400,
      note: 'Fictional partial payment',
    };
    const replies = await Promise.all([
      request(outing, report, null),
      request(outing, report, null),
    ]);
    assert.deepEqual(
      replies.sort((a, b) => a - b),
      [200, 409],
    );
    saved = await request(outing);
    assert.equal(saved.revision, before.revision + 3);
    assert.deepEqual(
      saved.posts.map((p) => [p.actor, p.body]),
      [['alex-outing', 'Meet after the film.']],
    );
    assert.deepEqual(saved.polls[0].choices, [1]);
    assert.equal(saved.polls[0].totals, null);
    assert.deepEqual(
      saved.payments[0].entries.map((e) => [e.kind, e.amount]),
      [['report', 400]],
    );
    assert.equal(saved.payments[0].balance, 1000);
    assert.deepEqual(
      (await s.coordination(org, 'outing')).polls[0].totals,
      [0, 1],
    );
    assert.deepEqual(await request(concerts), baseline);
    records = await backup(s);
    console.log(
      'PASS two memberships, two posts, one vote and one unconfirmed partial report after concurrent saves',
    );
  });
  await runtime(async (s, request) => {
    await signedOut(request);
    await session(request, 'outing');
    await session(request, 'concerts');
    assert.deepEqual(await request(outing), saved);
    assert.deepEqual(await request(concerts), baseline);
    assert.deepEqual(await backup(s), records);
    await s.revoke(org, 'outing', 'alex-outing', outingLink.id);
    const revoked = await backup(s);
    await request('outing/session', undefined, 401);
    await request('outing/exchange', { code: outingLink.code }, 401);
    await request(
      outing,
      { kind: 'post', revision: saved.revision, body: 'Should not persist' },
      409,
    );
    assert.deepEqual(await backup(s), revoked);
    await session(request, 'concerts');
    assert.deepEqual(await request(concerts), baseline);
    console.log(
      'PASS persisted projections and export, revocation limited to one membership',
    );
  });
  await runtime(async (s, request) => {
    await request('outing/session', undefined, 401);
    // Keep the first session as the returning client and test a second opening independently.
    const originalCookie = jar.get('concerts');
    const originalCsrf = csrf.get('concerts');
    now = start + 35 * DAY - 1;
    await request('concerts/exchange', { code: concertsLink.code });
    assert.ok(jar.get('concerts') !== originalCookie);
    const lateCookie = jar.get('concerts');
    const lateCsrf = csrf.get('concerts');
    jar.set('concerts', originalCookie);
    csrf.set('concerts', originalCsrf);
    now += 1;
    await request('concerts/exchange', { code: concertsLink.code }, 401);
    now += 1;
    await request('concerts/exchange', { code: concertsLink.code }, 401);
    await session(request, 'concerts');
    // First use on day 34 gives the first session until day 69.
    now = start + 69 * DAY - 1;
    await session(request, 'concerts');
    assert.deepEqual(await request(concerts), baseline);
    now += 1;
    await request('concerts/session', undefined, 401);
    await request(
      concerts,
      { kind: 'post', revision: baseline.revision, body: 'Should not persist' },
      409,
    );
    now += 1;
    await request('concerts/session', undefined, 401);
    jar.set('concerts', lateCookie);
    csrf.set('concerts', lateCsrf);
    await session(request, 'concerts');
    assert.deepEqual(await request(concerts), baseline);
    assert.deepEqual((await s.q('PRAGMA foreign_key_check').all()).results, []);
    await signedOut(request);
    console.log(
      'PASS revocation persisted, separate 35-day link and session boundaries, no foreign key violations',
    );
    console.log('Worker response counts', Object.fromEntries(statuses));
  });
} finally {
  mock.restoreAll();
  await rm(root, { recursive: true, force: true });
}
