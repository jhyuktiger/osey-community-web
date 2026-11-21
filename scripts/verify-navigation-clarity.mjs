import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const origin = new URL(base).origin;
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/navigation-clarity');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
await context.addInitScript(() => {
  Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
  Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
});
await context.route('**/*', route => {
  const request = route.request(), url = new URL(request.url());
  return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) && !/(?:^|\/)api(?:\/|$)|^\/cdn-cgi\//u.test(url.pathname) && request.resourceType() !== 'media'
    ? route.continue() : route.abort('blockedbyclient');
});
const page = await context.newPage();
const errors = [];
const results = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function goto(route) {
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function open(route) {
  await page.setViewportSize({ width: 390, height: 844 });
  await goto(route);
  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
  const menu = page.locator('#mobile-navigation');
  assert.equal(await menu.locator(':scope > a').count(), 5, 'Five direct links accompany the Project summary');
  for (const group of await menu.locator(':scope > details').all()) assert.equal(await group.evaluate(element => element.open), false, 'Project and utilities start folded on every route');
}
async function openUtilities() {
  const utilities = page.locator('#mobile-navigation details[data-mobile-utilities]');
  if (!await utilities.evaluate(element => element.open)) await utilities.locator(':scope > summary').click();
  assert.equal(await utilities.evaluate(element => element.open), true);
}
async function current(href) {
  const menu = page.locator('#mobile-navigation');
  assert.equal(await menu.locator('a[aria-current="page"]').count(), href ? 1 : 0);
  if (href) {
    const active = menu.locator(`a[href="${href}"]`);
    for (const group of await menu.locator(':scope > details').all()) {
      if (await group.locator(`a[href="${href}"]`).count() && !await group.evaluate(element => element.open)) await group.locator(':scope > summary').click();
    }
    assert.equal(await active.getAttribute('aria-current'), 'page');
    assert.equal(await active.isVisible(), true, 'The exact current destination is reachable after native expansion');
    assert.notEqual(await active.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  }
}
async function closed() {
  await page.locator('#mobile-navigation').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
}
try {
  await check('mobile detail and list routes identify exactly their current section', async () => {
    for (const [route, href] of [['/', '/'], ['/academy', '/academy'], ['/academy/04', '/academy'], ['/guides?topic=nodes', '/guides'], ['/guides/node-basics', '/guides'], ['/dashboard', '/dashboard'], ['/support', '/support']]) {
      await open(route);
      await current(href);
    }
    await page.screenshot({ path: path.join(output, 'mobile-support-menu.png') });
  });
  await check('similar path prefixes never mark an unrelated section current', async () => {
    for (const route of ['/academy-other', '/guides-old', '/supporters', '/dashboard-old', '/nodes-old']) {
      await open('/');
      await page.evaluate(route => window.history.pushState(null, '', route), route);
      await closed();
      await page.locator('#menu-toggle').click();
      await current(null);
      await page.setViewportSize({ width: 1191, height: 844 });
      await closed();
      assert.equal(await page.locator('.desktop-nav a[aria-current="page"]').count(), 0);
      assert.equal(await page.locator('.site-header a[href="/dashboard"]').count(), 0);
    }
  });
  await check('mobile labels describe available services and preserve their destinations and DEMO', async () => {
    await open('/dashboard');
    const menu = page.locator('#mobile-navigation');
    assert.equal(await menu.getByRole('link', { name: '도움말·문의', exact: true }).getAttribute('href'), '/support');
    await openUtilities();
    const demo = menu.getByRole('link', { name: '대시보드 미리보기 · DEMO', exact: true });
    assert.equal(await demo.getAttribute('href'), '/dashboard');
    assert.equal(await demo.getAttribute('aria-current'), 'page');
    await page.screenshot({ path: path.join(output, 'mobile-dashboard-menu.png') });
  });
  await check('desktop labels and detail current states remain readable at the navigation breakpoint', async () => {
    for (const width of [1191, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await goto('/academy/04');
      assert.equal(await page.locator('.desktop-nav a[href="/academy"]').getAttribute('aria-current'), 'page');
      assert.equal(await page.locator('.desktop-nav a[aria-current="page"]').count(), 1);
      assert.equal(await page.locator('.desktop-nav').getByRole('link', { name: '도움말·문의', exact: true }).getAttribute('href'), '/support');
      assert.equal(await page.locator('.site-header a[href="/dashboard"]').count(), 0);
      assert.match(await page.locator('.site-footer a[href="/dashboard"]').innerText(), /대시보드 미리보기[\s·]*DEMO/);
      const nav = await page.locator('.desktop-nav').boundingBox();
      const tools = await page.locator('.header-tools').boundingBox();
      assert.ok(nav.x + nav.width <= tools.x + 1, `${width}px desktop menu must not overlap the tools`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no page overflow');
    }
    await page.screenshot({ path: path.join(output, 'desktop-academy-header.png') });
  });
  await check('keyboard same-page different-page and Escape menu closing preserve focus', async () => {
    await open('/guides');
    await page.locator('#mobile-navigation a[href="/guides"]').focus();
    await pressKey(page, 'Enter');
    await closed();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');
    await page.locator('#menu-toggle').click();
    await page.locator('#mobile-navigation a[href="/support"]').focus();
    await pressKey(page, 'Enter');
    await page.waitForURL(url => url.pathname === '/support');
    await closed();
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');
    await page.locator('#menu-toggle').click();
    await page.locator('#mobile-navigation a[href="/support"]').focus();
    await pressKey(page, 'Escape');
    await closed();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'menu-toggle');
  });
  await check('detail section focus survives desktop breakpoint changes and returns to visible controls', async () => {
    await open('/academy/04');
    await page.locator('#mobile-navigation a[href="/academy"]').focus();
    await page.setViewportSize({ width: 1191, height: 844 });
    await closed();
    await page.waitForFunction(() => document.activeElement?.getAttribute('href') === '/academy');
    assert.ok(await page.evaluate(() => document.activeElement?.closest('.desktop-nav') !== null));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => document.activeElement?.id === 'menu-toggle');
  });
  await check('renamed support search result retains the former community and support search aliases', async () => {
    await goto('/');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    for (const query of ['도움말', '자료', '커뮤니티', '지원']) {
      await page.locator('#global-search-input').fill(query);
      const destination = page.locator('#global-search-results a[href="/support"]');
      assert.equal(await destination.count(), 1, query);
      assert.equal(await destination.locator('strong').innerText(), '도움말·문의');
    }
    await pressKey(page, 'Escape');
    await goto(`/search?q=${encodeURIComponent('커뮤니티')}`);
    assert.ok(await page.locator('main a[href="/support"]').getByText('도움말·문의', { exact: true }).isVisible());
  });
  await check('mobile current state supports dark mode keyboard focus and accessible navigation', async () => {
    await open('/academy/04');
    await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await current('/academy');
    // The click that opened the menu leaves the browser in pointer modality.
    // Tab through the actual menu to check the keyboard-only focus-visible ring.
    await page.locator('#menu-toggle').focus();
    await pressKey(page, 'Tab');
    assert.equal(await page.locator('#mobile-navigation details[data-project-navigation="mobile"] > summary').evaluate(element => element === document.activeElement), true);
    await pressKey(page, 'Tab');
    const focused = page.locator('#mobile-navigation a[href="/academy"]');
    assert.equal(await focused.evaluate(el => document.activeElement === el && el.matches(':focus-visible')), true);
    assert.equal(await focused.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
    assert.ok(await focused.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth) >= 3));
    const audit = await new AxeBuilder({ page }).include('.site-header').analyze();
    assert.deepEqual(audit.violations.map(item => ({ id: item.id, impact: item.impact })), []);
    await page.screenshot({ path: path.join(output, 'mobile-academy-menu-dark.png') });
  });
  await check('navigation produces no runtime errors', async () => { assert.deepEqual(errors, []); });
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2));
  await browser.close();
}
