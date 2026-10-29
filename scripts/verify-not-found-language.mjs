import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';
import { protectThemeFixture, assertLocalThemeFixture } from './theme-qa-safety.mjs';

// The server must serve the real static 404.html with HTTP404 for unknown URLs.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7608').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/not-found-language');
const homes = [['ko', '/'], ['en', '/en'], ['zh-CN', '/zh-CN'], ['ja', '/ja'], ['es', '/es'], ['id', '/id'], ['vi', '/vi']];
const results = [], errors = [], blocked = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

try {
  for (const javaScriptEnabled of [false, true]) for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, javaScriptEnabled, reducedMotion: 'reduce', serviceWorkers: 'block' });
    context.setDefaultTimeout(5000);
    await protectThemeFixture(context);
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin && !/\/api(?:\/|$)/i.test(url.pathname) && ['GET', 'HEAD'].includes(request.method()) && request.resourceType() !== 'media') return route.fallback();
      blocked.push({ url: request.url(), method: request.method() });
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack));
    try {
      for (const [locale, home] of homes) {
        const source = '/missing-page?context=missing#unknown';
        const response = await navigateDocument(page, base + source, { waitUntil: 'networkidle' });
        assert.equal(response.status(), 404, 'Unknown documents use the real static 404 fallback');
        if (javaScriptEnabled) await page.waitForFunction(() => !document.querySelector('[data-theme-toggle="header"]')?.disabled);
        assert.equal(await page.locator('[data-not-found-page]').count(), 1);
        const links = await page.locator('a[hreflang]').evaluateAll(elements => elements.map(element => ({ locale: element.hreflang, href: element.getAttribute('href') })));
        for (const [language, target] of homes) {
          const choices = links.filter(link => link.locale === language);
          assert.ok(choices.length > 0 && choices.every(link => link.href === target), `${language} language links recover to a working home`);
        }
        await page.locator('header [data-language-switcher] > summary').click();
        const region = javaScriptEnabled && width <= 760 ? 'dialog[data-language-dialog][open]' : 'header [data-language-switcher][open]';
        await page.locator(region).waitFor({ state: 'visible' });
        await page.locator(`${region} a[hreflang="${locale}"]`).focus();
        await pressKey(page, 'Enter');
        await page.waitForURL(base + home);
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        assert.equal(await page.locator('[data-not-found-page]').count(), 0, 'The destination leaves the error page');
        assert.equal(await page.locator('.home-hero').count(), 1, 'A real locale home renders after recovery');
        results.push({ javaScriptEnabled, width, locale, home, status: 'PASS' });
        console.log(`PASS 404 recovery JS=${javaScriptEnabled} ${width}px ${locale}`);
      }
    } catch (error) {
      results.push({ javaScriptEnabled, width, status: 'FAIL', error: error.stack });
      console.error(`FAIL 404 recovery JS=${javaScriptEnabled} ${width}px: ${error.message}`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors, blocked }, null, 2) + '\n');
}
if (results.some(result => result.status === 'FAIL') || errors.length) process.exitCode = 1;
