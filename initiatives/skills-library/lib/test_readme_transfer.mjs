// Exercise the extracted pilot and Bookmark Sorter's real request handlers in memory.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {createPileApp} from '../../bookmark-sorter/work/src/worker.mjs';
import {sqliteStoreDatabase} from '../../bookmark-sorter/work/test/sqlite-d1.mjs';

const stamp = '2026-09-07T20:55:59';
const run = 'tag_run:' + stamp;

test('merge two worksheets, import twice, and reverse only this pass', async t => {
  const root = mkdtempSync(join(tmpdir(), 'bookmark transfer '));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  // Validate against the reviewed files before running the extracted helper.
  execFileSync('python3', ['-B', '-c',
    'import sys, pilot; from pathlib import Path; pilot.extract(pilot.candidate(), Path(sys.argv[1]))',
    join(root, 'copy')], {cwd: new URL('.', import.meta.url), env: {PATH: process.env.PATH}});
  const skill = join(root, 'copy', 'tag-bookmarks');
  const source = join(skill, 'test', 'fixtures', 'export-sample.json');
  const original = readFileSync(source, 'utf8');
  const input = JSON.parse(original).items;
  const helper = (...args) => execFileSync(process.execPath, [join(skill, 'scripts', 'tag-bookmarks.mjs'), ...args],
    {cwd: root, env: {PATH: process.env.PATH, HOME: root}, stdio: 'pipe'});
  const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));

  for (const [offset, ref, tag] of [[0, 'b0001', 'california'], [3, 'b0005', 'ai']]) {
    helper('prepare', source, '--offset', String(offset), '--limit', '3', '-o', 'sheet.json');
    const sheet = read('sheet.json');
    assert.equal(sheet.source.fingerprint, '16f1e8b342c24050');
    assert.deepEqual(sheet.items.map(item => item.url), input.slice(offset, offset + 3).map(item => item.url));
    assert.equal(sheet.items.find(item => item.ref === ref)?.url, input[Number(ref.slice(1)) - 1].url);
    writeFileSync(join(root, 'batch-' + offset + '.json'), JSON.stringify({
      format: 'bookmark-tags/assignments/v1', source_fingerprint: sheet.source.fingerprint,
      items: [{ref, tags: [tag]}],
    }));
  }
  helper('apply', source, 'batch-0.json', 'batch-3.json', '--run-tag', stamp, '-o', 'tagged.json');
  const tagged = read('tagged.json');
  const additions = [['california', 'usa'], [], [], [], ['ai'], []];
  assert.deepEqual(tagged.items.map(item => item.url), input.map(item => item.url));
  assert.deepEqual(tagged.items.map(item => item.tags.slice().sort()), additions.map(tags => [...tags, run].sort()));
  assert.equal(readFileSync(source, 'utf8'), original);

  const {database, d1} = await sqliteStoreDatabase();
  t.after(() => database.close());
  const identity = {id: 'fixture', email: 'fixture@example.invalid'};
  database.prepare("INSERT INTO authorized_user (email, type) VALUES (?, 'user')").run(identity.email);
  const app = createPileApp({identityFromRequest: () => identity, personalCollectionIdFactory: () => 'trial'});
  async function api(path, body) {
    const options = body instanceof FormData ? {method: 'POST', body} : body && {
      method: 'POST', body: JSON.stringify(body), headers: {'content-type': 'application/json'},
    };
    const response = await app.fetch(new Request('https://example.invalid/api/' + path, options), {DB: d1});
    const data = await response.json();
    assert.ok(response.ok, JSON.stringify(data));
    return data;
  }
  function upload(text) {
    const form = new FormData();
    form.set('file', new File([text], 'bookmarks.json', {type: 'application/json'}));
    return api('import', form);
  }
  const snapshot = async () => (await api('export')).items.sort((a, b) => a.url.localeCompare(b.url));
  assert.equal((await upload(original)).added, 6);
  const before = await snapshot();
  assert.equal(before.length, 6);
  assert.ok(before.find(row => row.url === input[4].url).tags.includes('technology'));
  assert.ok(before.every(row => !row.tags.includes(run)));
  const session = {session_id: (await api('session', {action: 'start'})).id};
  const expected = before.map(item => {
    const delta = tagged.items.find(row => row.url === item.url);
    return {...item, tags: [...item.tags, ...delta.tags].sort()};
  });
  for (let pass = 0; pass < 2; pass++) {
    assert.deepEqual(await upload(JSON.stringify(tagged)), {parsed: 6, merged: 6, added: 0, total: 6});
    assert.deepEqual(await snapshot(), expected);
  }
  // Imports are outside the sitting's undo history. A fresh sitting avoids
  // accidentally undoing an unrelated action when checking this.
  assert.deepEqual((await api('undo', session)).changes, []);
  assert.deepEqual(await snapshot(), expected);
  const untag = (expression, tags) => api('tag', {...session, mode: 'remove', expression, tags});
  const select = async expression => (await api('selection?expression=' + encodeURIComponent(expression))).items;

  assert.equal((await select(run)).length, 6);
  assert.equal((await select(run + ' and not usa')).length, 5);
  assert.equal((await untag(run + ' and ai', ['ai'])).changes.length, 1);
  assert.equal((await select(run + ' and ai')).length, 0);
  assert.equal((await api('undo', session)).kind, 'tag-remove');
  assert.deepEqual(await snapshot(), expected);

  // Both choices and the implied location are new on their target
  // rows. The fifth row already had technology, so leave that tag alone.
  assert.equal((await untag(run + ' and california', ['california', 'usa'])).changes.length, 1);
  assert.equal((await untag(run + ' and ai', ['ai'])).changes.length, 1);
  assert.equal((await untag(run, [run])).changes.length, 6);
  assert.deepEqual(await snapshot(), before);
});
