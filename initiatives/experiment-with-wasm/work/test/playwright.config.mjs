import checkBrowserLaunch from '../../../../scripts/check_browser_launch.cjs';
import {defineConfig, devices} from '@playwright/test';
checkBrowserLaunch({ testArgs: process.argv.slice(2) });
const browserName = process.env.WASM_BROWSER || 'chromium';
const deviceName = process.env.WASM_DEVICE;
const browserUse = deviceName ? {...devices[deviceName], browserName} : {browserName};
if (deviceName && !devices[deviceName]) throw new Error(`Unknown Playwright device: ${deviceName}`);
export default defineConfig({testDir: '.', testMatch: '*.spec.mjs', timeout: 30000, fullyParallel: true, reporter: 'list', use: {headless: true, viewport: {width: 1440, height: 1000}}, projects: [{name: deviceName || browserName, use: browserUse}]});
