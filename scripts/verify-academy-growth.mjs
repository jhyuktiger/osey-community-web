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
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id']) for (const width of [320, 390, 1440]) {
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
  assert.deepEqual(errors, [], 'No application errors during client route mount/unmount');
  assert.deepEqual(privacyRequests, [], 'QA privacy exclusions prevented usage/presence requests');
  console.log('PASS zero application errors or telemetry requests');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ results, errors, privacyRequests }, null, 2));
}
