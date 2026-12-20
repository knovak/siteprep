// Local files only. The browser walkthrough is in hosted-pair-20261219.md.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { checkRecoveryFile } from '../work/app/lib/recovery-check.ts';

const example = new URL(
  '../work/app/public/recovery/example-v1.json',
  import.meta.url,
);
const [mode, tag, ...paths] = process.argv.slice(2);
const check = (ok, reason) => {
  // Avoid printing private file contents in assertion diffs.
  if (!ok) throw new Error(reason);
};
const title = (side) => `Fictional isolation ${side} ${tag}`;
const validate = (file) =>
  check(checkRecoveryFile(file).valid, 'Invalid recovery file');
const read = async (path) => JSON.parse(await readFile(path, 'utf8'));

async function prepare(side) {
  const file = await read(example);
  const r = file.records;
  r.flings[0].title = title(side);
  r.events.find((event) => event.id === 'dinner').title = 'Dinner ' + side;
  r.members.find((member) => member.id === 'alex-outing').preference = 'email';
  Object.assign(r.payment_requests[0], { amount: 2000, link: '' });
  validate(file);
  await writeFile(
    join(paths[0], 'fixture-' + side + '.json'),
    JSON.stringify(file, null, 2) + '\n',
    { flag: 'wx' },
  );
}

function verify(file, side, followup = false) {
  validate(file);
  const r = file.records;
  const first = side === 'A';
  check(r.flings[0].title === title(side), 'Wrong gathering or run');
  const alex = r.members.find((m) => m.name === 'Alex Morgan');
  const dinner = r.events.find((e) => e.title === 'Dinner ' + side);
  check(
    alex &&
      dinner &&
      r.invitations.some(
        (i) =>
          i.member === alex.id &&
          i.activity === dinner.activity &&
          i.state === 'accepted',
      ),
    'Missing accepted membership',
  );
  const expected = [`Fictional dinner ${side} · member rehearsal`];
  if (followup) expected.push('Fictional B still available after A ·');
  const posts = r.posts.filter((p) => p.actor_kind === 'member');
  check(
    posts.length === expected.length &&
      expected.every((prefix) =>
        posts.some(
          (p) =>
            p.actor === alex.id &&
            p.event === dinner.id &&
            p.body === prefix + ' ' + tag.slice(-4),
        ),
      ),
    'Unexpected member posts, event or attribution',
  );
  const poll = r.polls[0];
  const votes = [...r.votes].sort((a, b) => a.revision - b.revision);
  check(
    poll.event === dinner.id &&
      votes.every(
        (v) =>
          v.poll === poll.id && v.member === alex.id && v.choices.length === 1,
      ) &&
      votes.map((v) => poll.options[v.choices[0]]).join() ===
        (first ? 'Salad,Soup' : 'Salad'),
    'Wrong dinner vote history',
  );
  const request = r.payment_requests[0];
  const ledger = r.payment_ledger;
  check(
    request.member === alex.id &&
      request.event === dinner.id &&
      request.currency === 'USD' &&
      request.amount === 2000 &&
      ledger.every((e) => e.request === request.id) &&
      ledger
        .map((e) => e.kind + e.amount)
        .sort()
        .join() ===
        (first ? 'confirm1000,report1000,report400' : 'confirm1000,report1000'),
    'Duplicate, missing or misdirected payment report',
  );
  if (first)
    check(
      ledger.some(
        (e) =>
          e.amount === 400 &&
          e.actor === alex.id &&
          e.note === 'Fictional A only · no transfer ' + tag.slice(-4),
      ),
      'Wrong report attribution',
    );
  const reviews = r.message_batches.filter((b) => b.approved === null);
  check(
    reviews.length === 1 &&
      reviews[0].exported === null &&
      reviews[0].manifest.deliveries.length === 1 &&
      r.message_deliveries.some(
        (d) =>
          d.batch === reviews[0].id &&
          d.member === alex.id &&
          d.channel === 'email',
      ),
    'Expected one unapproved review',
  );
  return alex;
}

async function compare() {
  const [a, b, after] = await Promise.all(paths.map(read));
  const left = verify(a, 'A');
  const right = verify(b, 'B');
  verify(after, 'B', true);
  check(
    a.fling_id !== b.fling_id &&
      left.id !== right.id &&
      left.email === right.email &&
      left.phone === right.phone,
    'Expected two distinct memberships with matching contacts',
  );
  const before = b.records;
  const later = after.records;
  for (const [table, rows] of Object.entries(before)) {
    const current = later[table];
    if (table === 'flings') {
      check(
        same({ ...rows[0], revision: rows[0].revision + 1 }, current[0]),
        'Unexpected gathering change',
      );
      continue;
    }
    const extra = table === 'posts' || table === 'audit' ? 1 : 0;
    check(
      current.length === rows.length + extra &&
        rows.every((row) => current.some((other) => same(row, other))),
      'Unexpected change in ' + table,
    );
  }
  const added = (table) =>
    later[table].find((row) => !before[table].some((old) => old.id === row.id));
  const entry = added('audit');
  const post = added('posts');
  check(
    entry &&
      post &&
      entry.action === 'create-post' &&
      entry.actor === right.id &&
      entry.object === post.id,
    'Missing matching audit entry',
  );
}

check(/^\d{8}-\d{4}$/.test(tag), 'Use a fresh YYYYMMDD-HHMM tag');
if (mode === 'prepare' && paths.length === 1) {
  for (const side of ['A', 'B']) await prepare(side);
  console.log('Prepared two fictional backups.');
} else if (mode === 'verify' && paths.length === 3) {
  await compare();
  console.log('Both memberships and all three exports passed.');
} else {
  throw new Error(
    'Use prepare TAG DIRECTORY or verify TAG A.json B.json B-after.json',
  );
}
