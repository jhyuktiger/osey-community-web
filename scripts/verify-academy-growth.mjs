import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { launchBrowser, pressKey } from './browser-engine.mjs';

// Local static output only. All telemetry and external transport are blocked;
// this is navigation/layout QA, not a claim about live YouTube playback.
const root = path.resolve('out');
const output = path.resolve('test-results/academy-growth');
await fs.mkdir(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/x-component', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let file = path.resolve(root, '.' + pathname);
    assert.ok(file === root || file.startsWith(root + path.sep));
    if (file === root) file = path.join(root, 'index.html');
    else if (!path.extname(file)) file += '.html';
    const body = await fs.readFile(file);
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    response.end(body);
  } catch { response.writeHead(404); response.end('Not found'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
const errors = [], privacyRequests = [], results = [];
try {
  browser = await launchBrowser();
  for (const locale of (process.env.TEST_CASE === 'delayed-sdk' ? [] : ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'])) for (const width of [320, 390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
        Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
      });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (/\/api\/(?:usage|presence)(?:\/|$)/.test(url.pathname)) { privacyRequests.push(url.href); await route.abort(); }
        else if (url.origin !== base || url.pathname.startsWith('/cdn-cgi/rum')) await route.abort();
        else await route.continue();
      });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      page.setDefaultTimeout(8000);
      const prefix = locale === 'ko' ? '' : '/' + locale;
      for (const guide of ['project-overview', 'botchain-carypact']) {
        await page.goto(`${base}${prefix}/guides/${guide}`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const link = page.locator('[data-guide-intro-video] a');
        assert.equal(await link.getAttribute('href'), `${prefix}/academy/01#video-01`);
        const label = await link.innerText();
        assert.ok(label.includes('EP.01'));
        if (locale !== 'ko') assert.doesNotMatch(label, /[가-힣]/);
        const box = await link.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44, 'Introduction link has a usable touch target');
        await link.focus();
        assert.equal(await link.evaluate(element => element === document.activeElement), true);
        await pressKey(page, 'Enter');
        await page.waitForURL(`${base}${prefix}/academy/01#video-01`);
        await page.locator('#video-01 iframe').waitFor();
        assert.equal(await page.locator('#video-01 iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const next = page.locator('[data-video-navigation="01"] a');
        assert.equal(await next.getAttribute('href'), `${prefix}/academy/05#video-02`);
        await next.focus();
        await pressKey(page, 'Enter');
        await page.waitForURL(`${base}${prefix}/academy/05#video-02`);
        await page.locator('#video-02 iframe').waitFor();
        if (locale === 'ko' && guide === 'project-overview' && width === 390) await page.screenshot({ path: path.join(output, 'next-video-mobile.png') });
      }
      await page.goto(`${base}${prefix}/academy`, { waitUntil: 'networkidle' });
      assert.deepEqual(await page.locator('[data-published-videos] [data-video-key]').evaluateAll(items => items.map(item => item.getAttribute('data-video-key'))), ['01', '05', '03', '04', '06', '06-1']);
      const name = `${locale}/${width}: two guide entries, keyboard video continuation, six-video order and no overflow`;
      results.push({ name, status: 'PASS' });
      console.log('PASS ' + name);
    } finally { await context.close(); }
  }
  // Exercise the actual React iframe wrapper and lifecycle helper. The iframe
  // document is an interactive stand-in for YouTube and only the remote SDK is
  // doubled. A late iframe navigation would reset its observable playing state.
  const playbackContext = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
  let releaseSdk;
  let apiRequested;
  const requested = new Promise(resolve => { apiRequested = resolve; });
  const usageEvents = [];
  const embedRequests = [];
  try {
    await playbackContext.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin === base && url.pathname === '/api/usage') {
        usageEvents.push(JSON.parse(route.request().postData()));
        await route.fulfill({ status: 204 });
      } else if (url.origin === base && url.pathname === '/api/presence') await route.fulfill({ status: 204 });
      else if (url.href === 'https://www.youtube.com/iframe_api') {
        apiRequested();
        await new Promise(resolve => { releaseSdk = resolve; });
        await route.fulfill({ contentType: 'application/javascript', body: `
          window.sdkCallbacks = [];
          window.YT = { Player: class {
            constructor(iframe, options) { this.iframe = iframe; window.sdkCallbacks.push(options.events.onStateChange); }
            destroy() { this.iframe.remove(); }
          } };
          window.onYouTubeIframeAPIReady();
        ` });
      } else if (url.hostname === 'www.youtube-nocookie.com') {
        embedRequests.push(url.href);
        await route.fulfill({ contentType: 'text/html', body: '<!doctype html><button onclick="document.body.dataset.playing=\'true\'; document.querySelector(\'output\').textContent=\'37\'">Play video</button><output>0</output>' });
      } else if (url.origin !== base || url.pathname.startsWith('/cdn-cgi/rum')) await route.abort();
      else await route.continue();
    });
    const playback = await playbackContext.newPage();
    playback.on('pageerror', error => errors.push(error.message));
    await playback.goto(`${base}/academy/01`, { waitUntil: 'domcontentloaded' });
    await Promise.race([requested, new Promise((_, reject) => setTimeout(() => reject(new Error('SDK was not requested')), 8000))]);
    const iframe = playback.locator('#video-01 iframe');
    await iframe.waitFor({ state: 'visible' });
    await playback.frameLocator('#video-01 iframe').getByRole('button', { name: 'Play video' }).click();
    const sourceAtPlay = await iframe.getAttribute('src');
    const requestsAtPlay = embedRequests.length;
    releaseSdk();
    await playback.waitForFunction(() => window.sdkCallbacks?.length === 1);
    await playback.waitForTimeout(100);
    assert.equal(await iframe.getAttribute('src'), sourceAtPlay, 'Delayed SDK must never navigate an interactive playback iframe');
    assert.equal(embedRequests.length, requestsAtPlay, 'SDK arrival never reloads a video already being watched');
    assert.equal(await playback.frameLocator('#video-01 iframe').locator('body').getAttribute('data-playing'), 'true');
    assert.equal(await playback.frameLocator('#video-01 iframe').locator('output').innerText(), '37');
    const configured = new URL(sourceAtPlay);
    assert.equal(configured.searchParams.get('enablejsapi'), '1');
    assert.equal(configured.searchParams.get('origin'), base, 'The actual origin is configured before the player can be used');
    await playback.evaluate(() => { window.sdkCallbacks[0]({ data: 1 }); window.sdkCallbacks[0]({ data: 0 }); });
    await playback.waitForTimeout(100);
    assert.deepEqual(usageEvents.filter(event => event.event.startsWith('video_')), [
      { event: 'video_start', target: 'lgdE_U85d4I', locale: 'ko' },
      { event: 'video_complete', target: 'lgdE_U85d4I', locale: 'ko' },
    ]);
    results.push({ name: 'delayed SDK preserves an interactive iframe and playback position', status: 'PASS' });
    console.log('PASS delayed SDK preserves an interactive iframe and playback position');
  } finally { releaseSdk?.(); await playbackContext.close(); }
  for (const javaScriptEnabled of [false, true]) {
    const fallbackContext = await browser.newContext({ javaScriptEnabled, viewport: { width: 390, height: 900 } });
    try {
      await fallbackContext.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === base && /\/api\/(?:usage|presence)/.test(url.pathname)) await route.fulfill({ status: 204 });
        else if (url.hostname === 'www.youtube-nocookie.com') await route.fulfill({ contentType: 'text/html', body: '<!doctype html><button>Play video</button>' });
        else if (url.origin !== base || url.pathname.startsWith('/cdn-cgi/rum')) await route.abort();
        else await route.continue();
      });
      const fallback = await fallbackContext.newPage();
      fallback.on('pageerror', error => errors.push(error.message));
      await fallback.goto(`${base}/academy/01`, { waitUntil: 'networkidle' });
      const frame = fallback.locator('#video-01 iframe');
      await frame.waitFor({ state: 'visible' });
      assert.equal(await frame.count(), 1, 'Only one fallback player, including after client rendering');
      const frameBounds = await frame.boundingBox();
      const containerBounds = await fallback.locator('#video-01 [data-video-frame]').boundingBox();
      assert.ok(Math.abs(frameBounds.width - containerBounds.width) <= 2 && Math.abs(frameBounds.height - containerBounds.height) <= 2, 'Fallback iframe fills the original player dimensions');
      const src = new URL(await frame.getAttribute('src'));
      assert.equal(src.pathname, '/embed/lgdE_U85d4I');
      assert.equal(src.searchParams.get('origin'), javaScriptEnabled ? base : null);
      assert.equal(await fallback.locator('#video-01 a[href="https://www.youtube.com/watch?v=lgdE_U85d4I"]').count(), 1);
      assert.equal(await fallback.frameLocator('#video-01 iframe').getByRole('button', { name: 'Play video' }).isVisible(), true);
      const name = javaScriptEnabled ? 'blocked SDK keeps the configured iframe and external link' : 'no JavaScript keeps one basic noscript iframe and external link';
      results.push({ name, status: 'PASS' });
      console.log('PASS ' + name);
    } finally { await fallbackContext.close(); }
  }
  assert.deepEqual(errors, [], 'No application errors during client route mount/unmount');
  assert.deepEqual(privacyRequests, [], 'QA privacy exclusions prevented usage/presence requests');
  console.log('PASS zero application errors or unexpected opt-out telemetry requests');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ results, errors, privacyRequests }, null, 2));
}
