import assert from 'node:assert/strict';
import { launchBrowser, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const browser = await launchBrowser();
const evidence = [];
const loading = '검색 자료를 불러오는 중입니다.';
const failure = '검색 자료를 불러오지 못했어요. 다시 시도하거나 전체 검색을 이용해 주세요.';
const retry = '검색 자료 다시 불러오기';

async function fixture(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const initialScripts = new Set();
  page.on('request', request => {
    if (request.resourceType() === 'script') initialScripts.add(request.url());
  });
  await navigateDocument(page, `${base}/`, { waitUntil: 'networkidle' });
  return { context, page, initialScripts: new Set(initialScripts) };
}

try {
  for (const width of [1440, 390]) {
    const { context, page, initialScripts } = await fixture(width);
    let hold = true;
    const held = [];
    const coldScript = request => request.resourceType() === 'script' && !initialScripts.has(request.url());
    await page.route('**/_next/static/**', async route => {
      if (hold && coldScript(route.request())) held.push(route);
      else await route.continue();
    });
    const firstImport = page.waitForEvent('request', { predicate: coldScript });
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await firstImport;
    const dialog = page.locator('#global-search-dialog');
    const input = page.locator('#global-search-input');
    await page.getByText(loading, { exact: true }).waitFor();
    assert.equal(await dialog.evaluate(element => element.open), true, 'first click immediately opens search while loading');
    assert.equal(await input.evaluate(element => document.activeElement === element), true);
    assert.equal(await page.locator('.global-search-empty').count(), 0, 'loading must not announce zero matches');
    await input.fill('노드');
    assert.equal(await page.locator('[data-search-load-fallback]').getAttribute('href'), '/search?q=%EB%85%B8%EB%93%9C');
    await page.keyboard.press('Escape');
    assert.equal(await dialog.evaluate(element => element.open), false);
    assert.equal(await page.locator('button.global-search-toggle').evaluate(element => document.activeElement === element), true);
    hold = false;
    await Promise.all(held.map(route => route.continue()));
    await page.waitForLoadState('networkidle');
    assert.equal(await dialog.evaluate(element => element.open), false, 'completed import must not reopen dismissed search');
    await page.keyboard.press('ControlOrMeta+k');
    await input.fill('노드');
    await page.locator('#global-search-results a').first().waitFor();
    assert.equal(await page.locator('[data-search-load-fallback]').count(), 0);
    evidence.push({ width, initialScripts: initialScripts.size, deferredScriptRequests: held.length, slowLoad: 'passed' });
    await context.close();
  }

  {
    const { context, page, initialScripts } = await fixture(390);
    let failCatalog = true;
    let rejectedScriptRequests = 0;
    await page.route('**/_next/static/**', async route => {
      // The chunk runtime retries a failed script once internally. Keep the
      // import unavailable until the visitor explicitly chooses Retry.
      if (failCatalog && route.request().resourceType() === 'script' && !initialScripts.has(route.request().url())) {
        rejectedScriptRequests++;
        await route.abort('failed');
      } else await route.continue();
    });
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    const input = page.locator('#global-search-input');
    await input.fill('노드');
    await page.getByText(failure, { exact: true }).waitFor();
    assert.equal(await page.locator('#global-search-dialog').evaluate(element => element.open), true);
    assert.equal(await page.locator('[data-search-load-fallback]').getAttribute('href'), '/search?q=%EB%85%B8%EB%93%9C');
    failCatalog = false;
    await page.getByRole('button', { name: retry, exact: true }).click();
    await page.locator('#global-search-results a').first().waitFor();
    assert.equal(await input.inputValue(), '노드', 'retry keeps the visitor’s query');
    assert.equal(await input.evaluate(element => document.activeElement === element), true, 'retry returns focus to search');
    assert.equal(await page.getByRole('button', { name: retry, exact: true }).count(), 0);
    evidence.push({ failedLoadRetry: 'passed', rejectedScriptRequests });
    await context.close();
  }

  {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const page = await context.newPage();
    await navigateDocument(page, `${base}/`, { waitUntil: 'load' });
    assert.equal(await page.getByRole('button', { name: '통합 검색 열기', exact: true }).count(), 0, 'unavailable modal enhancement remains hidden');
    const native = page.locator('a.global-search-fallback');
    assert.equal(await native.count(), 1);
    assert.equal(await native.getAttribute('aria-label'), '통합 검색 열기');
    await native.click();
    await page.waitForURL(`${base}/search`);
    evidence.push({ nativeSearchFallback: 'passed' });
    await context.close();
  }
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  await browser.close();
}
