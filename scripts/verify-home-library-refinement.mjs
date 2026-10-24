import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Bounded acceptance coverage. YouTube documents are isolated for geometry;
// video playback and physical-device rendering are outside these assertions.
// TEST_CASE accepts | separated case-name fragments; privacy/transport always run.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/home-library-refinement/${local ? 'local' : 'public'}-${engine}`);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',').filter(Boolean);
assert.ok(locales.every(locale => ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'].includes(locale)), 'Supported TEST_LOCALES only');
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, value) => locale === 'ko' ? value : dictionaries[locale]?.[value] || value;
const localized = (locale, route = '/') => `${locale === 'ko' ? '' : '/' + locale}${locale !== 'ko' && route === '/' ? '' : route}`;
const stateKeys = ['odyssey-osey-reading-progress-v1', 'odyssey-osey-saved-guides-v1'];
const results = [], errors = [], transportFailures = [], privacyRequests = [], blockedOptionalScripts = [], remoteScripts = [], routeObservations = [], requestHeaders = [], screenshots = [], measurements = [], isolatedMedia = [], expectedCancelledProbes = [];
let activeCase = '', browserVersion = '';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
browserVersion = browser.version();

function selected(name) { return !process.env.TEST_CASE || process.env.TEST_CASE.split('|').some(filter => name.includes(filter)) || /^(privacy:|transport:)/u.test(name); }
async function check(name, options, run) {
  if (!selected(name)) return;
  activeCase = name;
  let fixture;
  const detail = {};
  try {
    fixture = await createFixture(options);
    await run(fixture, detail);
    results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack, detail }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1;
    if (fixture) await capture(fixture.page, `failure-${results.length}`).catch(error => { detail.captureError = error.message; });
  } finally { if (fixture) await close(fixture); }
}
async function createFixture({ width = 390, height = 1000, theme = 'light', javaScriptEnabled = true, isMobile = false, hasTouch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, isMobile, hasTouch, deviceScaleFactor: 1, reducedMotion: 'reduce', javaScriptEnabled, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(7000);
  context.setDefaultNavigationTimeout(15000);
  const fixture = { context, javaScriptEnabled, page: null, outgoing: [], intercepted: new WeakMap(), case: activeCase };
  await context.addInitScript(({ origin, theme }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme);
  }, { origin, theme });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin) {
      const observation = { case: fixture.case, url: url.href, headers: await request.allHeaders() };
      fixture.intercepted.set(request, observation); routeObservations.push(observation);
    }
    if (request.resourceType() === 'script' && url.hostname === 'static.cloudflareinsights.com') { blockedOptionalScripts.push(url.href); return route.abort(); }
    if (/\/api\/(?:usage|presence)(?:\/|$)|\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname) || /(^|\.)cloudflareinsights\.com$/u.test(url.hostname)) { privacyRequests.push({ case: fixture.case, url: url.href }); return route.abort(); }
    if (url.origin !== origin) {
      if (request.resourceType() === 'script') remoteScripts.push(url.href);
      if (request.isNavigationRequest() && /(^|\.)(?:youtube(?:-nocookie)?\.com)$/u.test(url.hostname)) {
        isolatedMedia.push(url.href);
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube transport isolated for QA</title><body style="margin:0;background:#151515;color:#aaa;font:12px system-ui;display:grid;place-items:center;height:100vh">Video transport isolated for geometry QA</body></html>' });
      }
      return route.abort();
    }
    return route.continue();
  });
  context.on('request', request => { if (new URL(request.url()).origin === origin) fixture.outgoing.push(request); });
  context.on('page', page => page.on('pageerror', error => errors.push({ case: fixture.case, url: page.url(), message: error.message })));
  context.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) transportFailures.push({ case: fixture.case, url: response.url(), status: response.status() }); });
  const page = await context.newPage(); fixture.page = page;
  return fixture;
}
async function close(fixture) {
  try {
    await waitForDocumentRequests(fixture.page);
    const fixtureRequests = [];
    for (const request of fixture.outgoing) {
      const response = await request.response();
      const item = { case: fixture.case, url: request.url(), method: request.method(), navigation: request.isNavigationRequest(), responseStatus: response?.status() || null, responseHeaders: response ? await response.allHeaders() : null, headers: await request.allHeaders(), initialHeaders: request.headers(), intercepted: fixture.intercepted.get(request) || null, resourceType: request.resourceType(), redirectedFrom: request.redirectedFrom()?.url() || null, failure: request.failure() };
      requestHeaders.push(item); fixtureRequests.push(item);
    }
    for (const item of fixtureRequests) {
      if (!item.failure) continue;
      // Next16 static-export prefetch first sends a bodyless HEAD redirect
      // probe (segment-cache/cache.js). Chromium can report ERR_ABORTED even
      // after its HTTP200 response. Admit only that exact probe plus a matching
      // successful RSC tree prefetch; never ignore aborted GET/assets/documents.
      const treePath = new URL(item.url).pathname.replace(/\/$/u, '') + '/__next._tree.txt';
      const companion = fixtureRequests.find(other => new URL(other.url).pathname === treePath && other.method === 'GET' && other.headers.rsc === '1' && other.headers['next-router-prefetch'] === '1' && other.responseStatus === 200 && !other.failure);
      if (item.method === 'HEAD' && !item.navigation && item.resourceType === 'fetch' && [200, 304].includes(item.responseStatus) && item.failure.errorText === 'net::ERR_ABORTED' && companion) {
        item.failureClassification = 'Next16 static-export HEAD probe with successful RSC tree prefetch';
        expectedCancelledProbes.push({ case: fixture.case, url: item.url, companion: companion.url, responseStatus: item.responseStatus });
      } else if (!(fixture.javaScriptEnabled === false && item.resourceType === 'script' && item.failure.errorText === 'csp' && item.intercepted === null && !item.headers.dnt && !item.headers['sec-gpc']) && !/\/api\/(?:usage|presence)(?:\/|$)|\/cdn-cgi\/rum(?:\/|$)/u.test(new URL(item.url).pathname)) transportFailures.push({ case: fixture.case, url: item.url, method: item.method, responseStatus: item.responseStatus, failure: item.failure });
    }
  } catch (error) { transportFailures.push({ case: fixture.case, url: fixture.page.url(), message: error.message }); process.exitCode = 1; }
  finally { await fixture.context.close(); }
}
async function go(page, locale = 'ko', route = '/') {
  const target = base + localized(locale, route), current = new URL(page.url()), next = new URL(target);
  let response;
  if (current.origin === next.origin && current.pathname === next.pathname && current.search === next.search) {
    await waitForDocumentRequests(page); response = await page.reload({ waitUntil: 'networkidle' });
  } else response = await navigateDocument(page, target, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, target);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.locator('main').waitFor(); await page.evaluate(() => document.fonts.ready);
  return response;
}
async function readyLibrary(page, query = '') {
  await page.waitForFunction(query => document.querySelector('#guide-search')?.value === query && document.querySelector('.library-filters')?.dataset.enhanced === 'true', query);
  await page.evaluate(() => document.fonts.ready);
  await waitForDocumentRequests(page);
}
async function readyIcons(page) { await page.waitForFunction(() => [...document.querySelectorAll('[data-lucian-icon]')].every(element => element.dataset.iconReady === 'true')); }
async function capture(page, name) {
  const file = path.join(output, `${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file);
}
async function fit(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No document horizontal overflow'); }
async function neutralRecords(page) { assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), stateKeys), [null, null], 'Navigation never seeds or marks reading/bookmark records'); }
async function landing(page, hash = '#lesson-summary', focus = true) {
  await page.waitForFunction(hash => location.hash === hash, hash);
  await page.locator(hash).waitFor();
  await waitForDocumentRequests(page);
  if (focus) await page.waitForFunction(hash => document.activeElement === document.querySelector(hash), hash);
  const observed = await page.evaluate(hash => ({ url: location.href, targetTop: document.querySelector(hash).getBoundingClientRect().top, headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom, focusId: document.activeElement.id }), hash);
  assert.ok(observed.targetTop >= observed.headerBottom - 2 && observed.targetTop <= observed.headerBottom + 90, `Reading/video entry clears sticky header: ${JSON.stringify(observed)}`);
  return observed;
}
async function libraryGeometry(page) {
  const geometry = await page.evaluate(() => {
    const rect = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
    const rows = [...document.querySelectorAll('.library-guide')];
    const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
    const controls = [...document.querySelectorAll('.library input,.library select,.library button,.library summary,.library h3 a')].filter(visible).map(element => ({ label: element.getAttribute('aria-label') || element.id || element.textContent.trim().slice(0, 70), ...rect(element) }));
    const text = [...document.querySelectorAll('.library-guide h3,.library-guide-body > p:not(.library-guide-kind),.library-guide-meta,.library-toolbar,.library-search > label')].filter(visible).map(element => {
      const s = getComputedStyle(element), r = element.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(element);
      const content = range.getBoundingClientRect();
      const clippedBy = [];
      for (let parent = element; parent && parent.matches('.library,.library *'); parent = parent.parentElement) {
        const p = getComputedStyle(parent), box = parent.getBoundingClientRect();
        if (['hidden', 'clip'].includes(p.overflowY) && content.bottom > box.bottom + 1) clippedBy.push(parent.className);
      }
      return { text: element.textContent.trim().slice(0, 100), widthOverflow: element.scrollWidth > element.clientWidth + 1, lineClamp: s.webkitLineClamp, clippedBy, bottom: r.bottom, contentBottom: content.bottom };
    });
    const descriptions = rows.map(row => {
      const desc = row.querySelector('.library-guide-body > p:not(.library-guide-kind)'), actions = row.querySelector('.library-guide-actions');
      return { id: row.dataset.guideId, desc: rect(desc), actions: rect(actions), row: rect(row) };
    });
    return { viewport: innerWidth, height: innerHeight, firstTitleTop: document.querySelector('.library-guide h3').getBoundingClientRect().top + scrollY, rowPitch: rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : null, count: rows.length, controls, text, descriptions };
  });
  measurements.push({ case: activeCase, ...geometry });
  await fit(page);
  assert.equal(geometry.count, 19, 'All nineteen guides remain available');
  for (const control of geometry.controls) assert.ok(control.width >= 43.5 && control.height >= 43.5, `44px library target: ${JSON.stringify(control)}`);
  for (const item of geometry.text) { assert.equal(item.widthOverflow, false, `Unclipped text width: ${item.text}`); assert.ok(item.lineClamp === 'none' || item.lineClamp === '0', `No line-clamped guide copy: ${item.text}`); assert.deepEqual(item.clippedBy, [], `Unclipped text height: ${item.text}`); }
  for (const row of geometry.descriptions) { assert.ok(row.actions.y >= row.desc.bottom - 1, `Description/actions do not overlap: ${row.id}`); assert.ok(row.actions.bottom <= row.row.bottom + 1, `Actions stay within row: ${row.id}`); }
  return geometry;
}
async function iconState(control, name, state) {
  const glyph = control.locator(`[data-lucian-icon="${name}"]`);
  assert.equal(await glyph.count(), 1); assert.equal(await glyph.getAttribute('aria-hidden'), 'true'); assert.equal(await glyph.getAttribute('data-icon-ready'), 'true');
  if (state !== undefined) assert.equal(await glyph.getAttribute('data-icon-state'), state);
  const displayed = await glyph.evaluate(element => [...element.querySelectorAll('.lucian-icon__glyph')].filter(child => getComputedStyle(child).display !== 'none' && getComputedStyle(child.parentElement).display !== 'none').length);
  assert.equal(displayed, 1, 'Exactly one decorative icon or fallback is displayed');
}

try {
  for (const [locale, width] of [['ko', 390], ['ko', 1440], ['es', 320]]) if (locales.includes(locale)) {
    await check(`home-reading ${locale} ${width}: client Back and fresh direct URL`, { width }, async (fixture, detail) => {
      const { page, context } = fixture;
      await go(page, locale); await neutralRecords(page);
      const card = page.locator('.hero-feature'); await readyIcons(page);
      detail.href = await card.getAttribute('href');
      await capture(page, `home-${locale}-${width}-light`);
      // Navigate before asserting href so an old deployment still records the
      // actual incorrect landing, rather than stopping at markup inspection.
      await card.click(); await page.waitForURL(url => /\/academy\/01\/?$/u.test(url.pathname));
      await page.locator('#lesson-summary').waitFor(); await waitForDocumentRequests(page);
      detail.clickedLanding = await page.evaluate(() => ({ url: location.href, summaryTop: document.querySelector('#lesson-summary').getBoundingClientRect().top, headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom, focusId: document.activeElement.id }));
      await capture(page, `home-reading-${locale}-${width}-landing`);
      assert.equal(new URL(detail.href, base).hash, '#lesson-summary', 'Home card declares reading intent');
      detail.clickedLanding = await landing(page); await neutralRecords(page);
      await page.goBack({ waitUntil: 'networkidle' });
      await page.locator('.hero-feature').waitFor(); assert.equal(new URL(page.url()).pathname.replace(/\/$/u, ''), localized(locale).replace(/\/$/u, ''));
      // Keep the direct-entry tab open until the context-wide response audit.
      const fresh = await context.newPage();
      await assertDocumentResponse(await navigateDocument(fresh, new URL(detail.href, base).href, { waitUntil: 'networkidle' }));
      detail.directLanding = await landing(fresh); await neutralRecords(fresh); await fit(fresh);
      await waitForDocumentRequests(fresh); await waitForDocumentRequests(page);
    });
  }
  await check('touch emulation ko 390: tap reading Back library and filter results', { width: 390, isMobile: true, hasTouch: true }, async ({ page }, detail) => {
    await go(page); await neutralRecords(page);
    detail.emulation = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, maxTouchPoints: navigator.maxTouchPoints, coarsePointer: matchMedia('(pointer:coarse)').matches }));
    assert.equal(detail.emulation.coarsePointer, true, 'Mobile/touch context exposes a coarse pointer');
    // macOS WebKit can expose maxTouchPoints=0 under hasTouch emulation.
    // Observe the browser's real tap event rather than rewriting navigator.
    detail.touchEvents = [];
    await page.exposeBinding('__refinementRecordTouch', (_source, event) => detail.touchEvents.push(event));
    await page.locator('.hero-feature').evaluate(element => {
      for (const type of ['pointerdown', 'touchstart']) element.addEventListener(type, event => { void window.__refinementRecordTouch({ type: event.type, pointerType: event.pointerType || null }); }, { once: true });
    });
    await page.locator('.hero-feature').tap(); detail.landing = await landing(page);
    assert.ok(detail.touchEvents.some(event => event.pointerType === 'touch' || event.type === 'touchstart'), 'Real tap dispatches a touch event before navigation');
    await page.goBack({ waitUntil: 'networkidle' }); await page.locator('.hero-feature').waitFor();
    assert.equal(new URL(page.url()).pathname, '/');
    await page.locator('.reading-links a[href="/guides"]').tap(); await page.waitForURL(url => url.pathname === '/guides'); await readyLibrary(page);
    const toggle = page.locator('#guide-filter-toggle');
    const toggleBox = await toggle.boundingBox(); assert.ok(toggleBox.height >= 44 && toggleBox.width >= 44);
    await toggle.tap(); await page.waitForFunction(() => document.querySelector('.library-filters details').open);
    const resultsAction = page.locator('#guide-filter-panel > button').last();
    const resultsBox = await resultsAction.boundingBox(); assert.ok(resultsBox.height >= 44 && resultsBox.width >= 44);
    await resultsAction.tap(); await page.waitForFunction(() => !document.querySelector('.library-filters details').open);
    assert.equal(await page.locator('#guide-results-count').evaluate(element => document.activeElement === element), true);
    await neutralRecords(page); await fit(page); await capture(page, 'touch-emulation-ko-390-guide-results');
  });
  await check('native: JS-disabled home reading and filter disclosure', { width: 390, javaScriptEnabled: false }, async ({ page }, detail) => {
    await go(page); const href = await page.locator('.hero-feature').getAttribute('href');
    assert.equal(new URL(href, base).hash, '#lesson-summary');
    await page.locator('.hero-feature').click(); detail.nativeLanding = await landing(page, '#lesson-summary', false);
    await go(page, 'ko', '/guides');
    const disclosure = page.locator('.library-filters details'); assert.equal(await disclosure.getAttribute('open'), null);
    await page.locator('#guide-filter-toggle').click(); assert.notEqual(await disclosure.getAttribute('open'), null);
    assert.equal(await page.locator('#guide-filter-panel').isVisible(), true);
    await fit(page); await capture(page, 'native-guides-390-open');
    await page.locator('#guide-filter-toggle').click(); assert.equal(await disclosure.getAttribute('open'), null);
  });
  await check('video: six published entries preserve explicit video intent', { width: 390 }, async ({ page }, detail) => {
    await go(page); const links = page.locator('[data-published-videos][aria-labelledby="home-published-videos-title"] [data-video-key] a');
    assert.equal(await links.count(), 6);
    detail.hrefs = await links.evaluateAll(elements => elements.map(element => element.getAttribute('href')));
    for (const href of detail.hrefs) assert.match(new URL(href, base).hash, /^#video-/u);
    const first = new URL(detail.hrefs[0], base);
    await links.first().click(); await page.waitForURL(url => url.hash === first.hash);
    detail.landing = await landing(page, first.hash); await neutralRecords(page);
    assert.equal(await page.locator(`${first.hash} iframe`).count(), 1);
    await capture(page, 'published-video-390-landing');
  });
  for (const width of [390, 1440]) await check(`library geometry ko ${width}: first title and row cadence`, { width }, async ({ page }, detail) => {
    await go(page, 'ko', '/guides'); await readyLibrary(page); detail.geometry = await libraryGeometry(page);
    await capture(page, `guides-ko-${width}-light-list`);
    assert.ok(detail.geometry.firstTitleTop <= (width === 390 ? 590 : 650), `First title budget: ${detail.geometry.firstTitleTop}`);
    if (width === 1440) assert.ok(detail.geometry.rowPitch <= 200, `Desktop row pitch budget: ${detail.geometry.rowPitch}`);
  });
  for (const locale of locales) await check(`library locale ${locale} 320: list grid dark disclosure and resize`, { width: 320 }, async ({ page }, detail) => {
    await go(page, locale, '/guides'); await readyLibrary(page);
    detail.list = await libraryGeometry(page); await capture(page, `guides-${locale}-320-light-list`);
    await page.locator('#guide-filter-toggle').click();
    await page.waitForFunction(() => document.querySelector('.library-filters details').open);
    detail.open = await libraryGeometry(page); await capture(page, `guides-${locale}-320-light-filters-open`);
    await page.locator('#guide-filter-toggle').click();
    await page.locator('.library-view button').nth(1).click(); await page.waitForSelector('.library-grid');
    await page.locator('#menu-toggle').click(); await page.waitForSelector('#mobile-navigation');
    await selectTheme(page, 'dark'); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await pressKey(page, 'Escape'); await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
    detail.grid = await libraryGeometry(page); await capture(page, `guides-${locale}-320-dark-grid`);
    // Cross the real sidebar breakpoint, then return to the compact layout.
    await page.setViewportSize({ width: 1440, height: 1000 }); await waitForDocumentRequests(page);
    assert.equal(await page.locator('#guide-filter-panel').isVisible(), true); await fit(page);
    if (locale === 'ko') await capture(page, 'guides-ko-1440-dark-grid');
    await page.setViewportSize({ width: 320, height: 1000 }); await waitForDocumentRequests(page);
    assert.equal(await page.locator('.library-filters details').getAttribute('open'), null); await fit(page);
    assert.equal(await page.locator('.library-view button').nth(1).getAttribute('aria-pressed'), 'true');
    await neutralRecords(page);
  });
  await check('unaffected FAQ 390: shared search field retains its 58px target', { width: 390 }, async ({ page }, detail) => {
    await go(page, 'ko', '/support');
    const field = page.locator('.faq-search .library-search-field'); await field.waitFor();
    detail.field = await field.boundingBox();
    await fit(page); await capture(page, 'support-faq-ko-390-search');
    assert.ok(detail.field.height >= 58, `Existing FAQ field stays at least 58px: ${JSON.stringify(detail.field)}`);
    assert.ok((await field.locator('input').boundingBox()).height >= 44, 'FAQ input keeps a 44px hit target');
  });
  await check('library state: filters query sort view exact return and empty recovery', { width: 390 }, async ({ page }, detail) => {
    const target = '/guides?q=node&stage=nodes&topic=nodes&sort=title&view=grid';
    await go(page, 'ko', target); await readyLibrary(page, 'node');
    detail.ids = await page.locator('.library-guide').evaluateAll(rows => rows.map(row => row.dataset.guideId)); assert.ok(detail.ids.length > 0);
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    assert.equal(await page.locator('.library-view button').nth(1).getAttribute('aria-pressed'), 'true');
    const row = page.locator('.library-guide').nth(Math.min(1, detail.ids.length - 1));
    await row.locator('h3 a').scrollIntoViewIfNeeded();
    detail.position = await row.evaluate(element => ({ id: element.dataset.guideId, offset: element.getBoundingClientRect().top }));
    await row.locator('h3 a').click(); await page.waitForSelector('.guide-detail h1');
    await page.waitForFunction(target => document.querySelector('.guide-breadcrumb a')?.getAttribute('href') === target, target);
    await waitForDocumentRequests(page);
    await page.locator('.guide-breadcrumb a').click(); await readyLibrary(page, 'node');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
    assert.deepEqual(await page.locator('.library-guide').evaluateAll(rows => rows.map(row => row.dataset.guideId)), detail.ids);
    await page.waitForFunction(({ id, offset }) => Math.abs(document.querySelector(`[data-guide-id="${id}"]`).getBoundingClientRect().top - offset) < 12, detail.position);
    await page.locator('.library-guide h3 a').first().click(); await page.waitForSelector('.guide-detail h1');
    await waitForDocumentRequests(page);
    await page.goBack({ waitUntil: 'networkidle' }); await readyLibrary(page, 'node');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
    await page.locator('#guide-filter-toggle').click();
    await page.locator('.library-reset').click();
    await page.waitForFunction(() => !new URLSearchParams(location.search).has('stage') && !new URLSearchParams(location.search).has('topic'));
    assert.equal(await page.locator('#guide-search').inputValue(), 'node'); assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    assert.equal(await page.locator('.library-view button').nth(1).getAttribute('aria-pressed'), 'true');
    await page.locator('#guide-search').fill('no-such-guide-home-library-qa'); await page.locator('.library-empty').waitFor();
    assert.equal(await page.locator('.library-guide').count(), 0); await capture(page, 'guides-empty-recovery-390');
    await page.locator('.library-empty > button').click(); await readyLibrary(page);
    assert.equal(await page.locator('.library-guide').count(), 19); assert.equal(await page.locator('#guide-sort').inputValue(), 'recommended');
    assert.equal(await page.locator('.library-view button').nth(1).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#guide-search').evaluate(element => element === document.activeElement), true);
    await neutralRecords(page);
  });
  await check('ecosystem: six-locale static source nouns and existing navigation', { width: 390 }, async ({ page }, detail) => {
    detail.labels = [];
    const expectedLabels = ['공개 문서 기준', '공식 로드맵 기준', '발표자료상 구상'];
    for (const locale of locales) for (const route of ['/', '/about']) {
      await go(page, locale, route);
      const group = page.locator(route === '/' ? '.ecosystem-flow' : '.about-ecosystem');
      const labels = group.locator('.quiet-label'); assert.equal(await labels.count(), 3);
      const observed = await labels.evaluateAll(elements => elements.map(element => {
        const s = getComputedStyle(element);
        return { text: element.textContent.trim(), tag: element.tagName, href: element.getAttribute('href'), role: element.getAttribute('role'), tabIndex: element.tabIndex, clickable: !!element.closest('a,button,[role="button"],[role="link"]'), border: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth], padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft], cursor: s.cursor };
      }));
      assert.deepEqual(observed.map(item => item.text), expectedLabels.map(label => translated(locale, label)));
      for (const item of observed) { assert.equal(item.href, null); assert.equal(item.role, null); assert.equal(item.clickable, false); assert.equal(item.tabIndex, -1); assert.deepEqual(item.border, ['0px', '0px', '0px', '0px']); assert.deepEqual(item.padding, ['0px', '0px', '0px', '0px']); assert.notEqual(item.cursor, 'pointer'); }
      detail.labels.push({ locale, route, observed });
      if (route === '/') assert.equal(await page.locator(`.ecosystem-footnote a[href="${localized(locale, '/about')}"]`).count(), 1);
      else {
        assert.equal(await page.locator('a[href="https://www.botchain.ai/en/"]').count(), 1, 'Real BOT Chain source remains a link');
        assert.ok(await page.locator(`a[href="${localized(locale, '/guides/botchain-carypact')}"]`).count() > 0, 'Existing explanatory source remains linked');
      }
      await fit(page);
    }
  });
  await check('identity and icons: approved photo bytes theme and menu states', { width: 390 }, async ({ page }, detail) => {
    await go(page); await readyIcons(page);
    const card = page.locator('.hero-feature'); await iconState(card, 'book');
    const image = card.locator('img'); await image.evaluate(element => element.decode());
    const src = await image.evaluate(element => element.currentSrc);
    const outputs = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8')).outputs;
    const approved = outputs.find(item => new URL(src).pathname === item.file.replace(/^public/u, '')); assert.ok(approved, 'Rendered home photo uses an approved file');
    // Browser request, same DNT/GPC context, rather than an unaudited API fetch.
    detail.photo = await page.evaluate(async src => {
      const response = await fetch(src); if (!response.ok) throw new Error(`Photo HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      return { src, sha256: [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(value => value.toString(16).padStart(2, '0')).join('') };
    }, src);
    assert.equal(detail.photo.sha256, approved.sha256);
    assert.equal(createHash('sha256').update(await fs.readFile(approved.file)).digest('hex'), approved.sha256, 'Local approved source bytes unchanged');
    const menu = page.locator('#menu-toggle'); await iconState(menu, 'menu', 'closed'); await menu.click(); await page.waitForSelector('#mobile-navigation'); await iconState(menu, 'menu', 'open');
    const toggle = page.locator('fieldset[data-theme-toggle="menu"]'); await readyIcons(page); assert.equal(await toggle.getAttribute('data-theme-mode'), 'light');
    assert.equal(await toggle.locator('input[type="radio"]').count(), 3); assert.equal(await toggle.locator('input:checked').getAttribute('data-theme-value'), 'light');
    await selectTheme(page, 'dark'); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); assert.equal(await toggle.getAttribute('data-theme-mode'), 'dark');
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-concept-theme')), 'dark');
    await pressKey(page, 'Escape'); await page.waitForFunction(() => !document.querySelector('#mobile-navigation')); await iconState(menu, 'menu', 'closed'); await fit(page);
    await capture(page, 'home-ko-390-dark-icons');
  });
  activeCase = 'privacy: DNT GPC zero usage presence RUM and remote scripts';
  try {
    assert.ok(results.some(result => !/^(privacy:|transport:)/u.test(result.name)), 'At least one real case ran');
    assert.deepEqual(privacyRequests, [], 'Opted-out pages never attempt usage/presence/RUM requests'); assert.deepEqual(remoteScripts, [], 'No remote scripts execute'); assert.ok(requestHeaders.length > 0);
    for (const item of routeObservations) { assert.equal(item.headers.dnt, '1', `${item.url}: routed DNT`); assert.equal(item.headers['sec-gpc'], '1', `${item.url}: routed GPC`); }
    for (const item of requestHeaders) {
      if (!item.headers.dnt && !item.headers['sec-gpc']) { assert.equal(item.intercepted, null, 'Only browser-denied requests may omit intercepted privacy headers'); assert.equal(item.failure?.errorText, 'csp'); assert.equal(item.resourceType, 'script'); continue; }
      assert.equal(item.headers.dnt, '1', `${item.url}: actual DNT`); assert.equal(item.headers['sec-gpc'], '1', `${item.url}: actual GPC`);
    }
    results.push({ name: activeCase, status: 'PASS', requests: requestHeaders.length }); console.log(`PASS ${activeCase}`);
  } catch (error) { results.push({ name: activeCase, status: 'FAIL', message: error.stack }); process.exitCode = 1; console.error(`FAIL ${activeCase}: ${error.message}`); }
  activeCase = 'transport: no runtime HTTP unexpected request or strict settle errors';
  try { assert.deepEqual(errors, []); assert.deepEqual(transportFailures, []); results.push({ name: activeCase, status: 'PASS' }); console.log(`PASS ${activeCase}`); }
  catch (error) { results.push({ name: activeCase, status: 'FAIL', message: error.stack }); process.exitCode = 1; console.error(`FAIL ${activeCase}: ${error.message}`); }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), base, local, engine, browserVersion, locales, caseFilter: process.env.TEST_CASE || null, fixtureConfig: { defaultHeight: 1000, isMobile: false, hasTouch: false, deviceScaleFactor: 1, reducedMotion: 'reduce', DNT: '1', GPC: '1' }, results, errors, transportFailures, privacyRequests, blockedOptionalScripts, remoteScripts, routeObservations, requestHeaders, isolatedMedia, expectedCancelledProbes, measurements, screenshots, limits: ['Automated desktop browser engines, including one mobile/touch emulation; no physical-device claim.', 'YouTube document transport isolated; playback not tested.', 'Reading and bookmark storage never seeded or changed by fixtures.', 'Known Next16 static-export HEAD cancellation requires HTTP200/304 plus a successful matching RSC tree; raw evidence remains in requestHeaders.'] }, null, 2) + '\n');
}
