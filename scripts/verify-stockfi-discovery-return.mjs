import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, waitForDocumentRequests } from './browser-engine.mjs';

// Native browser acceptance checks. Local mode serves the existing release
// export; public mode is a bounded read-only KO/EN smoke check.
const root = fileURLToPath(new URL('../', import.meta.url));
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const traceTransport = process.env.TEST_TRACE_REQUESTS === '1';
const drainPreviousDocument = engine === 'webkit' && process.env.TEST_WEBKIT_DRAIN !== '0';
const knownLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const suppliedBase = process.env.TEST_BASE_URL?.replace(/\/$/u, '');
const publicMode = suppliedBase === 'https://osey.app';
if (suppliedBase) {
  const candidate = new URL(suppliedBase);
  assert.ok(!candidate.username && !candidate.password && !candidate.search && !candidate.hash && candidate.pathname === '/', 'Base must be a plain site root');
  assert.ok(publicMode || candidate.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(candidate.hostname), 'Only loopback or the authorized canonical public site is allowed');
}
assert.ok(process.env.TEST_PUBLIC !== '1' || publicMode, 'Public mode requires TEST_BASE_URL=https://osey.app');
const locales = (process.env.TEST_LOCALES || (publicMode ? 'ko,en' : knownLocales.join(','))).split(',');
assert.ok(locales.every(locale => knownLocales.includes(locale)));
assert.ok(!publicMode || locales.every(locale => ['ko', 'en'].includes(locale)), 'Public smoke is limited to KO/EN');
const output = path.resolve(process.env.TEST_REPORT_DIR || path.join(root, `test-results/stockfi-discovery-return-2026-11-08/${publicMode ? 'public' : 'qa'}`), engine);
const catalog = JSON.parse(await fs.readFile(path.join(root, 'src/data/guides.json'), 'utf8'));
const stockfi = catalog.find(guide => guide.id === 'stockfi-overview');
assert.ok(stockfi && stockfi.sections.length === 6 && stockfi.links.length === 5, 'The intended six-section StockFi guide includes the original article and publisher feed');
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const seedReading = ['01', '02'], seedSaved = ['node-basics'];
const report = {
  base: suppliedBase, engine, publicMode, drainPreviousDocument, startedAt: new Date().toISOString(), results: [], screenshots: [], measurements: [], privacy: [], errors: [], transport: [], navigations: [],
  approvedScope: ['StockFi header/Home shortcuts', 'Shared Korean search aliases', 'Structured project-guide origin return'],
  excludedScope: ['EP.08 result identity (priority 4)', 'Guide count mismatch (priority 5)'],
  limits: ['Native browser viewport emulation, not physical-device or novice-participant research.', 'Temporary isolated browser profiles; no user account/session is used.', 'YouTube iframe documents are inactive geometry fixtures. No media playback, email, clipboard, API mutation, MCP or Claude Code review.', 'Destination readiness uses relevant DOM state and loaded fonts. WebKit drains the prior document before deliberate full-document replacement to avoid the test cancelling its live prefetches; Chrome does not use the historical global drain. All observed runtime and first-party HTTP errors remain acceptance failures.'],
};
let server, browser, base = suppliedBase, activeCase = '';
await fs.mkdir(output, { recursive: true });

async function startLocalExport() {
  const exportRoot = path.join(root, 'out');
  await fs.access(path.join(exportRoot, 'guides/stockfi-overview.html'));
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/x-component; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.avif': 'image/avif', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml' };
  server = http.createServer(async (request, response) => {
    try {
      if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      let target = path.resolve(exportRoot, '.' + pathname);
      assert.ok(target === exportRoot || target.startsWith(exportRoot + path.sep));
      if (target === exportRoot) target = path.join(exportRoot, 'index.html');
      else if (!path.extname(target)) target += '.html';
      const bytes = await fs.readFile(target);
      if (traceTransport) report.transport.push({ case: activeCase, at: Date.now(), event: 'server-response', url: request.url, status: 200, contentType: mime[path.extname(target)] || 'application/octet-stream', bytes: bytes.length });
      response.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Content-Length': bytes.length, 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch { response.writeHead(404); response.end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return `http://127.0.0.1:${server.address().port}`;
}

function localized(locale, route) { return locale === 'ko' ? route : '/' + locale + (route === '/' ? '' : route); }
async function ready(page, locale) {
  await page.locator('main h1').first().waitFor();
  await page.waitForFunction(() => document.querySelector('.global-search-toggle')?.disabled === false);
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function go(page, locale, route) {
  const href = base + localized(locale, route);
  if (traceTransport) report.navigations.push({ case: activeCase, at: Date.now(), event: 'before-document-replacement', from: page.url(), to: href });
  if (drainPreviousDocument) await waitForDocumentRequests(page);
  if (traceTransport) report.navigations.push({ case: activeCase, at: Date.now(), event: 'goto-start', from: page.url(), to: href });
  await assertDocumentResponse(await page.goto(href, { waitUntil: 'domcontentloaded' }), href);
  await ready(page, locale);
  if (traceTransport) report.navigations.push({ case: activeCase, at: Date.now(), event: 'target-DOM-ready', url: page.url() });
}
async function fit(page, stage, selector = 'main') {
  const geometry = await page.locator(selector).evaluateAll(elements => ({
    viewport: innerWidth, documentWidth: document.documentElement.scrollWidth,
    elements: elements.map(element => { const box = element.getBoundingClientRect(); return { x: box.x, right: box.right, width: box.width, client: element.clientWidth, scroll: element.scrollWidth }; }),
  }));
  report.measurements.push({ case: activeCase, stage, url: page.url(), ...geometry });
  assert.ok(geometry.documentWidth <= geometry.viewport + 1, `${stage}: no horizontal page overflow`);
  for (const element of geometry.elements) assert.ok(element.x >= -1 && element.right <= geometry.viewport + 1 && element.scroll <= element.client + 1, `${stage}: visible content fits its width`);
}
async function screenshot(page, label, selector) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  const target = path.join(output, `${activeCase.replace(/[^a-zA-Z0-9-]/gu, '-')}-${label}.png`);
  if (selector) { const element = page.locator(selector).first(); await element.scrollIntoViewIfNeeded(); await element.screenshot({ path: target, animations: 'disabled' }); }
  else await page.screenshot({ path: target, animations: 'disabled' });
  report.screenshots.push({ case: activeCase, label, url: page.url(), path: target });
}
async function stored(page) { return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, JSON.parse(localStorage.getItem(key) || 'null')])), [readingKey, savedKey]); }
async function clearance(page, selector) {
  await page.waitForFunction(selector => {
    const target = document.querySelector(selector), header = document.querySelector('.site-header');
    if (!target || !header) return false;
    const box = target.getBoundingClientRect();
    return box.top >= header.getBoundingClientRect().bottom - 2 && box.top < innerHeight - 44;
  }, selector);
  const geometry = await page.locator(selector).evaluate(element => ({ top: element.getBoundingClientRect().top, headerBottom: document.querySelector('.site-header')?.getBoundingClientRect().bottom, focused: document.activeElement?.id, hash: location.hash }));
  report.measurements.push({ case: activeCase, stage: 'anchor-clearance', url: page.url(), ...geometry });
  return geometry;
}
async function check(name, options, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  activeCase = name;
  const origin = new URL(base).origin;
  const context = await browser.newContext({
    viewport: { width: options.width, height: 950 }, colorScheme: options.theme, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: readingKey, value: JSON.stringify(seedReading) }, { name: savedKey, value: JSON.stringify(seedSaved) }, { name: 'odyssey-concept-theme', value: options.theme }] }] },
  });
  context.setDefaultTimeout(10000); context.setDefaultNavigationTimeout(20000);
  const blocked = [], outgoing = [], errors = [];
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    navigator.sendBeacon = () => false;
    window.stockfiQA = { emailAttempts: 0, clipboardAttempts: 0 };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { window.stockfiQA.clipboardAttempts++; throw new Error('Clipboard is disabled for this acceptance test'); } } });
    window.addEventListener('click', event => { if (event.target.closest?.('a[href^="mailto:"]')) { window.stockfiQA.emailAttempts++; event.preventDefault(); } }, true);
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (request.isNavigationRequest() && request.method() === 'GET' && /(^|\.)(?:youtube|youtube-nocookie)\.com$/u.test(url.hostname) && url.pathname.startsWith('/embed/')) {
      blocked.push({ url: url.href, reason: 'inactive-YouTube-fixture' });
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Inactive video fixture</title><body style="margin:0;background:#151515;color:#aaa;font:12px system-ui;display:grid;place-items:center;height:100vh">Video playback is not part of this layout check</body></html>' });
    }
    let reason;
    if (!['GET', 'HEAD'].includes(request.method())) reason = 'mutation';
    else if (url.origin !== origin) reason = 'external';
    else if (/^\/api(?:\/|$)|^\/cdn-cgi\//u.test(url.pathname)) reason = 'API-or-telemetry';
    else if (request.resourceType() === 'media' || /\.(?:pdf|mp4|webm|mp3|wav)$/iu.test(url.pathname)) reason = 'media-or-document-download';
    if (reason) { blocked.push({ url: url.href, reason, method: request.method() }); return route.abort('blockedbyclient'); }
    const headers = request.headers();
    outgoing.push({ url: url.href, method: request.method(), dnt: headers.dnt, gpc: headers['sec-gpc'] });
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ kind: 'runtime', at: Date.now(), url: page.url(), message: error.stack }));
  context.on('response', response => {
    if (new URL(response.url()).origin !== origin) return;
    if (traceTransport) report.transport.push({ case: name, at: Date.now(), event: 'response', url: response.url(), status: response.status(), contentType: response.headers()['content-type'] });
    if (response.status() >= 400) errors.push({ kind: 'HTTP', at: Date.now(), url: response.url(), status: response.status() });
  });
  if (traceTransport) {
    context.on('request', request => { if (new URL(request.url()).origin === origin) report.transport.push({ case: name, at: Date.now(), event: 'request', url: request.url(), resource: request.resourceType(), method: request.method() }); });
    context.on('requestfinished', request => { if (new URL(request.url()).origin === origin) report.transport.push({ case: name, at: Date.now(), event: 'finished', url: request.url(), resource: request.resourceType() }); });
    context.on('requestfailed', request => { if (new URL(request.url()).origin === origin) report.transport.push({ case: name, at: Date.now(), event: 'failed', url: request.url(), resource: request.resourceType(), failure: request.failure() }); });
  }
  let failure, detail;
  try { detail = await run(page); }
  catch (error) { failure = error; await screenshot(page, 'failure').catch(() => {}); }
  try {
    const signals = await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl, theme: document.documentElement.dataset.theme, ...window.stockfiQA }));
    assert.deepEqual(signals, { dnt: '1', gpc: true, theme: options.theme, emailAttempts: 0, clipboardAttempts: 0 });
    assert.ok(outgoing.length > 0);
    assert.deepEqual(outgoing.filter(request => request.dnt !== '1' || request.gpc !== '1'), [], 'Privacy headers accompany first-party requests');
    const marks = await stored(page);
    assert.deepEqual(marks[readingKey], seedReading, 'Existing reading checks remain unchanged');
    assert.deepEqual(marks[savedKey], options.saveStockfi ? catalog.filter(guide => [...seedSaved, stockfi.id].includes(guide.id)).map(guide => guide.id) : seedSaved, 'Existing bookmarks remain unchanged apart from the explicitly saved StockFi guide');
    report.privacy.push({ case: name, ...signals, outgoingRequests: outgoing.length, blocked, marks });
    assert.deepEqual(errors, [], 'No runtime or first-party HTTP errors');
  } catch (error) { failure ||= error; }
  report.errors.push(...errors.map(error => ({ case: name, ...error })));
  await context.close();
  report.results.push({ name, ...options, status: failure ? 'FAIL' : 'PASS', ...(failure ? { message: failure.stack } : { detail }) });
  if (failure) process.exitCode = 1;
  console.log(`${failure ? 'FAIL' : 'PASS'} ${name}${failure ? ': ' + failure.message : ''}`);
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}

const messages = Object.fromEntries(await Promise.all(knownLocales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'))])));
const category = locale => locale === 'ko' ? '사업 구상' : messages[locale]['사업 구상'];
const guideRoute = '/guides/stockfi-overview';
const academyRoute = (locale, q = 'StockFi') => `/academy?${new URLSearchParams({ q, category: category(locale) })}`;
const toURL = href => new URL(href, base);
const entry = page => page.locator('[data-project-guide-entry]').last();
async function routeReady(page, locale, route) {
  await page.waitForURL(url => url.pathname === localized(locale, route));
  await ready(page, locale);
}
async function explicitReturn(page, locale, kind, expectedRoute, expectedQuery = {}) {
  const links = page.locator(`[data-project-guide-return="${kind}"]`);
  await links.first().waitFor();
  assert.equal(await links.count(), 2, 'Top and bottom explicit returns agree');
  const hrefs = await links.evaluateAll(elements => elements.map(element => element.getAttribute('href')));
  assert.equal(hrefs[0], hrefs[1]);
  const target = toURL(hrefs[0]);
  assert.equal(target.pathname, localized(locale, expectedRoute));
  for (const [key, value] of Object.entries(expectedQuery)) assert.equal(target.searchParams.get(key), value);
  await links.last().click();
  await routeReady(page, locale, expectedRoute);
  assert.equal(new URL(page.url()).hash, kind === 'home' ? '#home-stockfi' : '#stockfi-update');
  return hrefs[0];
}
async function inspectGuide(page, locale) {
  await page.locator('.guide-heading h1').waitFor();
  assert.equal(await page.locator('.guide-body > .guide-section').count(), 6);
  assert.equal(await page.locator('#guide-source a').count(), 3);
  assert.equal(await page.locator('[data-project-navigation="desktop"]').getAttribute('data-project-active'), 'true');
  await fit(page, 'guide', '.guide-heading, .guide-bottom');
  if (locale !== 'ko') assert.doesNotMatch(await page.locator('.guide-heading').innerText(), /[가-힣]/u);
}
async function homeDiscovery(page, locale, capture = false) {
  await go(page, locale, '/');
  const shortcut = page.locator('[data-home-stockfi-shortcut]');
  await shortcut.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-home-stockfi-shortcut] a')?.getAttribute('href')?.includes('reading_origin=home'));
  const link = shortcut.locator('a');
  assert.equal(toURL(await link.getAttribute('href')).pathname, localized(locale, guideRoute));
  await fit(page, 'home-shortcut', '[data-home-stockfi-shortcut]');
  await fit(page, 'home-actions', '.hero-actions');
  if (capture) await screenshot(page, 'home');
  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-navigation').waitFor();
  const stock = page.locator('#mobile-navigation [data-project-stockfi]');
  assert.equal(await stock.count(), 1);
  assert.equal(await stock.getAttribute('href'), localized(locale, guideRoute));
  assert.equal(await stock.evaluate(element => element.getBoundingClientRect().height >= 44), true);
  await fit(page, 'mobile-menu', '#mobile-navigation');
  if (capture) await screenshot(page, 'mobile-project-menu');
  await stock.click();
  await routeReady(page, locale, guideRoute);
  await page.waitForFunction(() => document.querySelector('#menu-toggle')?.getAttribute('aria-expanded') === 'false' && !document.querySelector('#mobile-navigation'));
  await inspectGuide(page, locale);
  assert.equal(await page.locator('[data-project-guide-return]').count(), 0, 'Bare header entry keeps the normal library return');
  assert.equal(await page.locator('.guide-bottom a').first().getAttribute('href'), localized(locale, '/guides'));
  return { homeShortcut: true, headerEntry: 'canonical', menuClosed: true, projectActive: true };
}
async function originReturns(page, locale, width) {
  if (width === 1440) {
    await go(page, locale, '/');
    const desktop = page.locator('[data-project-navigation="desktop"]');
    await desktop.locator(':scope > summary').click();
    const stockfi = desktop.locator(`a[href="${localized(locale, guideRoute)}"]`);
    await stockfi.waitFor({ state: 'visible' });
    assert.equal(await stockfi.evaluate(element => element.getBoundingClientRect().height >= 44), true, 'Desktop StockFi target is at least 44px high');
    assert.equal(toURL(await stockfi.getAttribute('href')).search, '', 'Desktop Project entry remains canonical');
    await screenshot(page, 'desktop-project-menu');
    await stockfi.click(); await routeReady(page, locale, guideRoute);
    await page.waitForFunction(() => !document.querySelector('[data-project-navigation="desktop"]').open);
    assert.equal(await desktop.getAttribute('data-project-active'), 'true');
    assert.equal(await page.locator('[data-project-guide-return]').count(), 0, 'Direct desktop entry keeps normal library fallback');
  }
  for (const [route, kind, selector] of [['/', 'home', '[data-home-stockfi-shortcut] a'], ['/about', 'about', '[data-project-reading-update] a']]) {
    await go(page, locale, route);
    const link = page.locator(selector);
    await link.focus();
    await page.waitForFunction(({selector, kind}) => document.querySelector(selector)?.getAttribute('href')?.includes(`reading_origin=${kind}`), {selector, kind});
    await link.click(); await routeReady(page, locale, guideRoute); await inspectGuide(page, locale);
    if (route === '/' && width === 1440) await screenshot(page, 'home-origin-guide-return');
    await explicitReturn(page, locale, kind, route);
    await clearance(page, kind === 'home' ? '#home-stockfi' : '#stockfi-update');
    await fit(page, `${kind}-return`);
  }
  return { origins: ['home', 'about'], width, explicitAnchorClearance: true };
}
async function academyReturns(page, locale) {
  const route = academyRoute(locale);
  await go(page, locale, route + '#stockfi-update');
  await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
  await entry(page).focus();
  await page.waitForFunction(() => document.querySelector('[data-project-guide-entry]')?.getAttribute('href')?.includes('reading_origin=academy'));
  const guideHref = toURL(await entry(page).getAttribute('href'));
  assert.equal(guideHref.searchParams.get('reading_q'), 'StockFi');
  assert.equal(guideHref.searchParams.get('reading_category'), 'vision');
  await entry(page).click(); await routeReady(page, locale, guideRoute); await inspectGuide(page, locale);
  const historyCheck = !publicMode && locale === 'ko' && page.viewportSize().width === 390;
  const beforeReload = historyCheck ? await page.locator('[data-project-guide-return="academy"]').first().getAttribute('href') : null;
  if (historyCheck) {
    if (engine === 'webkit') await waitForDocumentRequests(page);
    await assertDocumentResponse(await page.reload({waitUntil:'domcontentloaded'}), 'structured origin reload');
    await ready(page, locale);
    await page.locator('[data-project-guide-return="academy"]').first().waitFor();
    assert.equal(await page.locator('[data-project-guide-return="academy"]').first().getAttribute('href'), beforeReload, 'Reload retains the exact return destination');
  }
  await screenshot(page, 'academy-origin-guide-return');
  await explicitReturn(page, locale, 'academy', '/academy', {q:'StockFi', category:category(locale)});
  await clearance(page, '#stockfi-update');
  if (historyCheck) {
    if (engine === 'webkit') await waitForDocumentRequests(page);
    await page.goBack({waitUntil:'domcontentloaded'}); await routeReady(page,locale,guideRoute);
    await page.locator('[data-project-guide-return="academy"]').first().waitFor();
    assert.equal(await page.locator('[data-project-guide-return="academy"]').first().getAttribute('href'), beforeReload, 'Native Back retains structured origin');
    if (engine === 'webkit') await waitForDocumentRequests(page);
    await page.goForward({waitUntil:'domcontentloaded'}); await routeReady(page,locale,'/academy');
    assert.equal(new URL(page.url()).searchParams.get('q'),'StockFi');
    assert.equal(new URL(page.url()).searchParams.get('category'),category(locale));
    assert.equal(new URL(page.url()).hash,'#stockfi-update');
  }
  await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
  const row = page.locator('[data-academy-results] [data-lesson-id="08"] .lesson-link');
  await row.waitFor();
  const rowHref = toURL(await row.getAttribute('href'));
  assert.equal(rowHref.hash, '#stockfi-update');
  const listFrom = toURL(rowHref.searchParams.get('from'));
  assert.equal(listFrom.pathname, localized(locale, '/academy'));
  assert.equal(listFrom.searchParams.get('q'), 'StockFi'); assert.equal(listFrom.searchParams.get('category'), category(locale));
  await row.click(); await routeReady(page, locale, '/academy/08'); await clearance(page, '#stockfi-update');
  await entry(page).focus();
  await page.waitForFunction(() => document.querySelector('[data-project-guide-entry]')?.getAttribute('href')?.includes('reading_origin=lesson-08'));
  const nested = toURL(await entry(page).getAttribute('href'));
  assert.equal(nested.searchParams.get('reading_list'), '1');
  assert.equal(nested.searchParams.get('reading_q'), 'StockFi'); assert.equal(nested.searchParams.get('reading_category'), 'vision');
  await entry(page).click(); await routeReady(page, locale, guideRoute);
  const expectedFrom = localized(locale, route);
  await explicitReturn(page, locale, 'lesson-08', '/academy/08', {from:expectedFrom});
  await clearance(page, '#stockfi-update');
  const back = page.locator('.back-link');
  const backHref = toURL(await back.getAttribute('href'));
  assert.equal(backHref.pathname, localized(locale, '/academy')); assert.equal(backHref.searchParams.get('q'),'StockFi'); assert.equal(backHref.searchParams.get('category'),category(locale));
  await back.click(); await routeReady(page, locale, '/academy');
  await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
  assert.equal(await page.locator('[data-academy-results] [data-lesson-id="08"]').count(), 1);
  const portrait = page.locator('.academy-brand-visual img');
  assert.match(await portrait.getAttribute('src'), /\/brand\/(?:static\/)?osey-academy-guide-seal-v2(?:-\d+)?\.webp(?:\?|$)/u);
  await page.waitForFunction(() => document.querySelector('.academy-brand-visual img')?.naturalWidth > 0);
  await screenshot(page, 'approved-portrait', '.academy-brand-visual');
  await fit(page, 'academy-restored', '[data-academy-results]');
  return { directListAndNested08: true, q: 'StockFi', category: category(locale), portrait: await portrait.getAttribute('src') };
}
async function searchAliases(page) {
  const aliases = ['StockFi','스톡파이','미국 주식','미국주식'];
  for (const q of aliases) {
    await go(page, 'ko', '/search?' + new URLSearchParams({q}));
    await page.waitForFunction(q => document.querySelector('#search-page-query')?.value === q, q);
    const guide = page.locator('#search-page-result-guide-stockfi-overview');
    const reading = page.locator('#search-page-result-lesson-08-stockfi-update');
    await guide.waitFor(); await reading.waitFor();
    assert.equal(toURL(await guide.getAttribute('href')).pathname, guideRoute);
    assert.equal(await reading.getAttribute('href'), '/academy/08#stockfi-update');
    await fit(page, 'global-alias-' + q);
    if (q === '미국주식') await screenshot(page, 'korean-global-alias');
    await go(page, 'ko', '/academy?' + new URLSearchParams({q}));
    await page.waitForFunction(q => document.querySelector('#academy-search')?.value === q, q);
    const row = page.locator('[data-academy-results] [data-lesson-id="08"] .lesson-link'); await row.waitFor();
    assert.equal(toURL(await row.getAttribute('href')).hash, '#stockfi-update');
    await go(page, 'ko', '/guides?' + new URLSearchParams({q}));
    await page.waitForFunction(q => document.querySelector('#guide-search')?.value === q, q);
    await page.locator('.library-guide[data-guide-id="stockfi-overview"]').waitFor();
    await fit(page, 'library-alias-' + q);
  }
  for (const route of ['/search','/academy','/guides']) {
    await go(page, 'ko', route + '?q=99999');
    if (route === '/search') {
      await page.waitForFunction(() => document.querySelector('#search-page-query')?.value === '99999');
      assert.equal(await page.locator('.search-page-result').count(),0);
    }
    else {
      await page.waitForFunction(({selector}) => document.querySelector(selector)?.value === '99999', {selector:route==='/academy'?'#academy-search':'#guide-search'});
      assert.equal(await page.locator(route==='/academy'?'[data-academy-results] [data-lesson-id]':'.library-guide').count(),0);
    }
  }
  return { aliases, noResultQuery: '99999', checkedSurfaces: ['global','academy','library'] };
}
async function languageReturn(page) {
  const q = 'StockFi 미국 주식';
  await go(page,'ko',academyRoute('ko', q) + '#stockfi-update');
  await entry(page).focus();
  await page.waitForFunction(() => document.querySelector('[data-project-guide-entry]')?.getAttribute('href')?.includes('reading_origin=academy'));
  await entry(page).click(); await routeReady(page,'ko',guideRoute);
  await page.locator('details[data-language-switcher] > summary').click();
  const dialog = page.locator('#language-dialog[open]'); await dialog.waitFor();
  const english = dialog.locator('a[hreflang="en"]');
  const languageTarget = toURL(await english.getAttribute('href'));
  assert.equal(languageTarget.searchParams.get('reading_category'),'vision');
  assert.equal(languageTarget.searchParams.get('reading_q'),q);
  if (engine === 'webkit') await waitForDocumentRequests(page);
  await english.click(); await routeReady(page,'en',guideRoute);
  await explicitReturn(page,'en','academy','/academy',{q, category:category('en')});
  await page.waitForFunction(q => document.querySelector('#academy-search')?.value === q,q);
  await clearance(page,'#stockfi-update'); await fit(page,'language-rebased-return');
  return { actualLanguageChange: 'ko→en', q, rebasedCategory: category('en') };
}
async function narrowLayout(page, locale) {
  await go(page,locale,'/');
  await fit(page,'narrow-home','.hero-actions, [data-home-stockfi-shortcut]');
  await page.locator('#menu-toggle').click(); await page.locator('#mobile-navigation').waitFor();
  await fit(page,'narrow-menu','#mobile-navigation');
  await page.locator('[data-project-stockfi]').click(); await routeReady(page,locale,guideRoute);
  await inspectGuide(page,locale); await screenshot(page,'narrow-guide');
  return { noHorizontalOverflow:true };
}
async function regressionBoundaries(page) {
  const library = '/guides?q=node&topic=nodes&sort=title';
  await go(page,'ko',guideRoute + '?' + new URLSearchParams({from:library}));
  assert.equal(await page.locator('[data-project-guide-return]').count(),0);
  assert.equal(await page.locator('.guide-bottom a').first().getAttribute('href'),library);
  await go(page,'ko','/guides/wallet-check?checklist=address#section-1');
  const checklist = page.locator('[data-checklist-return="address"]'); await checklist.first().waitFor();
  assert.equal(await checklist.first().getAttribute('href'),'/start#checklist-address');
  for (const malformed of ['reading_origin=unknown','%72eading_origin=home','reading_origin=home&reading_origin=home','reading_origin=academy&reading_category=unknown','reading_origin=home&reading_q=StockFi']) {
    await go(page,'ko',guideRoute + '?' + malformed);
    assert.equal(await page.locator('[data-project-guide-return]').count(),0);
    assert.equal(await page.locator('.guide-bottom a').first().getAttribute('href'),'/guides');
  }
  await go(page,'ko',guideRoute + '?reading_origin=about#section-2');
  const inquiry = page.locator('[data-inquiry-entry]'); await inquiry.focus();
  await page.waitForFunction(() => document.querySelector('[data-inquiry-entry]')?.getAttribute('href')?.includes('inquiry_anchor=section-2'));
  const href = toURL(await inquiry.getAttribute('href'));
  assert.equal(href.pathname,'/support'); assert.equal(href.searchParams.get('inquiry'),'guide-stockfi-overview'); assert.equal(href.searchParams.get('inquiry_anchor'),'section-2');
  assert.equal(href.searchParams.has('reading_origin'),false,'Existing inquiry metadata stays canonical');
  await inquiry.click(); await routeReady(page,'ko','/support');
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  const reference = page.locator('[data-inquiry-context]'); await reference.waitFor();
  assert.ok((await reference.innerText()).includes(stockfi.title));
  assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'Source metadata never fills an authored question');
  assert.equal(await page.locator('[data-inquiry-reference-link]').getAttribute('href'),guideRoute + '#section-2');
  // No authored field is filled and no email, clipboard or send action is used.
  return { libraryReturn:library, checklistReturn:'address', malformedOrigins:5, inquiry:'canonical source reference and empty question' };
}

try {
  if (!base) base = await startLocalExport(); report.base = base;
  browser = await launchBrowser(); report.browserVersion = browser.version();
  if (publicMode) {
    for (const locale of locales) for (const width of [390,1440]) await check(`public-${locale}-${width}`,{locale,width,theme:'light'},async page => {
      if (width === 390) await homeDiscovery(page,locale,true);
      await originReturns(page,locale,width);
      await academyReturns(page,locale);
      return { publicReadOnly:true, origins:['home','about','academy','lesson-08'] };
    });
  } else {
    for (const locale of locales) await check(`menu-home-${locale}-390`,{locale,width:390,theme:'light'},page=>homeDiscovery(page,locale,['ko','es'].includes(locale)));
    for (const [locale,width] of [['ko',1440],['en',1440],['ko',390]]) if (locales.includes(locale)) await check(`origin-${locale}-${width}`,{locale,width,theme:'light'},page=>originReturns(page,locale,width));
    for (const [locale,width] of [['ko',390],['en',1440]]) if (locales.includes(locale)) await check(`academy-nested-return-${locale}-${width}`,{locale,width,theme:'light'},page=>academyReturns(page,locale));
    if (locales.includes('ko')) {
      await check('korean-search-aliases-390',{locale:'ko',width:390,theme:'light'},searchAliases);
      await check('ko-en-language-origin-390',{locale:'ko',width:390,theme:'light'},languageReturn);
      await check('origin-validation-regressions-1440',{locale:'ko',width:1440,theme:'light'},regressionBoundaries);
    }
    for (const locale of ['ko','en'].filter(locale=>locales.includes(locale))) await check(`${locale}-320-dark`,{locale,width:320,theme:'dark'},page=>narrowLayout(page,locale));
    if (locales.includes('es')) await check('es-long-labels-390',{locale:'es',width:390,theme:'light'},async page=>{await academyReturns(page,'es');return {longSpanishCategory:category('es')};});
  }
} finally {
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
  report.finishedAt = new Date().toISOString();
  report.summary = {passed:report.results.filter(result=>result.status==='PASS').length,failed:report.results.filter(result=>result.status==='FAIL').length,runtimeOrHTTPErrorCount:report.errors.length};
  await fs.writeFile(path.join(output,'results.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report.summary));
}
