import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const origin = new URL(base).origin;
const locales = (process.env.TEST_LOCALES || 'ko').split(',');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
await context.addInitScript(() => {
  Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
  Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
});
await context.route('**/*', route => {
  const request = route.request();
  const url = new URL(request.url());
  return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) && !/^\/(?:api|cdn-cgi)\//u.test(url.pathname) && request.resourceType() !== 'media'
    ? route.continue() : route.abort();
});
const page = await context.newPage();
const errors = [];
let failures = 0;
page.on('pageerror', error => errors.push(error.message));
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); console.log(`PASS ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}
async function openMenu(route = '/', keyboard = false) {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  await page.bringToFront();
  const toggle = page.locator('#menu-toggle');
  if (keyboard) {
    await page.waitForFunction(() => !document.querySelector('#menu-toggle')?.disabled);
    await toggle.focus();
    await pressKey(page, 'Enter');
  } else await toggle.click();
  await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
}
async function closedMenu() {
  await page.locator('#mobile-navigation').waitFor({ state: 'detached', timeout: 2500 });
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
}
try {
  for (const locale of locales) {
    const home = locale === 'ko' ? '/' : `/${locale}`;
    await check(`${locale}: keyboard exit forward keeps the next main control visible`, async () => {
      await openMenu(home, true);
      const menu = page.locator('#mobile-navigation');
      await menu.locator('input[data-theme-value]:checked').focus();
      await pressKey(page, 'ArrowRight');
      assert.equal(await menu.locator('input[data-theme-value]:checked').evaluate(input => input === document.activeElement), true, 'Theme selection keeps focus inside the disclosure');
      assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
      await pressKey(page, 'Tab');
      await closedMenu();
      await page.waitForFunction(() => {
        const control = document.activeElement;
        if (!control?.closest('main') || control.matches('main') || !control.matches(':focus-visible')) return false;
        const rect = control.getBoundingClientRect();
        const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom;
        return headerBottom !== undefined && rect.top >= headerBottom - 1 && rect.bottom <= innerHeight;
      });
    });
    await check(`${locale}: keyboard exit backwards closes after returning through the toggle`, async () => {
      await openMenu(home, true);
      const menu = page.locator('#mobile-navigation');
      await pressKey(page, 'Tab');
      assert.equal(await menu.locator('a').first().evaluate(link => link === document.activeElement), true);
      await pressKey(page, 'Tab');
      assert.equal(await menu.locator('a').nth(1).evaluate(link => link === document.activeElement), true);
      await pressKey(page, 'Shift+Tab');
      assert.equal(await menu.locator('a').first().evaluate(link => link === document.activeElement), true);
      await pressKey(page, 'Shift+Tab');
      assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
      assert.equal(await page.locator('#menu-toggle').evaluate(toggle => toggle === document.activeElement), true);
      await pressKey(page, 'Shift+Tab');
      await closedMenu();
      assert.equal(await page.locator('.global-search-toggle').evaluate(toggle => toggle === document.activeElement && toggle.matches(':focus-visible')), true);
    });
  }
  await check('Selecting the current Home page closes the menu and moves keyboard focus to the content', async () => {
    await openMenu();
    await page.locator('#mobile-navigation').getByRole('link', { name: '홈', exact: true }).focus();
    await pressKey(page, 'Enter');
    await closedMenu();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content', undefined, { timeout: 2500 });
    assert.equal(new URL(page.url()).pathname, '/');
  });
  await check('The current Guides page also closes its primary mobile navigation link', async () => {
    await openMenu('/guides');
    await page.locator('#mobile-navigation').getByRole('link', { name: '자료·가이드', exact: true }).click();
    await closedMenu();
    assert.equal(new URL(page.url()).pathname, '/guides');
  });
  await check('Crossing the desktop breakpoint closes the menu, preserves visible focus and stays closed on return', async () => {
    await openMenu();
    await page.locator('#mobile-navigation').getByRole('link', { name: '홈', exact: true }).focus();
    await page.setViewportSize({ width: 1191, height: 844 });
    await closedMenu();
    assert.ok(await page.getByRole('navigation', { name: '주요 메뉴', exact: true }).isVisible());
    assert.equal(await page.locator('#menu-toggle').isVisible(), false);
    assert.ok(await page.evaluate(() => document.activeElement?.closest('.desktop-nav') !== null));
    await page.setViewportSize({ width: 390, height: 844 });
    await closedMenu();
    assert.ok(await page.getByRole('button', { name: '메뉴 열기', exact: true }).isVisible());
    await page.waitForFunction(() => document.activeElement?.id === 'menu-toggle', undefined, { timeout: 2500 });
  });
  await check('Escape closes the menu and returns focus to its visible toggle', async () => {
    await openMenu();
    await page.locator('#mobile-navigation').getByRole('link', { name: '홈', exact: true }).focus();
    await pressKey(page, 'Escape');
    await closedMenu();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
  });
  await check('Selecting a different page still closes the menu and focuses the destination content', async () => {
    await openMenu();
    await page.locator('#mobile-navigation').getByRole('link', { name: 'OSEY Academy', exact: true }).focus();
    await pressKey(page, 'Enter');
    await page.waitForURL(`${base}/academy`);
    await closedMenu();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content', undefined, { timeout: 2500 });
  });
  await check('Mobile navigation has no runtime errors', async () => { assert.deepEqual(errors, []); });
} finally {
  await browser.close();
  if (failures) process.exitCode = 1;
}
