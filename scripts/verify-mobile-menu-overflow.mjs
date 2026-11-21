import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';
import { protectThemeFixture, assertLocalThemeFixture } from './theme-qa-safety.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7603').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/mobile-menu-overflow');
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || allLocales.join(',')).split(',');
assert.ok(locales.length && locales.every(locale => allLocales.includes(locale)), 'Supported TEST_LOCALES required');
const sizes = [[320, 568], [568, 320], [768, 320], [1024, 320], [390, 900]];
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

try {
  for (const locale of locales) for (const [width, height] of sizes) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
    context.setDefaultTimeout(5000);
    await protectThemeFixture(context);
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      return url.origin !== origin || /\/api(?:\/|$)/i.test(url.pathname) || !['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media' ? route.abort() : route.fallback();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack));
    let collapsed, before, after;
    const measure = () => page.evaluate(() => {
      const nav = document.getElementById('mobile-navigation');
      return {
        bodyY: scrollY, viewport: innerHeight,
        header: document.querySelector('.header-inner').getBoundingClientRect().toJSON(),
        nav: nav.getBoundingClientRect().toJSON(),
        scrollTop: nav.scrollTop, scrollHeight: nav.scrollHeight, clientHeight: nav.clientHeight,
      };
    });
    try {
      const route = locale === 'ko' ? '/' : `/${locale}`;
      await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
      await page.locator('#menu-toggle').click();
      const nav = page.locator('#mobile-navigation');
      await nav.waitFor({ state: 'visible' });
      collapsed = await measure();
      const project = nav.locator('details[data-project-navigation="mobile"]');
      const utilities = nav.locator('details[data-mobile-utilities]');
      for (const group of [project, utilities]) assert.equal(await group.evaluate(element => element.open), false, 'Both groups begin folded');
      if (width === 390 && height === 900) assert.ok(collapsed.scrollHeight <= collapsed.clientHeight + 1, 'The default portrait menu retains its natural height');
      await project.locator(':scope > summary').click();
      await utilities.locator(':scope > summary').click();
      for (const group of [project, utilities]) assert.equal(await group.evaluate(element => element.open), true, 'Native summaries expose all retained destinations');
      before = await measure();
      if (before.nav.bottom > height + 1 || before.scrollHeight > before.clientHeight + 1) {
        await page.mouse.move(before.nav.x + before.nav.width / 2, Math.min(before.nav.y + 50, height - 10));
        await page.mouse.wheel(0, 2000);
        await page.waitForTimeout(300);
      }
      after = await measure();
      assert.equal(after.bodyY, before.bodyY, 'Wheel scrolling inside the menu does not move the background document');
      assert.ok(after.nav.bottom <= height + 1, 'The menu fits below the actual header row');
      if (before.scrollHeight > before.clientHeight + 1) assert.ok(after.scrollTop > 0, 'The overflowing menu itself scrolls');
      const target = width <= 760 ? nav.locator('[data-theme-picker="menu"] label').last() : nav.locator('a').last();
      const box = await target.boundingBox();
      assert.ok(box && box.y >= before.header.bottom - 1 && box.y + box.height <= height + 1, 'The final menu control is within the viewport after scrolling');
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      assert.equal(await target.evaluate((element, point) => element.contains(document.elementFromPoint(point.x, point.y)), point), true, 'The final control receives the pointer');
      if (width <= 760) {
        await page.mouse.click(point.x, point.y);
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark', 'The reachable theme control remains functional');
      }
      const keyboardTarget = width <= 760 ? target.locator('input') : target;
      await keyboardTarget.focus();
      assert.equal(await keyboardTarget.evaluate(element => element === document.activeElement), true);
      await pressKey(page, 'Escape');
      assert.equal(await utilities.evaluate(element => element.open), false, 'Escape first folds the focused utility group');
      assert.equal(await utilities.locator(':scope > summary').evaluate(element => element === document.activeElement), true);
      assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
      await pressKey(page, 'Escape');
      await nav.waitFor({ state: 'detached' });
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
      results.push({ locale, width, height, status: 'PASS', collapsed, before, after });
      console.log(`PASS ${locale} ${width}×${height}: menu scroll, final control and Escape`);
    } catch (error) {
      results.push({ locale, width, height, status: 'FAIL', error: error.stack, collapsed, before, after });
      await page.screenshot({ path: path.join(output, `${locale}-${width}-${height}-FAIL.png`) });
      console.error(`FAIL ${locale} ${width}×${height}: ${error.message}`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors }, null, 2) + '\n');
}
if (results.some(result => result.status === 'FAIL') || errors.length) process.exitCode = 1;
