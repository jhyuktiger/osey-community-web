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
  for (const selector of ['details[data-project-navigation="mobile"]', 'details[data-mobile-utilities]']) {
    const group = page.locator(`#mobile-navigation ${selector}`);
    assert.equal(await group.count(), 1);
    assert.equal(await group.evaluate(element => element.open), false, 'Secondary groups start collapsed even on their current route');
  }
}
async function openUtilities() {
  const group = page.locator('#mobile-navigation details[data-mobile-utilities]');
  if (!await group.evaluate(element => element.open)) await group.locator(':scope > summary').click();
  assert.equal(await group.evaluate(element => element.open), true);
}
async function closedMenu() {
  await page.locator('#mobile-navigation').waitFor({ state: 'detached', timeout: 2500 });
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
}
try {
  for (const locale of locales) {
    const home = locale === 'ko' ? '/' : `/${locale}`;
    await check(`${locale}: clicking outside dismisses the mobile menu and keeps page focus`, async () => {
      await openMenu(home, true);
      await page.setViewportSize({ width: 390, height: 1000 });
      await page.locator('#mobile-navigation').getByRole('link').first().focus();
      const point = await page.locator('.site-header').evaluate(header => ({
        x: 16, y: Math.ceil(header.getBoundingClientRect().bottom) + 4,
      }));
      assert.ok(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('main'), point), 'Click targets the visible page outside the mobile menu');
      await page.mouse.click(point.x, point.y);
      await closedMenu();
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
      assert.equal(new URL(page.url()).pathname, home);
    });
    await check(`${locale}: keyboard exit forward keeps the next main control visible`, async () => {
      await openMenu(home, true);
      const menu = page.locator('#mobile-navigation');
      await openUtilities();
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
      const projectSummary = menu.locator('details[data-project-navigation="mobile"] > summary');
      await pressKey(page, 'Tab');
      assert.equal(await projectSummary.evaluate(element => element === document.activeElement), true, 'The collapsed Project summary is the first native tab stop');
      await pressKey(page, 'Tab');
      assert.equal(await menu.locator(':scope > a').first().evaluate(link => link === document.activeElement), true, 'Closed Project children are skipped before Academy');
      await pressKey(page, 'Shift+Tab');
      assert.equal(await projectSummary.evaluate(element => element === document.activeElement), true);
      await pressKey(page, 'Shift+Tab');
      assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
      assert.equal(await page.locator('#menu-toggle').evaluate(toggle => toggle === document.activeElement), true);
      await pressKey(page, 'Shift+Tab');
      await closedMenu();
      assert.equal(await page.locator('.global-search-toggle').evaluate(toggle => toggle === document.activeElement && toggle.matches(':focus-visible')), true);
    });
  }
  await check('Clicking non-focusable content outside the menu restores focus to the toggle', async () => {
    await openMenu('/', true);
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.locator('#mobile-navigation').getByRole('link').first().focus();
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    const point = { x: 16, y: 985 };
    assert.ok(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('footer'), point), 'Click targets the visible footer');
    await page.mouse.click(point.x, point.y);
    await closedMenu();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
  });
  await check('Clicking a page jump outside the mobile menu still runs its action and closes the menu', async () => {
    await openMenu('/nodes');
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.locator('#mobile-navigation').getByRole('link').first().focus();
    const jump = page.locator('.node-comparison-jump');
    await jump.evaluate(link => {
      const headerBottom = document.querySelector('.site-header').getBoundingClientRect().bottom;
      window.scrollTo({ top: window.scrollY + link.getBoundingClientRect().top - headerBottom - 24, behavior: 'instant' });
    });
    await jump.click();
    await page.waitForFunction(() => document.activeElement?.id === 'node-comparison-title');
    await closedMenu();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'node-comparison-title');
  });
  await check('Selecting the current Home page closes the menu and moves keyboard focus to the content', async () => {
    await openMenu();
    await openUtilities();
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
    for (const [route, label, desktopTarget, mobileTarget] of [
      ['/', '홈', '.brand[aria-current="page"]', '.brand[aria-current="page"]'],
      ['/guides', '자료·가이드', '.desktop-nav a[href="/guides"][aria-current="page"]', '#menu-toggle'],
    ]) {
      await openMenu(route);
      if (route === '/') await openUtilities();
      await page.locator('#mobile-navigation').getByRole('link', { name: label, exact: true }).focus();
      await page.setViewportSize({ width: 1191, height: 844 });
      await closedMenu();
      assert.ok(await page.getByRole('navigation', { name: '주요 메뉴', exact: true }).isVisible());
      assert.equal(await page.locator('#menu-toggle').isVisible(), false);
      await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, desktopTarget);
      assert.ok(await page.locator(desktopTarget).isVisible(), `${route}: the focused desktop destination is visible`);
      await page.setViewportSize({ width: 390, height: 844 });
      await closedMenu();
      assert.ok(await page.getByRole('button', { name: '메뉴 열기', exact: true }).isVisible());
      await page.waitForFunction(selector => document.querySelector(selector) === document.activeElement, mobileTarget);
      assert.ok(await page.locator(mobileTarget).isVisible(), `${route}: mobile focus stays on a visible control`);
    }
  });
  await check('Escape closes the open utility group before the menu and restores each opener', async () => {
    await openMenu();
    await openUtilities();
    await page.locator('#mobile-navigation').getByRole('link', { name: '홈', exact: true }).focus();
    await pressKey(page, 'Escape');
    const utilities = page.locator('#mobile-navigation details[data-mobile-utilities]');
    assert.equal(await utilities.evaluate(element => element.open), false);
    assert.equal(await utilities.locator(':scope > summary').evaluate(element => element === document.activeElement), true);
    assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
    await pressKey(page, 'Escape');
    await closedMenu();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
  });
  await check('Stacked Escape closes the inquiry prompt before the mobile menu and restores each opener', async () => {
    const route = '/support#inquiry';
    const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
    await assertDocumentResponse(response, route);
    const message = page.locator('#inquiry-template');
    await page.locator('#inquiry-topic:not(:disabled)').waitFor();
    const draft = 'Draft for the stacked Escape test';
    await message.fill(draft);

    const toggle = page.locator('#menu-toggle');
    await toggle.click();
    const menu = page.locator('#mobile-navigation');
    const academyLink = menu.getByRole('link', { name: 'OSEY Academy', exact: true });
    await academyLink.focus();
    await pressKey(page, 'Enter');
    const prompt = page.locator('#inquiry-leave-dialog');
    await prompt.waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-keep-writing');

    await pressKey(page, 'Escape');
    await prompt.waitFor({ state: 'hidden' });
    assert.equal(await menu.isVisible(), true, 'One Escape dismisses only the inquiry prompt');
    assert.equal(await academyLink.evaluate(link => link === document.activeElement), true, 'Focus returns to the link that opened the prompt');
    assert.equal(await message.inputValue(), draft);
    assert.equal(page.url(), `${base}${route}`);

    await pressKey(page, 'Escape');
    await closedMenu();
    assert.equal(await toggle.evaluate(button => button === document.activeElement), true, 'The next Escape restores focus to the menu toggle');
    assert.equal(await message.inputValue(), draft);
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
