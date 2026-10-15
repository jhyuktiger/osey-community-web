import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/guide-return');
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true });
const errors = [], results = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(7000);
await fs.mkdir(output, { recursive: true });
const filtered = '/guides?q=node&topic=nodes&sort=title&view=grid';
async function goto(route) {
  assert.equal((await page.goto(`${base}${route}`, { waitUntil: 'networkidle' })).status(), 200);
}
async function ready(q = '') {
  await page.waitForFunction(value => document.querySelector('#guide-search')?.value === value, q);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function settled(tab = page) {
  await tab.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
}
async function openResult(index = 0) {
  const row = page.locator('.library-guide').nth(index);
  const link = row.locator('h3 a');
  await link.scrollIntoViewIfNeeded();
  const before = await row.evaluate(item => ({ id: item.dataset.guideId, offset: item.getBoundingClientRect().top, scrollY: window.scrollY }));
  await link.click();
  await page.waitForSelector('.guide-detail h1');
  await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === new URLSearchParams(location.search).get('from'));
  return before;
}
async function returnToResults(selector = '.guide-breadcrumb a') {
  await page.locator(selector).click();
  await page.waitForSelector('.library-results');
  await ready('node');
}
try {
  await check('filtered result preserves its three-item list through the detail return link', async () => {
    await goto(filtered); await ready('node');
    assert.equal(await page.locator('.library-guide').count(), 3);
    const before = await openResult(1);
    const returnHref = await page.locator('.guide-breadcrumb a').getAttribute('href');
    assert.equal(returnHref, filtered, 'detail return link must retain the filtered URL');
    await returnToResults();
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, filtered);
    assert.equal(await page.locator('.library-guide').count(), 3);
    await page.waitForFunction(({ id, offset }) => {
      const row = document.querySelector(`[data-guide-id="${id}"]`);
      return row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
    }, before);
    assert.equal(await page.locator('#guide-search').evaluate(item => document.activeElement === item), false, 'return must not steal search focus');
    const record = await page.evaluate(() => JSON.parse(sessionStorage.getItem('odyssey-osey-guide-list-position-v1')));
    assert.deepEqual(Object.keys(record).sort(), ['id', 'offset', 'scrollY', 'target']);
    await settled();
    await page.screenshot({ path: path.join(output, 'guide-return-390-restored.png') });
  });
  await check('result position survives mobile filter collapse and the desktop result layout', async () => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await goto(filtered); await ready('node');
      if (width === 390) await page.locator('#guide-filter-toggle').click();
      const before = await openResult(1);
      await returnToResults();
      await page.waitForFunction(({ id, offset }) => {
        const row = document.querySelector(`[data-guide-id="${id}"]`);
        return row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
      }, before);
      if (width === 390) assert.equal(await page.locator('#guide-filter-toggle').getAttribute('aria-expanded'), 'false');
      await settled();
      await page.screenshot({ path: path.join(output, `guide-return-${width}-layout-restored.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  });
  await check('saved and recent conditions survive the bottom return link and browser Back/Forward', async () => {
    await goto('/guides'); await ready();
    await page.evaluate(() => localStorage.setItem('odyssey-osey-saved-guides-v1', JSON.stringify(['node-basics', 'node-purchase', 'node-conditions'])));
    const target = '/guides?q=node&stage=nodes&topic=nodes&sort=updated&recent=1&saved=1&view=grid';
    await goto(target); await ready('node');
    const ids = await page.locator('.library-guide').evaluateAll(items => items.map(item => item.dataset.guideId));
    assert.ok(ids.length > 0);
    await openResult();
    await page.goBack(); await ready('node');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
    assert.deepEqual(await page.locator('.library-guide').evaluateAll(items => items.map(item => item.dataset.guideId)), ids);
    await page.goForward(); await page.waitForSelector('.guide-detail h1');
    await page.waitForFunction(target => document.querySelector('.guide-bottom a')?.getAttribute('href') === target, target);
    await returnToResults('.guide-bottom a');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
    assert.deepEqual(await page.locator('.library-guide').evaluateAll(items => items.map(item => item.dataset.guideId)), ids);
  });
  await check('direct and hostile return URLs stay inside the library without restoring an unrelated position', async () => {
    for (const from of [null, 'https://example.com/guides', '//example.com', '%2Fguides%3Fq%3Dnode', '/guides/../nodes']) {
      await goto(`/guides/node-basics${from === null ? '' : `?from=${encodeURIComponent(from)}`}`);
      await page.waitForTimeout(50);
      assert.equal(await page.locator('.guide-breadcrumb a').getAttribute('href'), '/guides');
      await page.locator('.guide-breadcrumb a').click(); await ready();
      assert.equal(new URL(page.url()).pathname, '/guides');
      assert.equal(new URL(page.url()).search, '');
      assert.ok(await page.evaluate(() => window.scrollY) < 200);
    }
    await goto('/guides/node-basics?from=%2Fguides%3Ftopic%3Dnodes%26view%3Dgrid');
    await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === '/guides?topic=nodes&view=grid');
    await page.locator('.guide-breadcrumb a').click(); await ready();
    assert.equal(new URL(page.url()).search, '?topic=nodes&view=grid');
  });
  await check('session storage denial preserves the return position during client navigation', async () => {
    const blocked = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await blocked.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
    const tab = await blocked.newPage();
    try {
      await tab.goto(`${base}${filtered}`, { waitUntil: 'networkidle' });
      await tab.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
      const row = tab.locator('.library-guide').nth(1);
      await row.locator('h3 a').scrollIntoViewIfNeeded();
      const position = await row.evaluate(item => ({ id: item.dataset.guideId, offset: item.getBoundingClientRect().top }));
      await row.locator('h3 a').click();
      await tab.waitForSelector('.guide-detail h1');
      await tab.locator('.guide-breadcrumb a').click();
      await tab.waitForFunction(({ id, offset }) => {
        const item = document.querySelector(`[data-guide-id="${id}"]`);
        return item && Math.abs(item.getBoundingClientRect().top - offset) < 12;
      }, position);
      assert.equal(await tab.locator('.library-guide').count(), 3);
    } finally { await blocked.close(); }
  });
  await check('static guide HTML retains usable library links without JavaScript', async () => {
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const tab = await noJs.newPage();
    try {
      assert.equal((await tab.goto(`${base}/guides/node-basics?from=%2Fguides%3Fq%3Dnode`)).status(), 200);
      assert.equal(await tab.locator('.guide-breadcrumb a').getAttribute('href'), '/guides');
      assert.equal(await tab.locator('.guide-bottom a').getAttribute('href'), '/guides');
    } finally { await noJs.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors }, null, 2)}\n`);
}
