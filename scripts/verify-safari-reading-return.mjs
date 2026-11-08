import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Native browser regression for structured reading returns. No application
// endpoint, external media, email, clipboard or user profile is exercised.
const root = fileURLToPath(new URL('../', import.meta.url));
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const suppliedBase = process.env.TEST_BASE_URL?.replace(/\/$/u, '');
if (suppliedBase) {
  const url = new URL(suppliedBase);
  assert.ok(!url.username && !url.password && !url.search && !url.hash && url.pathname === '/');
  assert.ok(url.href === 'https://osey.app/' || url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Only loopback or the authorized canonical site is allowed');
}
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/safari-reading-return', engine);
await fs.mkdir(output, { recursive: true });
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const reading = ['01', '02'], saved = ['node-basics'];
const academyRoute = '/academy?' + new URLSearchParams({ q: 'StockFi', category: '사업 구상' });
const guideRoute = '/guides/stockfi-overview';
const nestedGuide = guideRoute + '?reading_origin=lesson-08&reading_list=1&reading_q=StockFi&reading_category=vision';
const lessonReturn = '/academy/08?' + new URLSearchParams({ from: academyRoute }) + '#stockfi-update';
const diagnosticPrefix = '__OSEY_READING_RETURN__';
const observedIdleTargets = ['/academy', '/guides', '/support', '/dashboard', '/guides/market-connection'];
const report = {
  base: suppliedBase, engine, startedAt: new Date().toISOString(), results: [], requests: [], lifecycle: [], errors: [], privacy: [], measurements: [], screenshots: [], faults: [],
  limits: ['Isolated native browser profiles with DNT/GPC; viewport emulation is not a physical-device claim.', 'Same-origin GET/HEAD only; APIs, telemetry, external traffic, downloads, email and clipboard writes are blocked. Video iframe documents are inert fixtures.', 'Action timeout 10000ms; navigation timeout 20000ms. No runtime or first-party HTTP error is filtered.', 'Only forced whole-document fixture loading drains prior requests. User clicks and Back/Forward receive no global network drain.', 'Fault cases arm a 2000ms target HEAD hold and reject only the target 08.txt navigation fetch; normal HTML remains available. A healthy native return must not request that RSC endpoint.'],
};
let base = suppliedBase, browser, server, activeCase = '';
const timestamp = () => Date.now();
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const localizedURL = href => new URL(href, base);

async function startExport() {
  const exportRoot = path.join(root, 'out');
  await fs.access(path.join(exportRoot, 'guides/stockfi-overview.html'));
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/x-component; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.avif': 'image/avif', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
  server = http.createServer(async (request, response) => {
    try {
      if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405); response.end(); return; }
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      let target = path.resolve(exportRoot, '.' + pathname);
      assert.ok(target === exportRoot || target.startsWith(exportRoot + path.sep));
      if (target === exportRoot) target = path.join(exportRoot, 'index.html');
      else if (!path.extname(target)) target += '.html';
      const bytes = await fs.readFile(target);
      response.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream', 'Content-Length': bytes.length, 'Cache-Control': 'no-store' });
      response.end(request.method === 'HEAD' ? undefined : bytes);
    } catch { response.writeHead(404); response.end('Not found'); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return `http://127.0.0.1:${server.address().port}`;
}

async function ready(page) {
  await page.locator('main h1').first().waitFor();
  await page.waitForFunction(() => document.querySelector('.global-search-toggle')?.disabled === false && document.fonts.status === 'loaded');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
}

async function go(page, href) {
  report.lifecycle.push({ case: activeCase, at: timestamp(), event: 'forced-goto-before-drain', from: page.url(), to: localizedURL(href).href });
  await waitForDocumentRequests(page);
  await assertDocumentResponse(await page.goto(localizedURL(href).href, { waitUntil: 'domcontentloaded' }), href);
  await ready(page);
}

async function routeReady(page, pathname) {
  await page.waitForURL(url => url.pathname === pathname, { waitUntil: 'domcontentloaded' });
  await ready(page);
}

async function geometry(page) {
  return page.evaluate(() => {
    const target = document.getElementById('stockfi-update'), header = document.querySelector('.site-header');
    return { url: location.href, scrollY, viewport: innerHeight, documentHeight: document.documentElement.scrollHeight, headerBottom: header?.getBoundingClientRect().bottom, target: target ? { box: target.getBoundingClientRect().toJSON(), html: target.outerHTML } : null, focusedId: document.activeElement?.id, activeHTML: document.activeElement?.outerHTML, h1: document.querySelector('main h1')?.textContent };
  });
}

async function anchorClear(page, label) {
  try {
    await page.waitForFunction(() => {
      const target = document.getElementById('stockfi-update'), header = document.querySelector('.site-header');
      if (!target || !header) return false;
      const box = target.getBoundingClientRect();
      return box.top >= header.getBoundingClientRect().bottom - 2 && box.top < innerHeight - 44;
    });
  } finally { report.measurements.push({ case: activeCase, at: timestamp(), stage: label, ...await geometry(page) }); }
}

async function verifyDestination(page, expected, label, requireTargetFocus = true) {
  const target = localizedURL(expected);
  await routeReady(page, target.pathname);
  const actual = new URL(page.url());
  assert.equal(actual.pathname, target.pathname);
  assert.equal(actual.search, target.search);
  assert.equal(actual.hash, target.hash);
  await anchorClear(page, label);
  if (requireTargetFocus) await page.waitForFunction(() => document.activeElement?.id === 'stockfi-update');
  else report.measurements.push({ case: activeCase, at: timestamp(), stage: 'native-history-restored-focus', ...await geometry(page) });
  if (target.pathname === '/academy') {
    await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-pressed="true"]')].some(element => element.textContent?.trim() === '사업 구상'));
  }
  if (target.pathname === '/academy/08') assert.ok(await page.locator('#stockfi-update [data-project-guide-entry]').count());
  const settled = new URL(page.url());
  assert.equal(settled.pathname + settled.search + settled.hash, target.pathname + target.search + target.hash, 'The destination remains exact after anchor and focus settle');
}

async function returnLink(page, kind) {
  const links = page.locator(`[data-project-guide-return="${kind}"]`);
  await links.first().waitFor();
  assert.equal(await links.count(), 2);
  const hrefs = await links.evaluateAll(elements => elements.map(element => element.getAttribute('href')));
  assert.equal(hrefs[0], hrefs[1]);
  return links.last();
}

async function keyboardActivate(page, link) {
  // Focus the preceding real link, then use the engine's native Tab sequence.
  // Locator.focus() on the target alone would not test keyboard reachability.
  const predecessor = await link.evaluate(target => {
    const links = [...document.querySelectorAll('a[href]')];
    const previous = links[links.indexOf(target) - 1];
    if (!previous) throw new Error('Return link has no preceding keyboard anchor');
    previous.focus();
    return { href: previous.getAttribute('href'), html: previous.outerHTML };
  });
  report.measurements.push({ case: activeCase, at: timestamp(), stage: 'keyboard-predecessor', ...predecessor });
  await pressKey(page, 'Tab');
  assert.equal(await link.evaluate(element => document.activeElement === element), true, 'Native Tab reaches the explicit return');
  await page.keyboard.press('Enter');
}

async function faultReturn(page) {
  await go(page, nestedGuide);
  const bottom = await returnLink(page, 'lesson-08');
  await bottom.scrollIntoViewIfNeeded();
  const idleStart = timestamp();
  // Bounded observation of viewport prefetch before pointer/keyboard intent.
  // This is not a drain; the deliberately held HEAD can remain pending.
  await pause(600);
  const idleEnd = timestamp();
  const idleHeads = report.requests.filter(item => item.case === activeCase && item.event === 'request' && item.method === 'HEAD' && item.resource === 'fetch' && item.at <= idleEnd);
  report.measurements.push({ case: activeCase, stage: 'idle-guide-HEAD', idleStart, idleEnd, observedIdleTargets, requests: idleHeads });
  const link = await returnLink(page, 'lesson-08');
  assert.equal(await link.getAttribute('href'), lessonReturn);
  report.lifecycle.push({ case: activeCase, at: timestamp(), event: 'return-click-start', url: page.url(), href: lessonReturn });
  await link.click();
  await verifyDestination(page, lessonReturn, 'fault-return-anchor');
  return { faultArmed: true, expected: lessonReturn, idleHeads };
}

async function ordinaryReturns(page) {
  await go(page, academyRoute + '#stockfi-update');
  const cycles = [];
  let guideHref;
  for (let cycle = 1; cycle <= 3; cycle++) {
    await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'StockFi');
    const entry = page.locator('[data-project-guide-entry]').last();
    await entry.focus();
    await page.waitForFunction(() => document.querySelector('[data-project-guide-entry]')?.getAttribute('href')?.includes('reading_origin=academy'));
    guideHref = await entry.getAttribute('href');
    await entry.click();
    await routeReady(page, guideRoute);
    const link = await returnLink(page, 'academy');
    assert.equal(await link.getAttribute('href'), academyRoute + '#stockfi-update');
    if (cycle === 2) await keyboardActivate(page, link);
    else await link.click();
    await verifyDestination(page, academyRoute + '#stockfi-update', `cycle-${cycle}-anchor`);
    cycles.push({ cycle, activation: cycle === 2 ? 'native-Tab-Enter' : 'pointer' });
  }
  // Back/Forward stays in the same native context; no prefetch drain or reset.
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await routeReady(page, guideRoute);
  assert.equal(new URL(page.url()).search, new URL(guideHref, base).search);
  assert.equal(await (await returnLink(page, 'academy')).getAttribute('href'), academyRoute + '#stockfi-update');
  await page.goForward({ waitUntil: 'domcontentloaded' });
  await verifyDestination(page, academyRoute + '#stockfi-update', 'history-forward-anchor', false);
  return { cycles, nativeHistory: 'Back to guide and Forward to filtered Academy' };
}

async function check(name, width, fault, flow) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  activeCase = name;
  const origin = new URL(base).origin;
  const context = await browser.newContext({ viewport: { width, height: 950 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: readingKey, value: JSON.stringify(reading) }, { name: savedKey, value: JSON.stringify(saved) }, { name: 'odyssey-concept-theme', value: 'light' }] }] } });
  context.setDefaultTimeout(10000);
  context.setDefaultNavigationTimeout(20000);
  const blocked = [], outgoing = [], caseErrors = [], faultTasks = new Set(), failures = [];
  let page, detail;
  await context.addInitScript(prefix => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    navigator.sendBeacon = () => false;
    window.readingReturnQA = { emailAttempts: 0, clipboardAttempts: 0 };
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { window.readingReturnQA.clipboardAttempts++; throw new Error('Clipboard is disabled in this regression'); } } });
    const emit = (event, data = {}) => console.debug(prefix + JSON.stringify({ at: Date.now(), event, url: location.href, ...data }));
    addEventListener('click', event => {
      const anchor = event.target.closest?.('a');
      if (anchor?.href.startsWith('mailto:')) { window.readingReturnQA.emailAttempts++; event.preventDefault(); }
      if (anchor?.dataset.projectGuideReturn) emit('return-click-capture', { href: anchor.href, defaultPrevented: event.defaultPrevented, trusted: event.isTrusted });
    }, true);
    addEventListener('click', event => { const anchor = event.target.closest?.('a'); if (anchor?.dataset.projectGuideReturn) emit('return-click-bubble', { href: anchor.href, defaultPrevented: event.defaultPrevented }); });
    for (const event of ['beforeunload', 'pagehide', 'pageshow', 'DOMContentLoaded', 'load']) addEventListener(event, item => emit(event, { persisted: item.persisted }));
  }, diagnosticPrefix);
  if (fault) report.faults.push({ case: name, at: timestamp(), event: 'armed', targetHEAD: '/academy/08', holdMs: 2000, rejectedNavigationPayload: '/academy/08.txt', HTMLAllowed: true });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (request.isNavigationRequest() && request.method() === 'GET' && /(^|\.)(?:youtube|youtube-nocookie)\.com$/u.test(url.hostname) && url.pathname.startsWith('/embed/')) {
      blocked.push({ at: timestamp(), url: url.href, reason: 'inert-video-fixture' });
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Inactive video fixture</title><body>No media playback</body></html>' });
    }
    let reason;
    if (!['GET', 'HEAD'].includes(request.method())) reason = 'mutation';
    else if (url.origin !== origin) reason = 'external';
    else if (/^\/api(?:\/|$)|^\/cdn-cgi\//u.test(url.pathname)) reason = 'API-or-telemetry';
    else if (request.resourceType() === 'media' || /\.(?:pdf|mp4|webm|mp3|wav)$/iu.test(url.pathname)) reason = 'media-or-download';
    if (reason) { blocked.push({ at: timestamp(), url: url.href, method: request.method(), reason }); return route.abort('blockedbyclient'); }
    const headers = request.headers();
    outgoing.push({ url: url.href, method: request.method(), dnt: headers.dnt, gpc: headers['sec-gpc'] });
    if (fault && url.pathname === '/academy/08' && request.method() === 'HEAD') {
      const task = (async () => {
        report.faults.push({ case: name, at: timestamp(), event: 'HEAD-held', url: url.href });
        await pause(2000);
        report.faults.push({ case: name, at: timestamp(), event: 'HEAD-released', url: url.href });
        await route.continue();
      })();
      faultTasks.add(task);
      try { await task; } finally { faultTasks.delete(task); }
      return;
    }
    if (fault && url.pathname === '/academy/08.txt' && request.resourceType() === 'fetch') {
      report.faults.push({ case: name, at: timestamp(), event: 'navigation-RSC-rejected', url: url.href });
      return route.abort('connectionfailed');
    }
    return route.continue();
  });
  const ids = new WeakMap(); let sequence = 0;
  const metadata = request => {
    if (!ids.has(request)) ids.set(request, ++sequence);
    return { requestId: ids.get(request), url: request.url(), method: request.method(), resource: request.resourceType(), navigation: request.isNavigationRequest(), redirectedFrom: request.redirectedFrom()?.url() };
  };
  context.on('request', request => { if (new URL(request.url()).origin === origin) report.requests.push({ case: name, at: timestamp(), event: 'request', ...metadata(request) }); });
  context.on('requestfinished', request => { if (new URL(request.url()).origin === origin) report.requests.push({ case: name, at: timestamp(), event: 'finished', ...metadata(request) }); });
  context.on('requestfailed', request => { if (new URL(request.url()).origin === origin) report.requests.push({ case: name, at: timestamp(), event: 'failed', ...metadata(request), failure: request.failure() }); });
  context.on('response', response => {
    if (new URL(response.url()).origin !== origin) return;
    report.requests.push({ case: name, at: timestamp(), event: 'response', ...metadata(response.request()), status: response.status(), contentType: response.headers()['content-type'], location: response.headers().location });
    if (response.status() >= 400) caseErrors.push({ at: timestamp(), kind: 'HTTP', url: response.url(), status: response.status() });
  });
  page = await context.newPage();
  page.on('pageerror', error => caseErrors.push({ at: timestamp(), kind: 'runtime', url: page.url(), message: error.stack }));
  page.on('console', message => {
    const text = message.text();
    if (text.startsWith(diagnosticPrefix)) report.lifecycle.push({ case: name, ...JSON.parse(text.slice(diagnosticPrefix.length)) });
    else if (message.type() === 'error') report.lifecycle.push({ case: name, at: timestamp(), event: 'console-error', url: page.url(), message: text });
  });
  page.on('framenavigated', frame => { if (frame === page.mainFrame()) report.lifecycle.push({ case: name, at: timestamp(), event: 'framenavigated', url: frame.url() }); });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
  try { detail = await flow(page); }
  catch (error) { failures.push(error.stack); report.measurements.push({ case: name, stage: 'failure', ...await geometry(page).catch(error => ({ error: String(error) })) }); }
  // Settle the armed fault after observing the click's destination, before
  // closing its profile. This does not delay or retry the return navigation.
  const settled = await Promise.allSettled([...faultTasks]);
  for (const item of settled) if (item.status === 'rejected') failures.push('Fault transport: ' + item.reason);
  try {
    const signals = await page.evaluate(keys => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl, ...window.readingReturnQA, marks: Object.fromEntries(keys.map(key => [key, JSON.parse(localStorage.getItem(key) || 'null')])) }), [readingKey, savedKey]);
    report.privacy.push({ case: name, ...signals, outgoingCount: outgoing.length, blocked });
    assert.equal(signals.dnt, '1'); assert.equal(signals.gpc, true);
    assert.equal(signals.emailAttempts, 0); assert.equal(signals.clipboardAttempts, 0);
    assert.deepEqual(signals.marks, { [readingKey]: reading, [savedKey]: saved });
    assert.ok(outgoing.length > 0);
    assert.deepEqual(outgoing.filter(item => item.dnt !== '1' || item.gpc !== '1'), [], 'Every first-party request carries privacy headers');
  } catch (error) { failures.push(error.stack); }
  if (fault) {
    const idle = report.measurements.find(item => item.case === name && item.stage === 'idle-guide-HEAD');
    if (!idle) failures.push('Idle HEAD observation did not complete');
    else if (idle.requests.length) failures.push(`Guide made ${idle.requests.length} automatic HEAD requests before pointer or keyboard intent: ${idle.requests.map(item => item.url).join(', ')}`);
    const rsc = report.requests.filter(item => item.case === name && item.event === 'request' && new URL(item.url).pathname === '/academy/08.txt');
    if (rsc.length) failures.push('Explicit reading return requested the deliberately unavailable navigation RSC endpoint instead of its HTML destination');
  }
  // Keep all runtime/HTTP failures, including those caused by unload scheduling.
  if ((failures.length || caseErrors.length) && process.env.TEST_SCREENSHOTS !== '0') {
    const target = path.join(output, name + '-failure.png');
    await page.screenshot({ path: target, animations: 'disabled' }).then(() => report.screenshots.push({ case: name, path: target })).catch(() => {});
  }
  report.lifecycle.push({ case: name, at: timestamp(), event: 'context-close-start', url: page.url() });
  await context.tracing.stop({ path: path.join(output, name + '-trace.zip') });
  await context.close();
  if (caseErrors.length) failures.push(`Observed ${caseErrors.length} runtime or first-party HTTP errors`);
  report.errors.push(...caseErrors.map(error => ({ case: name, ...error })));
  report.results.push({ name, width, fault, status: failures.length ? 'FAIL' : 'PASS', failures, detail });
  if (failures.length) process.exitCode = 1;
  console.log(`${failures.length ? 'FAIL' : 'PASS'} ${name}${failures.length ? ': ' + failures.map(item => item.split('\n')[0]).join('; ') : ''}`);
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}

try {
  if (!base) base = await startExport();
  report.base = base;
  browser = await launchBrowser(); report.browserVersion = browser.version();
  for (const width of [1440, 390]) await check(`fault-ko-${width}`, width, true, faultReturn);
  for (const width of [1440, 390]) await check(`academy-cycles-keyboard-history-ko-${width}`, width, false, ordinaryReturns);
} finally {
  if (browser) await browser.close();
  if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
  report.finishedAt = new Date().toISOString();
  report.summary = { passed: report.results.filter(item => item.status === 'PASS').length, failed: report.results.filter(item => item.status === 'FAIL').length, runtimeOrHTTPErrorCount: report.errors.length };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report.summary));
}
