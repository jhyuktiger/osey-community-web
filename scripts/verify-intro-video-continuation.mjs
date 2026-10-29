import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture } from './theme-qa-safety.mjs';

/**
 * Native-browser acceptance for the introductory reading path beside a video.
 * Serve an already-built local export first; this script never builds or plays
 * media. MODE=baseline intentionally reproduces the hidden introductory link.
 * BASE_URL=http://127.0.0.1:7616 MODE=baseline BROWSER=chromium node scripts/verify-intro-video-continuation.mjs
 * SUITE=context BROWSER=all ...  # focused native topic/language supplement
 */
const base = (process.env.BASE_URL || 'http://127.0.0.1:7616').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const baseline = process.env.MODE === 'baseline';
assert.ok(!process.env.MODE || ['baseline', 'acceptance'].includes(process.env.MODE));
const suite = process.env.SUITE || 'all';
assert.ok(['all', 'context'].includes(suite), 'SUITE must be all or context');
assert.ok(!baseline || suite === 'all', 'Baseline has no context supplement');
const requestedBrowser = process.env.BROWSER || 'all';
assert.ok(['all', 'chromium', 'webkit'].includes(requestedBrowser));
const engines = requestedBrowser === 'all' ? ['chromium', 'webkit'] : [requestedBrowser];
const output = path.resolve(process.env.OUTPUT_DIR || `test-results/intro-continuation-2026-10-29/native-${baseline ? 'red' : suite === 'context' ? 'context' : 'green'}`);
assert.ok(path.basename(output).startsWith('native'), 'Keep native browser evidence in a native-prefixed directory');
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const stateKeys = ['odyssey-osey-reading-progress-v1', 'odyssey-osey-saved-guides-v1'];
const preserved = { [stateKeys[0]]: '["01","07"]', [stateKeys[1]]: '["oneai-overview","node-basics"]' };
const localize = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
const parts = href => { const url = new URL(href, base); return url.pathname + url.search + url.hash; };
const footerFor = page => page.locator('[data-academy-lesson-footer]');
const report = { measuredAt: new Date().toISOString(), base, baseline, suite, engines, sourceRevision: process.env.SOURCE_REVISION || null, results: [], errors: [], blocked: [], mutations: [], apiAttempts: [], measurements: [], screenshots: [], limits: [
  'Local GET/HEAD only. API, telemetry, off-origin traffic, media, and mutations are blocked.',
  'No form submissions, backend calls, playback, completion events, publishing, or source asset modifications.',
  'No-JavaScript acceptance checks the accessible native disclosure fallback, without assuming static exports read query parameters.',
  'Topic context supplement uses a test-only native anchor because lessons have no topic-switch link. It verifies real route entry and browser history, not retained React component identity. It never injects history state or navigation events.',
  'Language context supplement uses the existing mobile language dialog and its actual native language anchor.',
] };
await fs.mkdir(output, { recursive: true });
let engine, browser, currentPage, currentConfig;

function classifyRequest(url, method, type) {
  const api = /\/api(?:\/|$)/i.test(url.pathname);
  const telemetry = /cloudflareinsights|\/cdn-cgi\/rum|google-analytics|googletagmanager|telemetry/i.test(url.href);
  return { api, reason: !['GET', 'HEAD'].includes(method) ? 'mutation' : api || telemetry ? 'api-or-telemetry' : url.origin !== origin || type === 'media' ? 'off-origin-or-media' : null };
}
async function capture(page, config, label) {
  const file = path.join(output, `${engine}-${config.locale}-${config.width}-${config.theme}${config.noJS ? '-no-js' : ''}-${label}.png`);
  await page.screenshot({ path: file, animations: 'disabled' });
  report.screenshots.push(file);
}
async function check(name, run) {
  const started = Date.now();
  try {
    const detail = await run();
    report.results.push({ engine, name, status: 'PASS', milliseconds: Date.now() - started, detail });
    console.log(`PASS ${engine}: ${name}`);
  } catch (error) {
    report.results.push({ engine, name, status: 'FAIL', milliseconds: Date.now() - started, message: error.stack });
    process.exitCode = 1;
    console.error(`FAIL ${engine}: ${name}: ${error.message}`);
    if (currentPage && !currentPage.isClosed()) try { await capture(currentPage, currentConfig, `failure-${report.results.length}`); } catch {}
  }
}
async function withPage(config, run) {
  const actual = { locale: 'ko', width: 390, theme: 'light', noJS: false, ...config };
  const context = await browser.newContext({
    viewport: { width: actual.width, height: actual.width >= 1000 ? 900 : 844 },
    colorScheme: actual.theme, reducedMotion: 'reduce', javaScriptEnabled: !actual.noJS,
    serviceWorkers: 'block', acceptDownloads: false,
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(preserved).map(([name, value]) => ({ name, value })).concat([{ name: 'odyssey-concept-theme', value: actual.theme }]) }] },
  });
  context.setDefaultTimeout(9000);
  await context.setExtraHTTPHeaders({ DNT: '1', 'Sec-GPC': '1' });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  await context.route('**/*', route => {
    const request = route.request();
    const attempt = { engine, method: request.method(), url: request.url(), type: request.resourceType() };
    const { api, reason } = classifyRequest(new URL(attempt.url), attempt.method, attempt.type);
    if (api) report.apiAttempts.push(attempt);
    if (reason === 'mutation') report.mutations.push(attempt);
    if (!reason) return route.continue();
    report.blocked.push({ ...attempt, reason });
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push({ engine, url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ engine, url: response.url(), status: response.status() });
  });
  currentPage = page; currentConfig = actual;
  try { return await run(page, actual); }
  catch (error) {
    try { await capture(page, actual, `failure-${report.results.length + 1}`); } catch {}
    throw error;
  }
  finally {
    // Complete ordinary RSC/prefetch requests before closing their context.
    try { await waitForDocumentRequests(page); }
    finally { await context.close(); currentPage = null; currentConfig = null; }
  }
}
async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  if (!currentConfig?.noJS) await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}
async function go(page, route) {
  const target = new URL(route, base), before = page.url();
  const response = await navigateDocument(page, target.href, { waitUntil: 'networkidle' });
  if (response) await assertDocumentResponse(response, route);
  else assert.equal(parts(before).split('#')[0], parts(target.href).split('#')[0], 'No-response navigation stays in the same document');
  await settle(page);
}
async function mode(page, expected, key) {
  await page.waitForFunction(({ expected, key }) => {
    const footer = document.querySelector('[data-academy-lesson-footer]');
    return footer?.getAttribute('data-continuation-mode') === expected && (!key || footer?.getAttribute('data-active-video') === key);
  }, { expected, key });
}
async function fits(page, stage) {
  const detail = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  report.measurements.push({ engine, stage, kind: 'overflow', ...detail });
  assert.ok(detail.scrollWidth <= detail.width + 1, `${stage}: no horizontal overflow ${JSON.stringify(detail)}`);
}
async function usable(locator) {
  assert.equal(await locator.count(), 1, 'One intended target exists');
  assert.equal(await locator.isVisible(), true, 'Continuation target is visible');
  assert.equal(await locator.evaluate(element => {
    const disclosure = element.closest('details:not([open])');
    // Native summary stays visible and interactive while its own details closes.
    return !!disclosure && !(element.tagName === 'SUMMARY' && element.parentElement === disclosure);
  }), false, 'Continuation target is not hidden by a closed disclosure');
  await locator.scrollIntoViewIfNeeded();
  const detail = await locator.evaluate(element => {
    const r = element.getBoundingClientRect();
    const header = document.querySelector('.site-header,header');
    const h = header?.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return { href: element.getAttribute('href'), width: r.width, height: r.height, x: r.x, y: r.y, right: r.right, bottom: r.bottom, viewport: [innerWidth, innerHeight], headerBottom: h && getComputedStyle(header).position === 'sticky' ? h.bottom : 0, hit: !!hit && (hit === element || element.contains(hit)) };
  });
  report.measurements.push({ engine, url: locator.page().url(), kind: 'target', ...detail });
  assert.ok(detail.width >= 44 && detail.height >= 44, `Target has a 44px hit area ${JSON.stringify(detail)}`);
  assert.ok(detail.x >= -1 && detail.right <= detail.viewport[0] + 1 && detail.y >= detail.headerBottom - 1 && detail.bottom <= detail.viewport[1] + 1, `Target fits below the header ${JSON.stringify(detail)}`);
  assert.ok(detail.hit, 'Target center is hit-testable');
  return detail;
}
async function clickTo(page, locator, expected, keyboard = false) {
  assert.equal(parts(new URL(await locator.getAttribute('href'), page.url()).href), expected, 'Exact native href including query and fragment');
  await usable(locator);
  if (keyboard) { await locator.focus(); await pressKey(page, 'Enter'); }
  else await locator.click();
  await page.waitForURL(url => parts(url.href) === expected);
  await settle(page);
}
async function readingNext(page, locale, id) {
  const navigation = footerFor(page).locator('[data-learning-path="overview"]');
  assert.equal(await navigation.count(), 1, 'Exactly one introductory reading path remains in the footer');
  const expected = localize(locale, id === '01' ? '/academy/02?learning=overview#lesson-summary' : id === '02' ? '/academy/05?learning=overview#lesson-summary' : '/start#participation-checklist');
  const link = navigation.locator(id === '05' ? '[data-learning-path-finish]' : '[data-learning-path-next]');
  assert.equal(await link.getAttribute('href'), expected, 'Introductory sequence stays 01 → 02 → 05 → participation checklist');
  await usable(link);
  return { link, expected };
}
async function retainedState(page) {
  assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), stateKeys), preserved, 'Navigation preserves read/save state');
}
async function introChain(page, config) {
  const sequence = [{ id: '01', episode: '01', key: '01' }, { id: '02', episode: '06', key: '02' }, { id: '05', episode: '02', key: '05' }];
  await go(page, localize(config.locale, '/academy/01?learning=overview#lesson-summary'));
  assert.equal(await page.locator('html').getAttribute('lang'), config.locale, 'Requested locale is rendered');
  assert.equal(await page.locator('html').getAttribute('data-theme'), config.theme, 'Requested light/dark theme is active');
  for (const item of sequence) {
    await mode(page, 'reading', item.key);
    await readingNext(page, config.locale, item.id);
    const videoReturn = page.locator('[data-summary-video-return]');
    assert.equal(await videoReturn.getAttribute('href'), `#video-${item.episode}`);
    await clickTo(page, videoReturn, localize(config.locale, `/academy/${item.id}?learning=overview#video-${item.episode}`), item.id === '01');
    await mode(page, 'video', item.key);
    const { link, expected } = await readingNext(page, config.locale, item.id);
    await fits(page, `${config.locale}/${config.width}/${config.theme}/guide${item.id}`);
    if (config.locale === 'ko' && config.width === 390 && item.id === '01') await capture(page, config, 'intro-visible-beside-video');
    await clickTo(page, link, expected);
  }
  assert.equal(parts(page.url()), localize(config.locale, '/start#participation-checklist'));
  await retainedState(page);
  return { locale: config.locale, width: config.width, theme: config.theme, sequence: ['01', '02', '05', 'participation-checklist'] };
}
async function nativeHistoryAndQuery(page) {
  await go(page, '/academy/01?learning=overview#lesson-summary');
  await mode(page, 'reading', '01');
  await clickTo(page, page.locator('[data-summary-video-return]'), '/academy/01?learning=overview#video-01');
  await mode(page, 'video', '01');
  await readingNext(page, 'ko', '01');
  await clickTo(page, page.locator('#video-01 [data-video-header] a[href="#lesson-summary"]'), '/academy/01?learning=overview#lesson-summary');
  await mode(page, 'reading', '01');
  await page.goBack(); await settle(page); await mode(page, 'video', '01');
  assert.equal(parts(page.url()), '/academy/01?learning=overview#video-01');
  await readingNext(page, 'ko', '01');
  await page.goBack(); await settle(page); await mode(page, 'reading', '01');
  await page.goForward(); await settle(page); await mode(page, 'video', '01');
  await readingNext(page, 'ko', '01');
  // A same-document query change can retain video mode. Use native History API
  // notifications to cover the hook dependency without replacing the document.
  for (const query of ['', '?learning=overview']) {
    await page.evaluate(query => {
      history.pushState(null, '', `/academy/01${query}#video-01`);
      dispatchEvent(new PopStateEvent('popstate'));
    }, query);
    await settle(page); await mode(page, 'video', '01');
    if (query) await readingNext(page, 'ko', '01');
    else await closedNativeReading(page);
  }
  await page.goBack(); await settle(page); await mode(page, 'video', '01');
  assert.equal(parts(page.url()), '/academy/01#video-01');
  await closedNativeReading(page);
  await page.goForward(); await settle(page); await mode(page, 'video', '01');
  assert.equal(parts(page.url()), '/academy/01?learning=overview#video-01');
  await readingNext(page, 'ko', '01');
  await retainedState(page);
}
async function closedNativeReading(page) {
  const disclosure = footerFor(page).locator('details[data-reading-sequence]');
  assert.equal(await disclosure.count(), 1, 'Ordinary video mode retains native reading disclosure');
  assert.equal(await disclosure.getAttribute('open'), null, 'Ordinary reading sequence starts closed');
  assert.equal(await footerFor(page).locator('[data-learning-path="overview"]').count(), 0, 'No invalid introductory reading path is shown');
  await usable(disclosure.locator('summary'));
}
async function invalidAndOrdinary(page) {
  for (const route of ['/academy/01#video-01', '/academy/01?learning=unknown#video-01', '/academy/01?learning=overview&learning=overview#video-01', '/academy/01?learning=overview&learning=nodes#video-01', '/academy/03?learning=overview#video-03', '/academy/02?learning=oneai#video-06']) {
    await go(page, route); await mode(page, 'video');
    const disclosure = footerFor(page).locator('details[data-reading-sequence]');
    assert.equal(await disclosure.count(), 1, `${route}: ordinary/native disclosure remains`);
    assert.equal(await disclosure.getAttribute('open'), null, `${route}: disclosure starts closed`);
    assert.equal(await footerFor(page).locator('[data-learning-path="overview"]').count(), 0);
    await usable(disclosure.locator('summary'));
    await disclosure.locator('summary').click();
    assert.equal(await disclosure.getAttribute('open'), '', 'Native summary opens the reading sequence');
    assert.ok(await disclosure.locator('a').count() > 0, 'Reading fallback has real native links');
    await disclosure.locator('summary').click();
    assert.equal(await disclosure.getAttribute('open'), null);
    await fits(page, route);
  }
  await retainedState(page);
}
async function publicationOrder(page) {
  for (const [route, key, next] of [
    ['/academy/01?learning=overview#video-01', '01', '/academy/05?learning=overview#video-02'],
    ['/academy/02?learning=overview#video-06', '02', '/academy/07#video-07'],
    ['/academy/05?learning=overview#video-02', '05', '/academy/03#video-03'],
  ]) {
    await go(page, route); await mode(page, 'video', key);
    await readingNext(page, 'ko', new URL(route, base).pathname.split('/').at(-1));
    const link = footerFor(page).locator(`[data-footer-video-navigation="${key}"] a[href$="${new URL(next, base).hash}"]`);
    await clickTo(page, link, next);
    await mode(page, 'video');
    if (next.includes('learning=overview')) await readingNext(page, 'ko', '05');
    else await closedNativeReading(page);
  }
  await retainedState(page);
}
async function noJSFallback(page, config) {
  await go(page, '/academy/01?learning=overview#video-01');
  const disclosure = footerFor(page).locator('details[data-reading-sequence]');
  assert.equal(await disclosure.count(), 1);
  assert.equal(await disclosure.getAttribute('open'), null);
  const videoNext = footerFor(page).locator('[data-footer-video-navigation="01"] a[href$="#video-02"]');
  assert.equal(await videoNext.getAttribute('href'), '/academy/05#video-02');
  await usable(videoNext);
  await usable(disclosure.locator('summary'));
  await disclosure.locator('summary').click();
  const reading = disclosure.locator('a[href="/academy/02#lesson-summary"]');
  await usable(reading);
  await fits(page, 'no-JavaScript reading fallback');
  await capture(page, config, 'native-disclosure-fallback');
  await clickTo(page, reading, '/academy/02#lesson-summary');
}
async function topicVideoState(page, item, topic) {
  await mode(page, 'video', item.key);
  const navigation = footerFor(page).locator(`[data-learning-path="${topic}"]`);
  await navigation.waitFor({ state: 'attached' });
  assert.equal(await navigation.count(), 1, 'Both topics resolve to an allowlisted path on this lesson');
  const reading = footerFor(page).locator('[data-reading-sequence]');
  assert.equal(await reading.count(), 1);
  let next;
  if (topic === 'overview') {
    assert.equal(await reading.getAttribute('data-reading-continuation'), 'overview');
    next = (await readingNext(page, 'ko', item.id)).link;
  } else {
    await closedNativeReading(page);
    assert.equal(await reading.getAttribute('data-reading-continuation'), null);
    next = navigation.locator('[data-learning-path-next]');
    assert.equal(await next.getAttribute('href'), item.topicNext);
    assert.equal(await next.isVisible(), false, 'The other valid topic stays behind its closed native disclosure');
    assert.equal(await next.evaluate(element => !!element.closest('details:not([open])')), true);
  }
  const videoNext = footerFor(page).locator(`[data-footer-video-navigation="${item.key}"] a[href$="${new URL(item.videoNext, base).hash}"]`);
  assert.equal(await videoNext.getAttribute('href'), item.videoNext, 'Topic changes preserve the publication continuation');
  const detail = { id: item.id, topic, mode: await footerFor(page).getAttribute('data-continuation-mode'), videoKey: await footerFor(page).getAttribute('data-active-video'), readingContinuation: await reading.getAttribute('data-reading-continuation'), closed: await reading.evaluate(element => element.matches('details:not([open])')), nextHref: await next.getAttribute('href'), nextVisible: await next.isVisible() };
  report.measurements.push({ engine, kind: 'valid-topic-video-context', url: page.url(), ...detail });
  await fits(page, `${item.id} ${topic} native route/history context`);
  return detail;
}
async function nativeTopicAnchor(page, route) {
  // This local test fixture exercises the browser's actual link navigation;
  // it does not call router internals, history.pushState, or dispatch popstate.
  await waitForDocumentRequests(page);
  await page.evaluate(route => {
    document.querySelector('[data-native-topic-fixture]')?.remove();
    const link = document.createElement('a');
    link.href = route;
    link.className = 'button';
    link.textContent = 'QA native topic route';
    link.setAttribute('data-native-topic-fixture', '');
    document.querySelector('[data-academy-lesson-footer]').append(link);
  }, route);
  await clickTo(page, page.locator('[data-native-topic-fixture]'), route, true);
  await waitForDocumentRequests(page);
}
async function nativeHistoryDocument(page, direction) {
  await waitForDocumentRequests(page);
  const response = await page[direction]({ waitUntil: 'networkidle' });
  if (response) await assertDocumentResponse(response, `native ${direction}`);
  await settle(page);
  await waitForDocumentRequests(page);
}
async function validTopicNativeHistory(page, item) {
  const overview = `/academy/${item.id}?learning=overview#video-${item.episode}`;
  const other = `/academy/${item.id}?learning=${item.topic}#video-${item.episode}`;
  const steps = [];
  await go(page, overview);
  steps.push(await topicVideoState(page, item, 'overview'));
  await nativeTopicAnchor(page, other);
  steps.push(await topicVideoState(page, item, item.topic));
  await nativeHistoryDocument(page, 'goBack');
  assert.equal(parts(page.url()), overview);
  steps.push(await topicVideoState(page, item, 'overview'));
  await nativeHistoryDocument(page, 'goForward');
  assert.equal(parts(page.url()), other);
  steps.push(await topicVideoState(page, item, item.topic));
  await nativeTopicAnchor(page, overview);
  steps.push(await topicVideoState(page, item, 'overview'));
  await nativeHistoryDocument(page, 'goBack');
  assert.equal(parts(page.url()), other);
  steps.push(await topicVideoState(page, item, item.topic));
  await nativeHistoryDocument(page, 'goForward');
  assert.equal(parts(page.url()), overview);
  steps.push(await topicVideoState(page, item, 'overview'));
  assert.ok(steps.every(step => step.mode === 'video' && step.videoKey === item.key), 'Active video mode and key remain unchanged for both valid topic contexts');
  await retainedState(page);
  return { fixture: 'native anchor route entry and browser history; no retained React identity assertion', steps };
}
async function nativeOverviewLanguage(page, config) {
  const original = '/academy/02?learning=overview#video-06';
  const spanish = '/es/academy/02?learning=overview#video-06';
  await go(page, original); await mode(page, 'video', '02');
  await readingNext(page, 'ko', '02');
  await page.locator('header [data-language-switcher] > summary').click();
  const dialog = page.locator('dialog[data-language-dialog][open]');
  await dialog.waitFor({ state: 'visible' });
  await waitForDocumentRequests(page);
  await clickTo(page, dialog.locator('a[hreflang="es"]'), spanish, true);
  await waitForDocumentRequests(page);
  await mode(page, 'video', '02');
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  const { link } = await readingNext(page, 'es', '02');
  assert.doesNotMatch(await link.innerText(), /[가-힣]/, 'The visible introductory continuation uses localized Spanish copy');
  await fits(page, 'existing KO to ES language control preserves overview video context');
  await capture(page, { ...config, locale: 'es' }, 'native-language-overview-video');
  await nativeHistoryDocument(page, 'goBack'); await mode(page, 'video', '02');
  assert.equal(parts(page.url()), original);
  assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
  await readingNext(page, 'ko', '02');
  await nativeHistoryDocument(page, 'goForward'); await mode(page, 'video', '02');
  assert.equal(parts(page.url()), spanish);
  assert.equal(await page.locator('html').getAttribute('lang'), 'es');
  await readingNext(page, 'es', '02');
  await retainedState(page);
  return { source: original, destination: spanish, control: 'existing mobile language dialog native Spanish anchor', preservesQueryAndFragment: true };
}
async function baselineCase(page, config) {
  await go(page, '/academy/01?learning=overview#video-01');
  await mode(page, 'video', '01');
  const next = footerFor(page).locator('[data-learning-path="overview"] [data-learning-path-next]');
  await next.waitFor({ state: 'attached' });
  const detail = { route: parts(page.url()), mode: await footerFor(page).getAttribute('data-continuation-mode'), href: await next.getAttribute('href'), visible: await next.isVisible(), closedDisclosureAncestor: await next.evaluate(element => !!element.closest('details:not([open])')) };
  report.measurements.push({ engine, kind: 'baseline-reproduction', ...detail });
  await footerFor(page).scrollIntoViewIfNeeded();
  await capture(page, config, 'intro-next-hidden-baseline');
  assert.equal(detail.visible, true, `Introductory next action must remain visible beside video: ${JSON.stringify(detail)}`);
  assert.equal(detail.closedDisclosureAncestor, false);
}
async function writeReport() {
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify(report, null, 2)}\n`);
  const failures = report.results.filter(item => item.status === 'FAIL');
  await fs.writeFile(path.join(output, 'report.md'), [
    '# Native introductory continuation acceptance', '',
    `Base: ${base}. Mode: ${baseline ? 'intentional baseline RED' : 'acceptance'}. Suite: ${suite}. Browsers: ${requestedBrowser}.`, '',
    `Passed: ${report.results.length - failures.length}; failed: ${failures.length}. Source revision: ${report.sourceRevision || 'not supplied'}.`, '',
    ...report.limits.map(limit => `- ${limit}`), '',
    '| Engine | Check | Result |', '| --- | --- | --- |',
    ...report.results.map(item => `| ${item.engine} | ${item.name.replaceAll('|', '\\|')} | ${item.status}${item.status === 'FAIL' ? `: ${item.message.split('\n')[0].replaceAll('|', '\\|')}` : ''} |`), '',
    `Runtime/HTTP errors: ${report.errors.length}. Mutations: ${report.mutations.length}. API attempts: ${report.apiAttempts.length}.`, '',
    '[Detailed measurements](results.json)', '',
  ].join('\n'));
}
try {
  engine = 'policy';
  await check('request guard: local reads, API pathname, telemetry, mutations and media', async () => {
    for (const route of ['/api', '/api?probe=1', '/api/presence']) assert.equal(classifyRequest(new URL(route, base), 'GET', 'fetch').reason, 'api-or-telemetry');
    for (const method of ['GET', 'HEAD']) assert.equal(classifyRequest(new URL('/academy/01?_rsc=probe', base), method, 'fetch').reason, null);
    for (const route of ['/analytics', '/analytics/__next.__PAGE__.txt?_rsc=probe']) assert.equal(classifyRequest(new URL(route, base), 'GET', 'fetch').reason, null, 'The first-party analytics product page and its RSC remain ordinary reads');
    assert.equal(classifyRequest(new URL('/academy', base), 'POST', 'fetch').reason, 'mutation');
    assert.equal(classifyRequest(new URL('/cdn-cgi/rum', base), 'GET', 'fetch').reason, 'api-or-telemetry');
    assert.equal(classifyRequest(new URL('https://www.youtube-nocookie.com/embed/example'), 'GET', 'document').reason, 'off-origin-or-media');
    assert.equal(classifyRequest(new URL('/video.mp4', base), 'GET', 'media').reason, 'off-origin-or-media');
  });
  for (const selected of engines) {
    engine = selected; process.env.TEST_BROWSER_ENGINE = selected;
    browser = await launchBrowser();
    try {
      if (baseline) await check('RED: valid overview video retains visible introductory next action', () => withPage({}, baselineCase));
      else {
        if (suite === 'all') {
          const configs = [
            ...[320, 390, 1440].flatMap(width => ['light', 'dark'].map(theme => ({ locale: 'ko', width, theme }))),
            ...locales.filter(locale => locale !== 'ko').map(locale => ({ locale, width: 390, theme: 'light' })),
          ];
          for (const config of configs) await check(`intro sequence ${config.locale} ${config.width} ${config.theme}: summary → video → visible native reading next`, () => withPage(config, introChain));
          await check('native summary/video back-forward and same-guide query transitions', () => withPage({}, nativeHistoryAndQuery));
          await check('invalid overview and ordinary topic/video routes retain closed native reading details', () => withPage({}, invalidAndOrdinary));
          await check('publication video order remains independent of introductory reading order', () => withPage({}, publicationOrder));
          await check('no-JavaScript native video and reading fallback remains accessible', () => withPage({ width: 320, noJS: true }, noJSFallback));
        }
        for (const item of [
          { id: '02', key: '02', episode: '06', topic: 'oneai', topicNext: '/guides/oneai-overview?learning=oneai', videoNext: '/academy/07#video-07' },
          { id: '05', key: '05', episode: '02', topic: 'nodes', topicNext: '/guides/node-basics?learning=nodes', videoNext: '/academy/03#video-03' },
        ]) await check(`valid ${item.id} overview ↔ ${item.topic}: native route entry and back-forward preserve video while reading wrapper changes`, () => withPage({}, page => validTopicNativeHistory(page, item)));
        await check('existing native KO → ES language control preserves overview video and visible localized reading next', () => withPage({}, nativeOverviewLanguage));
      }
    } finally { await browser.close(); browser = null; }
  }
  engine = 'all';
  await check('safety: no mutations, API attempts, runtime errors or first-party HTTP errors', async () => {
    assert.deepEqual(report.mutations, []); assert.deepEqual(report.apiAttempts, []); assert.deepEqual(report.errors, []);
  });
} finally {
  if (browser) await browser.close();
  await writeReport();
}
