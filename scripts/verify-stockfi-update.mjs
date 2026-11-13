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
const output = path.resolve(process.env.TEST_REPORT_DIR || path.join(root, `test-results/stockfi-2026-11-08/${publicMode ? 'public' : 'qa'}`), engine);
const catalog = JSON.parse(await fs.readFile(path.join(root, 'src/data/guides.json'), 'utf8'));
const stockfi = catalog.find(guide => guide.id === 'stockfi-overview');
assert.ok(stockfi && stockfi.sections.length === 6 && stockfi.links.length === 5, 'The intended six-section StockFi guide includes the original article and publisher feed');
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const seedReading = ['01', '02'], seedSaved = ['node-basics'];
const report = {
  base: suppliedBase, engine, publicMode, drainPreviousDocument, startedAt: new Date().toISOString(), results: [], screenshots: [], measurements: [], privacy: [], errors: [], transport: [], navigations: [],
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

function localized(locale, route) { return `${locale === 'ko' ? '' : '/' + locale}${route}`; }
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

async function standardFlow(page, locale, width, theme) {
  const capture = locale === 'ko' && [390, 1440].includes(width) || locale === 'es' && width === 390 || locale === 'en' && width === 320 && theme === 'dark';
  for (const route of ['/about', '/academy']) {
    await go(page, locale, route);
    const update = page.locator('[data-project-reading-update]');
    assert.equal(await update.count(), 1);
    const action = update.locator('a');
    const readingHref = new URL(await action.getAttribute('href'), base);
    assert.equal(readingHref.pathname, localized(locale, '/guides/stockfi-overview'));
    assert.equal(readingHref.searchParams.get('reading_origin'), route.slice(1));
    assert.ok(await action.isVisible());
    if (locale !== 'ko') assert.doesNotMatch(await update.innerText(), /[가-힣]/u);
    await fit(page, `${route}-update`, '[data-project-reading-update]');
    if (route === '/about' && locale === 'ko' && width === 320) {
      await page.locator('#ecosystem').scrollIntoViewIfNeeded();
      const heading = await page.locator('#ecosystem').evaluate(element => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        return {
          text: element.textContent,
          brands: ['BOT Chain', 'CaryPact', 'ODYSSEY'].map(brand => {
            const node = nodes.find(node => node.textContent.includes(brand));
            if (!node) return { brand, rects: [] };
            const start = node.textContent.indexOf(brand), range = document.createRange();
            range.setStart(node, start); range.setEnd(node, start + brand.length);
            return { brand, rects: Array.from(range.getClientRects(), box => ({ x: box.x, y: box.y, width: box.width, height: box.height })).filter(box => box.width > 0) };
          }),
        };
      });
      assert.equal(heading.text, 'BOT Chain·CaryPact·ODYSSEY의 역할', 'Optional break opportunities preserve the exact heading text');
      for (const brand of heading.brands) assert.equal(brand.rects.length, 1, `${brand.brand} stays together on a visual line`);
      report.measurements.push({ case: activeCase, stage: 'about-320-brand-lines', ...heading });
      await screenshot(page, 'about-320-ecosystem');
    }
    if (route === '/academy') {
      const portrait = page.locator('.academy-brand-visual img');
      assert.equal(await portrait.count(), 1);
      assert.match(await portrait.getAttribute('src'), /\/brand\/(?:static\/)?osey-academy-guide-seal-v2(?:-\d+)?\.webp(?:\?|$)/u);
      await page.waitForFunction(() => document.querySelector('.academy-brand-visual img')?.naturalWidth > 0);
    }
    if (capture) await screenshot(page, `${route.slice(1)}-update`, '[data-project-reading-update]');
  }
  await page.locator('[data-project-reading-update] a').click();
  await page.waitForURL(url => url.pathname === localized(locale, '/guides/stockfi-overview'));
  await ready(page, locale);
  assert.equal(await page.locator('.guide-body > .guide-section').count(), 6);
  const source = page.locator('#guide-source');
  const sources = await source.locator('a[target="_blank"]').evaluateAll(links => links.map(link => link.getAttribute('href')));
  assert.deepEqual(sources, stockfi.links.map(link => link.url));
  assert.equal(await source.locator('a[href*="odyssey-v5"], a[href*="headquarters-qa"]').count(), 0);
  if (locale !== 'ko') assert.doesNotMatch(await page.locator('main').innerText(), /[가-힣]/u);
  await fit(page, 'guide'); await fit(page, 'source', '#guide-source');
  if (capture) {
    await page.locator('main h1').scrollIntoViewIfNeeded(); await screenshot(page, 'guide-heading');
    await screenshot(page, 'guide-sources', '#guide-source');
  }
  await go(page, locale, publicMode ? '/academy?q=StockFi' : '/academy');
  if (!publicMode) await page.locator('#academy-search').fill('StockFi');
  await page.waitForFunction(() => document.querySelectorAll('[data-academy-results] [data-lesson-id]').length === 1 && document.querySelector('[data-academy-results] [data-lesson-id]')?.getAttribute('data-lesson-id') === '08');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === 'StockFi');
  const result = page.locator('[data-lesson-id="08"] .lesson-link');
  const href = new URL(await result.getAttribute('href'), base);
  assert.equal(href.pathname, localized(locale, '/academy/08')); assert.equal(href.hash, '#stockfi-update');
  const from = new URL(href.searchParams.get('from'), base);
  assert.equal(from.pathname, localized(locale, '/academy')); assert.equal(from.searchParams.get('q'), 'StockFi');
  await fit(page, 'academy-filtered');
  await result.click();
  await page.waitForURL(url => url.pathname === localized(locale, '/academy/08') && url.hash === '#stockfi-update');
  await ready(page, locale);
  await clearance(page, '#stockfi-update'); await fit(page, 'lesson-reading-update', '#stockfi-update');
  const readingHref = new URL(await page.locator('#stockfi-update a').getAttribute('href'), base);
  assert.equal(readingHref.pathname, localized(locale, '/guides/stockfi-overview'));
  assert.equal(readingHref.searchParams.get('reading_origin'), 'lesson-08');
  assert.equal(readingHref.searchParams.get('reading_list'), '1');
  assert.equal(readingHref.searchParams.get('reading_q'), 'StockFi');
  assert.equal(await page.locator('#stockfi-update a[href*="#video-"]').count(), 0);
  assert.equal(await page.locator('#stockfi-update > p').count(), 3, 'The update retains its date, description and separate-video note');
  if (capture) await screenshot(page, 'reading-update');
  await page.locator('.back-link').click();
  await page.waitForURL(url => url.pathname === localized(locale, '/academy') && url.searchParams.get('q') === 'StockFi');
  await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
  assert.equal(await page.locator('[data-academy-results] [data-lesson-id]').count(), 1);
  await go(page, locale, '/search?q=StockFi');
  const guide = page.locator('#search-page-result-guide-stockfi-overview');
  const update = page.locator('#search-page-result-lesson-08-stockfi-update');
  await guide.waitFor(); await update.waitFor();
  assert.equal(await guide.getAttribute('href'), localized(locale, '/guides/stockfi-overview'));
  assert.equal(await update.getAttribute('href'), localized(locale, '/academy/08#stockfi-update'));
  assert.equal(await update.locator('..').locator('[data-search-video-link]').count(), 0, 'The new reading result does not borrow the old episode action');
  assert.equal(await page.locator('#search-page-result-lesson-08').count(), 0, 'StockFi does not relabel old EP.08 as a StockFi video');
  await fit(page, 'search');
  await go(page, locale, '/search?q=EP.08');
  const episode = page.locator('#search-page-result-lesson-08'); await episode.waitFor();
  assert.equal(await episode.getAttribute('href'), localized(locale, '/academy/08#video-08'));
  assert.equal(await page.locator('#search-page-result-lesson-08-stockfi-update').count(), 0, 'Episode search still identifies the original video');
  assert.equal(await page.locator('[data-search-video-link]').first().getAttribute('href'), localized(locale, '/academy/08#video-08'));
  return { localizedSources: sources.length, readingSections: 6, filteredLesson: '08', readingAnchor: '#stockfi-update', previousEpisodeAnchor: '#video-08', oldReadingAndBookmarksPreserved: true };
}

async function boundedInquiry(page) {
  await go(page, 'ko', '/guides/stockfi-overview#section-2');
  const bookmark = page.locator('[data-guide-bookmark="stockfi-overview"]');
  assert.equal(await bookmark.getAttribute('aria-pressed'), 'false'); await bookmark.click();
  await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="stockfi-overview"]')?.getAttribute('aria-pressed') === 'true');
  const entry = page.locator('[data-inquiry-entry]');
  await entry.focus();
  await page.waitForFunction(() => document.querySelector('[data-inquiry-entry]')?.getAttribute('href')?.includes('inquiry_anchor=section-2'));
  const destination = new URL(await entry.getAttribute('href'), base);
  assert.equal(destination.pathname, '/support'); assert.equal(destination.searchParams.get('inquiry'), 'guide-stockfi-overview');
  assert.equal(destination.searchParams.get('inquiry_anchor'), 'section-2');
  await entry.click();
  await page.waitForURL(url => url.pathname === '/support' && url.searchParams.get('inquiry') === 'guide-stockfi-overview');
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  const reference = page.locator('[data-inquiry-context]'); await reference.waitFor();
  assert.ok((await reference.innerText()).includes(stockfi.title));
  assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'Reference metadata never fills the authored question');
  assert.equal(await page.locator('[data-inquiry-reference-link]').getAttribute('href'), '/guides/stockfi-overview#section-2');
  await reference.locator('summary').click(); await fit(page, 'stockfi-inquiry-reference', '[data-inquiry-context]');
  await page.locator('[data-inquiry-reference-link]').click();
  await page.waitForURL(url => url.pathname === '/guides/stockfi-overview' && url.hash === '#section-2');
  await ready(page, 'ko'); await clearance(page, '#section-2');
  assert.equal(await page.locator('[data-guide-bookmark="stockfi-overview"]').getAttribute('aria-pressed'), 'true');
  const marks = await stored(page);
  assert.ok(marks[savedKey].includes('node-basics') && marks[savedKey].includes('stockfi-overview'));
  assert.deepEqual(marks[readingKey], seedReading);
  return { savedGuide: 'stockfi-overview', retainedSavedGuide: 'node-basics', inquiryReference: 'guide-stockfi-overview', returnAnchor: '#section-2', authoredQuestion: '', emailOrClipboardActions: 0 };
}

try {
  if (!base) base = await startLocalExport();
  report.base = base;
  browser = await launchBrowser(); report.browserVersion = browser.version();
  for (const locale of locales) for (const width of [390, 1440]) await check(`${locale}-${width}-light`, { locale, width, theme: 'light' }, page => standardFlow(page, locale, width, 'light'));
  if (!publicMode) {
    for (const locale of ['ko', 'en'].filter(locale => locales.includes(locale))) await check(`${locale}-320-dark`, { locale, width: 320, theme: 'dark' }, page => standardFlow(page, locale, 320, 'dark'));
    await check('ko-390-bookmark-inquiry-roundtrip', { locale: 'ko', width: 390, theme: 'light', saveStockfi: true }, boundedInquiry);
  }
} finally {
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  report.finishedAt = new Date().toISOString();
  report.summary = { passed: report.results.filter(result => result.status === 'PASS').length, failed: report.results.filter(result => result.status === 'FAIL').length, runtimeOrHTTPErrorCount: report.errors.length };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report.summary));
}
