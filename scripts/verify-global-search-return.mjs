import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument } from './browser-engine.mjs';
const browser = await launchBrowser();
const evidence = [];
try {
 for (const width of [1440, 390]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  await navigateDocument(page, `${process.env.TEST_BASE_URL || 'http://127.0.0.1:3001'}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  const input = page.locator('#global-search-input');
  await input.fill('노드');
  const link = page.locator('#global-search-results a[href^="/guides/"]').last();
  const id = await link.getAttribute('id');
  await link.scrollIntoViewIfNeeded();
  const scroll = await page.locator('#global-search-results').evaluate(el => el.scrollTop);
  const destination = await link.getAttribute('href');
  await link.click();
  await page.waitForURL('**/guides/**');
  await page.goBack();
  await page.waitForTimeout(600);
  const actual = await input.inputValue();
  const opened = await page.locator('#global-search-dialog').evaluate(el => el.open);
  evidence.push({ width, actual, opened, id });
  assert.equal(opened, true, 'Back must reopen originating search');
  assert.equal(actual, '노드', 'Back must restore search query');
  assert.equal(await input.getAttribute('aria-activedescendant'), id);
  assert.equal(await input.evaluate(element => document.activeElement === element), true, 'Back restores input focus');
  assert.ok(Math.abs(await page.locator('#global-search-results').evaluate(el => el.scrollTop) - scroll) < 3, 'results scroll restores');
  const screenshots = process.env.TEST_SCREENSHOT_DIR || 'test-results/search-saved-portrait/search';
  await fs.mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: `${screenshots}/search-return-${width}.png` });
  await page.goForward();
  await page.waitForURL(`**${destination}`);
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), false);
  await page.goBack();
  await page.waitForTimeout(400);
  assert.equal(await input.inputValue(), '노드');
  await input.fill('가입');
  assert.equal(await input.inputValue(), '가입');
  await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
  assert.equal(await input.inputValue(), '');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), false);
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  assert.equal(await input.inputValue(), '', 'explicit new search starts fresh');
  await input.fill('노드');
  const beforeUrl = page.url();
  const beforeLength = await page.evaluate(() => history.length);
  await input.fill('가입');
  assert.equal(page.url(), beforeUrl);
  assert.equal(await page.evaluate(() => history.length), beforeLength, 'typing creates no history entries');
  // Modified clicks must leave the active search and selection in the origin tab.
  const modifiedLink = page.locator('#global-search-results a[href^="/guides/"]').first();
  const modifiedHref = await modifiedLink.getAttribute('href');
  // A modifier-opened browser tab has no opener on Chrome/macOS, so it emits
  // context.page rather than page.popup. Still verify the real destination.
  const popupPromise = page.context().waitForEvent('page');
  await modifiedLink.click({ modifiers: ['ControlOrMeta'] });
  const popup = await popupPromise;
  await popup.waitForURL(`**${modifiedHref}`);
  await popup.close();
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), true);
  assert.equal(await input.inputValue(), '가입');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { history.replaceState({ ...history.state, odysseySearchReturnV1: { query: 'bad', url: location.pathname, selectedId: 'missing', scroll: Infinity } }, ''); history.pushState(null, '', '#unrelated'); });
  await page.goBack();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), false, 'malformed traversal remains closed');
  await navigateDocument(page, `${process.env.TEST_BASE_URL || 'http://127.0.0.1:3001'}/support`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  await input.fill('노드');
  const faqLink = page.locator('#global-search-results a[href^="/support#faq-"]').first();
  const faqHref = await faqLink.getAttribute('href');
  await faqLink.click();
  // Closing the dialog precedes Next's asynchronous hash commit. Back must
  // start from the actual focused FAQ destination, including on a cold route.
  await page.waitForURL(url => url.pathname + url.hash === faqHref);
  await page.waitForFunction(() => document.activeElement === document.querySelector(`${location.hash} summary`));
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), false);
  await page.goBack();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#global-search-dialog').evaluate(el => el.open), true, 'FAQ hash Back restores origin search');
  assert.equal(await input.inputValue(), '노드');
  await page.close();
 }
} finally {
 await fs.mkdir('test-results/search-saved-portrait', { recursive: true });
 await fs.writeFile(process.env.SEARCH_RETURN_EVIDENCE || 'test-results/search-saved-portrait/search-browser.json', JSON.stringify(evidence, null, 2));
 await browser.close();
}
