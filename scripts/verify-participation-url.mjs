import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const browser = await launchBrowser();
const context = await browser.newContext({ reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(7000);

async function goto(route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }));
}
async function searchPage(query, href) {
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  await page.locator('#global-search-input').fill(query);
  await page.locator(`#global-search-dialog a[href="${href}"]`).click();
  await page.waitForURL(url => url.pathname === href && url.search === '');
}
async function selectedNodes(ids) {
  await page.waitForFunction(expected => {
    const actual = [...document.querySelectorAll('.node-choice input')].map((input, index) => input.checked ? index : -1).filter(index => index >= 0);
    return JSON.stringify(actual) === JSON.stringify(expected);
  }, ids);
}
async function period(days) {
  await page.waitForFunction(expected => document.querySelector('input[name="staking-period"]:checked')?.value === String(expected), days);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

try {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await check(`node URL state follows same-page search and history at ${width}px`, async () => {
      await goto('/nodes?nodes=captain'); await selectedNodes([3]);
      await searchPage('노드', '/nodes'); await selectedNodes([0, 1]);
      await page.goBack(); await selectedNodes([3]);
      await page.goForward(); await selectedNodes([0, 1]);
      await page.getByRole('checkbox', { name: '현자 Sage 비교 선택', exact: true }).focus();
      await pressKey(page, 'Space');
      await selectedNodes([0, 1, 2]);
      assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage');
      await page.goBack(); await selectedNodes([0, 1]);
      await page.goForward(); await selectedNodes([0, 1, 2]);
      await page.reload({ waitUntil: 'networkidle' }); await selectedNodes([0, 1, 2]);
    });
    await check(`staking URL state follows same-page search and history at ${width}px`, async () => {
      await goto('/staking?period=360'); await period(360);
      await searchPage('스테이킹', '/staking'); await period(0);
      await page.goBack(); await period(360);
      await page.goForward(); await period(0);
      await page.locator('input[name="staking-period"][value="540"]').focus();
      await pressKey(page, 'Space'); await period(540);
      assert.equal(new URL(page.url()).searchParams.get('period'), '540');
      await page.goBack(); await period(0);
      await page.goForward(); await period(540);
      await page.reload({ waitUntil: 'networkidle' }); await period(540);
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await context.close();
  await browser.close();
}
