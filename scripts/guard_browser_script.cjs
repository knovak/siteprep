// Import first in standalone browser scripts. Their arguments cannot opt into
// Playwright test discovery, so only test configurations pass testArgs.
require('./check_browser_launch.cjs')();
