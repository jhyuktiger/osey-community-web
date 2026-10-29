import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/public-ux');
const results = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
}
async function openSearch(page, query = '') {
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.id === 'global-search-input');
  await page.locator('#global-search-input').fill(query);
}
const hrefs = locator => locator.evaluateAll(items => items.map(item => item.getAttribute('href')));
async function assertInView(page, selector) {
  await page.waitForFunction(selector => {
    const target = document.querySelector(selector)?.getBoundingClientRect();
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    return target && target.top >= (header?.bottom || 0) && target.bottom <= innerHeight;
  }, selector);
}

try {
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 1000 : 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    await check(`${width}: missing video uses a notice no taller than 110px`, async () => {
      await goto(page, '/academy/02');
      const notice = page.locator('.lesson-page').getByText('영상 공개 준비 중', { exact: true }).locator('..');
      const bounds = await notice.boundingBox();
      assert.ok(bounds && bounds.height <= 110, `notice height ${bounds?.height}px exceeds 110px`);
      assert.ok(await notice.getByText('지금은 아래 학습 요약을 먼저 읽어보세요', { exact: true }).isVisible());
      assert.equal(await page.locator('.youtube-player, iframe').count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: `${output}/lesson-${width}.png`, fullPage: true });
    });
    await check(`${width}: ranked 자료 results match visual, keyboard and full-page order`, async () => {
      await goto(page, '/'); await openSearch(page, '자료');
      const options = page.getByRole('option');
      const ranked = await hrefs(options);
      assert.equal(ranked.length, 24);
      assert.ok(await page.getByRole('status').filter({ hasText: '관련도 높은 상위 24개 결과' }).isVisible());
      assert.equal(ranked[0], '/guides', 'the library title match appears before related content');
      assert.equal(ranked[1], '/guides/reading-sources', 'the related guide remains a top title match');
      assert.match(ranked[2], /^\/support#faq-/u, 'FAQ title match follows library and guide');
      assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), await options.first().getAttribute('id'));
      assert.match(await options.first().innerText(), /가이드/u);
      await pressKey(page, 'ArrowDown');
      assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), await options.nth(1).getAttribute('id'));
      await pressKey(page, 'ArrowUp');
      await page.screenshot({ path: `${output}/search-${width}.png` });
      await pressKey(page, 'Enter');
      await page.waitForURL(base + ranked[0]);
      await goto(page, '/search?q=' + encodeURIComponent('자료'));
      await page.waitForFunction(() => document.querySelector('#search-page-query')?.value === '자료');
      assert.deepEqual(await hrefs(page.locator('main .search-page-result')), ranked);
      assert.ok(await page.getByRole('status').filter({ hasText: '관련도 높은 상위 24개 결과' }).isVisible());
      await openSearch(page, '자료');
      await pressKey(page, 'ArrowDown'); await pressKey(page, 'ArrowDown'); await pressKey(page, 'Enter');
      await page.waitForURL(base + ranked[2]);
      await page.waitForFunction(() => document.activeElement === document.querySelector(`${location.hash} summary`));
    });
    await check(`${width}: official card targets visible focused links and supports inquiry/back`, async () => {
      await goto(page, '/');
      const card = page.locator('.journey-grid a').filter({ hasText: '공식 사이트·자료 확인' });
      assert.equal(await card.getAttribute('href'), '/support#official-links');
      await card.focus(); await pressKey(page, 'Enter');
      await page.waitForURL(base + '/support#official-links');
      await assertInView(page, '#official-links');
      await page.waitForFunction(() => document.activeElement?.id === 'official-links');
      const official = page.getByRole('link', { name: /ODYSSEY 공식 홈페이지/u });
      assert.equal(await official.getAttribute('target'), '_blank');
      assert.match(await official.getAttribute('rel'), /noopener/u);
      await pressKey(page, 'Tab');
      assert.equal(await official.evaluate(element => document.activeElement === element), true, 'tab continues into official links');
      const inquiry = page.getByRole('link', { name: '이 사이트 운영 문의 안내', exact: true });
      assert.equal(await inquiry.getAttribute('href'), '/support#inquiry');
      await page.screenshot({ path: `${output}/official-${width}.png` });
      await inquiry.click(); await page.waitForURL(base + '/support#inquiry');
      await assertInView(page, '#inquiry-title');
      await page.waitForFunction(() => document.activeElement?.id === 'inquiry-title');
      assert.ok(await page.locator('#inquiry a[href^="mailto:"]').first().isVisible());
      await page.goBack(); await page.waitForURL(base + '/support#official-links');
      await assertInView(page, '#official-links');
      await page.waitForFunction(() => document.activeElement?.id === 'official-links');
      await page.goBack(); await page.waitForURL(base + '/');
      await card.click(); await page.waitForURL(base + '/support#official-links');
      await assertInView(page, '#official-links');
      await goto(page, '/');
      await goto(page, '/support#official-links');
      await assertInView(page, '#official-links');
      await page.waitForFunction(() => document.activeElement?.id === 'official-links');
      await goto(page, '/');
      await goto(page, '/support#inquiry');
      await page.waitForFunction(() => document.activeElement?.id === 'inquiry-title');
      await assertInView(page, '#inquiry-title');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    });
    await check(`${width}: empty, clear, aliases, FAQ focus and saved learning remain usable`, async () => {
      await goto(page, '/'); await openSearch(page);
      assert.equal(await page.getByRole('option').count(), 7);
      await page.locator('#global-search-input').fill('no-match-zzzz');
      assert.equal(await page.getByRole('option').count(), 0);
      await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
      assert.equal(await page.getByRole('option').count(), 7);
      await page.locator('#global-search-input').fill('node');
      const english = await hrefs(page.getByRole('option'));
      await page.locator('#global-search-input').fill('노드');
      assert.deepEqual(await hrefs(page.getByRole('option')), english);
      await page.locator('#global-search-input').fill('오디세이와 OneAI는 어떤 관계인가요?');
      await pressKey(page, 'Enter'); await page.waitForURL(base + '/support#faq-1');
      await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
      assert.equal(await page.locator('#faq-1').evaluate(element => element.open), true);
      await goto(page, '/academy/01');
      await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await waitForDocumentRequests(page);
      await page.reload({ waitUntil: 'networkidle' });
      assert.equal(await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).getAttribute('aria-pressed'), 'true');
      await goto(page, '/');
      await page.locator('.ecosystem-flow').scrollIntoViewIfNeeded();
      const approvedImages = page.locator('main img[src*="/brand/"]');
      assert.equal(await approvedImages.count(), 4, 'home retains approved OSEY imagery and ecosystem logos');
      for (const image of await approvedImages.all()) {
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(image => image.decode());
        assert.equal(await image.evaluate(image => image.complete && image.naturalWidth > 0), true);
      }
      await page.screenshot({ path: `${output}/home-${width}.png`, fullPage: true });
    });
    await context.close();
  }
  await check('no browser runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
  await browser.close();
}
