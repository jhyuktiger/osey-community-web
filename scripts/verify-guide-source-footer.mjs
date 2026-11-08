import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { analyticsCopy } from '../src/i18n/analytics-copy.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Local interactions run only in disposable contexts. Public mode deliberately
// limits itself to documents, links and native footer disclosure.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7575').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname);
const passive = process.env.TEST_PASSIVE === '1';
assert.ok(local || passive, 'Non-local checks require TEST_PASSIVE=1; no production inputs or state writes');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/guide-source-footer/browser/${engine}${passive ? '-public' : '-local'}`);
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const positionKey = 'odyssey-osey-guide-list-position-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const readingKey = 'odyssey-osey-reading-progress-v1';
const filtered = locale => routeFor(locale, '/guides?q=node&topic=nodes&sort=title&view=grid');
const results = [], errors = [], privacy = [], measurements = [], fonts = [];
const noScriptPages = new WeakSet();
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(fragment => fragment && name.includes(fragment))) return;
  try { const detail = await run(); results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`); }
  catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1;
  }
}

async function fixture(width = 390, { javaScriptEnabled = !passive, theme, blockedStorage = false } = {}) {
  assert.ok(!passive || (!theme && !blockedStorage), 'Public mode never seeds preferences or storage fixtures');
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, serviceWorkers: 'block' });
  context.setDefaultTimeout(7000);
  await context.addInitScript(({ theme, blockedStorage }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (theme) try { localStorage.setItem('odyssey-concept-theme', theme); } catch { /* Opaque initial about:blank has no storage. */ }
    if (blockedStorage) for (const method of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        if (this === window.sessionStorage) throw new DOMException('QA restricted session storage', 'SecurityError');
        return original.apply(this, args);
      };
    }
  }, { theme, blockedStorage });
  const observed = [], blocked = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method()) || /(?:google-analytics|googletagmanager|cloudflareinsights)\.com/u.test(url.hostname) ||
      /\/(?:api\/(?:usage|presence)|cdn-cgi\/rum)(?:\/|$)/u.test(url.pathname)) {
      blocked.push({ method: request.method(), url: request.url() }); return route.abort();
    }
    if (/youtube(?:-nocookie)?\.com$/u.test(url.hostname) && url.pathname.startsWith('/embed/')) {
      blocked.push({ method: request.method(), url: request.url(), reason: 'no playback transport' }); return route.abort();
    }
    return route.continue();
  });
  context.on('page', page => {
    // Snapshot transport metadata while popup targets still exist.
    page.on('request', request => observed.push({ request,
      headers: request.allHeaders().catch(error => ({ captureError: error.message })),
      response: request.response().catch(() => null) }));
    page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
    page.on('response', response => {
      if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
    });
  });
  const page = await context.newPage();
  if (!javaScriptEnabled) noScriptPages.add(page);
  let failure;
  return { context, page, javaScriptEnabled, async finish(name, run) {
    try { return await run(); }
    catch (error) {
      failure = error;
      await page.screenshot({ path: path.join(output, `FAIL-${name.replace(/[^a-z0-9]+/giu, '-').slice(0, 150)}.png`), fullPage: true }).catch(() => {});
      throw error;
    } finally {
      try {
        await waitForDocumentRequests(page);
        const requests = await Promise.all(observed.filter(({ request }) => new URL(request.url()).origin === origin).map(async ({ request, headers, response }) => ({
          url: request.url(), method: request.method(), headers: await headers, resource: request.resourceType(),
          failure: request.failure()?.errorText, status: (await response)?.status() ?? null,
        })));
        const outgoing = requests.filter(request => !(javaScriptEnabled === false && request.resource === 'script' && request.failure === 'csp' && request.status === null));
        assert.ok(outgoing.length, 'A first-party document was checked');
        for (const request of outgoing) {
          assert.equal(request.headers.dnt, '1', `DNT header: ${request.url}`);
          assert.equal(request.headers['sec-gpc'], '1', `GPC header: ${request.url}`);
          assert.ok(['GET', 'HEAD'].includes(request.method), 'No first-party mutation escaped routing');
        }
        if (javaScriptEnabled) assert.deepEqual(await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl })), { dnt: '1', gpc: true });
        // Cloudflare may inject its unconditional RUM loader in public HTML.
        // It remains blocked, while application analytics/mutations must be absent.
        const metricAttempts = blocked.filter(request => !request.reason && !(passive && request.method === 'GET' &&
          (/^(?:static\.)?cloudflareinsights\.com$/u.test(new URL(request.url).hostname) || new URL(request.url).pathname === '/cdn-cgi/rum')));
        assert.deepEqual(metricAttempts, [], 'DNT/GPC suppress measurement and mutation attempts before routing');
        privacy.push({ name, firstPartyRequests: outgoing.length, blocked, headers: { DNT: '1', 'Sec-GPC': '1' }, javaScriptEnabled });
      } catch (error) { if (!failure) throw error; errors.push({ name, privacyFailure: error.message }); }
      finally { await context.close(); }
    }
  } };
}

async function settled(page, js = !noScriptPages.has(page)) {
  await waitForDocumentRequests(page);
  await page.evaluate(async enabled => {
    await document.fonts.ready;
    if (enabled) await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, js);
  const observed = await page.evaluate(() => { const css = getComputedStyle(document.body); return { status: document.fonts.status,
    body: css.fontFamily, fontSize: css.fontSize, available: document.fonts.check(`${css.fontSize} ${css.fontFamily}`, document.documentElement.lang === 'ko' ? '자료 가이드' : 'V5 presentation'),
    declared: [...document.fonts].map(font => ({ family: font.family, weight: font.weight, status: font.status })) }; });
  assert.equal(observed.status, 'loaded', 'Page fonts have settled');
  assert.ok(observed.body.includes('Avenir Next'), 'Actual site system-font stack is active');
  assert.equal(observed.available, true, 'Actual page font stack is ready');
  assert.ok(observed.declared.every(font => font.status === 'loaded'), 'Every declared webfont is ready (site currently uses system fonts)');
  fonts.push({ url: page.url(), ...observed });
}

async function go(page, locale, route, js = !noScriptPages.has(page)) {
  const url = base + routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, url, { waitUntil: 'load' }), route);
  await settled(page, js);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function libraryReady(page, target) {
  const q = new URL(target, base).searchParams.get('q') || '';
  await page.waitForFunction(({ q, target }) => document.querySelector('#guide-search')?.value === q &&
    document.querySelector('.library-guide h3 a')?.getAttribute('href')?.includes(`from=${encodeURIComponent(target)}`), { q, target });
  await settled(page);
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target, 'Filter URL survives hydration');
  if (new URL(target, base).searchParams.get('view') === 'grid') assert.equal(await page.locator('.library-results').evaluate(element => element.classList.contains('library-grid')), true, 'Grid view is selected');
}

async function detailReady(page, target) {
  await page.locator('.guide-detail h1').waitFor();
  await page.waitForFunction(target => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === target &&
    document.querySelector('.guide-bottom a')?.getAttribute('href') === target, target);
  await settled(page);
}

async function openResult(page, target, id = 'node-purchase') {
  const row = page.locator(`[data-guide-id="${id}"]`), link = row.locator('h3 a');
  await link.scrollIntoViewIfNeeded();
  // Put the original card well inside the viewport, independently of auto-scroll.
  await row.evaluate(element => window.scrollBy(0, element.getBoundingClientRect().top - 210));
  await settled(page);
  const before = await row.evaluate(element => ({ id: element.dataset.guideId, offset: element.getBoundingClientRect().top, scrollY }));
  assert.ok(before.scrollY > 200, 'Fixture records a meaningful nonzero list position');
  await link.click(); await detailReady(page, target);
  const record = await page.evaluate(key => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } }, positionKey);
  if (record) assert.equal(record.id, id, 'Only the original list card is recorded');
  return before;
}

async function related(page, target, expectedId) {
  const link = page.locator('#guide-related a');
  const href = await link.getAttribute('href');
  assert.equal(new URL(href, base).pathname.split('/').at(-1), expectedId);
  assert.equal(new URL(href, base).searchParams.get('from'), target, 'Related link retains the original filter origin');
  await link.click(); await detailReady(page, target);
}

async function returnToRow(page, target, before, selector) {
  await page.locator(selector).click(); await libraryReady(page, target);
  await page.waitForFunction(({ id, offset }) => {
    const row = document.querySelector(`[data-guide-id="${id}"]`);
    return row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
  }, before);
  const after = await page.locator(`[data-guide-id="${before.id}"]`).evaluate(element => ({ offset: element.getBoundingClientRect().top, scrollY }));
  assert.ok(Math.abs(after.offset - before.offset) < 12, 'Original card restored within 12px');
  assert.equal(await page.locator('#guide-search').evaluate(element => document.activeElement === element), false, 'Return does not steal search focus');
  measurements.push({ target, before, after, selector });
}

async function noOverflow(page, label) {
  const geometry = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  measurements.push({ label, ...geometry });
  assert.ok(geometry.documentWidth <= geometry.width + 1, `${label}: no horizontal overflow`);
}

const sourceCases = [
  { id: 'node-basics', fragment: '#page=39', pages: '39' },
  { id: 'staking-terms', fragment: '#page=38', pages: '38' },
  { id: 'vip-rewards', fragment: '#page=37', pages: '37' },
  { id: 'node-conditions', fragment: '#page=21', pages: '21, 39, 48–51' },
  { id: 'project-overview', fragment: '#page=16', pages: '16–19, 33–35, 41, 54' },
  { id: 'reading-sources', fragment: '', pages: null },
  { id: 'update-check', fragment: '', pages: null },
];
const sourceLabels = {
  ko: { start: 'V5 발표자료', full: 'V5 발표자료 전체 원문 보기', language: '원문: 한국어 · 일부 영어', tab: '새 탭에서 열림' },
  en: { start: 'View V5 presentation', full: 'View complete V5 presentation', language: 'Original: Korean · some English', tab: 'Opens in a new tab' },
  'zh-CN': { start: '查看V5演示资料', full: '查看完整V5演示资料', language: '原文：韩语 · 部分英语', tab: '在新标签页打开' },
  ja: { start: 'V5発表資料', full: 'V5発表資料の全文を見る', language: '原文：韓国語 · 一部英語', tab: '新しいタブで開きます' },
  es: { start: 'Ver presentación V5', full: 'Ver presentación V5 completa', language: 'Original: coreano · partes en inglés', tab: 'Se abre en una pestaña nueva' },
  id: { start: 'Lihat presentasi V5', full: 'Lihat presentasi V5 lengkap', language: 'Asli: Korea · sebagian Inggris', tab: 'Terbuka di tab baru' },
};

async function sourceContract(page, locale, item) {
  const link = page.locator('#guide-source a[href*="odyssey-v5.pdf"]');
  assert.equal(await link.count(), 1);
  await link.scrollIntoViewIfNeeded();
  assert.equal(await link.isVisible(), true, 'Original PDF caption is visibly available');
  assert.equal(await link.getAttribute('href'), `/sources/odyssey-v5.pdf${item.fragment}`);
  assert.equal(await link.getAttribute('target'), '_blank');
  assert.deepEqual(new Set((await link.getAttribute('rel')).split(' ')), new Set(['noopener', 'noreferrer']));
  const text = (await link.textContent()).replace(/\s+/gu, ' ').trim(), labels = sourceLabels[locale];
  assert.ok(text.startsWith(item.pages ? labels.start : labels.full), `${locale}/${item.id}: localized caption: ${text}`);
  if (item.pages) assert.ok(text.includes(item.pages), `${locale}/${item.id}: every curated page range is visible`);
  else assert.ok(!/55|#page/u.test(text), 'Document length is not a page citation');
  assert.equal(await link.locator('[data-media-language="ko-en"]').innerText(), labels.language);
  assert.ok(text.includes(labels.tab), `${locale}: localized new-tab announcement: ${text}`);
  if (locale !== 'ko') assert.equal(/[가-힣]/u.test(text), false, 'Source control contains no Korean UI leak');
  await noOverflow(page, `${locale}/${item.id} source`);
  if ((locale === 'ko' || locale === 'es') && item.id === 'node-basics') await page.locator('#guide-source').screenshot({ path: path.join(output, `${locale}-${page.viewportSize().width}-source-page39.png`) });
  return { locale, id: item.id, href: await link.getAttribute('href'), text };
}

async function footerContract(page, locale, { js = !noScriptPages.has(page), screenshot = false, keyboard = true } = {}) {
  const footer = page.locator('.site-footer'), brief = footer.locator('[data-usage-privacy="summary"]');
  const details = footer.locator('details'), toggle = details.locator('summary'), full = footer.locator('[data-usage-privacy="full"]');
  await footer.scrollIntoViewIfNeeded(); await settled(page, js);
  assert.equal(await brief.count(), 1); assert.equal(await full.count(), 1); assert.equal(await details.count(), 1);
  assert.equal(await brief.innerText(), analyticsCopy[locale].footerSummary);
  assert.equal(await brief.getAttribute('lang'), locale);
  assert.equal(await brief.isVisible(), true);
  assert.equal(await brief.evaluate(element => getComputedStyle(element).fontSize), '12px');
  assert.equal(await full.textContent(), analyticsCopy[locale].footerNote);
  assert.equal(await full.evaluate(element => !!element.closest('details')), true, 'Full analytics copy stays inside native details');
  assert.equal(await details.evaluate(element => element.open), false, 'Disclosure initially closed');
  assert.equal(await full.isVisible(), false, 'Full paragraph initially hidden');
  assert.equal(await brief.evaluate(element => { const css = getComputedStyle(element); return css.whiteSpace === 'normal' && css.overflow !== 'hidden' && css.textOverflow !== 'ellipsis'; }), true, 'Concise summary wraps naturally without clipping');
  const settings = footer.locator(`a[href="${routeFor(locale, '/analytics')}"]`);
  assert.equal(await settings.count(), 1); assert.equal(await settings.innerText(), analyticsCopy[locale].footerLink);
  assert.ok((await settings.boundingBox()).height >= 44, 'Visible settings link has a 44px target');
  assert.ok((await toggle.boundingBox()).height >= 44, 'Native disclosure has a 44px target');
  if (locale !== 'ko') assert.equal(/[가-힣]/u.test((await brief.innerText()) + (await full.textContent()) + (await settings.innerText())), false, 'Footer analytics UI contains no Korean leak');
  await noOverflow(page, `${locale} footer closed`);
  if (screenshot) await footer.screenshot({ path: path.join(output, `${locale}-${page.viewportSize().width}-footer-closed.png`) });
  const retained = await details.locator('p').allTextContents();
  assert.equal(retained.length, 5, 'All four legal paragraphs and full analytics wording remain available');
  if (keyboard) { await toggle.focus(); await pressKey(page, 'Space'); }
  else await toggle.click();
  assert.equal(await details.evaluate(element => element.open), true, 'Native disclosure opens');
  assert.equal(await full.isVisible(), true); assert.deepEqual(await details.locator('p').allTextContents(), retained, 'Expanded full wording unchanged');
  if (screenshot) await footer.screenshot({ path: path.join(output, `${locale}-${page.viewportSize().width}-footer-open.png`) });
  if (keyboard) await pressKey(page, 'Enter'); else await toggle.click();
  assert.equal(await details.evaluate(element => element.open), false, 'Native disclosure closes');
  await noOverflow(page, `${locale} footer opened and closed`);
  return { summary: analyticsCopy[locale].footerSummary, settings: await settings.getAttribute('href'), fullText: retained };
}

try {
  if (!passive) {
    for (const [locale, width] of [['ko', 390], ['ko', 1440], ['es', 320]]) {
      await check(`${locale} ${width} direct and related multi-hop loop restore top and bottom`, async () => {
        const fx = await fixture(width);
        return fx.finish(`${locale}-${width}-return`, async () => {
          const { page } = fx, target = filtered(locale);
          await go(page, locale, '/guides?q=node&topic=nodes&sort=title&view=grid'); await libraryReady(page, target);
          assert.equal(await page.locator('.library-guide').count(), 3);
          let before = await openResult(page, target);
          await returnToRow(page, target, before, '.guide-breadcrumb a');
          for (const selector of ['.guide-breadcrumb a', '.guide-bottom a']) {
            before = await openResult(page, target);
            for (const id of ['node-basics', 'node-conditions', 'node-purchase', 'node-basics']) await related(page, target, id);
            await returnToRow(page, target, before, selector);
          }
          await page.screenshot({ path: path.join(output, `${locale}-${width}-original-row-restored.png`) });
          return { locale, width, relatedHops: 8, restoreTolerance: 12 };
        });
      });
    }

    await check('native Back Forward preserve chain, and a new library choice replaces its origin', async () => {
      const fx = await fixture(); return fx.finish('history-new-origin', async () => {
        const { page } = fx, target = filtered('ko');
        await go(page, 'ko', '/guides?q=node&topic=nodes&sort=title&view=grid'); await libraryReady(page, target);
        const before = await openResult(page, target); await related(page, target, 'node-basics'); await related(page, target, 'node-conditions');
        await page.goBack(); await detailReady(page, target); assert.ok(new URL(page.url()).pathname.endsWith('/node-basics'));
        await page.goForward(); await detailReady(page, target); assert.ok(new URL(page.url()).pathname.endsWith('/node-conditions'));
        await returnToRow(page, target, before, '.guide-bottom a');
        const newTarget = '/guides?topic=token&sort=updated&view=grid';
        await page.locator('footer a[href="/guides"]').click(); await libraryReady(page, '/guides');
        await page.locator('#guide-search').fill('staking');
        await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'staking' && location.search.includes('q=staking'));
        // The new task starts through a real list link, with a different result ID.
        await go(page, 'ko', newTarget); await libraryReady(page, newTarget);
        const newer = await openResult(page, newTarget, 'staking-terms'); await related(page, newTarget, 'staking-howto');
        await returnToRow(page, newTarget, newer, '.guide-bottom a');
        const record = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), positionKey);
        assert.equal(record.id, 'staking-terms'); assert.equal(record.target, newTarget);
      });
    });

    await check('no-from direct entry and global search do not revive an older library origin', async () => {
      const fx = await fixture(); return fx.finish('direct-global-search', async () => {
        const { page } = fx, target = filtered('ko');
        await go(page, 'ko', '/guides?q=node&topic=nodes&sort=title&view=grid'); await libraryReady(page, target);
        await openResult(page, target); await related(page, target, 'node-basics');
        await page.locator('.global-search-toggle').click(); await page.locator('#global-search-input').fill('노드');
        await page.locator('#global-search-dialog a[href="/guides/node-basics"]').click(); await detailReady(page, '/guides');
        assert.equal(new URL(page.url()).search, '');
        assert.equal(new URL(await page.locator('#guide-related a').getAttribute('href'), base).search, '');
        await page.locator('.guide-breadcrumb a').click(); await libraryReady(page, '/guides');
        assert.equal(await page.locator('.library-guide').count(), 19);
        await go(page, 'ko', '/guides/node-conditions'); await detailReady(page, '/guides');
        assert.equal(new URL(await page.locator('#guide-related a').getAttribute('href'), base).search, '');
        await page.locator('.guide-bottom a').click(); await libraryReady(page, '/guides');
        assert.equal(new URL(page.url()).search, '');
      });
    });

    await check('blocked session storage retains same-tab related restoration in memory', async () => {
      const fx = await fixture(390, { blockedStorage: true }); return fx.finish('blocked-storage', async () => {
        const { page } = fx, target = filtered('ko');
        await go(page, 'ko', '/guides?q=node&topic=nodes&sort=title&view=grid'); await libraryReady(page, target);
        const before = await openResult(page, target); await related(page, target, 'node-basics'); await related(page, target, 'node-conditions');
        await returnToRow(page, target, before, '.guide-bottom a');
        assert.equal(await page.evaluate(() => { try { sessionStorage.getItem('probe'); return false; } catch { return true; } }), true);
      });
    });

    await check('reload and modified new-tab links retain filters without unearned list scrolling', async () => {
      const fx = await fixture(); return fx.finish('reload-new-tab', async () => {
        const { page, context } = fx, target = filtered('ko');
        await go(page, 'ko', '/guides?q=node&topic=nodes&sort=title&view=grid'); await libraryReady(page, target);
        const before = await openResult(page, target); await related(page, target, 'node-basics');
        await page.reload({ waitUntil: 'load' }); await detailReady(page, target);
        await page.locator('.guide-breadcrumb a').click(); await libraryReady(page, target);
        assert.ok(await page.evaluate(() => scrollY) < 100, 'Reloaded continuation has no custom list-scroll authority');
        await openResult(page, target); await related(page, target, 'node-basics');
        const opened = context.waitForEvent('page');
        await page.locator('#guide-related a').click({ modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'] });
        const tab = await opened; await tab.waitForLoadState('load'); await detailReady(tab, target);
        assert.ok(new URL(tab.url()).pathname.endsWith('/node-conditions'));
        await tab.locator('.guide-bottom a').click(); await libraryReady(tab, target);
        assert.ok(await tab.evaluate(() => scrollY) < 100, 'New tab has no inherited custom list-scroll authority');
        assert.ok(before.scrollY > 200); await tab.close();
        await page.locator('.guide-bottom a').click(); await libraryReady(page, target);
        // Full-document list reload also retains URL filters without a forced jump.
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await page.waitForFunction(() => scrollY < 1); await settled(page);
        await page.reload({ waitUntil: 'load' }); await libraryReady(page, target);
        assert.ok(await page.evaluate(() => scrollY) < 100, 'List reload does not force the older recorded row position');
      });
    });
  }

  for (const locale of locales) await check(`${locale} 390 localized PDF page destinations and concise footer/settings`, async () => {
    const fx = await fixture(); return fx.finish(`${locale}-source-footer`, async () => {
      const { page } = fx, sources = [];
      for (const item of sourceCases) {
        await go(page, locale, `/guides/${item.id}`); sources.push(await sourceContract(page, locale, item));
      }
      const footer = await footerContract(page, locale, { screenshot: locale === 'ko' || locale === 'es' });
      if (passive) {
        await go(page, locale, '/analytics', false);
        assert.equal(await page.locator('h1').innerText(), analyticsCopy[locale].title);
        assert.equal(await page.getByText(analyticsCopy[locale].noScript, { exact: true }).isVisible(), true);
        return { sources, footer, staticSettingsHrefAndResponseChecked: true, javaScriptEnabled: false };
      }
      const preferenceBefore = await page.evaluate(() => Object.entries(localStorage).filter(([key]) => /ga4|analytics/u.test(key)));
      await page.locator(`footer a[href="${routeFor(locale, '/analytics')}"]`).click();
      await page.waitForFunction(() => document.querySelector('[data-ga4-preference]')?.getAttribute('data-ga4-preference') === 'signal');
      assert.equal(await page.locator('[data-ga4-preference="signal"]').innerText(), analyticsCopy[locale].signal);
      assert.equal(await page.getByRole('button', { name: analyticsCopy[locale].enable, exact: true }).isDisabled(), true);
      assert.equal(await page.getByRole('button', { name: analyticsCopy[locale].disable, exact: true }).isDisabled(), true);
      assert.deepEqual(await page.evaluate(() => Object.entries(localStorage).filter(([key]) => /ga4|analytics/u.test(key))), preferenceBefore, 'Settings view does not write preferences');
      return { sources, footer, settingsDntLocked: true };
    });
  });

  for (const [locale, width] of [['ko', 1440], ['es', 320]]) await check(`${locale} ${width} footer visual reflow and native disclosure`, async () => {
    const fx = await fixture(width, passive ? {} : { theme: 'dark' }); return fx.finish(`${locale}-${width}-reflow`, async () => {
      const { page } = fx; await go(page, locale, '/guides/node-basics');
      await sourceContract(page, locale, sourceCases[0]); await footerContract(page, locale, { screenshot: true });
      if (!passive) {
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); await settled(page);
        const summary = page.locator('footer [data-usage-privacy="summary"]');
        assert.equal(await summary.evaluate(element => getComputedStyle(element).fontSize), '24px');
        const toggle = page.locator('footer details summary'); await toggle.focus(); await pressKey(page, 'Space');
        assert.equal(await page.locator('footer [data-usage-privacy="full"]').isVisible(), true);
        assert.equal(await page.locator('footer [data-usage-privacy="full"]').innerText(), analyticsCopy[locale].footerNote);
        await noOverflow(page, `${locale} ${width} dark 200% text`);
        await page.locator('footer').screenshot({ path: path.join(output, `${locale}-${width}-dark-200-percent.png`) });
      }
    });
  });

  await check('Spanish 320 no-JavaScript source labels and native footer remain usable', async () => {
    const fx = await fixture(320, { javaScriptEnabled: false }); return fx.finish('es-no-js', async () => {
      const { page } = fx; await go(page, 'es', '/guides/node-basics', false);
      await sourceContract(page, 'es', sourceCases[0]); await footerContract(page, 'es', { js: false, keyboard: false });
    });
  });

  if (!passive) await check('existing Start learning, search, bookmark, reading and approved home/Academy image smoke', async () => {
    const fx = await fixture(); return fx.finish('existing-flow-smoke', async () => {
      const { page, context } = fx;
      await go(page, 'ko', '/start'); await page.locator('[data-learning-topic="nodes"]').click();
      await page.locator('[data-learning-recommendation="nodes:lesson:05"]').click();
      await page.locator('[data-learning-path="nodes"]').waitFor();
      assert.equal(new URL(page.url()).searchParams.get('learning'), 'nodes');
      const returnLink = page.locator('[data-learning-path-return="nodes"]').first();
      assert.equal(await returnLink.getAttribute('href'), '/start?topic=nodes#learning-interests');
      await returnLink.click(); await page.waitForFunction(() => document.querySelector('[data-learning-topic="nodes"]')?.getAttribute('aria-pressed') === 'true');
      await go(page, 'ko', '/guides/node-basics');
      const bookmark = page.locator('[data-guide-bookmark="node-basics"]');
      await bookmark.click(); await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="node-basics"]')?.getAttribute('aria-pressed') === 'true');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '["node-basics"]');
      await bookmark.click(); assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '[]');
      await page.locator('.global-search-toggle').click(); await page.locator('#global-search-input').fill('스테이킹');
      await page.locator('#global-search-dialog a[href="/guides/staking-terms"]').click(); await detailReady(page, '/guides');
      await go(page, 'ko', '/academy/01');
      const read = page.locator('.reading-progress button').first(); await read.click();
      await page.waitForFunction(() => document.querySelector('.reading-progress button')?.getAttribute('aria-pressed') === 'true');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), '["01"]'); await read.click();
      assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), '[]');
      const provenance = JSON.parse(await fs.readFile(new URL('../assets/brand/osey-academy-guide-seal-v2-provenance.json', import.meta.url)));
      const homeProvenance = JSON.parse(await fs.readFile(new URL('../assets/brand/osey-home-academy-v3-provenance.json', import.meta.url)));
      const images = [];
      for (const [route, selector] of [['/', '.feature-image img'], ['/academy', '.academy-brand-visual img']]) {
        await go(page, 'ko', route);
        const image = page.locator(selector); await image.evaluate(element => element.decode());
        const src = await image.evaluate(element => element.currentSrc), asset = (route === '/' ? homeProvenance : provenance).outputs.find(entry => new URL(src).pathname === entry.file.replace(/^public/u, ''));
        assert.ok(asset, `Approved image resource ${src}`);
        const response = await context.request.get(src); assert.equal(response.status(), 200);
        const hash = createHash('sha256').update(await response.body()).digest('hex'); assert.equal(hash, asset.sha256);
        images.push({ route, src, sha256: hash });
      }
      return { images, stateWrites: 'ephemeral local browser only; toggles undone', playback: false };
    });
  });
  await check('no unexpected browser errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine, passive, startedWithDntGpc: true, results, errors, privacy, measurements, fonts }, null, 2) + '\n');
}
