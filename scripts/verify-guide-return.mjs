import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';

const guideCount = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')).length;
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/guide-return');
const browser = await launchBrowser();
const errors = [], results = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(7000);
await fs.mkdir(output, { recursive: true });
const filtered = '/guides?q=node&topic=nodes&sort=title&view=grid';
async function goto(route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }));
}
async function ready(q = '') {
  try { await page.waitForFunction(value => document.querySelector('#guide-search')?.value === value, q); }
  catch (error) {
    const observed = await page.evaluate(() => ({ input: document.querySelector('#guide-search')?.value, url: location.href, focus: document.activeElement?.id || document.activeElement?.tagName }));
    throw new Error(`Guide input expected ${JSON.stringify(q)}; observed ${JSON.stringify(observed)}. ${error.message}`);
  }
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
  await check('same-guide global search navigation clears a stale filtered return target', async () => {
    await goto(`/guides/node-basics?from=${encodeURIComponent(filtered)}`);
    await page.waitForFunction(target => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === target, filtered);
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('노드');
    await page.locator('#global-search-dialog a[href="/guides/node-basics"]').click();
    await page.waitForURL(url => url.pathname === '/guides/node-basics' && url.search === '');
    await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === '/guides');
    assert.equal(await page.locator('.guide-bottom a').getAttribute('href'), '/guides');
    await page.goBack();
    await page.waitForFunction(target => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === target, filtered);
    await page.goForward();
    await page.waitForFunction(() => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === '/guides');
    await page.locator('.guide-breadcrumb a').click(); await ready();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    assert.equal(new URL(page.url()).search, '');
  });
  await check('same-page library navigation synchronizes filters with the destination URL', async () => {
    await goto(filtered); await ready('node');
    await page.locator('footer a[href="/guides"]').click();
    await page.waitForURL(url => url.pathname === '/guides' && url.search === '');
    await ready();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    await page.goBack(); await ready('node');
    assert.equal(await page.locator('.library-guide').count(), 3);
    await page.goForward(); await ready();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    await page.locator('#guide-search').fill('wallet');
    await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'wallet');
    assert.equal(await page.locator('#guide-search').inputValue(), 'wallet');
    await page.reload({ waitUntil: 'networkidle' }); await ready('wallet');
  });
  await check('type-first guide filtering resets through the library footer link', async () => {
    await goto('/guides'); await ready();
    const tree = await page.evaluate(() => {
      history.replaceState({ ...history.state, guideVerification: 'keep' }, '', location.href);
      return JSON.stringify(history.state.__PRIVATE_NEXTJS_INTERNALS_TREE.tree);
    });
    await page.locator('#guide-search').fill('node'); await ready('node');
    await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'node');
    assert.deepEqual(await page.evaluate(() => ({ marker: history.state.guideVerification, router: history.state.__NA, tree: JSON.stringify(history.state.__PRIVATE_NEXTJS_INTERNALS_TREE.tree) })), { marker: 'keep', router: true, tree });
    await page.locator('footer a[href="/guides"]').click();
    await page.waitForURL(url => url.pathname === '/guides' && url.search === ''); await ready();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    await page.goBack(); await ready('node');
    await page.goForward(); await ready();
  });
  await check('type-first guide filtering resets after a global search detail return', async () => {
    await goto('/guides'); await ready();
    await page.locator('#guide-search').fill('node'); await ready('node');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('노드');
    await page.locator('#global-search-dialog a[href="/guides/node-basics"]').click();
    await page.waitForSelector('.guide-detail h1');
    await page.locator('.guide-breadcrumb a').click(); await ready();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    assert.equal(new URL(page.url()).search, '');
  });
  await check('keyboard search clearing restores focus to the remaining input', async () => {
    await goto(filtered); await ready('node');
    await page.getByRole('button', { name: '검색어 지우기', exact: true }).focus();
    await pressKey(page, 'Enter'); await ready();
    assert.equal(await page.locator('#guide-search').evaluate(item => document.activeElement === item), true);
    await page.keyboard.type('wallet'); await ready('wallet');
  });
  await check('rapid guide typing survives its own URL synchronization', async () => {
    await goto('/guides'); await ready();
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.locator('#guide-search').fill(''); await ready();
      await page.locator('#guide-search').pressSequentially('wallet', { delay: 1 });
      await ready('wallet');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'wallet');
      await page.locator('#guide-search').pressSequentially(' staking', { delay: 1 });
      await ready('wallet staking');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'wallet staking');
    }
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
      await navigateDocument(tab, `${base}${filtered}`, { waitUntil: 'networkidle' });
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
      await assertDocumentResponse(await navigateDocument(tab, `${base}/guides/node-basics?from=%2Fguides%3Fq%3Dnode`));
      assert.equal(await tab.locator('.guide-breadcrumb a').getAttribute('href'), '/guides');
      assert.equal(await tab.locator('.guide-bottom a').getAttribute('href'), '/guides');
    } finally { await noJs.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors }, null, 2)}\n`);
}
