import assert from 'node:assert/strict';
import test from 'node:test';
import checkBrowserLaunch from '../scripts/check_browser_launch.cjs';

const mac = { platform: 'darwin', env: { CODEX_SHELL: '1' } };
const blocked = /Browser launch stopped/;

test('Mac Codex shells stop before screenshots and test workers, even with CI set', () => {
  const markers = [mac.env, { CODEX_THREAD_ID: 't' }, { CODEX_SESSION_ID: 's' }, { CODEX_SANDBOX: 'seatbelt' }];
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
