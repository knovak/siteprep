import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import checkBrowserLaunch from '../scripts/check_browser_launch.cjs';

const mac = { platform: 'darwin', env: { CODEX_SHELL: '1' } };
const blocked = /Browser launch stopped/;
const root = fileURLToPath(new URL('..', import.meta.url));
const markers = [
  mac.env, { CODEX_THREAD_ID: 't' }, { CODEX_SESSION_ID: 's' },
  { CODEX_SANDBOX: 'seatbelt' }, { CODEX_APP_TOOLS_PIPE_PATH: '/tmp/pipe' },
  { CODEX_TOOL_CALL_ID: 'tool' },
];

test('Mac Codex shells stop before screenshots and test workers, even with CI set', () => {
  for (const marker of markers) {
    const context = { platform: 'darwin', env: { ...marker, CI: '1' } };
    assert.throws(() => checkBrowserLaunch(context), blocked);
    assert.throws(() => checkBrowserLaunch({ ...context, testArgs: ['test'] }), blocked);
  }
});

test('test discovery is available, but UI and watch mode still stop', () => {
  const testArgs = ['test', '--list'];
  const env = { ...mac.env, PLAYWRIGHT_HTML_OPEN: 'always' };
  checkBrowserLaunch({ ...mac, env, testArgs });
  assert.equal(env.PLAYWRIGHT_HTML_OPEN, 'never');
  assert.throws(() => checkBrowserLaunch({ ...mac, testArgs: ['test', '--output', '--list'] }), blocked);
  for (const flag of ['--ui', '--ui-port=8800', '--ui-host=localhost']) {
    assert.throws(() => checkBrowserLaunch({ ...mac, testArgs: [...testArgs, flag] }), blocked);
  }
  assert.throws(() => checkBrowserLaunch({
    ...mac, env: { ...mac.env, PWTEST_WATCH: '1' }, testArgs
  }), blocked);
});

test('ordinary Mac terminals and Linux test runners can still launch browsers', () => {
  checkBrowserLaunch({ platform: 'darwin', env: {} });
  checkBrowserLaunch({ platform: 'linux', env: { ...mac.env, CI: '1' } });
});

test('standalone scripts cannot claim the test discovery exception', () => {
  // Load only the preflight, never a browser or a test entry point.
  const probe = `
    Object.defineProperty(process, 'platform', { value: 'darwin' });
    require('./scripts/guard_browser_script.cjs');
  `;
  assert.throws(() => execFileSync(process.execPath, ['-e', probe, 'demo', 'test', '--list'], {
    cwd: root, env: mac.env, stdio: 'pipe',
  }), blocked);
});

test('Atlas Python preflight uses the same Mac and Codex conditions', t => {
  try {
    execFileSync('python3', ['--version'], { stdio: 'pipe' });
  } catch (error) {
    if (error.code === 'ENOENT' && !process.env.CI) return t.skip('Python 3 unavailable');
    throw error;
  }
  execFileSync('python3', ['-B', '-c', `
import json, sys
from browser_guard import check_browser_launch
check_browser_launch('darwin', {})
for marker in json.loads(sys.argv[1]):
    check_browser_launch('linux', marker)
    try:
        check_browser_launch('darwin', dict(marker, CI='1'))
    except SystemExit as error:
        assert 'Browser launch stopped' in str(error)
    else:
        raise AssertionError(marker)
`, JSON.stringify(markers)], { cwd: resolve(root, 'initiatives/migration-atlas/lib') });
});

test('Playwright configurations and direct launchers check before browser startup', t => {
  if (!existsSync(resolve(root, '.git'))) return t.skip('Source archive has no Git index');
  // Inspect source only. Loading test modules could itself launch a browser.
  const files = execFileSync('git', ['ls-files', '-z', '--',
    '*.js', '*.mjs', '*.cjs', '*.ts', '*.mts', '*.py',
  ], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const source = file => readFileSync(resolve(root, file), 'utf8');
  for (const file of files) {
    if (!existsSync(resolve(root, file))) continue;
    const text = source(file);
    const script = name => relative(dirname(file), 'scripts/' + name).replaceAll('\\', '/');
    if (/playwright\.config\.[cm]?[jt]s$/.test(file)) {
      assert.ok(text.includes(script('check_browser_launch.cjs')) &&
        text.includes('checkBrowserLaunch({ testArgs: process.argv.slice(2) })'), file);
      continue;
    }
    const index = text.search(/\.(?:launch|launchPersistentContext|launchServer)\s*\(/);
    if (index < 0 || !/playwright/i.test(text)) continue;
    const before = text.slice(0, index);
    if (file.endsWith('.py')) {
      assert.match(before, /^check_browser_launch\(\)/m, file);
    } else if (file.startsWith('.claude/skills/compare-tide-sources/scripts/')) {
      assert.match(before, / = loadPlaywright\(/, file);
      assert.ok(source(dirname(file) + '/lib.mjs').includes("require('./scripts/check_browser_launch.cjs')()"), file);
    } else {
      assert.ok(before.includes("import '" + script('guard_browser_script.cjs') + "'") ||
        (before.includes(script('check_browser_launch.cjs')) && before.includes('checkBrowserLaunch()')), file);
    }
  }
});
