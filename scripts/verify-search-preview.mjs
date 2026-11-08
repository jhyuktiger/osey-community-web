import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/node-search-polish/search-preview');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const checks = [], errors = [];
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); checks.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { checks.push({ name, status: 'FAIL', message: error.message, stack: error.stack }); console.error(`FAIL ${name}: ${error.stack || error.message}`); process.exitCode = 1; }
}
async function goto(page, route) { await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route); }
async function open(page, query) {
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  await page.locator('#global-search-input').fill(query);
}
async function noOverflow(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); }
try {
  for (const [name, width, height, theme] of [['desktop', 1440, 960, 'light'], ['mobile', 320, 640, 'dark'], ['short', 768, 360, 'light']]) {
    const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
    await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
    const page = await context.newPage(); page.setDefaultTimeout(5000); page.on('pageerror', error => errors.push(error.message));
    await check(`${name}: body-only original excerpt in dialog and full search`, async () => {
      await goto(page, '/'); await open(page, '중도');
      const guide = page.locator('#search-result-guide-staking-howto');
      assert.equal(await guide.count(), 1);
      await page.screenshot({ path: path.join(output, `${name}-before-assert.png`) });
      assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
      assert.equal(await guide.locator('[data-search-preview] mark').first().textContent(), '중도');
      assert.match(await guide.locator('[data-search-preview]').textContent(), /중도 해지/);
      assert.deepEqual(await page.locator('#global-search-results a').evaluateAll(items => items.map(item => item.id)), ['search-result-qa-staking-principal-release', 'search-result-page-site-help-videos', 'search-result-guide-staking-terms', 'search-result-guide-staking-howto', 'search-result-lesson-04']);
      await noOverflow(page);
      assert.equal(await page.locator('#global-search-dialog').evaluate(item => item.scrollWidth <= item.clientWidth), true);
      assert.equal(await guide.locator('[data-search-preview]').evaluate(item => getComputedStyle(item).fontSize), '14px');
      await page.screenshot({ path: path.join(output, `${name}-dialog.png`) });
      await pressKey(page, 'ArrowDown');
      assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), 'search-result-page-site-help-videos');
      await pressKey(page, 'ArrowUp');
      assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), 'search-result-qa-staking-principal-release');
      await pressKey(page, 'Enter'); await page.waitForURL(`${base}/support#qa-staking-principal-release`);
      await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-staking-principal-release summary'));
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelector('#global-search-dialog')?.open);
      assert.equal(await page.locator('#global-search-input').inputValue(), '중도');
      assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), 'search-result-qa-staking-principal-release');
      await pressKey(page, 'Escape');
      await goto(page, '/search?q=%EC%A4%91%EB%8F%84');
      await page.waitForFunction(() => document.querySelector('main [data-search-preview] mark')?.textContent === '중도');
      assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(items => items.map(item => item.id)), ['search-page-result-qa-staking-principal-release', 'search-page-result-page-site-help-videos', 'search-page-result-guide-staking-terms', 'search-page-result-guide-staking-howto', 'search-page-result-lesson-04']);
      for (const id of ['staking-terms', 'staking-howto']) {
        const href = new URL(await page.locator(`#search-page-result-guide-${id}`).getAttribute('href'), base);
        assert.equal(href.pathname, `/guides/${id}`);
        assert.deepEqual([...href.searchParams.keys()], ['from']);
        assert.equal(href.searchParams.get('from'), '/search?q=%EC%A4%91%EB%8F%84');
      }
      const reading = new URL(await page.locator('#search-page-result-lesson-04').getAttribute('href'), base);
      assert.equal(reading.pathname, '/academy/04'); assert.equal(reading.hash, '#lesson-summary');
      await noOverflow(page); await page.screenshot({ path: path.join(output, `${name}-full.png`) });
    });
    await check(`${name}: aliases, conjunction, empty and malicious input`, async () => {
      await goto(page, '/'); await open(page, 'node explorer');
      const english = await page.locator('#global-search-results a').evaluateAll(items => items.map(item => item.getAttribute('href')));
      await page.locator('#global-search-input').fill('노드 explorer');
      assert.deepEqual(await page.locator('#global-search-results a').evaluateAll(items => items.map(item => item.getAttribute('href'))), english);
      const bodyMarks = await page.locator('[data-search-preview] mark').allTextContents();
      assert.ok(bodyMarks.length > 0, 'conjunction should explain matches from source');
      await page.locator('#global-search-input').fill('<img src=x onerror=alert(1)> .* [');
      assert.equal(await page.locator('#global-search-results a').count(), 0);
      assert.equal(await page.locator('#global-search-results img, #global-search-results script').count(), 0);
      await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
      assert.equal(await page.locator('#global-search-results a').count(), 10);
      assert.equal(await page.locator('[data-search-preview]').count(), 0);
      await pressKey(page, 'Escape');
      await goto(page, '/search?q=no-match-zzzz');
      await page.getByRole('link', { name: '검색 초기화' }).click();
      await page.waitForURL(`${base}/search`);
      const resetSnapshot = () => page.evaluate(() => ({ time: performance.now(), url: location.pathname + location.search, query: document.querySelector('#search-page-query')?.value, count: document.querySelectorAll('main .search-page-result').length }));
      const resetBefore = await resetSnapshot();
      await page.waitForFunction(() => document.querySelectorAll('main .search-page-result').length === 10);
      await fs.writeFile(path.join(output, `${name}-reset-timeline.json`), JSON.stringify({ before: resetBefore, after: await resetSnapshot() }, null, 2));
      assert.equal(await page.locator('main .search-page-result').count(), 10);
    });
    await context.close();
  }
  await check('larger result rows preserve keyboard scrolling and Back scroll state', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 } });
    await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), 'light');
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    try {
      await goto(page, '/'); await open(page, '해시');
      for (let i = 0; i < 8; i++) await pressKey(page, 'ArrowDown');
      const input = page.locator('#global-search-input');
      const selected = await input.getAttribute('aria-activedescendant');
      const destination = await page.locator(`#${selected}`).getAttribute('href');
      await page.waitForFunction(selected => {
        const region = document.querySelector('#global-search-results').getBoundingClientRect();
        const row = document.getElementById(selected).getBoundingClientRect();
        return row.top >= region.top - 1 && row.bottom <= region.bottom + 1;
      }, selected);
      const scroll = await page.locator('#global-search-results').evaluate(item => item.scrollTop);
      assert.ok(scroll > 0);
      await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname + url.search + url.hash === destination);
      await page.waitForFunction(() => !document.querySelector('#global-search-dialog')?.open);
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelector('#global-search-dialog')?.open);
      await page.waitForFunction(selected => document.querySelector('#global-search-input')?.getAttribute('aria-activedescendant') === selected, selected);
      const scrollBefore = await page.locator('#global-search-results').evaluate(item => item.scrollTop);
      await page.waitForFunction(scroll => Math.abs(document.querySelector('#global-search-results').scrollTop - scroll) < 3, scroll);
      await fs.writeFile(path.join(output, 'scroll-restoration-timeline.json'), JSON.stringify({ selected, destination, expected: scroll, before: scrollBefore, after: await page.locator('#global-search-results').evaluate(item => item.scrollTop) }, null, 2));
      assert.ok(Math.abs(await page.locator('#global-search-results').evaluate(item => item.scrollTop) - scroll) < 3);
    } finally { await context.close(); }
  });
  await check('native static search keeps ten real page links without JavaScript', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
    const page = await context.newPage();
    try {
      await goto(page, '/search?q=%EC%A4%91%EB%8F%84');
      assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(items => items.map(item => item.getAttribute('href'))), ['/start', '/about', '/academy', '/nodes', '/staking', '/guides', '/support', '/support#site-help-videos', '/academy/bitcoin', '/academy/bitcoin/resources']);
      assert.equal(await page.locator('[data-search-preview]').count(), 0);
      await noOverflow(page);
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ checks, errors }, null, 2));
  await browser.close();
}
