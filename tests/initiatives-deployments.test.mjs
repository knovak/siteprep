/**
 * How an initiative reaches the world: the deployments list, its kinds, the two
 * environments each kind has, and the rules that keep a routine test deploy
 * from ever writing production.
 *
 * Run with `node --test tests/initiatives-deployments.test.mjs`, or via
 * `scripts/build_tests.sh`.
 *
 * `record` mutates initiative.json, so those tests work on a throwaway copy of
 * the fixtures. A `source` is always a real repository path, because that is
 * what the engines are handed - `tests/fixtures/site`, `site-app` and
 * `demo-source` exist for exactly this and are never deployed.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = join(ROOT, 'tests', 'fixtures', 'initiatives');
const SITE = 'tests/fixtures/site';
const APP = 'tests/fixtures/site-app';
const DEMO_SOURCE = 'tests/fixtures/demo-source';
// A beta is named by its build script; the folder holding it is the beta's
// source. `demo-source-nested-beta` is the mistake: a beta inside the release
// source it is supposed to be separate from.
const BETA_BUILD = 'tests/fixtures/demo-beta/build.mjs';
const NESTED_SOURCE = 'tests/fixtures/demo-source-nested-beta';
// Release history is read from git, so the tests that exercise it need a source
// with more than one commit behind it. They do not read this repository's own
// history, which a shallow clone (`git clone --depth 1`, an `actions/checkout`
// without `fetch-depth: 0`, a cloud session) cuts short. They run the script
// inside a throwaway repository built by `historyRepo()`, whose commits are
// known in advance. HISTORIED_SOURCE is a path in that repository.
const HISTORIED_SOURCE = 'history/source';

const staticSite = (extra = {}) => ({ kind: 'chatgpt-site', build: 'static', source: SITE, ...extra });

/**
 * Run the initiatives script. `root` is the repository it runs in: this one by
 * default, or the throwaway repository from `historyRepo()`, which carries its
 * own copy of the script.
 */
function run(args, initiativesDir, root = ROOT) {
  return execFileSync('node', [join(root, 'scripts', 'initiatives.mjs'), ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, INITIATIVES_DIR: initiativesDir }
  });
}

/** `git` in `root`, with output trimmed. */
function gitIn(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

let historyRoot = null;

/**
 * A throwaway git repository with a known history, built once per run:
 *
 *   1. everything: the script, the fixtures, HISTORIED_SOURCE, a deck, a demo
 *   2. a change to HISTORIED_SOURCE
 *   3. a change to the deck only
 *   4. a change to HISTORIED_SOURCE
 *   5. a change to the demo only
 *
 * So HISTORIED_SOURCE has a first commit with two later ones on top, and the
 * range after it holds commits that touched other areas and must not be
 * reported as changes to the source.
 */
function historyRepo() {
  if (historyRoot) return historyRoot;
  const root = mkdtempSync(join(tmpdir(), 'initiative-history-'));
  for (const file of ['initiatives.mjs', 'channel_stamp.mjs']) {
    cpSync(join(ROOT, 'scripts', file), join(root, 'scripts', file));
  }
  cpSync(join(ROOT, 'tests', 'fixtures'), join(root, 'tests', 'fixtures'), { recursive: true });

  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  // Fixed identity and dates, and no signing, whatever the user's git config says.
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
    GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'fixture@example.invalid'
  };
  let day = 0;
  const commit = (subject) => {
    day += 1;
    const date = `2026-01-0${day}T12:00:00Z`;
    execFileSync('git', ['add', '-A'], { cwd: root });
    execFileSync('git', ['-c', 'commit.gpgsign=false', 'commit', '-q', '-m', subject], {
      cwd: root, env: { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }
    });
  };

  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
  write(`${HISTORIED_SOURCE}/description.html`, '<p>first</p>\n');
  write('decks/fixture/index.html', '<p>deck</p>\n');
  write('demos/world_migration_atlas/index.html', '<p>atlas</p>\n');
  commit('Add the fixture repository');
  write(`${HISTORIED_SOURCE}/second.html`, '<p>second</p>\n');
  commit('Add a second page to the source');
  write('decks/fixture/index.html', '<p>deck, edited</p>\n');
  commit('Edit the fixture deck');
  write(`${HISTORIED_SOURCE}/description.html`, '<p>first, reworded</p>\n');
  commit('Reword the source description');
  write('demos/world_migration_atlas/index.html', '<p>atlas, edited</p>\n');
  commit('Edit the fixture demo');

  historyRoot = root;
  return root;
}

/** Run a command expected to fail; return its exit status and output. */
function runFailing(args, initiativesDir) {
  try {
    run(args, initiativesDir);
  } catch (err) {
    return { status: err.status, stderr: String(err.stderr || ''), stdout: String(err.stdout || '') };
  }
  throw new Error(`expected \`${args.join(' ')}\` to exit non-zero`);
}

/** A throwaway copy of the fixtures, with `deployments` set on `healthy`. */
function scratch(deployments) {
  const dir = mkdtempSync(join(tmpdir(), 'initiative-deploy-'));
  cpSync(FIXTURES, dir, { recursive: true });
  const path = join(dir, 'healthy', 'initiative.json');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  if (deployments !== undefined) data.deployments = deployments;
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  return dir;
}

// ------------------------------------------------------------- not deployed

test('an initiative with no deployments is valid and says so', () => {
  const dir = scratch();
  assert.match(run(['validate'], dir), /INITIATIVE PASS/);
  assert.match(run(['deployments', 'healthy'], dir), /not deployed anywhere/);
});

test('an empty deployments list is also just "not deployed"', () => {
  const dir = scratch([]);
  assert.match(run(['validate'], dir), /INITIATIVE PASS/);
  assert.match(run(['deployments', 'healthy'], dir), /not deployed anywhere/);
  assert.match(runFailing(['deployments', 'healthy', 'plan', '--env', 'test'], dir).stderr,
    /not deployed anywhere/);
});

test('the superseded "sites" block is an error, not silently ignored', () => {
  const dir = mkdtempSync(join(tmpdir(), 'initiative-deploy-'));
  cpSync(FIXTURES, dir, { recursive: true });
  const path = join(dir, 'healthy', 'initiative.json');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  data.sites = { source: SITE };
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);

  assert.match(runFailing(['validate'], dir).stderr, /"sites" was replaced by "deployments"/);
});

// ------------------------------------------------------------- validation

test('a kind and a source are all a deployment needs', () => {
  assert.match(run(['validate'], scratch([staticSite()])), /INITIATIVE PASS/);
});

test('every kind validates in its fully populated form', () => {
  const out = run(['validate'], scratch([
    staticSite({
      test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'private' },
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', access: 'public' }
    }),
    {
      kind: 'demo',
      source: DEMO_SOURCE,
      destination: 'Guide to Initiatives',
      root_html: 'main.html'
    }
  ]));
  assert.match(out, /INITIATIVE PASS/);
});

test('an unknown kind is refused', () => {
  const { stderr } = runFailing(['validate'], scratch([{ kind: 'netlify', source: SITE }]));
  assert.match(stderr, /unknown kind "netlify"/);
});

test('a deployment needs a source', () => {
  const { stderr } = runFailing(['validate'], scratch([{ kind: 'chatgpt-site' }]));
  assert.match(stderr, /needs a "source" directory/);
});

test('a source outside the repository is refused', () => {
  const { stderr } = runFailing(['validate'], scratch([staticSite({ source: '../../etc' })]));
  assert.match(stderr, /escapes the repo/);
});

test('a static Site needs index.html and a sites-app needs package.json', () => {
  assert.match(
    runFailing(['validate'], scratch([staticSite({ source: APP })])).stderr,
    /is a static Site but tests\/fixtures\/site-app has no index\.html/
  );
  assert.match(
    runFailing(['validate'], scratch([{ kind: 'chatgpt-site', build: 'sites-app', source: SITE }])).stderr,
    /is a sites-app but tests\/fixtures\/site has no package\.json/
  );
});

test('a sites-app validates against a project directory', () => {
  const out = run(['validate'], scratch([{ kind: 'chatgpt-site', build: 'sites-app', source: APP }]));
  assert.match(out, /INITIATIVE PASS/);
});

test('a demo needs a destination and a root page that exists', () => {
  assert.match(
    runFailing(['validate'], scratch([{ kind: 'demo', source: DEMO_SOURCE }])).stderr,
    /needs a "destination" folder name/
  );
  assert.match(
    runFailing(['validate'], scratch([{ kind: 'demo', source: DEMO_SOURCE, destination: 'X' }])).stderr,
    /root page does not exist/
  );
  assert.match(
    runFailing(['validate'], scratch([
      { kind: 'demo', source: DEMO_SOURCE, destination: 'a/b', root_html: 'main.html' }
    ])).stderr,
    /destination must be one folder name, not a path/
  );
});

test('the two environments may not be the same Site', () => {
  const { stderr } = runFailing(['validate'], scratch([staticSite({
    test: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/' },
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/' }
  })]));
  assert.match(stderr, /a test deploy would overwrite production/);
});

test('an environment needs both a slug and an https url', () => {
  const { stderr } = runFailing(['validate'], scratch([staticSite({
    test: { slug: 'healthy-test' },
    prod: { url: 'http://healthy.example.chatgpt.site/' }
  })]));
  assert.match(stderr, /test has no url/);
  assert.match(stderr, /prod has no slug/);
  assert.match(stderr, /is not an https URL/);
});

test('a misspelled key is an error rather than silently ignored', () => {
  assert.match(
    runFailing(['validate'], scratch([staticSite({ stage: 'x' })])).stderr,
    /unknown key "stage" for a chatgpt-site deployment/
  );
  // `build` belongs to a Site, not to a demo.
  assert.match(
    runFailing(['validate'], scratch([
      { kind: 'demo', source: DEMO_SOURCE, destination: 'X', root_html: 'main.html', build: 'static' }
    ])).stderr,
    /unknown key "build" for a demo deployment/
  );
});

test('a demo cannot record a test environment it does not deploy', () => {
  const { stderr } = runFailing(['validate'], scratch([{
    kind: 'demo',
    source: DEMO_SOURCE,
    destination: 'X',
    root_html: 'main.html',
    test: { url: 'https://example.com/' }
  }]));
  assert.match(stderr, /a demo's test environment is derived rather than deployed/);
});

test('two deployments of one kind are refused', () => {
  const { stderr } = runFailing(['validate'], scratch([staticSite(), staticSite()]));
  assert.match(stderr, /two "chatgpt-site" deployments/);
});

test('a test Site named like the initiative warns without failing', () => {
  const out = run(['validate'], scratch([staticSite({
    test: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/' }
  })]));
  assert.match(out, /INITIATIVE WARN: healthy: test Site slug .* reads like production/);
  assert.match(out, /INITIATIVE PASS/);
});

// ------------------------------------------------------------------- plan

test('a first test deploy is a new Site named <slug>-test', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'test', '--json'], scratch([staticSite()])));

  assert.equal(plan.kind, 'chatgpt-site');
  assert.equal(plan.engine, 'deploy-to-chatgpt-sites');
  assert.equal(plan.mode, 'new');
  assert.equal(plan.site_slug, 'healthy-test');
  assert.equal(plan.deployable, true);
  assert.ok(plan.source_files >= 2, 'counts the files it would publish');
  assert.equal(plan.ready, true);
});

test('a first release is a new Site named for the initiative', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'], scratch([staticSite()])));

  assert.equal(plan.mode, 'new');
  assert.equal(plan.site_slug, 'healthy');
});

test('both environments default to private, and say the default needs confirming', () => {
  const dir = scratch([staticSite()]);

  for (const env of ['test', 'prod']) {
    const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', env, '--json'], dir));
    assert.equal(plan.access, 'private', `${env} is private unless the user says otherwise`);
    assert.equal(plan.confirm_access, true, `${env} has never been deployed, so ask`);
  }
});

test('a deployed environment keeps its access, and needs no further asking', () => {
  const dir = scratch([staticSite({
    test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'public' },
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', access: 'private' }
  })]);

  const test_ = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'test', '--json'], dir));
  assert.equal(test_.access, 'public', 'a test Site may be public - that is the user\'s call');
  assert.equal(test_.confirm_access, false);

  const prod = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'], dir));
  assert.equal(prod.access, 'private');
  assert.equal(prod.confirm_access, false);
});

test('a public test Site and a private production Site both validate', () => {
  const out = run(['validate'], scratch([staticSite({
    test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'public' },
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', access: 'private' }
  })]));
  assert.match(out, /INITIATIVE PASS/);
});

test('recording without an access level never makes anything public', () => {
  const dir = scratch([staticSite()]);
  const result = JSON.parse(run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/', '--json'], dir));

  assert.equal(result.entry.access, 'private', 'nothing becomes public by omission');
});

test('a sites-app is planned through the Sites hosting workflow, not the static engine', () => {
  const plan = JSON.parse(run(
    ['deployments', 'healthy', 'plan', '--env', 'test', '--json'],
    scratch([{ kind: 'chatgpt-site', build: 'sites-app', source: APP }])
  ));

  assert.equal(plan.build, 'sites-app');
  assert.equal(plan.engine, 'sites-hosting');
});

test('a demo has a test environment it cannot deploy, and a prod one it can', () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html'
  }]);

  const test_ = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'test', '--json'], dir));
  assert.equal(test_.engine, 'deploy-demo');
  assert.equal(test_.deployable, false, 'no engine to run - the build publishes the preview');
  assert.match(test_.note, /preview\/initiatives\/healthy\//);

  const prod = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'], dir));
  assert.equal(prod.deployable, true);
});

test("a demo's URLs are derived, and its two environments are different places", () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html'
  }]);
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'], dir));

  // Production is the published path, spaces encoded, never under a branch preview.
  assert.match(plan.urls.prod, /\/demos\/Fixture%20Demo\/$/);
  assert.ok(!plan.urls.prod.includes('/branch/'), 'production is never under a branch preview');

  // Test is the initiative's preview directory, ending at the named entry page.
  // It must not be the demos/ path: that holds the last release, so a test URL
  // pointing there shows old content, or 404s before the first release.
  assert.match(plan.urls.test, /\/preview\/initiatives\/healthy\/main\.html$/);
  assert.ok(!plan.urls.test.includes('/demos/'), 'a test URL is never the released copy');
  assert.notEqual(plan.urls.test, plan.urls.prod, 'the two environments are never one target');
  assert.equal(plan.preview_path, 'preview/initiatives/healthy');
});

test('previews lists every demo source the build has to publish', () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html'
  }]);
  const rows = JSON.parse(run(['previews', '--json'], dir));
  const healthy = rows.find((row) => row.slug === 'healthy');

  assert.ok(healthy, 'the demo deployment is listed for the build to copy');
  assert.equal(healthy.source, DEMO_SOURCE);
  assert.equal(healthy.path, 'preview/initiatives/healthy');
  assert.equal(healthy.root_html, 'main.html');

  // A Site is deployed by an engine, not published by the build.
  assert.deepEqual(JSON.parse(run(['previews', '--json'], scratch([staticSite()])))
    .filter((row) => row.slug === 'healthy'), []);
});

test('previews skips a deployment the build could not publish', () => {
  const dir = scratch([{ kind: 'demo', source: 'tests/fixtures/does-not-exist', destination: 'Gone' }]);

  // validate is what reports it; one broken deployment must not fail the build.
  assert.match(runFailing(['validate'], dir).stderr, /source does not exist/);
  assert.deepEqual(JSON.parse(run(['previews', '--json'], dir))
    .filter((row) => row.slug === 'healthy'), []);
});

// --------------------------------------------------------------------- beta

const betaDemo = (beta = { build: BETA_BUILD }, extra = {}) => ({
  kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html', beta, ...extra
});

test('a demo may declare a beta, published inside the released demo path', () => {
  const dir = scratch([betaDemo({ build: BETA_BUILD, stamp: '#credit' })]);
  assert.match(run(['validate'], dir), /INITIATIVE PASS/);

  const listing = JSON.parse(run(['deployments', 'healthy', '--json'], dir)).deployments[0];
  assert.match(listing.beta.url, /\/demos\/Fixture%20Demo\/beta\/main\.html$/);
  assert.equal(listing.beta.build, BETA_BUILD);
  assert.equal(listing.beta.source, 'tests/fixtures/demo-beta');

  // Neither environment's URL is the beta, and the beta is neither of them.
  assert.notEqual(listing.beta.url, listing.urls.test);
  assert.notEqual(listing.beta.url, listing.urls.prod);
  assert.match(run(['deployments', 'healthy'], dir), /beta {2}https:.*\/demos\/Fixture%20Demo\/beta\//);
});

test('a deployment without a beta reports none', () => {
  const dir = scratch([{ kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html' }]);
  const listing = JSON.parse(run(['deployments', 'healthy', '--json'], dir)).deployments[0];
  assert.equal(listing.beta, undefined);
  assert.deepEqual(JSON.parse(run(['channels', '--json'], dir)).filter((row) => row.slug === 'healthy'), []);
  assert.doesNotMatch(run(['page', 'healthy'], dir), /Beta —/);
});

test('channels lists the beta for the build, and the release once there is one', () => {
  // Never released: only the beta exists to publish and label.
  const unreleased = JSON.parse(run(['channels', '--json'], scratch([betaDemo()])))
    .filter((row) => row.slug === 'healthy');
  assert.deepEqual(unreleased.map((row) => row.channel), ['beta']);
  assert.equal(unreleased[0].path, 'demos/Fixture Demo/beta');
  assert.equal(unreleased[0].build, BETA_BUILD);
  assert.equal(unreleased[0].root_html, 'main.html');

  // Released: both copies are listed, so both get labeled. The history
  // repository holds a released copy at demos/world_migration_atlas.
  const released = JSON.parse(run(['channels', '--json'], scratch([{
    kind: 'demo', source: SITE, destination: 'world_migration_atlas',
    beta: { build: BETA_BUILD, stamp: '#credit' }, prod: {}
  }]), historyRepo())).filter((row) => row.slug === 'healthy');
  assert.deepEqual(released.map((row) => row.channel), ['released', 'beta']);
  assert.equal(released[0].path, 'demos/world_migration_atlas');
  assert.equal(released[0].build, null);
  assert.equal(released[1].path, 'demos/world_migration_atlas/beta');
  assert.equal(released[0].stamp, '#credit');
  // The date is git's, never typed: the released copy has history to read.
  assert.equal(released[0].changed, '2026-01-05');
});

test('the tab-separated channels output never has an empty field', () => {
  // `read` folds consecutive tabs together, so an absent value has to be "-".
  const line = run(['channels'], scratch([betaDemo()])).split('\n')
    .find((row) => row.startsWith('healthy\t'));
  const fields = line.split('\t');
  assert.equal(fields.length, 8);
  assert.ok(fields.every((field) => field !== ''), line);
  assert.equal(fields[6], '-', 'no stamp anchor declared');
});

test('the fixture beta honors the build contract the site build relies on', () => {
  const out = mkdtempSync(join(tmpdir(), 'beta-build-'));
  execFileSync('node', [join(ROOT, BETA_BUILD), out]);
  assert.ok(existsSync(join(out, 'main.html')), 'the entry page is written into the directory given');
});

test('a beta and its release may not share files', () => {
  const dir = scratch([{
    kind: 'demo', source: NESTED_SOURCE, destination: 'Fixture Demo', root_html: 'main.html',
    beta: { build: `${NESTED_SOURCE}/beta/build.mjs` }
  }]);
  const { stderr } = runFailing(['validate'], dir);
  assert.match(stderr, /the beta and the release may not share files/);
  // Nor may the release source hold the folder name the beta is published under.
  assert.match(stderr, /demo-source-nested-beta\/beta exists, and that path is where the beta is published/);
  // A beta that fails validation is not handed to the build.
  assert.deepEqual(JSON.parse(run(['channels', '--json'], dir)).filter((row) => row.slug === 'healthy'), []);
});

test('a beta needs a build script that exists, inside the repository', () => {
  const failing = (beta) => runFailing(['validate'], scratch([betaDemo(beta)])).stderr;
  assert.match(failing({}), /needs a "build" script/);
  assert.match(failing({ build: 'tests/fixtures/demo-beta/missing.mjs' }), /build script does not exist/);
  assert.match(failing({ build: '../outside/build.mjs' }), /escapes the repo/);
  assert.match(failing({ build: 'tests/fixtures/demo-beta' }), /must be a \.js or \.mjs script/);
  assert.match(failing({ build: 'build.mjs' }), /not at the repository root/);
  assert.match(failing('yes'), /beta must be an object/);
});

test('a misspelled beta key or an unsafe stamp anchor is an error', () => {
  const failing = (beta) => runFailing(['validate'], scratch([betaDemo(beta)])).stderr;
  assert.match(failing({ build: BETA_BUILD, source: DEMO_SOURCE }), /beta has unknown key "source"/);
  assert.match(failing({ build: BETA_BUILD, stamp: 'div > span' }), /stamp must be one #id or \.class selector/);
});

test('only a demo has a beta', () => {
  const { stderr } = runFailing(['validate'], scratch([staticSite({ beta: { build: BETA_BUILD } })]));
  assert.match(stderr, /unknown key "beta" for a chatgpt-site deployment/);
});

test('a plan and the overview page both say where the beta is', () => {
  const dir = scratch([betaDemo()]);
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'test', '--json'], dir));
  assert.match(plan.beta.url, /\/demos\/Fixture%20Demo\/beta\/main\.html$/);
  // The beta is not an environment: a release still writes demos/<destination>/.
  assert.match(plan.urls.prod, /\/demos\/Fixture%20Demo\/$/);

  const page = run(['page', 'healthy'], dir);
  assert.match(page, /Beta — <a href="[^"]*\/demos\/Fixture%20Demo\/beta\/main\.html"/);
  assert.match(page, /built from tests\/fixtures\/demo-beta on every build/);
});

test('--since reports what a branch changed under the source', () => {
  const dir = scratch([{
    kind: 'demo', source: HISTORIED_SOURCE, destination: 'Historied', root_html: 'description.html'
  }]);
  const root = historyRepo();

  // Against HEAD nothing can have changed, which is the "skip this deploy"
  // answer the sweep needs, and it is not the same as being unable to tell.
  const quiet = JSON.parse(run(
    ['deployments', 'healthy', 'plan', '--env', 'test', '--since', 'HEAD', '--json'], dir, root));
  assert.equal(quiet.since.known, true);
  assert.equal(quiet.since.changed, false);
  assert.deepEqual(quiet.since.commits, []);

  // An unknown ref is "cannot tell", reported as such rather than as "nothing".
  const unknown = JSON.parse(run(
    ['deployments', 'healthy', 'plan', '--env', 'test', '--since', 'no-such-ref-xyz', '--json'], dir, root));
  assert.equal(unknown.since.known, false);
  assert.equal(unknown.since.changed, false);

  // Asking nothing still answers nothing - the block is absent without --since.
  const plain = JSON.parse(run(
    ['deployments', 'healthy', 'plan', '--env', 'test', '--json'], dir, root));
  assert.equal(plain.since, undefined);
});

test('every plan carries both environment URLs', () => {
  const dir = scratch([staticSite({
    test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/' },
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/' }
  })]);

  for (const env of ['test', 'prod']) {
    const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', env, '--json'], dir));
    assert.equal(plan.urls.test, 'https://healthy-test.example.chatgpt.site/');
    assert.equal(plan.urls.prod, 'https://healthy.example.chatgpt.site/');
  }
});

test('more than one deployment requires naming the kind', () => {
  const dir = scratch([
    staticSite(),
    { kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html' }
  ]);

  assert.match(runFailing(['deployments', 'healthy', 'plan', '--env', 'test'], dir).stderr,
    /name one with --kind \(chatgpt-site, demo\)/);

  const plan = JSON.parse(run(
    ['deployments', 'healthy', 'plan', '--env', 'test', '--kind', 'demo', '--json'], dir));
  assert.equal(plan.kind, 'demo');
});

test('an unknown environment is refused', () => {
  const { stderr } = runFailing(['deployments', 'healthy', 'plan', '--env', 'staging'], scratch([staticSite()]));
  assert.match(stderr, /unknown environment "staging"/);
});

// ----------------------------------------------------------- release gate

test('an uncommitted source blocks a release but not a test deploy', () => {
  const dir = scratch([staticSite()]);
  const stray = join(ROOT, SITE, 'uncommitted-fixture.txt');
  writeFileSync(stray, 'written by the deployments test\n');
  try {
    const blocked = runFailing(['deployments', 'healthy', 'plan', '--env', 'prod'], dir);
    assert.equal(blocked.status, 1, 'the gate is an exit code, not a suggestion');
    assert.match(blocked.stdout, /BLOCKED: \d+ uncommitted change\(s\)/);

    // The test environment exists precisely to look at work that is not committed yet.
    const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'test', '--json'], dir));
    assert.equal(plan.ready, true);
    assert.deepEqual(plan.blockers, []);
  } finally {
    rmSync(stray, { force: true });
  }
});

test('the release gate applies to a demo too', () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html'
  }]);
  const stray = join(ROOT, DEMO_SOURCE, 'uncommitted-fixture.txt');
  writeFileSync(stray, 'written by the deployments test\n');
  try {
    const blocked = runFailing(['deployments', 'healthy', 'plan', '--env', 'prod'], dir);
    assert.equal(blocked.status, 1);
    assert.match(blocked.stdout, /BLOCKED: \d+ uncommitted change\(s\)/);
  } finally {
    rmSync(stray, { force: true });
  }
});

test('a committed source is releasable and reports the commit it would release', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'], scratch([staticSite()])));

  assert.equal(plan.ready, true);
  assert.deepEqual(plan.blockers, []);
  assert.match(plan.source_commit || '', /^[0-9a-f]{40}$/, 'the commit the release would record');
});

// ----------------------------------------------------------------- record

test('recording a Site deployment stamps the environment and returns both URLs', () => {
  const dir = scratch([staticSite()]);
  const result = JSON.parse(run([
    'deployments', 'healthy', 'record', '--env', 'test',
    '--site-slug', 'healthy-test', '--url', 'https://healthy-test.example.chatgpt.site/',
    '--access', 'private', '--version', '3', '--json'
  ], dir));

  assert.equal(result.entry.slug, 'healthy-test');
  assert.equal(result.entry.access, 'private');
  assert.equal(result.entry.version, 3);
  assert.match(result.entry.deployed_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(result.urls.test, 'https://healthy-test.example.chatgpt.site/');
  assert.equal(result.urls.prod, null, 'both keys are always present');

  const saved = JSON.parse(readFileSync(join(dir, 'healthy', 'initiative.json'), 'utf8'));
  assert.equal(saved.deployments[0].test.url, 'https://healthy-test.example.chatgpt.site/');
  assert.match(saved.deployments[0].test.commit, /^[0-9a-f]{40}$/);
});

test("recording a demo release takes no target - the URL comes from the destination", () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Guide to Initiatives', root_html: 'main.html'
  }]);
  const result = JSON.parse(run(
    ['deployments', 'healthy', 'record', '--env', 'prod', '--json'], dir));

  assert.match(result.entry.deployed_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(result.urls.prod, /\/demos\/Guide%20to%20Initiatives\/$/);
  assert.equal(result.entry.url, undefined, 'nothing that could drift from demos/');

  assert.match(runFailing([
    'deployments', 'healthy', 'record', '--env', 'prod', '--url', 'https://example.com/'
  ], dir).stderr, /do not pass --url or --site-slug/);
});

test("a demo's test environment cannot be recorded", () => {
  const dir = scratch([{
    kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html'
  }]);
  assert.match(runFailing(['deployments', 'healthy', 'record', '--env', 'test'], dir).stderr,
    /derived rather than deployed - nothing to record/);
});

test('a release cannot be recorded onto the test Site', () => {
  const dir = scratch([staticSite({
    test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'private' }
  })]);
  const { stderr } = runFailing([
    'deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy-test', '--url', 'https://healthy-test.example.chatgpt.site/',
    '--access', 'public'
  ], dir);

  assert.match(stderr, /would point both environments at one Site/);
});

test('recording refuses a non-https URL and an unknown access level', () => {
  const dir = scratch([staticSite()]);
  assert.match(runFailing([
    'deployments', 'healthy', 'record', '--env', 'test',
    '--site-slug', 'healthy-test', '--url', 'http://healthy-test.example.chatgpt.site/'
  ], dir).stderr, /not an https URL/);

  assert.match(runFailing([
    'deployments', 'healthy', 'record', '--env', 'test',
    '--site-slug', 'healthy-test', '--url', 'https://healthy-test.example.chatgpt.site/',
    '--access', 'shared'
  ], dir).stderr, /access must be one of/);
});

// ------------------------------------------------------------- displaying

test('the plain listing shows every deployment with both environments', () => {
  const out = run(['deployments', 'healthy'], scratch([
    staticSite({ test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'private' } }),
    { kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html' }
  ]));

  assert.match(out, /ChatGPT Site \(chatgpt-site\)/);
  assert.match(out, /test\s+https:\/\/healthy-test\.example\.chatgpt\.site\//);
  assert.match(out, /prod\s+not released yet/);
  assert.match(out, /Demo \(demo\)/);
  assert.match(out, /demos\/Fixture%20Demo\//);
});

test('the overview page shows every deployment, both environments each', () => {
  const page = run(['page', 'healthy'], scratch([
    staticSite({
      test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', access: 'private' },
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', access: 'public', version: 2 }
    }),
    { kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html' }
  ]));

  assert.match(page, /initiative-deployments/);
  assert.match(page, /<strong>ChatGPT Site<\/strong>/);
  assert.match(page, /<strong>Demo<\/strong>/);
  assert.match(page, /Test — <a href="https:\/\/healthy-test\.example\.chatgpt\.site\/"/);
  assert.match(page, /Production — <a href="https:\/\/healthy\.example\.chatgpt\.site\/"/);
  assert.match(page, /version 2/);
});

test('a demo links its preview immediately and its production page only after release', () => {
  const demo = { kind: 'demo', source: DEMO_SOURCE, destination: 'Fixture Demo', root_html: 'main.html' };
  const preview = run(['page', 'healthy'], scratch([demo]));
  assert.match(preview, /Test — <a href="[^"]+\/preview\/initiatives\/healthy\/main\.html"/);
  assert.match(preview, /Production — <em>not released yet<\/em>/);
  assert.doesNotMatch(preview, /href="[^"]+\/demos\/Fixture%20Demo\//);
  assert.doesNotMatch(preview, /main is on test|current with main/);
  const released = run(['page', 'healthy'], scratch([{ ...demo, prod: {} }]));
  assert.match(released, /Production — <a href="[^"]+\/demos\/Fixture%20Demo\/"/);
});

test('an environment with nothing deployed still gets a row', () => {
  const page = run(['page', 'healthy'], scratch([staticSite({
    test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/' }
  })]));

  assert.match(page, /Production — <em>not released yet<\/em>/);
});

// --------------------------------------------------- release state and history

/**
 * The oldest commit touching a path - a release far enough behind to have
 * changes. `root` is the repository to look in.
 */
function firstCommitFor(path, root = ROOT) {
  const out = gitIn(root, ['log', '--format=%H', '--', path]).split('\n').filter(Boolean);
  return out[out.length - 1];
}

const historiedDemo = (prod) => ({
  kind: 'demo',
  source: HISTORIED_SOURCE,
  destination: 'Fixture History Demo',
  root_html: 'description.html',
  ...(prod ? { prod } : {})
});

test('an initiative never released says so rather than guessing', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite()])));

  assert.equal(plan.release.released, false);
  assert.equal(plan.release.summary, 'not released yet');
  assert.deepEqual(plan.release.changes, []);
});

test('a deployment on test but never released is distinguished from one never deployed', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite({
      test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/' }
    })])));

  assert.equal(plan.release.summary, 'on test, never released');
});

test('production released at the current source commit reads as current', () => {
  const head = firstCommitFor(SITE);
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite({
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', commit: head }
    })])));

  assert.equal(plan.release.summary, 'production is current');
  assert.equal(plan.release.unreleased, 0);
});

test('an older release reports how much is unreleased, and what it is', () => {
  const root = historyRepo();
  const old = firstCommitFor(HISTORIED_SOURCE, root);
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: old })]), root));

  assert.equal(plan.release.released, true);
  assert.equal(plan.release.known, true);
  assert.equal(plan.release.unreleased, 2, 'two commits have touched the source since that release');
  assert.equal(plan.release.changes.length, plan.release.unreleased);
  assert.match(plan.release.summary, /commit\(s\) unreleased/);
});

test('a release whose commit is unknown degrades to a statement rather than a wrong count', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite({
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/' }
    })])));

  assert.equal(plan.release.known, false);
  assert.match(plan.release.summary, /released, but the released commit is unknown/);
});

test('test being ahead of production is reported', () => {
  const root = historyRepo();
  const old = firstCommitFor(HISTORIED_SOURCE, root);
  const head = gitIn(root, ['log', '-1', '--format=%H', '--', HISTORIED_SOURCE]);

  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([{
      kind: 'chatgpt-site',
      build: 'static',
      source: SITE,
      test: { slug: 'healthy-test', url: 'https://healthy-test.example.chatgpt.site/', commit: head },
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', commit: old }
    }]), root));

  assert.equal(plan.release.test_ahead, true);
});

test('a release writes a history entry; a test deploy writes none', () => {
  const dir = scratch([staticSite()]);

  run(['deployments', 'healthy', 'record', '--env', 'test',
    '--site-slug', 'healthy-test', '--url', 'https://healthy-test.example.chatgpt.site/'], dir);
  assert.equal(existsSync(join(dir, 'healthy', 'releases.md')), false,
    'the hundreds of test deploys before a release are not worth a durable record');

  const result = JSON.parse(run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public', '--version', '4', '--json'], dir));

  assert.match(result.history, /releases\.md/);
  const history = readFileSync(join(dir, 'healthy', 'releases.md'), 'utf8');
  assert.match(history, /^# Releases/);
  assert.match(history, /ChatGPT Site — version 4/);
  assert.match(history, /https:\/\/healthy\.example\.chatgpt\.site\//);
  assert.match(history, /Released `[0-9a-f]{7}`/);
  // The one test observation worth keeping: where test stood at release time.
  assert.match(history, /test last deployed \d{4}-\d{2}-\d{2}/);
});

test('a release summarizes what changed since the previous one', () => {
  const root = historyRepo();
  const old = firstCommitFor(HISTORIED_SOURCE, root);
  const dir = scratch([historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: old })]);

  const result = JSON.parse(run(
    ['deployments', 'healthy', 'record', '--env', 'prod', '--json'], dir, root));

  assert.deepEqual(result.changes, ['Reword the source description', 'Add a second page to the source']);
  const history = readFileSync(join(dir, 'healthy', 'releases.md'), 'utf8');
  assert.match(history, /Changes since the previous release, in `/);
  assert.match(history, /commit\(s\) since the previous release/);
  for (const change of result.changes.slice(0, 3)) {
    assert.ok(history.includes(`- ${change}`), `history should list "${change}"`);
  }
});

test('a release leaves a breadcrumb in the narrative log too', () => {
  const dir = scratch([staticSite()]);

  run(['deployments', 'healthy', 'record', '--env', 'test',
    '--site-slug', 'healthy-test', '--url', 'https://healthy-test.example.chatgpt.site/'], dir);
  assert.equal(existsSync(join(dir, 'healthy', 'log.md')), false, 'a test deploy is not log-worthy');

  const result = JSON.parse(run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public', '--version', '4', '--json'], dir));

  assert.match(result.history, /log\.md/);
  const log = readFileSync(join(dir, 'healthy', 'log.md'), 'utf8');
  assert.match(log, /^# Log/);
  assert.match(log, /## \d{4}-\d{2}-\d{2} — Release/);
  assert.match(log, /Released to production — ChatGPT Site, version 4/);
  assert.match(log, /See releases\.md\./);
});

test('a release appends to an existing log rather than replacing it', () => {
  const dir = scratch([staticSite()]);
  const path = join(dir, 'healthy', 'log.md');
  writeFileSync(path, '# Log\n\n## 2026-01-01 — Something earlier\n\nA thing that happened.\n');

  run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public'], dir);

  const log = readFileSync(path, 'utf8');
  assert.match(log, /Something earlier/, 'the existing log survives');
  assert.match(log, /— Release/);
  assert.ok(log.indexOf('Something earlier') < log.indexOf('— Release'), 'the log reads forwards');
  assert.equal(log.match(/^# Log/gm).length, 1);
});

test('the change list covers only the deployment source, not the whole repository', () => {
  const root = historyRepo();
  const old = firstCommitFor(HISTORIED_SOURCE, root);
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: old })]), root));

  const inRange = (args) => gitIn(root, ['log', '--format=%s', `${old}..HEAD`, ...args])
    .split('\n').filter(Boolean);

  const everything = inRange([]);
  const scoped = inRange(['--', HISTORIED_SOURCE]);

  assert.deepEqual(plan.release.changes, scoped, 'exactly the commits that touched this source');
  assert.ok(scoped.length < everything.length,
    'the fixture range must contain unrelated commits for this test to mean anything');

  // The concrete worry: a deck edit, a demo edit, or another initiative's work
  // has no business in this initiative's release notes.
  const elsewhere = inRange(['--', 'decks', 'demos'])
    .filter((subject) => !scoped.includes(subject));
  assert.ok(elsewhere.length, 'the range must contain commits touching other areas');
  for (const subject of elsewhere) {
    assert.ok(!plan.release.changes.includes(subject),
      `"${subject}" touched another area and must not appear here`);
  }
});

test('the release entry names the source it summarizes', () => {
  const root = historyRepo();
  const dir = scratch([historiedDemo({
    deployed_at: '2026-01-01T00:00:00Z', commit: firstCommitFor(HISTORIED_SOURCE, root)
  })]);
  run(['deployments', 'healthy', 'record', '--env', 'prod'], dir, root);

  const history = readFileSync(join(dir, 'healthy', 'releases.md'), 'utf8');
  assert.ok(history.includes(`in \`${HISTORIED_SOURCE}\``),
    'the entry says which directory these changes are from');
});

test('a second release keeps the first, newest first', () => {
  const dir = scratch([staticSite()]);
  const record = () => run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public'], dir);

  run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public', '--version', '1', '--deployed-at', '2026-01-01T00:00:00Z'], dir);
  run(['deployments', 'healthy', 'record', '--env', 'prod',
    '--site-slug', 'healthy', '--url', 'https://healthy.example.chatgpt.site/',
    '--access', 'public', '--version', '2', '--deployed-at', '2026-02-02T00:00:00Z'], dir);

  const history = readFileSync(join(dir, 'healthy', 'releases.md'), 'utf8');
  assert.ok(history.includes('version 1'), 'the earlier release survives');
  assert.ok(history.includes('version 2'));
  assert.ok(history.indexOf('version 2') < history.indexOf('version 1'), 'newest first');
  assert.equal(history.match(/^# Releases/gm).length, 1, 'one header, not one per release');
});

test('the digest reports unreleased work without treating it as work to pick up', () => {
  const root = historyRepo();
  const old = firstCommitFor(HISTORIED_SOURCE, root);
  const digest = JSON.parse(run(['digest', '--json'],
    scratch([historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: old })]), root));

  const entry = digest.unreleased.find((u) => u.slug === 'healthy');
  assert.ok(entry, 'the initiative appears under unreleased work');
  assert.equal(entry.kind, 'demo');
  assert.equal(entry.commits, 2);
  assert.ok(entry.latest, 'names the most recent unreleased change');

  const text = run(['digest'],
    scratch([historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: old })]), root);
  assert.match(text, /## Unreleased work/);
});

test('the overview page states whether production is current', () => {
  const head = firstCommitFor(SITE);
  const current = run(['page', 'healthy'], scratch([staticSite({
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', commit: head }
  })]));
  assert.match(current, /class="deployment-status">[^<]*production is current</);

  const root = historyRepo();
  const behind = run(['page', 'healthy'], scratch([
    historiedDemo({ deployed_at: '2026-01-01T00:00:00Z', commit: firstCommitFor(HISTORIED_SOURCE, root) })
  ]), root);
  assert.match(behind, /class="deployment-status">[^<]*2 commit\(s\) unreleased</);
});

test('the overview page places each environment against main', () => {
  // The question a reader arrives with is not "is production current?" but
  // "is what I am about to open the current work?" - so each environment gets
  // its own verdict, and the pair gets a sentence.
  const head = firstCommitFor(SITE);
  const page = run(['page', 'healthy'], scratch([staticSite({
    prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', commit: head }
  })]));
  assert.match(page, /class="verdict verdict-current">current with main</);
  assert.match(page, /<strong>Test<\/strong> <span class="verdict verdict-none">not deployed</);
});

test('a squashed-away commit reads as unknown, never as current', () => {
  // This repository squash-merges, so a commit recorded from a branch is
  // usually gone by the time anyone reads the page. Guessing "current" there
  // would be the one wrong answer.
  const page = run(['page', 'healthy'], scratch([staticSite({
    prod: {
      slug: 'healthy',
      url: 'https://healthy.example.chatgpt.site/',
      commit: '0'.repeat(40)
    }
  })]));
  assert.match(page, /verdict-unknown/);
  assert.match(page, /no longer in this history/);
});

test('a recorded tree survives a commit that does not', async () => {
  const { environmentCurrency } = await import('../scripts/initiatives.mjs');
  const tree = execFileSync('git', ['rev-parse', `HEAD:${SITE}`], { cwd: ROOT, encoding: 'utf8' }).trim();

  // The commit is unreachable, but the content hash still places it exactly.
  const entry = {
    kind: 'chatgpt-site', build: 'static', source: SITE,
    prod: { slug: 'healthy', url: 'https://x.example.chatgpt.site/', commit: '0'.repeat(40), tree }
  };
  assert.equal(environmentCurrency(entry, 'prod').verdict, 'current');
});

test('a release whose commit was squashed away is current, not behind', () => {
  // The overview card said "current with main" and "production is behind by an
  // unknown amount" at once: the verdicts compare trees, and the release state
  // compared a commit the squash-merge had already discarded.
  const tree = execFileSync('git', ['rev-parse', `HEAD:${SITE}`], { cwd: ROOT, encoding: 'utf8' }).trim();
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite({
      prod: {
        slug: 'healthy',
        url: 'https://healthy.example.chatgpt.site/',
        commit: '0'.repeat(40),
        tree
      }
    })])));

  assert.equal(plan.release.summary, 'production is current');
  assert.equal(plan.release.unreleased, 0);
  assert.deepEqual(plan.release.changes, []);
});

test('a release that can be placed nowhere reports no direction at all', () => {
  const plan = JSON.parse(run(['deployments', 'healthy', 'plan', '--env', 'prod', '--json'],
    scratch([staticSite({
      prod: { slug: 'healthy', url: 'https://healthy.example.chatgpt.site/', commit: '0'.repeat(40) }
    })])));

  assert.equal(plan.release.known, false);
  assert.equal(plan.release.unreleased, null);
  assert.match(plan.release.summary, /can no longer be placed/);
});
