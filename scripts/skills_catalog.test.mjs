// Only scratch repositories, synthetic data, and local files. No uploads.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const temp = mkdtempSync(join(tmpdir(), 'skills-catalog-'));
after(() => rmSync(temp, { recursive: true, force: true }));
const fixtures = join(temp, 'fixtures');
const repo = join(fixtures, 'source');
const shell = join(temp, 'shell');
const read = (...paths) => readFileSync(join(...paths), 'utf8');
const json = name => JSON.parse(read(fixtures, `${name}.json`));
const alpha = 'show-alpha';
const bravo = 'show-bravo';
execFileSync('python3', ['-B', 'initiatives/skills-library/lib/test_catalog_samples.py',
  '--prepare', fixtures], { cwd: root });
execFileSync('bash', ['scripts/toc_page.sh', shell], { cwd: root });

function render(catalog) {
  const input = join(temp, 'selection.json');
  const output = mkdtempSync(join(temp, 'site-'));
  writeFileSync(input, JSON.stringify(catalog));
  execFileSync(process.execPath, ['scripts/skills_catalog.mjs', output, shell, input, repo],
    { cwd: root, stdio: 'pipe' });
  return output;
}

test('empty, absent and null selections expose no skills or downloads', () => {
  for (const catalog of [json('empty'), { [alpha]: { history: {} }, [bravo]: { current: null, history: {} } }]) {
    const output = render(catalog);
    assert.deepEqual(readdirSync(output), ['index.html']);
    const index = read(output, 'index.html');
    assert.match(index, /No skills released yet\./);
    assert.doesNotMatch(index, /data-skill=|\.zip|tag-bookmarks|initiatives\//);
  }
});

test('R2 advances and rollback preserve each download and omit Charlie and working edits', () => {
  for (const state of ['initial', 'advance-show-alpha', 'advance-show-bravo', 'rollback', 'selected']) {
    const releases = json(state);
    const output = render(releases);
    const index = read(output, 'index.html');
    assert.deepEqual(readdirSync(output).sort(), ['index.html', alpha, bravo]);
    for (const name of [alpha, bravo]) {
      const { current, history } = releases[name];
      assert.ok(index.includes(`<h2>${name} ${current}</h2>`));
      assert.ok(index.includes(`href="${history[current].url}" download`));
      const guide = read(output, name, 'index.html');
      assert.ok(guide.includes(`<h2>${name} ${current}</h2>`));
      assert.doesNotMatch(guide, /Unreleased edit/);
      for (const [version, pin] of Object.entries(history)) {
        const zip = readFileSync(join(fixtures, 'downloads', `${name}-${version}.zip`));
        assert.equal(zip.length, pin.bytes);
        assert.equal(createHash('sha256').update(zip).digest('hex'), pin.sha256);
      }
    }
  }
});

test('pinned guides and inert previews agree with independently prepared examples', () => {
  const output = render(json('selected'));
  for (const [name, row] of Object.entries(json('expected'))) {
    const guide = read(output, name, 'index.html');
    assert.ok(guide.includes(`<a href="./sample.html">${row.readmeLink}</a>`));
    assert.match(guide, /name="siteprep-version-root" content="\.\.\/\.\.\/"/);
    const sample = read(output, name, 'sample.html');
    assert.ok(sample.includes(row.sampleMarkup.replace('<pre>', '<pre>\n')));
    assert.doesNotMatch(sample, /<b |<script>/);
    assert.ok(read(output, name, 'license.html').includes(row.licenseText));
    assert.ok(read(output, name, 'history.html').includes(row.historyText));
  }
});

test('the unreleased bookmark guide resolves all eight destinations from one commit', () => {
  const name = 'tag-bookmarks';
  // Keep the simulated selection independent of the real release history.
  const skill = join(repo, '.claude/skills', name);
  const zip = execFileSync('python3', ['-B', '-c', `
import pilot, sys
from pathlib import Path
files = pilot.candidate()
for path, data in files.items():
    target = Path(sys.argv[1]) / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
sys.stdout.buffer.write(pilot.build(files))
`, dirname(skill)], { cwd: join(root, 'initiatives/skills-library/lib') });
  const siteprep = commit(skill);
  const version = read(skill, 'SKILL.md').match(/version: "([\d.]+)"/)[1];
  const pin = { siteprep, mirror: siteprep, bytes: zip.length,
    sha256: createHash('sha256').update(zip).digest('hex'),
    url: `https://example.invalid/${name}-${version}.zip` };
  const output = render({ [name]: { current: version, history: { [version]: pin } } });
  const guide = read(output, name, 'index.html').split('<main')[1];
  const links = [...guide.matchAll(/<a href="\.\/([^"]+)">([^<]+)<\/a>/g)];
  assert.equal(links[0][2], 'See the result');
  assert.match(read(output, name, links[0][1]), /examples\/tagged.json/);
  assert.equal(new Set(links.map(match => match[1])).size, 8);
  for (const [, file] of links) assert.ok(existsSync(join(output, name, file)));
});

test('reject malformed records, paid fields, unsafe URLs and invalid pins', () => {
  const entry = json('selected')[alpha];
  const pin = entry.history[entry.current];
  const update = overrides => ({ [alpha]: { ...entry, history: { [entry.current]: { ...pin, ...overrides } } } });
  for (const bad of [[], { '../bad': entry }, { [alpha]: { ...entry, paid: true } },
    { [alpha]: { ...entry, current: '2.0.0' } }, update({ cost: 1 }), update({ bytes: -1 }),
    update({ mirror: 'HEAD' }), update({ sha256: 'oops' }), update({ url: 'javascript:alert(1)' }),
    update({ siteprep: '8'.repeat(40) }), update({ siteprep: entry.history['1.1.0'].siteprep })]) {
    assert.throws(() => render(bad), /invalid|missing|git|mismatched/i);
  }
});

// Commit mutations only in the local synthetic repository, never in SitePrep.
function commit(file) {
  const invoke = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8',
    env: { PATH: process.env.PATH, HOME: repo, GIT_CONFIG_NOSYSTEM: '1' } });
  invoke('add', '--', file);
  invoke('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', 'Test');
  return invoke('rev-parse', 'HEAD').trim();
}

test('refuse missing and unsafe links, paid metadata, wrong names and symlinks', () => {
  const changes = json('advance-show-bravo');
  const folder = join(repo, '.claude/skills', alpha);
  const skill = read(folder, 'SKILL.md');
  for (const [file, contents] of [
    ['README.md', '[Result](examples/absent.html)'],
    ['README.md', '[Result](examples/result.html) [Bad](../outside.md)'],
    ['README.md', '[Result](javascript:alert)'],
    ['README.md', '[Result](examples/result.html)'],
    ['SKILL.md', skill.replace('metadata:', 'metadata:\n  price: 5')],
    ['SKILL.md', skill.replace(alpha, bravo)],
    ['SKILL.md', skill]
  ]) {
    const path = join(folder, file);
    writeFileSync(path, contents);
    changes[alpha].history['1.1.0'].siteprep = commit(path);
    if (contents === '[Result](examples/result.html)' || contents === skill) continue;
    assert.throws(() => render(changes), /unsafe|invalid|Cannot read/);
  }
  const link = join(folder, 'outside');
  symlinkSync('../show-bravo/README.md', link);
  changes[alpha].history['1.1.0'].siteprep = commit(link);
  assert.throws(() => render(changes), /unsafe/);
});

test('existing pins are immutable even if the skill is removed or rolled back', () => {
  const path = join(repo, 'skills/releases.json');
  mkdirSync(dirname(path));
  const prior = json('advance-show-bravo');
  writeFileSync(path, JSON.stringify(prior));
  commit(path);
  render(json('rollback'));
  assert.throws(() => render({}), /cannot change a recorded release/);
  prior[bravo].history['1.0.0'].bytes++;
  assert.throws(() => render(prior), /cannot change a recorded release/);
});
