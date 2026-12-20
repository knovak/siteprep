import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { columns, parseCSV, reviewRows } from '../csv.mjs';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist/standalone');
const read = file => readFile(resolve(output, file), 'utf8');

test('standalone copy contains only release files and the exact tested runtime', async () => {
  const manifest = JSON.parse(await readFile(resolve(root, 'build-inputs.json'), 'utf8'));
  const runtime = ['index.html', 'batch.html', 'guide.html', 'demo.json', 'editor.js', 'batch-ui.js', 'editor.css',
    'worker.js', 'mozjpeg_enc.wasm', 'NotoSans-Bold.ttf'];
  assert.deepEqual((await readdir(output)).sort(), [...runtime, 'notices', 'USING.md'].sort());
  for (const file of runtime) {
    const bytes = await readFile(resolve(output, file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), manifest.files[file].sha256, file);
    if (!/\.(html|css|js)$/.test(file)) continue;
    const text = bytes.toString('utf8');
    assert.doesNotMatch(text, /initiatives\//);
    if (file.endsWith('.html')) {
      for (const [, ref] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
        if (ref.startsWith('#')) assert.ok(text.includes(`id="${ref.slice(1)}"`), ref);
        else assert.ok(runtime.some(name => ref === './' + name), ref);
      }
    }
  }
});

test('copy includes the font, codec and library notices, including bundled code', async () => {
  const lock = JSON.parse(await readFile(resolve(root, 'package-lock.json'), 'utf8'));
  for (const [path, entry] of Object.entries(lock.packages)) {
    if (!path || entry.dev) continue;
    const name = path.slice('node_modules/'.length).replaceAll('/', '-');
    assert.ok((await read('notices/' + name + '/LICENSE')).trim(), name);
  }
  assert.match(await read('notices/Noto-LICENSE'), /SIL OPEN FONT LICENSE/);
  assert.match(await read('notices/LICENSE.codec.md'), /Independent JPEG Group/);
  assert.match(await read('notices/jpeg-js/decoder.txt'), /Copyright 2011 notmasteryet/);
  assert.match(await read('notices/@jsquash-jpeg/wrapper.txt'), /Jamie Sinclair/);
  assert.match(await read('notices/tiny-inflate-LICENSE.txt'), /Devon Govett/);
  assert.match(await read('USING.md'), /based in part on the work of the Independent JPEG Group/);
});

test('the shipped guide covers every column and imports with the intended local times', async () => {
  const guide = await read('USING.md');
  for (const column of columns) assert.ok(guide.includes('`' + column + '`'), column);
  const example = guide.match(/```csv\n([\s\S]*?)```/)[1];
  const rows = reviewRows(parseCSV(example).rows, { timezone: 'UTC' });
  assert.deepEqual(rows.map(row => row.error), [null, null, null]);
  assert.deepEqual(rows.map(({ settings: { timestamp: t } }) => [t.local, t.offset]), [
    ['2026:10:22 09:00:00', '-05:00'],
    ['2026:10:23 00:00:00', '-05:00'],
    ['2026:11:01 01:30:00', '-08:00'],
  ]);
});

test('the Demos entry reaches both editors and a local guide with a working example', async () => {
  const demo = JSON.parse(await read('demo.json'));
  assert.equal(demo.initiative, 'photo-markers');
  assert.equal(demo.root, 'index.html');
  assert.ok(demo.description.trim());
  assert.deepEqual(demo.links.map(link => link.href).sort(), ['batch.html', 'guide.html']);
  for (const page of ['index.html', 'batch.html']) assert.match(await read(page), /href="\.\/guide\.html"/);
  const guide = await read('guide.html');
  for (const page of ['index.html', 'batch.html']) assert.ok(guide.includes(`href="./${page}"`));
  const sample = guide.match(/<pre[^>]*><code>([^<]+)<\/code>/)[1];
  assert.equal(sample, (await read('USING.md')).match(/```csv\n([\s\S]*?)\n```/)[1]);
});
