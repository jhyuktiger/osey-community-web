import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/focus-recovery');
const browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
const results = [];
let failures = 0;
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(2500);
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { failures++; results.push({ name, status: 'FAIL', error: error.stack }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function goto(route) {
  const response = await page.goto(`${base}${route}`, { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, route);
}
async function focused(selector) {
  await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), selector, { timeout: 2500 });
  assert.equal(await page.locator(selector).evaluate(element => element.getClientRects().length > 0), true, 'Focus is visible');
}
async function searchClosed() {
  await page.locator('#global-search-dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.body.style.overflow === '');
}

try {
  await check('FAQ keyboard clear returns focus to its search input', async () => {
    await goto('/support');
    await page.locator('#faq-search').fill('노드');
    await page.getByRole('button', { name: '질문 검색어 지우기', exact: true }).focus();
    await page.keyboard.press('Enter');
    await focused('#faq-search');
    assert.equal(await page.locator('#faq-search').inputValue(), '');
    await page.keyboard.type('구독');
    assert.equal(await page.locator('#faq-search').inputValue(), '구독');
    await page.screenshot({ path: path.join(output, 'faq-keyboard-focus-390.png') });
  });
  await check('FAQ pointer clear returns focus to its search input', async () => {
    await goto('/support');
    await page.locator('#faq-search').fill('노드');
    await page.getByRole('button', { name: '질문 검색어 지우기', exact: true }).click();
    await focused('#faq-search');
    assert.equal(await page.locator('#faq-search').inputValue(), '');
  });
  await check('FAQ empty-state recovery keeps a visible focus target', async () => {
    await goto('/support');
    await page.locator('#faq-search').fill('no-match-zzzz');
    await page.getByRole('button', { name: '전체 질문 보기', exact: true }).focus();
    await page.keyboard.press('Enter');
    await focused('#faq-search');
    assert.equal(await page.locator('.faq-item').count(), 20);
  });
  await check('Search dismissal from a removed mobile-menu opener restores its header control', async () => {
    for (const dismissal of ['Escape', 'Control+k', 'button']) {
      await goto('/');
      await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
      await page.locator('#mobile-navigation').getByRole('link', { name: '스테이킹', exact: true }).focus();
      await page.keyboard.press('Control+k');
      await focused('#global-search-input');
      assert.equal(await page.locator('#mobile-navigation').count(), 0);
      if (dismissal === 'button') await page.getByRole('button', { name: '통합 검색 닫기', exact: true }).click();
      else await page.keyboard.press(dismissal);
      await searchClosed();
      await focused('.global-search-toggle');
    }
  });
  await check('Search preserves connected home and header openers', async () => {
    await goto('/');
    await page.locator('#home-search').fill('노드');
    await page.locator('#home-search').press('Enter');
    await focused('#global-search-input');
    await page.keyboard.press('Escape');
    await searchClosed();
    await focused('#home-search');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await focused('#global-search-input');
    await page.keyboard.press('Escape');
    await searchClosed();
    await focused('.global-search-toggle');
  });
  await check('Search navigation from a removed mobile opener still focuses destination content', async () => {
    await goto('/');
    await page.getByRole('button', { name: '메뉴 열기', exact: true }).click();
    await page.locator('#mobile-navigation a').first().focus();
    await page.keyboard.press('Control+k');
    await page.locator('#global-search-input').fill('노드 알아보기');
    await page.keyboard.press('Enter');
    await page.waitForURL(`${base}/nodes`);
    await focused('#main-content');
    await searchClosed();
    await focused('#main-content');
  });
  await check('Short landscape and 400% zoom keep readable search results and visible controls', async () => {
    for (const viewport of [{ width: 844, height: 390 }, { width: 320, height: 256 }]) {
      await page.setViewportSize(viewport);
      await goto('/');
      await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
      await page.locator('#global-search-input').fill('node');
      const layout = await page.evaluate(() => {
        const dialog = document.querySelector('#global-search-dialog');
        const results = document.querySelector('#global-search-results');
        const box = dialog.getBoundingClientRect();
        return {
          resultHeight: results.clientHeight,
          controlsVisible: [...dialog.querySelectorAll('.global-search-heading, .global-search-field, .global-search-footer')].every(element => {
            const rect = element.getBoundingClientRect();
            return rect.top >= box.top && rect.bottom <= box.bottom;
          }),
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
        };
      });
      assert.ok(layout.resultHeight >= 70, `${JSON.stringify(viewport)} leaves room to read a result: ${JSON.stringify(layout)}`);
      assert.equal(layout.controlsVisible, true, 'Heading, input and dismissal help stay inside the dialog');
      assert.equal(layout.overflow, false);
      await page.screenshot({ path: path.join(output, `search-${viewport.width}x${viewport.height}.png`) });
      await page.keyboard.press('Escape');
      await searchClosed();
    }
  });
  await check('Focus recovery has no browser runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
  if (failures) process.exitCode = 1;
}
