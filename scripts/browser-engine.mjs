import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';

export async function pressKey(page, key) {
  // macOS WebKit uses Option+Tab for sequential access to links and buttons.
  const includeLinks = process.platform === 'darwin' && page.context().browser()?.browserType().name() === 'webkit';
  const sequence = includeLinks && (key === 'Tab' || key === 'Shift+Tab') ? `Alt+${key}` : key;
  await page.keyboard.press(sequence);
}

export async function scrollHorizontally(page, region) {
  await region.focus();
  assert.equal(await region.evaluate(element => document.activeElement === element), true, 'Scroll region retains keyboard focus');
  if (process.platform === 'darwin' && page.context().browser()?.browserType().name() === 'webkit') {
    // This MiniBrowser port does not implement native ArrowRight overflow scrolling.
    await region.hover();
    await page.mouse.wheel(160, 0);
  } else await pressKey(page, 'ArrowRight');
}

export async function navigateDocument(page, url, options) {
  // Finish resize-driven prefetches before replacing their whole document.
  if (page.url() !== 'about:blank') {
    // Disabled page JavaScript cannot run frame callbacks; it has no client prefetch.
    if (await page.evaluate(() => typeof window.next === 'object')) {
      await page.waitForFunction(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))), null, { timeout: 5000 });
    }
    await page.waitForLoadState('networkidle');
  }
  return page.goto(url, options);
}

export async function assertDocumentResponse(response, route = 'document') {
  assert.ok(response, `${route}: expected a document response`);
  const status = response.status();
  assert.ok(status === 200 || status === 304, `${route}: unexpected HTTP ${status}`);
  if (status === 304) {
    const headers = await response.request().allHeaders();
    assert.ok(headers['if-none-match'] || headers['if-modified-since'], `${route}: 304 requires a conditional cache request`);
  }
}

export async function launchBrowser() {
  const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
  if (engine !== 'chromium' && engine !== 'webkit') throw new Error(`Unsupported TEST_BROWSER_ENGINE: ${engine}`);
  const browser = await (engine === 'webkit'
    ? webkit.launch({ headless: true })
    : chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true }));
  console.log(`Browser: ${browser.browserType().name()} ${browser.version()}`);
  return browser;
}
