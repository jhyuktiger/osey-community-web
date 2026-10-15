import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
let failures = 0;
page.on('pageerror', error => errors.push(error.message));
async function check(name, run) {
  try { await run(); console.log(`PASS ${name}`); }
  catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`); }
}
async function openMenu(route = '/') {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  await page.bringToFront();
  await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
  await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
}
async function closedMenu() {
  await page.locator('#mobile-navigation').waitFor({ state: 'detached', timeout: 2500 });
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
}
try {
  await check('Selecting the current Home page closes the menu and moves keyboard focus to the content', async () => {
    await openMenu();
    await page.locator('#mobile-navigation').getByRole('link', { name: '홈', exact: true }).focus();
    await pressKey(page, 'Enter');
    await closedMenu();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content', undefined, { timeout: 2500 });
    assert.equal(new URL(page.url()).pathname, '/');
  });
  await check('The current Guides page also closes its additional mobile navigation link', async () => {
    await openMenu('/guides');
    await page.locator('#mobile-navigation').getByRole('link', { name: '전체 가이드', exact: true }).click();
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
