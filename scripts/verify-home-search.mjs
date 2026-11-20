import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/home-search');
const browser = await launchBrowser();
const errors = [];
const results = [];
const startingLinks = ['/start', '/about', '/academy', '/nodes', '/staking', '/guides', '/support', '/support#site-help-videos', '/game?lang=ko', '/sea', '/academy/bitcoin', '/academy/bitcoin/resources'];
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = watch(await context.newPage());
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });

function watch(target) { target.on('pageerror', error => errors.push(error.message)); return target; }
async function goto(target, route) {
  const response = await navigateDocument(target, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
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
async function settledAnimations(selector) {
  try {
    await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations({ subtree: true })
      .every(animation => !Number.isFinite(animation.effect?.getComputedTiming().endTime) || ['finished', 'idle'].includes(animation.playState)), selector, { timeout: 5000 });
  } catch (error) {
    const animations = await page.locator(selector).evaluate(element => element.getAnimations({ subtree: true }).map(animation => ({
      name: animation.animationName || '', state: animation.playState,
      endTime: String(animation.effect?.getComputedTiming().endTime),
      target: animation.effect?.target instanceof Element ? animation.effect.target.outerHTML.slice(0, 160) : '',
    })));
    throw new Error(`${error.message}; pending animations in ${selector}: ${JSON.stringify(animations)}`, { cause: error });
  }
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

try {
  await check('home Academy title searches the unified index and preserves the typed query', async () => {
    await submitHome('오디세이, 어떤 프로젝트인가요?');
    await dialogReady();
    assert.equal(await page.locator('#search-result-lesson-01').getAttribute('href'), '/academy/01#video-01', 'the lesson result opens its published video');
    assert.equal(await page.locator('[data-search-reading-link]').getAttribute('href'), '/academy/01#lesson-summary', 'the companion action opens the reading summary');
    assert.equal(new URL(page.url()).pathname, '/');
    assert.equal(await page.locator('#global-search-input').inputValue(), '오디세이, 어떤 프로젝트인가요?');
    assert.equal(await page.locator('#home-search').inputValue(), '오디세이, 어떤 프로젝트인가요?');
    assert.equal(await page.locator('#global-search-dialog').count(), 1);
    assert.equal(await page.locator('dialog[open]').count(), 1, 'search is the only open dialog');
    const duplicates = await page.locator('[id]').evaluateAll(items => items.map(item => item.id).filter((id, i, all) => all.indexOf(id) !== i));
    assert.deepEqual(duplicates, []);
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => document.activeElement?.id === 'home-search');
    assert.equal(await page.locator('#home-search').inputValue(), '오디세이, 어떤 프로젝트인가요?');
  });
  await check('home and full search preserve Korean composition until the next Enter', async () => {
    const webkit = browser.browserType().name() === 'webkit';
    if (webkit) await page.setViewportSize({ width: 390, height: 844 });
    const cdp = webkit ? null : await context.newCDPSession(page);
    try {
      for (const [route, id] of [['/', 'home-search'], ['/search?q=OneAI', 'search-page-query']]) {
        await goto(page, route);
        await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
        const input = page.locator(`#${id}`);
        for (const key of ['Enter', 'Escape']) {
          await input.fill('노');
          if (cdp) await cdp.send('Input.imeSetComposition', { text: '드', selectionStart: 1, selectionEnd: 1 });
          else await input.dispatchEvent('compositionstart', { bubbles: true, data: '' });
          await input.evaluate((element, key) => {
            delete element.dataset.testComposingKey;
            element.ownerDocument.addEventListener('keydown', event => {
              if (event.key === key) element.dataset.testComposingKey = String(event.defaultPrevented);
            }, { once: true });
          }, key);
          await page.keyboard.press(key);
          assert.equal(await input.getAttribute('data-test-composing-key'), 'true', `${route}: composing ${key} must not activate the search field's native action`);
          assert.equal(await page.locator('#global-search-dialog').getAttribute('open'), null);
          assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, route);
          assert.ok((await input.inputValue()).startsWith('노'));
          if (cdp) await cdp.send('Input.imeSetComposition', { text: '', selectionStart: 0, selectionEnd: 0 });
          else await input.dispatchEvent('compositionend', { bubbles: true, data: '드' });
        }
        await input.fill('노드');
        await page.keyboard.press('Enter');
        if (id === 'home-search') {
          await dialogReady();
          assert.equal(await page.locator('#global-search-input').inputValue(), '노드');
        } else {
          await page.waitForURL(url => url.pathname === '/search' && url.searchParams.get('q') === '노드');
        }
      }
    } finally {
      await cdp?.detach();
      if (webkit) await page.setViewportSize({ width: 1440, height: 1080 });
    }
  });
  await check('home node aliases return the same four content groups as header search', async () => {
    await submitHome('node'); await dialogReady();
    for (const kind of ['페이지', '가이드', '학습', '질문']) assert.ok(await page.locator('.global-search-kind').filter({ hasText: new RegExp(`^${kind}$`) }).count() > 0, kind);
    const english = await hrefs(page, '#global-search-results a');
    for (const destination of ['/nodes', '/guides/node-basics', '/academy/05#video-02', '/support#qa-node-price-supply']) assert.ok(english.includes(destination), destination);
    await pressKey(page, 'Escape');
    await submitHome('노드'); await dialogReady();
    assert.deepEqual(await hrefs(page, '#global-search-results a'), english);
    await pressKey(page, 'Escape');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
    await page.locator('#global-search-input').fill('node');
    assert.deepEqual(await hrefs(page, '#global-search-results a'), english);
    await pressKey(page, 'ArrowDown');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), await page.getByRole('option').nth(1).getAttribute('id'));
    await pressKey(page, 'ArrowUp');
    for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await pressKey(page, key);
      assert.ok(await page.evaluate(() => document.querySelector('#global-search-dialog').contains(document.activeElement)));
    }
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '통합 검색 열기');
  });
  await check('home FAQ search navigates to the answer and restores answer focus', async () => {
    await submitHome('오디세이와 OneAI는 어떤 관계인가요?'); await dialogReady();
    assert.equal(await page.locator('#global-search-results a').first().getAttribute('href'), '/support#qa-project-structure');
    await pressKey(page, 'Enter');
    await page.waitForURL(`${base}/support#qa-project-structure`);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-project-structure summary'));
    assert.equal(await page.locator('#qa-project-structure').evaluate(item => item.open), true);
  });
  await check('empty and unmatched home queries keep useful states and reusable keyboard dismissal', async () => {
    await submitHome(''); await dialogReady();
    assert.deepEqual(await hrefs(page, '#global-search-results a'), startingLinks);
    assert.equal(await page.locator('.global-search-kind').filter({ hasText: /^페이지$/ }).count(), startingLinks.length);
    await pressKey(page, 'Escape');
    await submitHome('no-match-zzzz'); await dialogReady();
    assert.equal(await page.getByRole('option').count(), 0);
    assert.ok(await page.getByText('일치하는 내용을 찾지 못했어요.', { exact: true }).isVisible());
    await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
    assert.deepEqual(await hrefs(page, '#global-search-results a'), startingLinks);
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => document.activeElement?.id === 'home-search');
    assert.equal(await page.locator('#home-search').inputValue(), 'no-match-zzzz');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).focus();
    await pressKey(page, 'Control+k'); await dialogReady();
    assert.equal(await page.locator('#global-search-input').inputValue(), '');
    await pressKey(page, 'Escape');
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
    await pressKey(page, 'Escape');
  });
  await check('native home submission without JavaScript preserves the query URL and honest static starting links', async () => {
    const native = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const target = watch(await native.newPage()); target.setDefaultTimeout(5000);
    try {
      await goto(target, '/');
      await target.locator('#home-search').fill('오디세이, 어떤 프로젝트인가요?');
      await target.locator('#home-search').press('Enter');
      await target.waitForURL(url => url.pathname === '/search' && url.searchParams.get('q') === '오디세이, 어떤 프로젝트인가요?');
      const assertStartingLinks = async () => {
        assert.deepEqual(await hrefs(target, 'main .search-page-result'), startingLinks);
        assert.equal(await target.locator('main').getByLabel('가이드·학습·질문 통합 검색', { exact: true }).inputValue(), '');
        assert.ok(await target.getByText('검색은 JavaScript가 켜진 브라우저에서 사용할 수 있어요. 아래 주요 페이지에서 원하는 내용을 살펴보세요.', { exact: true }).isVisible());
        assert.equal(await target.locator('main a[href="/academy/01"]').count(), 0, 'static HTML must not claim that the submitted query was processed');
      };
      await assertStartingLinks();
      await target.reload({ waitUntil: 'networkidle' });
      await assertStartingLinks();
      await goto(target, '/search?q=node');
      await assertStartingLinks();
      await goto(target, '/search?q=%EB%85%B8%EB%93%9C');
      await assertStartingLinks();
      await goto(target, '/search');
      await assertStartingLinks();
      await goto(target, '/search?q=no-match-zzzz');
      await assertStartingLinks();
      await target.locator('main .search-page-result[href="/academy"]').click();
      await target.waitForURL(`${base}/academy`);
      assert.equal(await target.locator('.lesson-list article a').count(), 8, 'the no-JavaScript starting catalog keeps real curriculum navigation');
    } finally { await native.close(); }
  });
  await check('home submission falls back to the full search page when the dialog cannot open', async () => {
    const fallback = await browser.newContext();
    await fallback.addInitScript(() => { Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined, configurable: true }); });
    const target = watch(await fallback.newPage()); target.setDefaultTimeout(5000);
    try {
      await goto(target, '/');
      await target.locator('#home-search').fill('오디세이, 어떤 프로젝트인가요?');
      await target.locator('.home-search button[type="submit"]').click();
      await target.waitForURL(url => url.pathname === '/search' && url.searchParams.get('q') === '오디세이, 어떤 프로젝트인가요?');
      // Native URL arrival precedes the static search page's client query/results commit.
      await target.waitForFunction(query => document.querySelector('#search-page-query')?.value === query &&
        document.getElementById('search-page-result-lesson-01') !== null, '오디세이, 어떤 프로젝트인가요?');
      const from = '/search?' + new URLSearchParams({ q: '오디세이, 어떤 프로젝트인가요?' });
      const origin = new URLSearchParams({ from });
      assert.equal(await target.locator('#search-page-result-lesson-01').getAttribute('href'), `/academy/01?${origin}#video-01`);
      assert.equal(await target.locator('#search-page-result-lesson-01-reading').getAttribute('href'), `/academy/01?${origin}#lesson-summary`);
    } finally { await fallback.close(); }
  });
  await check('full search escapes and bounds URL input and keeps FAQ destinations', async () => {
    const query = '<img src=x onerror=alert(1)>';
    await goto(page, `/search?q=${encodeURIComponent(query)}`);
    assert.equal(await page.locator('main img').count(), 0);
    assert.equal(await page.locator('main').getByLabel('가이드·학습·질문 통합 검색', { exact: true }).inputValue(), query);
    await goto(page, `/search?q=${'x'.repeat(170)}`);
    assert.equal((await page.locator('main').getByLabel('가이드·학습·질문 통합 검색', { exact: true }).inputValue()).length, 160);
    const searchPath = '/search?' + new URLSearchParams({ q: '오디세이와 OneAI는 어떤 관계인가요?' });
    await goto(page, searchPath);
    const result = page.locator('#search-page-result-qa-project-structure');
    const faqHref = '/support?' + new URLSearchParams({ from: searchPath }) + '#qa-project-structure';
    assert.equal(await result.getAttribute('href'), faqHref);
    await result.click();
    await page.waitForURL(base + faqHref);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-project-structure summary'));
    assert.equal(await page.locator('#qa-project-structure').evaluate(item => item.open), true);
    await page.locator('#qa-project-structure [data-search-return]').click();
    await page.waitForURL(base + searchPath);
    await page.waitForFunction(() => document.activeElement?.id === 'search-page-result-qa-project-structure');
  });
  await check('full search query follows reset navigation after editing the field', async () => {
    await goto(page, '/search?q=no-match-zzzz');
    await page.locator('main').getByLabel('가이드·학습·질문 통합 검색', { exact: true }).fill('edited query');
    await page.getByRole('link', { name: '검색 초기화', exact: true }).click();
    await page.waitForURL(`${base}/search`);
    // History changes before the input effect and result tree reflect the reset query.
    await page.waitForFunction(count => document.querySelector('#search-page-query')?.value === '' &&
      document.querySelectorAll('main .search-page-result').length === count, startingLinks.length);
    assert.equal(await page.locator('main').getByLabel('가이드·학습·질문 통합 검색', { exact: true }).inputValue(), '');
    assert.deepEqual(await hrefs(page, 'main .search-page-result'), startingLinks);
  });
  await check('home and full search retain responsive layout and accessible light/dark controls', async () => {
    for (const theme of ['light', 'dark']) {
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 1080 });
        await submitHome('node'); await dialogReady();
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
        // Settle the tested dialog without waiting on unrelated home decorations.
        await settledAnimations('#global-search-dialog');
        const layout = await page.evaluate(() => {
          const dialog = document.querySelector('#global-search-dialog');
          return { viewport: innerWidth, document: document.documentElement.scrollWidth, dialogScroll: dialog.scrollWidth, dialogClient: dialog.clientWidth, overflowing: [...document.querySelectorAll('body *')].filter(item => item.getBoundingClientRect().right > innerWidth + 1).map(item => ({ tag: item.tagName, id: item.id, class: item.className, right: item.getBoundingClientRect().right })).slice(0, 12) };
        });
        assert.equal(layout.document > layout.viewport + 1 || layout.dialogScroll > layout.dialogClient + 1, false, `home dialog ${theme}/${width}: ${JSON.stringify(layout)}`);
        if (width === 320) assert.ok(await page.locator('.header-tools > .icon-button').evaluateAll(items => items.every(item => { const rect = item.getBoundingClientRect(); return rect.width >= 44 && rect.height >= 44; })), `44px header controls ${theme}/${width}`);
        const dialogAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(dialogAudit.violations.map(item => item.id), []);
        await page.screenshot({ path: `${output}/home-search-dialog-${theme}-${width}.png` });
        await page.bringToFront(); await pressKey(page, 'Escape');
        await goto(page, '/search?q=node');
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
        await settledAnimations('main');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `full search ${theme}/${width}`);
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
