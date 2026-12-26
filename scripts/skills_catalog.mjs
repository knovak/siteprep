// Render released skills exclusively from their recorded Git objects. The
// contributor index (skills_index.mjs) has a different audience and inputs.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { renderMarkdown } from './initiatives.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const registry = 'skills/releases.json';
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const commit = /^(?!0{40}$)[0-9a-f]{40}$/;
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function object(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function git(repo, ...args) {
  try {
    return execFileSync('git', ['--no-replace-objects', ...args], {
      cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch (error) {
    throw new Error(`Cannot read ${args.at(-1)}. Check the release pin, file paths and full Git history. ${error.stderr?.trim() || error.message}`);
  }
}

// A rollback changes current. Nothing may replace or remove an earlier pin,
// including while the catalog is empty. Ignore unmerged side branches.
function preserveHistory(repo, releases) {
  const revisions = git(repo, 'log', '--first-parent', '--format=%H', '--', registry).trim();
  if (!revisions) return;
  for (const revision of revisions.split('\n')) {
    const previous = JSON.parse(git(repo, 'show', `${revision}:${registry}`));
    for (const [name, entry] of Object.entries(previous)) {
      for (const [version, pin] of Object.entries(entry.history ?? {})) {
        check(isDeepStrictEqual(pin, releases[name]?.history?.[version]),
          `${name} ${version}: cannot change a recorded release`);
      }
    }
  }
}

function validatePin(name, version, pin, fixture) {
  const file = `${name}-${version}.zip`;
  const url = `https://github.com/knovak/skills/releases/download/skill-${name}-v${version}/${file}`;
  // No commerce or paid evaluation metadata. The test host is never allowed
  // by the production invocation. Neither path makes any network requests.
  check(semver.test(version) && object(pin)
    && Object.keys(pin).sort().join() === 'bytes,mirror,sha256,siteprep,url'
    && typeof pin.siteprep === 'string' && commit.test(pin.siteprep)
    && typeof pin.mirror === 'string' && commit.test(pin.mirror)
    && typeof pin.sha256 === 'string' && /^(?!0{64}$)[0-9a-f]{64}$/.test(pin.sha256)
    && Number.isSafeInteger(pin.bytes) && pin.bytes > 0
    && (pin.url === url || (fixture && pin.url === `https://example.invalid/${file}`)),
    `${name} ${version}: invalid release record`);
}

function pinnedFiles(repo, name, version, pin) {
  const id = `${name} ${version}`;
  const tree = `${pin.siteprep}:.claude/skills/${name}`;
  check(git(repo, 'cat-file', '-t', pin.siteprep).trim() === 'commit', `${id}: expected a source commit`);
  const paths = new Set();
  for (const entry of git(repo, 'ls-tree', '-rz', tree).split('\0').filter(Boolean)) {
    const split = entry.indexOf('\t');
    const info = entry.slice(0, split);
    const path = entry.slice(split + 1);
    check(/^100(644|755) blob /.test(info) && /^[\w.-]+(?:\/[\w.-]+)*$/.test(path)
      && !/(^|\/)(\.{1,2}|hooks?|initiatives)(\/|$)/i.test(path) && !paths.has(path.toLowerCase()),
      `${id}: unsafe or duplicate path ${path}`);
    paths.add(path.toLowerCase());
  }
  function read(path) {
    const text = git(repo, 'cat-file', 'blob', `${tree}/${path}`);
    check(text.trim() && !text.includes('\0'), `${id}: expected a text file at ${path}`);
    return text;
  }
  // Accept the small frontmatter subset used by the reviewed package. A
  // second name, an unrelated version outside metadata or pricing must fail.
  const header = read('SKILL.md').replaceAll('\r\n', '\n')
    .match(/^---\nname: ([\w-]+)\ndescription: (.+)\nmetadata:\n  version: "([\d.]+)"\n---(?:\n|$)/);
  check(header && header[1] === name && header[3] === version, `${id}: invalid or mismatched SKILL.md`);
  return { read, description: header[2] };
}

function renderSkill(repo, name, version, pin, page) {
  const { read, description } = pinnedFiles(repo, name, version, pin);
  const title = `${name} ${version}`;
  const links = new Map([['CHANGELOG.md', 'history.html'], ['LICENSE', 'license.html']]);
  let sample;
  // Rewrite only links emitted by the Markdown renderer. Read the exact file
  // from this skill, and never use the supplied path as an output filename.
  const guide = renderMarkdown(read('README.md')).replace(/<a href="([^"]*)">/g, (_, path) => {
    check(/^[\w.-]+(?:\/[\w.-]+)*$/.test(path) && !path.split('/').includes('..'),
      `${title}: unsafe README link ${path}`);
    if (!sample && path.startsWith('examples/')) sample = path;
    if (!links.has(path)) links.set(path, path === sample ? 'sample.html' : `file-${links.size}.html`);
    return `<a href="./${links.get(path)}">`;
  });
  check(sample, `${title}: README must link to a sample in examples/`);
  const back = '<a href="../index.html">All skills</a>';
  page(`${name}/index.html`, `${title} · README`, back, guide);
  for (const [path, dest] of links) {
    // Keep even HTML and Markdown examples inert. HTML parsers strip one
    // initial newline in <pre>, so always supply it before the source text.
    const source = read(path);
    page(`${name}/${dest}`, `${title} · ${path}`, `${back} · <a href="./index.html">README</a>`,
      `<pre>\n${escape(source)}</pre>`);
  }
  return `<article class="card" data-skill="${name}">
  <div class="card-header"><h2>${title}</h2></div>
  <div class="card-content doc-body">
    <p>${escape(description)}</p>
    <p><a href="./${name}/index.html">README</a> · <a href="./${name}/sample.html">Sample</a> · <a href="./${name}/history.html">History</a> · <a href="./${name}/license.html">License</a></p>
    <p><a href="${pin.url}" download>Download ZIP</a> (${pin.bytes} bytes)</p>
    <details><summary>Verify this download</summary><p>SHA-256 <code>${pin.sha256}</code></p></details>
  </div>
</article>`;
}

function generate(output, template, selection, source) {
  const fixture = !!selection;
  const repo = source ?? root;
  const releases = JSON.parse(readFileSync(selection ?? join(root, registry), 'utf8'));
  check(object(releases), 'Invalid release map');
  preserveHistory(repo, releases);

  const shell = readFileSync(template, 'utf8');
  const pages = new Map();
  function page(file, title, intro, body) {
    const index = file === 'index.html';
    const tokens = {
      ROOT: index ? '../' : '../../', TITLE: escape(title), INTRO: `<p>${intro}</p>`,
      CONTENT: index ? `<main>${body}</main>` : `<main class="card"><div class="card-content doc-body">${body}</div></main>`
    };
    pages.set(file, shell.replace(/\{\{(ROOT|TITLE|INTRO|CONTENT)\}\}/g, (_, key) => tokens[key]));
  }

  const entries = [];
  for (const name of Object.keys(releases).sort()) {
    const entry = releases[name];
    check(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name) && name !== 'initiatives'
      && object(entry) && Object.keys(entry).every(key => ['current', 'history'].includes(key))
      && object(entry.history), `Invalid skills entry: ${name}`);
    for (const [version, pin] of Object.entries(entry.history)) validatePin(name, version, pin, fixture);
    if (entry.current == null) continue;
    check(typeof entry.current === 'string' && Object.hasOwn(entry.history, entry.current),
      `${name}: current version missing from history`);
    entries.push(renderSkill(repo, name, entry.current, entry.history[entry.current], page));
  }
  page('index.html', 'SitePrep Skills', 'Free skills for your AI assistant.',
    entries.join('\n') || `<section class="card">
  <div class="card-header"><h2>No skills released yet.</h2></div>
  <div class="card-content">
    <p>Each release will include a guide, a sample result and a ZIP you can download and adapt.</p>
  </div>
</section>`);

  // Finish validating every selection before writing even the index.
  for (const [file, html] of pages) {
    const path = join(output, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, html);
  }
}

const args = process.argv.slice(2);
check(args.length === 2 || args.length === 4,
  'Usage: node scripts/skills_catalog.mjs <output/skills> <template> [<fixture-json> <fixture-repo>]');
generate(...args);
