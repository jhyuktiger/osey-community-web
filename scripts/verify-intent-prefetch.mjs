import assert from 'node:assert/strict';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';

const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:7580');
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)
  && !base.username && !base.password && base.pathname === '/' && !base.search && !base.hash,
  'TEST_BASE_URL must be a loopback-only HTTP origin');
const origin = base.origin;
const browser = await launchBrowser();
try {
  for (const trigger of ['hover', 'focus']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
        Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
      });
      await context.route('**/*', route => {
        const r = route.request(), u = new URL(r.url());
        if (!['GET', 'HEAD'].includes(r.method()) || /\/api\/(?:usage|presence)|\/cdn-cgi\/rum/.test(u.pathname) || /google-analytics|googletagmanager|cloudflareinsights|youtube/.test(u.hostname)) return route.abort();
        return route.continue();
      });
      const page = await context.newPage();
      const warmed = [];
      page.on('request', r => { if (new URL(r.url()).pathname.startsWith('/about') && r.resourceType() !== 'document') warmed.push(r.url()); });
      await assertDocumentResponse(await navigateDocument(page, origin + '/', { waitUntil: 'domcontentloaded' }), '/');
      await waitForDocumentRequests(page);
      await page.waitForTimeout(1000);
      assert.equal(warmed.length, 0, 'secondary /about stays cold before intent');
      const link = page.locator('.desktop-nav a[href="/about"]');
      assert.equal(await link.getAttribute('href'), '/about');
      await link[trigger]();
      await assert.doesNotReject(() => page.waitForFunction(() => performance.getEntriesByType('resource').some(r => new URL(r.name).pathname.startsWith('/about')), null, { timeout: 8000 }), `${trigger} enables prefetch`);
      await link.click();
      await page.waitForURL(origin + '/about');
      assert.ok(await page.locator('main h1').isVisible());
    } finally { await context.close(); }
  }
  console.log('Secondary header cold-load / hover / focus / navigation contracts passed.');
} finally { await browser.close(); }
