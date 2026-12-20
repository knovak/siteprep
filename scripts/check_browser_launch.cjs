// A launch probe can itself trigger a macOS crash dialog. Decide before
// Playwright starts a browser, including when CI=1 is set in a local shell.
function checkBrowserLaunch({ platform = process.platform, env = process.env, testArgs = [] } = {}) {
  if (platform !== 'darwin') return;
  const inCodex = env.CODEX_SHELL === '1' || env.CODEX_THREAD_ID ||
    env.CODEX_SESSION_ID || env.CODEX_SANDBOX === 'seatbelt' ||
    env.CODEX_APP_TOOLS_PIPE_PATH || env.CODEX_TOOL_CALL_ID;
  if (!inCodex) return;

  // Require --list first so it cannot be the value of another option.
  // UI and watch modes take precedence over test discovery.
  if (testArgs[0] === 'test' && testArgs[1] === '--list' &&
      !testArgs.some(arg => arg.startsWith('--ui')) && !env.PWTEST_WATCH) {
    env.PLAYWRIGHT_HTML_OPEN = 'never';
    return;
  }

  throw new Error(
    'Browser launch stopped before startup in Codex on macOS. ' +
    'Use the managed browser for screenshots and GitHub Actions for Playwright tests. ' +
    'Do not retry with other browsers or launch scripts.'
  );
}

module.exports = checkBrowserLaunch;

// The screenshot CLI does not load playwright.config.js.
if (require.main === module) {
  try {
    checkBrowserLaunch();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
