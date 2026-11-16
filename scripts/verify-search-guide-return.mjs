import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3027').replace(/\/$/u, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/search-guide-return-2026-11-08');
const locales = (process.env.TEST_LOCALES || 'ko').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const themes = (process.env.TEST_THEMES || 'light').split(',');
const origin = new URL(base).origin;
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
try {
  for (const locale of locales) for (const width of widths) for (const theme of themes) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const query = locale === 'ko' ? '노드' : JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'))['노드'];
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', colorScheme: theme, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    context.setDefaultTimeout(8000);
    await context.addInitScript(({ theme, origin }) => { if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme); }, { theme, origin });
    await context.route('**/*', route => {
      const r = route.request(), url = new URL(r.url());
      return url.origin === origin && ['GET', 'HEAD'].includes(r.method()) && !/\/(api|cdn-cgi)\//u.test(url.pathname) && r.resourceType() !== 'media' ? route.continue() : route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push({ locale, width, theme, message: e.message }));
    try {
      const target = `${prefix}/search?${new URLSearchParams({ q: query, shown: '48' })}`;
      await navigateDocument(page, base + target, { waitUntil: 'networkidle' });
      const selected = page.locator('#search-page-result-guide-node-basics');
      await selected.waitFor();
      await page.waitForFunction(() => document.querySelectorAll('main .search-page-result').length > 24);
      await selected.focus();
      await selected.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      const before = await selected.evaluate(e => ({ offset: e.getBoundingClientRect().top, scrollY }));
      const ids = await page.locator('main .search-page-result').evaluateAll(es => es.map(e => e.id));
      await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname === `${prefix}/guides/node-basics`);
      await page.waitForTimeout(500);
      const returnLink = page.locator('.guide-breadcrumb a').first();
      assert.equal(await returnLink.getAttribute('href'), target, 'A search-opened guide offers the exact query and expanded result window');
      assert.equal(await returnLink.getAttribute('data-search-return'), '');
      await page.goBack();
      await page.waitForURL(base + target);
      await page.waitForFunction(() => document.activeElement?.id === 'search-page-result-guide-node-basics');
      assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(es => es.map(e => e.id)), ids);
      assert.ok(Math.abs((await selected.boundingBox()).y - before.offset) < 15, 'Back retains result scroll position');
      await pressKey(page, 'Tab');
      assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'search-page-query', 'Next Tab continues within the result list');
      await page.locator(`footer a[href="${prefix}/start"]`).first().click();
      await page.waitForURL(url => url.pathname === `${prefix}/start`);
      await page.goBack(); await page.waitForURL(base + target);
      await page.waitForTimeout(300);
      assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'search-page-result-guide-node-basics', 'Consumed selection cannot take focus after unrelated footer navigation');
      await selected.focus();
      const beforeExplicit = await selected.evaluate(e => ({ offset: e.getBoundingClientRect().top, scrollY }));
      await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname === `${prefix}/guides/node-basics`);
      await page.locator('.guide-bottom [data-search-return]').click();
      await page.waitForURL(base + target);
      await page.waitForFunction(() => document.activeElement?.id === 'search-page-result-guide-node-basics');
      assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(es => es.map(e => e.id)), ids);
      assert.equal(await page.locator('#search-page-query').inputValue(), query);
      assert.ok(Math.abs((await selected.boundingBox()).y - beforeExplicit.offset) < 15, 'Visible return retains result scroll position');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: path.join(output, `${locale}-${width}-${theme}-returned.png`) });
      const returnLabels = { ko: '검색 결과로 돌아가기', en: 'Back to search results', 'zh-CN': '返回搜索结果', ja: '検索結果に戻る', es: 'Volver a los resultados de búsqueda', id: 'Kembali ke hasil pencarian', vi: 'Quay lại kết quả tìm kiếm' };
      // Native Back includes distinct result, reading and video actions.
      for (const selector of ['.search-page-result[href*="/academy/"]', '[data-search-reading-link]', '[data-search-video-link]', '#search-page-result-qa-node-price-supply', '.search-page-result[href$="/nodes"]']) {
        const action = page.locator(selector).first();
        assert.ok(await action.count(), `A real matching search action exists: ${selector}`);
        if (selector === '#search-page-result-qa-node-price-supply') {
          const faq = new URL(await action.getAttribute('href'), base);
          assert.equal(faq.pathname, `${prefix}/support`); assert.equal(faq.hash, '#qa-node-price-supply');
        }
        await action.focus();
        const id = await action.getAttribute('id');
        await pressKey(page, 'Enter');
        await page.waitForURL(url => url.pathname !== `${prefix}/search`);
        await page.goBack();
        await page.waitForURL(base + target);
        await page.waitForFunction(id => document.activeElement?.id === id, id);
      }
      const stockfiSearch = `${prefix}/search?q=StockFi&shown=48`;
      const stockfiReading = `${prefix}/academy/08?${new URLSearchParams({ from: stockfiSearch })}#stockfi-update`;
      const stockfiResultId = 'search-page-result-lesson-08-stockfi-update';
      await navigateDocument(page, base + stockfiSearch, { waitUntil: 'networkidle' });
      await page.locator(`#${stockfiResultId}`).click();
      await page.waitForURL(base + stockfiReading);
      await page.locator('#stockfi-update [data-project-guide-entry]').click();
      await page.waitForURL(url => url.pathname === `${prefix}/guides/stockfi-overview`);
      const stockfiBack = page.locator('.guide-breadcrumb [data-project-guide-return="lesson-08"]');
      await stockfiBack.waitFor();
      assert.equal(await stockfiBack.getAttribute('href'), stockfiReading);
      await waitForDocumentRequests(page);
      await stockfiBack.click();
      await page.waitForURL(base + stockfiReading);
      await page.locator('main [data-search-return]').first().click();
      await page.waitForURL(base + stockfiSearch);
      await page.waitForFunction(id => document.activeElement?.id === id, stockfiResultId);
      assert.equal(await page.locator('#search-page-query').inputValue(), 'StockFi');
      await navigateDocument(page, base + target, { waitUntil: 'networkidle' });
      // Modified opening leaves the originating history entry intact. Its new
      // tab still offers a safe visible return without any saved coordinates.
      const nativeModifiers = browser.browserType().name() === 'chromium';
      // macOS MiniBrowser treats Playwright's middle-click as same-tab navigation.
      // Chrome covers actual modified opening; WebKit verifies the exact href in
      // a fresh page, with the same origin-history and return assertions.
      for (const options of nativeModifiers ? [{ button: 'middle' }, { modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] }] : [null]) {
        const stateBefore = await page.evaluate(() => JSON.stringify(history.state));
        let child;
        if (options) {
          const opened = context.waitForEvent('page');
          await selected.click(options);
          child = await opened;
        } else {
          child = await context.newPage();
          await navigateDocument(child, new URL(await selected.getAttribute('href'), base).href, { waitUntil: 'networkidle' });
        }
        child.setDefaultTimeout(8000);
        await child.waitForURL(url => url.pathname === `${prefix}/guides/node-basics`);
        const back = child.locator('.guide-breadcrumb [data-search-return]');
        await back.waitFor();
        assert.equal(await back.getAttribute('href'), target);
        assert.equal((await back.innerText()).trim(), returnLabels[locale]);
        assert.equal(await page.evaluate(() => JSON.stringify(history.state)), stateBefore);
        await back.click();
        await child.waitForURL(base + target);
        await child.waitForFunction(() => document.activeElement?.id === 'search-page-result-guide-node-basics');
        await waitForDocumentRequests(child);
        await child.close();
      }
      // A fresh direct guide can return to a result status when its declared
      // query does not contain that guide; it cannot revive an unrelated row.
      await navigateDocument(page, base + `${prefix}/guides/node-basics?${new URLSearchParams({ from: `${prefix}/search?q=no-match-zzzz` })}`, { waitUntil: 'networkidle' });
      await page.locator('.guide-breadcrumb [data-search-return]').click();
      await page.waitForFunction(() => document.activeElement?.id === 'search-page-results-status');
      assert.equal(await page.locator('#search-page-query').inputValue(), 'no-match-zzzz');
      // Raw encoded aliases and duplicate origins keep the library fallback.
      for (const search of [`%66rom=${encodeURIComponent(target)}`, `from=${encodeURIComponent(target)}&from=${encodeURIComponent(target)}`]) {
        await navigateDocument(page, base + `${prefix}/guides/node-basics?${search}`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('[data-search-return]').count(), 0);
        assert.equal(await page.locator('.guide-breadcrumb a').first().getAttribute('href'), `${prefix}/guides`);
      }

      const earlyDraftCase = locale === 'ko' && width === 390 && theme === 'light';
      if (earlyDraftCase) {
        await navigateDocument(page, base + target, { waitUntil: 'networkidle' });
        await selected.focus(); await pressKey(page, 'Enter');
        await page.waitForURL(url => url.pathname === `${prefix}/guides/node-basics`);
        await page.evaluate(() => {
          window.__searchEarlyDraft = false;
          window.addEventListener('popstate', () => {
            let observer;
            const intervene = () => {
              const field = document.getElementById('search-page-query');
              if (!(field instanceof HTMLInputElement) || !field.getClientRects().length) return;
              field.focus({ preventScroll: true }); field.value = 'reader draft';
              field.dispatchEvent(new Event('input', { bubbles: true }));
              window.__searchEarlyDraft = true; observer?.disconnect();
            };
            observer = new MutationObserver(intervene);
            observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden'] });
            intervene();
          }, { once: true, capture: true });
        });
        await page.goBack(); await page.waitForURL(base + target);
        await page.waitForFunction(() => window.__searchEarlyDraft && document.activeElement?.id === 'search-page-query');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
        assert.equal(await page.locator('#search-page-query').inputValue(), 'reader draft');
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'search-page-query', 'Early reader focus survives deferred restoration');
        await page.locator(`footer a[href="${prefix}/start"]`).first().click();
        await page.waitForURL(url => url.pathname === `${prefix}/start`);
        await page.goBack(); await page.waitForURL(base + target);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
        assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'search-page-result-guide-node-basics', 'Cancelled restoration cannot replay after unrelated navigation');
      }
      results.push({ locale, width, theme, status: 'PASS', target, before, language: await page.locator('html').getAttribute('lang'), earlyDraftCase, modifiedOpening: nativeModifiers ? 'native middle and primary modifier' : 'MiniBrowser physical opening unsupported; exact href in fresh page' });
    } catch (e) {
      results.push({ locale, width, theme, status: 'FAIL', error: e.stack, url: page.url() });
      await page.screenshot({ path: path.join(output, `${locale}-${width}-${theme}-failure.png`) });
      process.exitCode = 1;
    } finally { await waitForDocumentRequests(page); await context.close(); }
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors }, null, 2));
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
for (const result of results) console.log(`${result.status} ${result.locale} ${result.width} ${result.theme}${result.error ? '\n' + result.error : ''}`);
