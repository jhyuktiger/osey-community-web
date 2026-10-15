import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/home-search');
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true });
const errors = [];
const results = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = watch(await context.newPage());
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });

function watch(target) { target.on('pageerror', error => errors.push(error.message)); return target; }
async function goto(target, route) {
  const response = await target.goto(`${base}${route}`, { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, route);
}
async function submitHome(query) {
  await goto(page, '/');
  await page.locator('#home-search').fill(query);
  await page.locator('#home-search').press('Enter');
}
async function dialogReady() {
  await page.waitForFunction(() => document.querySelector('#global-search-dialog')?.open);
  await page.waitForFunction(() => document.activeElement?.id === 'global-search-input');
}
async function hrefs(target, selector) { return target.locator(selector).evaluateAll(items => items.map(item => item.getAttribute('href'))); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

try {
  await check('home Academy title searches the unified index and preserves the typed query', async () => {
    await submitHome('오디세이의 출발점');
    await dialogReady();
    assert.equal(await page.locator('#global-search-results a[href="/academy/01"]').count(), 1, 'home search must expose the Academy lesson instead of guide-only zero results');
    assert.equal(new URL(page.url()).pathname, '/');
    assert.equal(await page.locator('#global-search-input').inputValue(), '오디세이의 출발점');
    assert.equal(await page.locator('#home-search').inputValue(), '오디세이의 출발점');
    assert.equal(await page.locator('dialog').count(), 1);
    const duplicates = await page.locator('[id]').evaluateAll(items => items.map(item => item.id).filter((id, i, all) => all.indexOf(id) !== i));
    assert.deepEqual(duplicates, []);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.id === 'home-search');
    assert.equal(await page.locator('#home-search').inputValue(), '오디세이의 출발점');
  });
  await check('home node aliases return the same four content groups as header search', async () => {
    await submitHome('node'); await dialogReady();
    for (const kind of ['페이지', '가이드', 'Academy', 'FAQ']) assert.ok(await page.getByRole('group', { name: kind, exact: true }).isVisible(), kind);
    const english = await hrefs(page, '#global-search-results a');
    for (const destination of ['/nodes', '/guides/node-basics', '/academy/05', '/support#faq-9']) assert.ok(english.includes(destination), destination);
    await page.keyboard.press('Escape');
    await submitHome('노드'); await dialogReady();
    assert.deepEqual(await hrefs(page, '#global-search-results a'), english);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('node');
    assert.deepEqual(await hrefs(page, '#global-search-results a'), english);
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), await page.getByRole('option').nth(1).getAttribute('id'));
    await page.keyboard.press('ArrowUp');
    for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      assert.ok(await page.evaluate(() => document.querySelector('#global-search-dialog').contains(document.activeElement)));
    }
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '통합 검색 열기');
  });
  await check('home FAQ search navigates to the answer and restores answer focus', async () => {
    await submitHome('오디세이와 OneAI는 어떤 관계인가요?'); await dialogReady();
    assert.equal(await page.locator('#global-search-results a').first().getAttribute('href'), '/support#faq-1');
    await page.keyboard.press('Enter');
    await page.waitForURL(`${base}/support#faq-1`);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
    assert.equal(await page.locator('#faq-1').evaluate(item => item.open), true);
  });
  await check('empty and unmatched home queries keep useful states and reusable keyboard dismissal', async () => {
    await submitHome(''); await dialogReady();
    assert.equal(await page.getByRole('option').count(), 6);
    assert.ok(await page.getByRole('group', { name: '페이지', exact: true }).isVisible());
    await page.keyboard.press('Escape');
    await submitHome('no-match-zzzz'); await dialogReady();
    assert.equal(await page.getByRole('option').count(), 0);
    assert.ok(await page.getByText('일치하는 내용을 찾지 못했어요.', { exact: true }).isVisible());
    await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
    assert.equal(await page.getByRole('option').count(), 6);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.id === 'home-search');
    assert.equal(await page.locator('#home-search').inputValue(), 'no-match-zzzz');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).focus();
    await page.keyboard.press('Control+k'); await dialogReady();
    assert.equal(await page.locator('#global-search-input').inputValue(), '');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '통합 검색 열기');
  });
  await check('search opening events acknowledge only bounded string queries', async () => {
    await goto(page, '/');
    for (const detail of [null, {}, { query: 1 }, { query: 'x'.repeat(161) }]) {
      assert.equal(await page.evaluate(detail => window.dispatchEvent(new CustomEvent('odyssey:open-search', { cancelable: true, detail })), detail), true);
      assert.equal(await page.locator('#global-search-dialog').getAttribute('open'), null);
    }
    assert.equal(await page.evaluate(() => window.dispatchEvent(new CustomEvent('odyssey:open-search', { cancelable: true, detail: { query: 'x'.repeat(160) } }))), false);
    await dialogReady();
    assert.equal((await page.locator('#global-search-input').inputValue()).length, 160);
    await page.keyboard.press('Escape');
  });
  await check('native home submission without JavaScript provides shareable Academy and grouped alias results', async () => {
    const native = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const target = watch(await native.newPage()); target.setDefaultTimeout(5000);
    try {
      await goto(target, '/');
      await target.locator('#home-search').fill('오디세이의 출발점');
      await target.locator('#home-search').press('Enter');
      await target.waitForURL(url => url.pathname === '/search' && url.searchParams.get('q') === '오디세이의 출발점');
      assert.equal(await target.locator('main a[href="/academy/01"]').count(), 1);
      assert.equal(await target.locator('main').getByLabel('가이드·Academy·FAQ 통합 검색', { exact: true }).inputValue(), '오디세이의 출발점');
      await target.reload({ waitUntil: 'networkidle' });
      assert.equal(await target.locator('main a[href="/academy/01"]').count(), 1);
      await goto(target, '/search?q=node');
      const english = await hrefs(target, 'main .search-page-result');
      for (const kind of ['페이지', '가이드', 'Academy', 'FAQ']) assert.ok(await target.getByRole('region', { name: `${kind} 검색 결과`, exact: true }).isVisible(), kind);
      assert.ok(english.includes('/nodes')); assert.ok(english.includes('/academy/05'));
      await goto(target, '/search?q=%EB%85%B8%EB%93%9C');
      assert.deepEqual(await hrefs(target, 'main .search-page-result'), english);
      await goto(target, '/search');
      assert.equal(await target.locator('main .search-page-result').count(), 6);
      await goto(target, '/search?q=no-match-zzzz');
      assert.equal(await target.locator('main .search-page-result').count(), 0);
      assert.ok(await target.getByRole('heading', { name: '일치하는 내용을 찾지 못했어요', exact: true }).isVisible());
      await target.getByRole('link', { name: '검색 초기화', exact: true }).click();
      await target.waitForURL(`${base}/search`);
      assert.equal(await target.locator('main .search-page-result').count(), 6);
    } finally { await native.close(); }
  });
  await check('home submission falls back to server results when the dialog cannot open', async () => {
    const fallback = await browser.newContext();
    await fallback.addInitScript(() => { Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined, configurable: true }); });
    const target = watch(await fallback.newPage()); target.setDefaultTimeout(5000);
    try {
      await goto(target, '/');
      await target.locator('#home-search').fill('오디세이의 출발점');
      await target.locator('.home-search button[type="submit"]').click();
      await target.waitForURL(url => url.pathname === '/search' && url.searchParams.get('q') === '오디세이의 출발점');
      assert.equal(await target.locator('main a[href="/academy/01"]').count(), 1);
    } finally { await fallback.close(); }
  });
  await check('server search escapes and bounds URL input and keeps FAQ destinations', async () => {
    const query = '<img src=x onerror=alert(1)>';
    await goto(page, `/search?q=${encodeURIComponent(query)}`);
    assert.equal(await page.locator('main img').count(), 0);
    assert.equal(await page.locator('main').getByLabel('가이드·Academy·FAQ 통합 검색', { exact: true }).inputValue(), query);
    await goto(page, `/search?q=${'x'.repeat(170)}`);
    assert.equal((await page.locator('main').getByLabel('가이드·Academy·FAQ 통합 검색', { exact: true }).inputValue()).length, 160);
    await goto(page, `/search?q=${encodeURIComponent('오디세이와 OneAI는 어떤 관계인가요?')}`);
    await page.locator('main a[href="/support#faq-1"]').click();
    await page.waitForURL(`${base}/support#faq-1`);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
    assert.equal(await page.locator('#faq-1').evaluate(item => item.open), true);
  });
  await check('server search query follows reset navigation after editing the field', async () => {
    await goto(page, '/search?q=no-match-zzzz');
    await page.locator('main').getByLabel('가이드·Academy·FAQ 통합 검색', { exact: true }).fill('edited query');
    await page.getByRole('link', { name: '검색 초기화', exact: true }).click();
    await page.waitForURL(`${base}/search`);
    assert.equal(await page.locator('main').getByLabel('가이드·Academy·FAQ 통합 검색', { exact: true }).inputValue(), '');
    assert.equal(await page.locator('main .search-page-result').count(), 6);
  });
  await check('home and server search retain responsive layout and accessible light/dark controls', async () => {
    for (const theme of ['light', 'dark']) {
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 1080 });
        await submitHome('node'); await dialogReady();
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
        const layout = await page.evaluate(() => {
          const dialog = document.querySelector('#global-search-dialog');
          return { viewport: innerWidth, document: document.documentElement.scrollWidth, dialogScroll: dialog.scrollWidth, dialogClient: dialog.clientWidth, overflowing: [...document.querySelectorAll('body *')].filter(item => item.getBoundingClientRect().right > innerWidth + 1).map(item => ({ tag: item.tagName, id: item.id, class: item.className, right: item.getBoundingClientRect().right })).slice(0, 12) };
        });
        assert.equal(layout.document > layout.viewport + 1 || layout.dialogScroll > layout.dialogClient + 1, false, `home dialog ${theme}/${width}: ${JSON.stringify(layout)}`);
        if (width === 320) assert.ok(await page.locator('.header-tools > .icon-button').evaluateAll(items => items.every(item => { const rect = item.getBoundingClientRect(); return rect.width >= 44 && rect.height >= 44; })), `44px header controls ${theme}/${width}`);
        const dialogAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(dialogAudit.violations.map(item => item.id), []);
        await page.screenshot({ path: `${output}/home-search-dialog-${theme}-${width}.png` });
        await page.bringToFront(); await page.keyboard.press('Escape');
        await goto(page, '/search?q=node');
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `server search ${theme}/${width}`);
        const searchAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(searchAudit.violations.map(item => item.id), []);
        await page.screenshot({ path: `${output}/search-page-${theme}-${width}.png`, fullPage: true });
      }
    }
    assert.deepEqual(errors, []);
  });
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
}
