import { chromium, webkit } from 'playwright';
import assert from 'node:assert/strict';

const requestTrackers = new WeakMap();
const quietIntervalMs = 500;
const settleTimeoutMs = 5000;

function trackRequests(page) {
  let tracker = requestTrackers.get(page);
  if (tracker) return tracker;
  tracker = { pending: new Set(), lastActivity: Date.now(), listeners: new Set(), closed: page.isClosed() };
  const changed = () => {
    tracker.lastActivity = Date.now();
    for (const notify of [...tracker.listeners]) notify();
  };
  const started = request => { tracker.pending.add(request); changed(); };
  const finished = request => { tracker.pending.delete(request); changed(); };
  const closed = () => {
    tracker.closed = true;
    page.off('request', started);
    page.off('requestfinished', finished);
    page.off('requestfailed', finished);
    tracker.pending.clear();
    changed();
    requestTrackers.delete(page);
  };
  page.on('request', started);
  page.on('requestfinished', finished);
  page.on('requestfailed', finished);
  page.once('close', closed);
  requestTrackers.set(page, tracker);
  return tracker;
}

function waitForCurrentRequests(tracker) {
  // A previously fired load-state event does not observe new resize prefetches.
  // Start a fresh quiet interval, and reset it on every live request event.
  const observedAt = Date.now();
  return new Promise((resolve, reject) => {
    let quiet;
    const cleanup = () => { clearTimeout(quiet); clearTimeout(deadline); tracker.listeners.delete(check); };
    const check = () => {
      clearTimeout(quiet);
      if (tracker.closed) { cleanup(); reject(new Error('Page closed while waiting for current browser requests.')); return; }
      if (tracker.pending.size) return;
      const remaining = quietIntervalMs - (Date.now() - Math.max(observedAt, tracker.lastActivity));
      if (remaining <= 0) { cleanup(); resolve(); }
      else quiet = setTimeout(check, remaining);
    };
    const deadline = setTimeout(() => {
      const pending = [...tracker.pending].map(request => request.url());
      cleanup();
      reject(new Error(`Browser requests did not settle within ${settleTimeoutMs}ms and ${quietIntervalMs}ms quiet. Pending: ${pending.length ? pending.join(', ') : 'none; request activity continued'}`));
    }, settleTimeoutMs);
    tracker.listeners.add(check);
    check();
  });
}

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

export async function waitForDocumentRequests(page) {
  // Install before the first fixture load, retaining request lifetimes across it.
  const tracker = trackRequests(page);
  // Finish resize-driven prefetches before replacing their whole document.
  if (page.url() !== 'about:blank') {
    // Disabled page JavaScript cannot run frame callbacks; it has no client prefetch.
    if (await page.evaluate(() => typeof window.next === 'object')) {
      await page.waitForFunction(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))), null, { timeout: 5000 });
    }
    await waitForCurrentRequests(tracker);
  }
}

export async function navigateDocument(page, url, options) {
  await waitForDocumentRequests(page);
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
