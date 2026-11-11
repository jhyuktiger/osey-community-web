import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/academy-return');
const browser = await launchBrowser();
const errors = [], results = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)));
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(7000);
await fs.mkdir(output, { recursive: true });
const target = '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
async function goto(route, tab = page) {
  const before = new URL(tab.url());
  const destination = new URL(route, base);
  const response = await navigateDocument(tab, destination.href, { waitUntil: 'networkidle' });
  if (response) await assertDocumentResponse(response);
  else {
    // Hash-only navigation keeps the existing document and has no HTTP response.
    assert.equal(before.origin + before.pathname + before.search, destination.origin + destination.pathname + destination.search);
    assert.notEqual(before.hash, destination.hash);
    assert.equal(tab.url(), destination.href);
    await tab.locator('.academy-curriculum').waitFor();
  }
}
async function ready(q = '', tab = page) { await tab.waitForFunction(value => document.querySelector('#academy-search')?.value === value, q); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function openResult(tab = page) {
  const row = tab.locator('.lesson-list article').last();
  const link = row.locator(':scope > a');
  assert.equal(new URL(await link.getAttribute('href'), base).hash, '#lesson-summary');
  await link.scrollIntoViewIfNeeded();
  const before = await row.evaluate(item => ({ id: item.querySelector('.lesson-index').textContent, offset: item.getBoundingClientRect().top, scrollY: window.scrollY }));
  await link.click(); await tab.waitForURL(url => url.hash === '#lesson-summary'); await tab.waitForSelector('.lesson-page h1');
  return before;
}
async function restored(before, tab = page) {
  await ready('계획', tab);
  await tab.waitForFunction(({ id, offset }) => {
    const row = document.querySelector(`[data-lesson-id="${id}"]`);
    return row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
  }, before);
  assert.equal(await tab.locator('.lesson-list article').count(), 2);
}
try {
  await check('mobile and desktop filtered lesson return retains search, category and row position', async () => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await goto('/academy'); await ready();
      await page.getByRole('button', { name: '사업 구상', exact: true }).click();
      await page.locator('#academy-search').fill('계획');
      assert.equal(await page.locator('.lesson-list article').count(), 2);
      const before = await openResult(page);
      await page.waitForTimeout(80);
      assert.equal(await page.locator('.back-link').getAttribute('href'), target, 'detail return must preserve the two-item Academy list');
      await page.locator('.back-link').click(); await restored(before);
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
      assert.equal(await page.locator('#academy-search').evaluate(item => document.activeElement === item), false);
      const record = await page.evaluate(() => JSON.parse(sessionStorage.getItem('odyssey-osey-academy-list-position-v1')));
      assert.deepEqual(Object.keys(record).sort(), ['id', 'offset', 'scrollY', 'target']);
      await page.screenshot({ path: path.join(output, `academy-return-${width}-restored.png`) });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  });
  await check('Academy filters survive reload, direct links and browser Back/Forward', async () => {
    await goto(target); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.reload({ waitUntil: 'networkidle' }); await ready('계획');
    assert.equal(await page.getByRole('button', { name: '사업 구상', exact: true }).getAttribute('aria-pressed'), 'true');
    await openResult();
    await page.goBack(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.goForward(); await page.waitForSelector('.lesson-page h1');
    // Verify persisted state with a real reload after the detail's work settles;
    // interruption of in-flight prefetches is a separate engine diagnostic.
    await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
    await page.locator('.back-link').click(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
  });
  await check('same-lesson global search navigation clears a stale filtered return target', async () => {
    await goto(`/academy/08?from=${encodeURIComponent(target)}`);
    await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('지역 거점');
    await page.locator('#global-search-dialog a[href="/academy/08#lesson-summary"]').click();
    await page.waitForURL(url => url.pathname === '/academy/08' && url.search === '');
    await page.waitForFunction(() => document.querySelector('.back-link')?.getAttribute('href') === '/academy');
    await page.goBack();
    await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
    await page.goForward();
    await page.waitForFunction(() => document.querySelector('.back-link')?.getAttribute('href') === '/academy');
    await page.locator('.back-link').click(); await ready();
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    assert.equal(new URL(page.url()).search, '');
  });
  await check('same-page Academy navigation synchronizes filters with the destination URL', async () => {
    await goto(target); await ready('계획');
    await page.locator('footer a[href="/academy"]').click();
    await page.waitForURL(url => url.pathname === '/academy' && url.search === '');
    await ready();
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    await page.goBack(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.goForward(); await ready();
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    await page.locator('#academy-search').fill('노드');
    await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === '노드');
    assert.equal(await page.locator('#academy-search').inputValue(), '노드');
    await page.reload({ waitUntil: 'networkidle' }); await ready('노드');
  });
  for (const action of ['footer', 'global search']) {
    await check(`type-first Academy filtering resets through ${action} navigation`, async () => {
      await goto('/academy'); await ready();
      const tree = await page.evaluate(() => {
        history.replaceState({ ...history.state, academyVerification: 'keep' }, '', location.href);
        return JSON.stringify(history.state.__PRIVATE_NEXTJS_INTERNALS_TREE.tree);
      });
      await page.locator('#academy-search').fill('계획'); await ready('계획');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === '계획');
      assert.deepEqual(await page.evaluate(() => ({ marker: history.state.academyVerification, router: history.state.__NA, tree: JSON.stringify(history.state.__PRIVATE_NEXTJS_INTERNALS_TREE.tree) })), { marker: 'keep', router: true, tree });
      if (action === 'footer') await page.locator('footer a[href="/academy"]').click();
      else {
        await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
        await page.locator('#global-search-input').fill('Academy');
        await page.locator('#global-search-dialog a[href="/academy"]').click();
      }
      await page.waitForURL(url => url.pathname === '/academy' && url.search === ''); await ready();
      assert.equal(await page.locator('.lesson-list article').count(), 8);
      await page.goBack(); await ready('계획');
      await page.goForward(); await ready();
    });
  }
  await check('rapid Academy typing survives its own URL synchronization', async () => {
    await goto('/academy'); await ready();
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.locator('#academy-search').fill(''); await ready();
      await page.locator('#academy-search').pressSequentially('OneAI', { delay: 1 });
      await ready('OneAI');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'OneAI');
      await page.locator('#academy-search').pressSequentially(' node', { delay: 1 });
      await ready('OneAI node');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'OneAI node');
    }
  });
  await check('empty results reset filters, preserve hash/history state and retain stable focus', async () => {
    await goto(`${target}#curriculum-title`); await ready('계획');
    await page.evaluate(() => history.replaceState({ ...history.state, academyVerification: 'keep' }, '', location.href));
    await page.locator('#academy-search').fill('no-such-lesson-xyz');
    await page.getByRole('button', { name: '검색 초기화', exact: true }).click(); await ready();
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    await page.waitForFunction(() => location.search === '');
    assert.equal(new URL(page.url()).hash, '#curriculum-title');
    assert.equal(await page.evaluate(() => history.state.academyVerification), 'keep');
    assert.equal(await page.locator('#academy-search').evaluate(item => document.activeElement === item), true);
  });
  await check('direct and hostile return links stay in Academy and ignore unrelated saved positions', async () => {
    for (const from of [null, 'https://example.com/academy', '//example.com', '%2Facademy%3Fq%3Dnode', '/academy/../nodes']) {
      await goto(`/academy/01${from === null ? '' : `?from=${encodeURIComponent(from)}`}`);
      assert.equal(await page.locator('.back-link').getAttribute('href'), '/academy');
      await page.locator('.back-link').click(); await ready();
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, '/academy');
      assert.equal(await page.locator('.lesson-list article').count(), 8);
    }
    await goto(`/academy/07?from=${encodeURIComponent(target)}`);
    await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
    await page.locator('.back-link').click(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
  });
  await check('blocked session storage still restores the filtered row during client navigation', async () => {
    const blocked = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await blocked.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
    const tab = await blocked.newPage();
    try {
      await goto(target, tab); await ready('계획', tab);
      const before = await openResult(tab);
      await tab.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
      await tab.locator('.back-link').click(); await restored(before, tab);
    } finally { await blocked.close(); }
  });
  await check('static lesson and eight-item list retain usable links without JavaScript', async () => {
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const tab = await noJs.newPage();
    try {
      await goto('/academy/08?from=%2Facademy%3Fq%3Dnode', tab);
      assert.equal(await tab.locator('.back-link').getAttribute('href'), '/academy');
      await tab.locator('.back-link').click();
      assert.equal(await tab.locator('.lesson-list article').count(), 8);
      assert.equal(await tab.locator('.lesson-list article > a').first().getAttribute('href'), '/academy/01?from=%2Facademy#lesson-summary');
    } finally { await noJs.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors }, null, 2)}\n`);
}
