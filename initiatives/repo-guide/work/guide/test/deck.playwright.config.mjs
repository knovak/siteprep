import checkBrowserLaunch from '../../../../../scripts/check_browser_launch.cjs';
import {defineConfig} from '@playwright/test';
checkBrowserLaunch({ testArgs: process.argv.slice(2) });

export default defineConfig({
  testDir: '.',
  testMatch: 'deck.spec.mjs',
  fullyParallel: false,
  workers: 1,
  reporter: [['line']],
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: {width: 1440, height: 900},
  },
});
