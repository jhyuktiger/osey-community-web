import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

// Removing the search shortcut, focusing a filter instead of results, or using
// an anchor that changes history must fail these native keyboard interactions.
const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:3014');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/ux-launch-2026-11-10/guides');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const browser = await launchBrowser();
const report = [];
await fs.mkdir(output, { recursive: true });

async function makeContext(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, ...options });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    return !['GET', 'HEAD'].includes(request.method()) || url.origin !== base.origin || /\/api(?:\/|$)|\/cdn-cgi\/rum/.test(url.pathname)
      ? route.abort('blockedbyclient') : route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  return { context, page };
}

async function goto(page, route = '/guides') {
  await assertDocumentResponse(await navigateDocument(page, new URL(route, base).href, { waitUntil: 'domcontentloaded' }));
  await page.waitForFunction(() => !document.querySelector('[data-guide-filter-choice] button')?.disabled);
}

async function check(name, run) {
  if (process.env.TEST_CASE_PATTERN && !new RegExp(process.env.TEST_CASE_PATTERN).test(name)) return;
  const item = { name, engine, status: 'FAIL' };
  try { Object.assign(item, await run()); item.status = 'PASS'; console.log(`PASS ${name}`); }
  catch (error) { item.message = error.message; process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
  report.push(item);
}

async function jumpFromSearch(page) {
  await page.locator('#guide-search').focus();
  const stops = [];
  for (let count = 0; count < 3; count++) {
    await pressKey(page, 'Tab');
    const focused = await page.evaluate(() => ({ tag: document.activeElement?.tagName, id: document.activeElement?.id, label: document.activeElement?.getAttribute('aria-label'), shortcut: document.activeElement?.hasAttribute('data-guide-search-results-action') }));
    stops.push(focused);
    if (focused.shortcut) return stops;
  }
  assert.fail(`Search must reach the results shortcut before filter choices; stops: ${JSON.stringify(stops)}`);
}

async function activateJump(page) {
  const before = await page.evaluate(() => ({ url: location.href, history: history.length }));
  await pressKey(page, 'Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'guide-results-count');
  const focus = await page.locator('#guide-results-count').evaluate(element => {
    const box = element.getBoundingClientRect(), header = document.querySelector('.site-header')?.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom, headerBottom: header?.bottom || 0, height: innerHeight, focusVisible: element.matches(':focus-visible'), outline: getComputedStyle(element).outlineStyle };
  });
  assert.ok(focus.top >= focus.headerBottom && focus.bottom <= focus.height, 'Focused result count stays below the sticky header');
  assert.equal(focus.focusVisible, true);
  assert.notEqual(focus.outline, 'none');
  assert.deepEqual(await page.evaluate(() => ({ url: location.href, history: history.length })), before, 'Jump changes focus and scroll without adding URL or history state');
  return focus;
}

try {
  await check('desktop search reaches results before independent filter stops', async () => {
    const { context, page } = await makeContext();
    try {
      await goto(page);
      const stops = await jumpFromSearch(page);
      assert.equal(stops.length, 1, 'Empty search has a single Tab to results shortcut');
      const shortcut = page.locator('[data-guide-search-results-action]');
      assert.equal(await shortcut.getAttribute('type'), 'button');
      assert.ok((await shortcut.boundingBox()).height >= 44, 'Shortcut hit area is at least 44px');
      assert.equal(await shortcut.evaluate(element => element.matches(':focus-visible')), true);
      await page.screenshot({ path: path.join(output, `${engine}-desktop-search-shortcut.png`) });
      const focus = await activateJump(page);
      await page.screenshot({ path: path.join(output, `${engine}-desktop-result-focus.png`) });
      const afterJump = [];
      for (let count = 0; count < 4; count++) {
        await pressKey(page, 'Tab');
        afterJump.push(await page.evaluate(() => ({ id: document.activeElement?.id, title: !!document.activeElement?.closest('.library-guide h3') })));
      }
      assert.equal(afterJump[0].id, 'guide-sort', 'Result toolbar follows the focus target');
      assert.equal(afterJump[3].title, true, 'First guide follows result tools, bypassing sidebar choices');
      return { stops, focus, afterJump };
    } finally { await context.close(); }
  });

  await check('typing retains focus and filtered results preserve detail return context', async () => {
    const { context, page } = await makeContext({ colorScheme: 'dark' });
    try {
      await goto(page, '/guides?stage=nodes&topic=nodes&sort=title&view=grid');
      await page.locator('#guide-search').pressSequentially('node');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'guide-search');
      await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === 'node');
      const target = new URL(page.url()).pathname + new URL(page.url()).search;
      const stops = await jumpFromSearch(page);
      assert.equal(stops.length, 2, 'Query-clear and results shortcut precede all filter choices');
      await activateJump(page);
      const link = page.locator('.library-guide h3 a').first();
      const before = await link.evaluate(element => ({ id: element.closest('[data-guide-id]').dataset.guideId, href: element.getAttribute('href') }));
      await link.focus();
      await pressKey(page, 'Enter');
      await page.waitForSelector('.guide-detail h1');
      assert.equal(await page.locator('.guide-breadcrumb a').getAttribute('href'), target);
      await page.locator('.guide-breadcrumb a').focus();
      await pressKey(page, 'Enter');
      await page.waitForFunction(id => document.activeElement?.closest('[data-guide-id]')?.getAttribute('data-guide-id') === id, before.id);
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
      assert.equal(await page.locator('#guide-search').inputValue(), 'node');
      assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
      assert.ok(await page.locator('.library-grid').count());
      await page.screenshot({ path: path.join(output, `${engine}-desktop-filtered-return-dark.png`) });
      return { target, stops, result: before };
    } finally { await context.close(); }
  });

  await check('zero matches retain saved filters and use the same focus target', async () => {
    const { context, page } = await makeContext();
    try {
      await context.addInitScript(() => localStorage.setItem('odyssey-osey-saved-guides-v1', JSON.stringify(['node-basics'])));
      await goto(page, '/guides?q=zzzz-unmatched-guide&stage=nodes&topic=nodes&sort=title&recent=1&saved=1&view=grid');
      assert.equal(await page.locator('.library-guide').count(), 0);
      const before = await page.evaluate(() => ({ query: location.search, saved: localStorage.getItem('odyssey-osey-saved-guides-v1') }));
      await jumpFromSearch(page);
      const focus = await activateJump(page);
      assert.equal(await page.locator('.library-empty').isVisible(), true);
      assert.deepEqual(await page.evaluate(() => ({ query: location.search, saved: localStorage.getItem('odyssey-osey-saved-guides-v1') })), before);
      return { before, focus };
    } finally { await context.close(); }
  });

  await check('mobile retains its compact path and desktop shortcut hides with focus recovery', async () => {
    const { context, page } = await makeContext();
    try {
      await goto(page);
      await jumpFromSearch(page);
      await page.setViewportSize({ width: 390, height: 900 });
      await page.waitForFunction(() => document.activeElement?.id === 'guide-search');
      assert.equal(await page.locator('[data-guide-search-results-action]').isVisible(), false);
      assert.equal(await page.locator('#guide-filter-panel').isVisible(), false);
      const stops = [];
      for (let count = 0; count < 5; count++) {
        await pressKey(page, 'Tab');
        stops.push(await page.evaluate(() => ({ id: document.activeElement?.id, title: !!document.activeElement?.closest('.library-guide h3') })));
      }
      assert.equal(stops[0].id, 'guide-filter-toggle');
      assert.equal(stops[4].title, true, 'Mobile keeps the existing five-Tab path to the first guide');
      await page.screenshot({ path: path.join(output, `${engine}-mobile-compact-path.png`) });
      return { stops };
    } finally { await context.close(); }
  });

  await check('delayed hydration keeps shortcut disabled and preserves native search typing', async () => {
    const { context, page } = await makeContext();
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await context.route('**/_next/**', async route => {
      if (route.request().resourceType() === 'script') await gate;
      return route.fallback();
    });
    try {
      await assertDocumentResponse(await page.goto(new URL('/guides?stage=nodes&topic=nodes&sort=title&saved=1&view=grid', base).href, { waitUntil: 'domcontentloaded' }));
      const shortcut = page.locator('[data-guide-search-results-action]');
      assert.equal(await shortcut.count(), 1);
      assert.equal(await shortcut.isDisabled(), true, 'Server-rendered shortcut communicates unavailable behavior');
      await page.locator('#guide-search').pressSequentially('node');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'guide-search');
      release();
      await page.waitForFunction(() => !document.querySelector('[data-guide-search-results-action]')?.disabled);
      await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === 'node');
      assert.equal(await page.locator('#guide-search').inputValue(), 'node');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'guide-search', 'Hydration does not steal typing focus');
      await jumpFromSearch(page);
      const focus = await activateJump(page);
      const query = new URL(page.url()).searchParams;
      for (const [key, value] of [['stage', 'nodes'], ['topic', 'nodes'], ['sort', 'title'], ['saved', '1'], ['view', 'grid']]) assert.equal(query.get(key), value);
      return { focus, query: query.toString() };
    } finally { release(); await context.close(); }
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, `${engine}-results.json`), JSON.stringify(report, null, 2) + '\n');
}
