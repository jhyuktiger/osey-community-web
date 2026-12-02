import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3112';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/nine-quality/guide-preview');
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
async function fixture(width = 390, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, javaScriptEnabled, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(7000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}
async function visit(page, route, enhanced = true) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
  if (enhanced) await page.waitForFunction(() => !document.querySelector('[data-guide-search-results-action]')?.disabled);
}
async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', error: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
try {
  for (const width of [1440, 390]) await check(`preview, expanded row return and query state at ${width}px`, async () => {
    const { context, page } = await fixture(width);
    try {
      await visit(page, '/guides');
      assert.equal(await page.locator('.library-guide').count(), 20, 'all published guides remain in the document');
      assert.equal(await page.locator('.library-guide:visible').count(), 6);
      const compactHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.locator('[data-guide-more] > summary').click();
      await page.waitForFunction(() => new URLSearchParams(location.search).get('expanded') === '1');
      assert.equal(await page.locator('.library-guide:visible').count(), 20);
      const expandedHeight = await page.evaluate(() => document.documentElement.scrollHeight);
      assert.ok(expandedHeight > compactHeight + 1500, 'default view meaningfully avoids the full catalogue scroll');
      const row = page.locator('.library-guide').nth(9);
      await row.scrollIntoViewIfNeeded();
      const position = await row.evaluate(node => ({ id: node.dataset.guideId, offset: node.getBoundingClientRect().top }));
      await row.locator('h3 a').click();
      await page.waitForSelector('.guide-detail h1');
      await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === '/guides?expanded=1');
      await page.locator('.guide-breadcrumb a').click();
      await page.waitForSelector('[data-guide-more][open]');
      await page.waitForFunction(({ id, offset }) => {
        const target = document.querySelector(`[data-guide-id="${id}"]`);
        return target && Math.abs(target.getBoundingClientRect().top - offset) < 15 && target.contains(document.activeElement);
      }, position);
      assert.equal(await page.locator('.library-guide:visible').count(), 20);
      await page.locator('[data-guide-more] > summary').click();
      await page.waitForFunction(() => !new URLSearchParams(location.search).has('expanded'));
      assert.equal(await page.locator('.library-guide:visible').count(), 6);
      await page.locator('#guide-search').fill('출금');
      await page.waitForFunction(() => document.querySelectorAll('[data-guide-more]').length === 0);
      assert.ok(await page.locator('.library-guide').count() > 0);
      assert.equal(await page.locator('.library-guide:visible').count(), await page.locator('.library-guide').count(), 'search does not conceal results');
      await page.locator('#guide-search').fill('');
      await page.locator('#guide-sort').selectOption('updated');
      await page.waitForFunction(() => document.querySelectorAll('[data-guide-more]').length === 0);
      assert.equal(await page.locator('.library-guide:visible').count(), 20, 'explicit alternate sorting shows the full catalogue');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await page.screenshot({ path: path.join(output, `library-${width}.png`) });
      console.log(JSON.stringify({ width, compactHeight, expandedHeight }));
    } finally { await context.close(); }
  });

  await check('native disclosure preserves all guides without JavaScript', async () => {
    const { context, page } = await fixture(390, false);
    try {
      await visit(page, '/guides', false);
      assert.equal(await page.locator('.library-guide:visible').count(), 6);
      await page.locator('[data-guide-more] > summary').click();
      assert.equal(await page.locator('.library-guide:visible').count(), 20);
      await page.locator('.library-guide').nth(9).locator('h3 a').click();
      await page.waitForSelector('.guide-detail h1');
    } finally { await context.close(); }
  });

  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) await check(`${locale} expanded URL, bookmark, and readable narrow layout`, async () => {
    const { context, page } = await fixture(320);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    try {
      await visit(page, `${prefix}/guides?view=grid&expanded=1`);
      await page.waitForSelector('[data-guide-more][open]');
      assert.equal(await page.locator('.library-guide:visible').count(), 20);
      const row = page.locator('.library-guide').nth(8);
      const id = await row.getAttribute('data-guide-id');
      await row.locator('[data-guide-bookmark]').click();
      assert.equal(await row.locator('[data-guide-bookmark]').getAttribute('aria-pressed'), 'true');
      await row.locator('h3 a').click();
      await page.waitForSelector('.guide-detail h1');
      const from = await page.locator('.guide-breadcrumb a').getAttribute('href');
      assert.ok(from.startsWith(`${prefix}/guides?`) && new URL(from, base).searchParams.get('expanded') === '1');
      await page.locator('.guide-breadcrumb a').click();
      await page.waitForSelector('[data-guide-more][open]');
      assert.equal(await page.locator(`[data-guide-id="${id}"] [data-guide-bookmark]`).getAttribute('aria-pressed'), 'true');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    } finally { await context.close(); }
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, runtimeErrors: errors }, null, 2));
  if (errors.length) { console.error(errors); process.exitCode = 1; }
}
