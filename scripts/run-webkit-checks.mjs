process.env.TEST_BROWSER_ENGINE = 'webkit';
process.env.TEST_SCREENSHOT_DIR ||= 'test-results/webkit-review';
await import('./run-browser-checks.mjs');
