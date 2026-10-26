import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';

/** Serves no content, changes no source, publishes nothing, and never plays media.
 * BASE_URL=http://127.0.0.1:7601 BROWSER=all OUTPUT_DIR=test-results/video-discovery/local node scripts/verify-video-discovery.mjs
 * MODE=baseline OUTPUT_DIR=test-results/video-discovery/baseline ... # intentional RED
 * CASE_PATTERN=history OUTPUT_DIR=test-results/video-discovery/focused/history ...
 * PUBLIC=1 BASE_URL=https://osey.app OUTPUT_DIR=test-results/video-discovery/public ...
 * OUTPUT_DIR=test-results/video-discovery/guard node scripts/verify-video-discovery.mjs --guard-only
 */
const publicMode = process.env.PUBLIC === '1';
const baseline = process.env.MODE === 'baseline';
const guardOnly = process.argv.includes('--guard-only');
const casePattern = process.env.CASE_PATTERN ? new RegExp(process.env.CASE_PATTERN, 'i') : null;
assert.ok(!process.env.MODE || ['baseline', 'acceptance'].includes(process.env.MODE), 'MODE is baseline or acceptance');
assert.ok(!baseline || !publicMode, 'Baseline fixtures are loopback only');
const base = (process.env.BASE_URL || (publicMode ? 'https://osey.app' : 'http://127.0.0.1:7601')).replace(/\/$/, '');
const origin = new URL(base).origin;
if (publicMode) assert.equal(base, 'https://osey.app', 'Public verification only targets https://osey.app');
else assertLocalThemeFixture(base);
const selection = process.env.BROWSER || 'all';
assert.ok(['all', 'chromium', 'webkit'].includes(selection), 'BROWSER is all, chromium, or webkit');
const engines = selection === 'all' ? ['chromium', 'webkit'] : [selection];
const defaultKind = guardOnly ? 'guard' : baseline ? 'baseline' : publicMode ? (casePattern ? 'public-focused' : 'public') : casePattern ? 'focused' : 'local';
const output = path.resolve(process.env.OUTPUT_DIR || `test-results/video-discovery/${defaultKind}`);
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const recentKey = 'odyssey-osey-academy-recent-video-v1';
const preserved = { [readingKey]: '["01","07"]', [savedKey]: '["oneai-overview","node-basics"]' };
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const catalog = getPublishedVideos(lessons);
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, text) => locale === 'ko' ? text : dictionaries[locale]?.[text] ?? text;
const localized = (locale, route) => locale === 'ko' ? route : `/${locale}${route === '/' ? '' : route}`;
const videoRoute = (key, locale = 'ko') => { const video = catalog.find(item => item.key === key); assert.ok(video); return localized(locale, `/academy/${video.lessonId}#video-${video.episodeLabel}`); };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const report = { measuredAt: new Date().toISOString(), base, publicMode, baseline, guardOnly, selection, engines, output, casePattern: process.env.CASE_PATTERN || null, publicationSha: process.env.PUBLICATION_SHA || null, results: [], errors: [], blocked: [], apiAttempts: [], unsafeAttempts: [], measurements: [], screenshots: [], portraits: [], limits: [
  'Only same-origin GET/HEAD outside API and telemetry may reach the server. Off-origin requests, media and mutation methods are blocked.',
  'No media playback, viewing completion, playback position, automatic advance, or physical-device usability study is requested or asserted.',
  publicMode ? 'Public smoke uses fresh contexts and read-only navigation. No device-state fixtures, forms, modal search, read/save actions or explicit storage mutations. Native video links may naturally update the product recent-video key.' : 'Active storage, search, read/save and touchscreen checks use loopback fixtures with DNT/GPC.',
  'Requested system color scheme and actual page theme/colors are reported separately. Public dark color-scheme requests alone do not establish that a dark page rendered.',
  'Touch emulation records actual trusted touchstart events; WebKit maxTouchPoints metadata is reported without spoofing.',
  'When storage is denied, current-document SPA navigation retains memory. The existing native language switch loads a new document, so device memory cannot survive it; explicit video opening in that document starts new tab-local memory.',
] };
await fs.mkdir(output, { recursive: true });
let engine = 'policy', browser, currentPage, currentConfig, currentCase;
function classify(url, method, resourceType) {
  const isApi = /\/api(?:\/|$)/i.test(url.pathname);
  const telemetry = /cloudflareinsights|\/cdn-cgi\/rum|google-analytics|googletagmanager|telemetry|analytics/i.test(url.href);
  return { isApi, reason: !['GET', 'HEAD'].includes(method) ? 'mutation-method' : isApi || telemetry ? 'API-or-telemetry' : url.origin !== origin || resourceType === 'media' ? 'off-origin-or-media' : null };
}
function guards() {
  for (const method of ['GET', 'HEAD']) {
    for (const route of ['/api', '/api?probe=1', '/api/presence']) assert.deepEqual(classify(new URL(route, origin), method, 'fetch'), { isApi: true, reason: 'API-or-telemetry' });
    for (const route of ['/academy', '/apiary', '/academy?probe=/api']) assert.deepEqual(classify(new URL(route, origin), method, 'document'), { isApi: false, reason: null });
  }
  assert.deepEqual(classify(new URL('/api?probe=1', origin), 'POST', 'fetch'), { isApi: true, reason: 'mutation-method' });
  assert.equal(classify(new URL('/cdn-cgi/rum', origin), 'GET', 'fetch').reason, 'API-or-telemetry');
  assert.equal(classify(new URL('https://www.youtube-nocookie.com/embed/test'), 'GET', 'document').reason, 'off-origin-or-media');
  return { networkRequests: 0, apiClassification: 'URL.pathname', readOnlyMethods: ['GET', 'HEAD'] };
}
async function capture(page, config, label) {
  const theme = await themeState(page);
  const file = path.join(output, `${engine}-${config.locale || 'ko'}-${config.width || 390}-requested-${config.theme || 'light'}-actual-${theme.dataTheme || 'unset'}${config.noJS ? '-no-js' : ''}${config.touch ? '-touch' : ''}-${label.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 90)}.png`);
  await page.screenshot({ path: file, animations: 'disabled' }); report.screenshots.push(file);
  report.measurements.push({ engine, kind: 'screenshot-theme-state', file, requestedColorScheme: config.theme || 'light', ...theme });
}
async function themeState(page) {
  return page.evaluate(() => ({ dataTheme: document.documentElement.getAttribute('data-theme'), systemPrefersDark: matchMedia('(prefers-color-scheme: dark)').matches, computedColorScheme: getComputedStyle(document.documentElement).colorScheme, bodyBackground: getComputedStyle(document.body).backgroundColor }));
}
async function check(name, action) {
  if (casePattern && !casePattern.test(name) && !name.startsWith('safety:') && !name.startsWith('request guard:')) return;
  const started = Date.now(); currentCase = name;
  try { const detail = await action(); report.results.push({ engine, name, status: 'PASS', milliseconds: Date.now() - started, detail }); console.log(`PASS ${engine}: ${name}`); }
  catch (error) {
    report.results.push({ engine, name, status: 'FAIL', milliseconds: Date.now() - started, message: error.stack }); process.exitCode = 1;
    if (currentPage && !currentPage.isClosed()) try { await capture(currentPage, currentConfig, `FAIL-${name}`); } catch {}
    console.error(`FAIL ${engine}: ${name}: ${error.message}`);
  }
}
async function fixture(config = {}) {
  const actual = { locale: 'ko', width: 390, theme: 'light', ...config };
  const context = await browser.newContext({ viewport: { width: actual.width, height: actual.width >= 1000 ? 900 : 844 }, colorScheme: actual.theme, reducedMotion: 'reduce', javaScriptEnabled: !actual.noJS, serviceWorkers: 'block', acceptDownloads: false,
    ...(actual.touch ? { isMobile: true, hasTouch: true } : {}),
    ...(publicMode ? {} : { storageState: actual.storageState || { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...preserved, 'odyssey-concept-theme': actual.theme, ...actual.storage }).map(([name, value]) => ({ name, value })) }] } }),
  });
  context.setDefaultTimeout(8000); await protectThemeFixture(context);
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method(), resourceType = request.resourceType();
    const attempt = { engine, url: url.href, method, resourceType }, { isApi, reason } = classify(url, method, resourceType);
    if (isApi) report.apiAttempts.push(attempt);
    if (!['GET', 'HEAD'].includes(method)) report.unsafeAttempts.push(attempt);
    if (!reason) return route.continue();
    report.blocked.push({ ...attempt, reason });
    if (!publicMode && ['GET', 'HEAD'].includes(method) && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname)) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><title>Inert QA transport</title><body style="margin:0;background:#151c2b;height:100vh"></body></html>' });
    return route.abort('blockedbyclient');
  });
  if (actual.storageDenied) await context.addInitScript(() => { for (const method of ['getItem', 'setItem', 'removeItem', 'clear']) Storage.prototype[method] = () => { throw new DOMException('QA denied device storage', 'SecurityError'); }; });
  const page = await context.newPage();
  observePage(page);
  return { context, page, config: actual };
}
function observePage(page) {
  page.on('pageerror', error => report.errors.push({ engine, url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ engine, url: response.url(), status: response.status() }); });
}
async function withPage(config, action) {
  const state = await fixture(config); currentPage = state.page; currentConfig = state.config;
  let actionError;
  try { return await action(state.page, state.config, state.context); }
  catch (error) { actionError = error; report.measurements.push({ engine, kind: 'primary-case-error', case: currentCase, url: state.page.url(), message: error.stack }); try { await capture(state.page, state.config, `failure-${currentCase}`); } catch {} throw error; }
  finally {
    try { await waitForDocumentRequests(state.page); }
    catch (error) { if (actionError) report.measurements.push({ engine, kind: 'secondary-cleanup-error', case: currentCase, message: error.stack }); else throw error; }
    finally { await state.context.close(); currentPage = null; }
  }
}
async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  if (currentConfig?.noJS) return;
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
}
async function go(page, route) {
  const target = new URL(route, base), before = page.url(); let response;
  report.measurements.push({ engine, kind: 'navigation-intent', case: currentCase, before, target: target.href });
  try { response = await navigateDocument(page, target.href, { waitUntil: 'networkidle' }); }
  catch (error) { error.message = `${before} → ${target.href}: ${error.message}`; throw error; }
  if (response) await assertDocumentResponse(response, route);
  else assert.equal(new URL(before).pathname + new URL(before).search, target.pathname + target.search);
  await settle(page);
}
async function retained(page) {
  const actual = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(preserved));
  assert.deepEqual(actual, publicMode ? { [readingKey]: null, [savedKey]: null } : preserved, 'Original read/save bytes remain unchanged');
}
async function baselineCases() {
  await check('RED: Academy first-video native alternative exists before hydration', () => withPage({ noJS: true }, async (page, config) => {
    await go(page, '/academy'); await capture(page, config, 'first-video-red');
    assert.equal(await page.locator('[data-first-video-shortcut]').count(), 1, 'Academy exposes a native first-video alternative beside its reading entry');
  }));
  await check('RED: actual supplementary-video visit exposes exact recent shortcut on Home', () => withPage({}, async (page, config) => {
    await go(page, '/academy/06#video-05-1'); await go(page, '/'); await capture(page, config, 'recent-video-red');
    assert.equal(await page.locator('[data-recent-video-shortcut]').count(), 1, 'Home exposes the last explicitly opened video');
  }));
}
async function markedLink(page, selector) {
  const marker = page.locator(selector); assert.equal(await marker.count(), 1, `One ${selector} exists`);
  return await marker.evaluate(element => element.tagName === 'A') ? marker : marker.locator('a');
}
async function usable(link) {
  assert.equal(await link.count(), 1, 'One native link exists'); await link.scrollIntoViewIfNeeded();
  const box = await link.evaluate(element => { const r = element.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height, viewport: innerWidth, viewportHeight: innerHeight, hit: !!hit && (hit === element || element.contains(hit)) }; });
  assert.ok(box.width >= 44 && box.height >= 44, `44px minimum native target: ${JSON.stringify(box)}`);
  assert.ok(box.x >= -1 && box.right <= box.viewport + 1 && box.y >= -1 && box.bottom <= box.viewportHeight + 1 && box.hit, `Visible hit-testable target: ${JSON.stringify(box)}`);
  report.measurements.push({ engine, kind: 'target', url: link.page().url(), ...box });
}
async function fits(page, label) {
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  assert.ok(dimensions.scrollWidth <= dimensions.width + 1, `${label} has no horizontal overflow: ${JSON.stringify(dimensions)}`);
  report.measurements.push({ engine, kind: 'layout', label, ...dimensions });
}
async function clickTo(page, link, target, touch = false) {
  await usable(link); const expected = new URL(target, base);
  if (touch) await link.tap(); else await link.click();
  await page.waitForURL(url => url.pathname === expected.pathname && url.hash === expected.hash); await settle(page);
}
async function expectRecent(page, key) {
  await page.waitForFunction(({ key, recentKey }) => localStorage.getItem(recentKey) === key, { key, recentKey });
}
async function recentShortcut(page, key, locale = 'ko') {
  await page.locator(`[data-recent-video-shortcut="${key}"]`).waitFor();
  assert.equal(await page.locator('[data-recent-video-shortcut]').count(), 1, 'Only one compact recent-video shortcut');
  const link = await markedLink(page, `[data-recent-video-shortcut="${key}"]`), href = new URL(await link.getAttribute('href'), base), expected = new URL(videoRoute(key, locale), base);
  assert.equal(href.pathname, expected.pathname); assert.equal(href.hash, expected.hash);
  assert.ok((await link.innerText()).includes(translated(locale, '최근 연 영상 다시 열기')), 'Recent shortcut accurately describes opening a video');
  await usable(link); return link;
}
async function listContract(page, locale) {
  const rows = page.locator('[data-published-videos] li[data-video-key]');
  assert.equal(await rows.count(), catalog.length, 'Exactly eight unchanged published records');
  for (const video of catalog) {
    const row = page.locator(`[data-published-videos] li[data-video-key="${video.key}"]`), link = row.locator('a'), heading = row.locator('h3');
    assert.equal(await row.getAttribute('data-video-guide-id'), video.lessonId);
    const topic = row.locator('[data-published-short-title]');
    assert.equal(await topic.count(), 1, 'Published row exposes its short topic');
    assert.equal((await topic.innerText()).trim(), translated(locale, video.shortTitle));
    const visibleTitle = (await heading.locator('[aria-hidden="true"]').innerText()).replace(/\s+/g, ' ').trim();
    assert.ok(visibleTitle.startsWith(`EP.${video.episodeLabel}`), `Episode comes first: ${visibleTitle}`);
    assert.ok(visibleTitle.includes(translated(locale, video.shortTitle)), 'Existing translated topic is visible');
    assert.equal((visibleTitle.match(/EP\./g) || []).length, 1, 'Visible EP suffix is not duplicated');
    const accessible = await link.ariaSnapshot();
    assert.ok(accessible.includes(translated(locale, video.title)), `Actual complete title is accessible: ${accessible}`);
    assert.equal(await row.locator(`[data-video-duration-seconds="${video.durationSeconds}"]`).count(), 1, 'Actual duration retained');
    assert.equal(await row.locator('[data-media-language="ko"][data-media-kind="video"]').count(), 1, 'Original Korean media label retained');
    const href = new URL(await link.getAttribute('href'), base), expected = new URL(videoRoute(video.key, locale), base);
    assert.equal(href.pathname, expected.pathname); assert.equal(href.hash, expected.hash);
    await usable(link);
    const clipping = await heading.evaluate(element => ({ client: element.clientWidth, scroll: element.scrollWidth, lineClamp: getComputedStyle(element).webkitLineClamp }));
    assert.ok(clipping.scroll <= clipping.client + 1 && ['none', ''].includes(clipping.lineClamp), 'Topic is not clipped or line-clamped');
  }
  const latest = page.locator('[data-published-videos] [data-latest-published]');
  assert.equal(await latest.count(), new URL(page.url()).pathname.endsWith('/academy') ? 1 : 0, 'Academy retains its single latest badge');
  if (await latest.count()) assert.equal(await latest.locator('xpath=ancestor::li').getAttribute('data-video-key'), '07', 'Latest badge belongs to actual EP07');
}
async function firstLink(page, locale) {
  const marker = page.locator('[data-first-video-shortcut]'), link = await markedLink(page, '[data-first-video-shortcut]');
  const href = new URL(await link.getAttribute('href'), base), expected = new URL(videoRoute('01', locale), base);
  assert.equal(href.pathname, expected.pathname); assert.equal(href.hash, expected.hash);
  assert.ok((await link.innerText()).includes(translated(locale, '첫 영상 보기')));
  assert.equal(await marker.locator('[data-video-duration-seconds="101"]').count(), 1, 'First alternative uses verified 101 seconds');
  await usable(link); return link;
}
async function layoutCase(page, config) {
  for (const route of ['/', '/academy']) {
    await go(page, localized(config.locale, route));
    assert.equal(await page.locator('html').getAttribute('lang'), config.locale);
    const actualTheme = await themeState(page);
    report.measurements.push({ engine, kind: 'layout-theme-state', locale: config.locale, width: config.width, route, requestedColorScheme: config.theme, noJS: !!config.noJS, ...actualTheme });
    if (!publicMode && !config.noJS) assert.equal(actualTheme.dataTheme, config.theme, 'Local theme fixture is actually resolved by the page');
    assert.equal(await page.locator('[data-recent-video-shortcut]').count(), 0, 'Fresh visitor has no invented recent video');
    if (route === '/academy') {
      await firstLink(page, config.locale);
      assert.ok(await page.locator('a[href*="#lesson-summary"]').count() > 0, 'Reading entry remains available');
    } else assert.equal(await page.locator('[data-first-video-shortcut]').count(), 0, 'The first-video alternative is scoped to Academy');
    await listContract(page, config.locale); await fits(page, `${config.locale}/${config.width}/${config.theme}${config.noJS ? '/no-JS' : ''} ${route}`);
    await capture(page, config, route === '/' ? 'home-published-rows' : 'academy-published-rows');
    await retained(page);
  }
  await go(page, localized(config.locale, '/academy'));
  await capture(page, config, 'academy-first-video');
  await clickTo(page, await firstLink(page, config.locale), videoRoute('01', config.locale));
  const frame = page.locator('#video-01 [data-video-frame] iframe');
  assert.equal(await frame.count(), 1, 'First native link reaches real EP01 player');
  assert.doesNotMatch(await frame.getAttribute('allow') || '', /(?:^|;)\s*autoplay(?:;|$)/);
  if (!config.noJS && !publicMode) await expectRecent(page, '01');
  await retained(page);
}
async function recentPersistence(page, config, context) {
  await go(page, videoRoute('06-1')); await expectRecent(page, '06-1');
  for (const route of ['/academy/08#lesson-summary', '/academy/04#lesson-summary', '/academy/06', '/academy']) { await go(page, route); await expectRecent(page, '06-1'); }
  await recentShortcut(page, '06-1'); await retained(page);
  await page.reload({ waitUntil: 'networkidle' }); await settle(page); await recentShortcut(page, '06-1');
  await go(page, '/'); await recentShortcut(page, '06-1'); await capture(page, config, 'home-recent-supplement');
  const persisted = await context.storageState(), next = await fixture({ storageState: persisted });
  try { await go(next.page, '/academy'); await recentShortcut(next.page, '06-1'); await retained(next.page); }
  finally { await next.context.close(); }
  for (const locale of locales) {
    for (const route of ['/', '/academy']) { await go(page, localized(locale, route)); await recentShortcut(page, '06-1', locale); await retained(page); }
  }
  await go(page, '/academy');
  await page.locator('[data-language-switcher] > summary').click();
  await clickTo(page, page.locator('[data-language-dialog][open] a[hreflang="en"]'), '/en/academy');
  await recentShortcut(page, '06-1', 'en'); await expectRecent(page, '06-1');
  await page.locator('[data-language-switcher] > summary').click();
  await clickTo(page, page.locator('[data-language-dialog][open] a[hreflang="ko"]'), '/academy');
  await recentShortcut(page, '06-1'); await expectRecent(page, '06-1');
  await page.setViewportSize({ width: 1440, height: 900 }); await settle(page);
  await recentShortcut(page, '06-1'); await fits(page, 'KO1440 Academy recent-video'); await capture(page, { ...config, width: 1440 }, 'academy-recent-supplement');
  await go(page, '/'); await recentShortcut(page, '06-1'); await fits(page, 'KO1440 Home recent-video'); await capture(page, { ...config, width: 1440 }, 'home-recent-supplement');
  await clickTo(page, await recentShortcut(page, '06-1'), videoRoute('06-1')); await expectRecent(page, '06-1');
  return { rawStoredValue: await page.evaluate(key => localStorage.getItem(key), recentKey), persistedBrowserContext: true, locales };
}
async function historyAndSearch(page) {
  await go(page, videoRoute('06')); await expectRecent(page, '06');
  await clickTo(page, page.locator('#video-05 [data-video-navigation="06"] a[href$="#video-05-1"]'), videoRoute('06-1')); await expectRecent(page, '06-1');
  await page.goBack(); await settle(page); await expectRecent(page, '06');
  await page.goForward(); await settle(page); await expectRecent(page, '06-1');
  await clickTo(page, page.locator('#video-05-1 [data-video-navigation="06-1"] a[href$="#video-05"]'), videoRoute('06')); await expectRecent(page, '06');
  await page.locator('.global-search-toggle').click(); await page.locator('#global-search-input').fill('EP.05-1');
  const result = page.locator('#global-search-results a[href$="#video-05-1"]'); await result.waitFor();
  await clickTo(page, result, videoRoute('06-1')); await expectRecent(page, '06-1');
  await clickTo(page, page.locator('#video-05-1 [data-video-header] a[href="#lesson-summary"]'), '/academy/06#lesson-summary'); await expectRecent(page, '06-1');
  await retained(page);
}
async function invalidFragments(page) {
  await go(page, videoRoute('06-1')); await expectRecent(page, '06-1');
  for (const route of ['/academy/06#video-07', '/academy/06#video-unknown', '/academy/06#video-05-1-extra', '/academy/06#VIDEO-05-1', '/academy/06#lesson-summary', '/academy/08#video-05-1']) { await go(page, route); await expectRecent(page, '06-1'); }
  await go(page, '/'); await recentShortcut(page, '06-1'); await retained(page);
}
async function deniedStorage(page) {
  await go(page, videoRoute('06-1'));
  await page.locator('.back-link').click(); await page.waitForURL(url => url.pathname === '/academy'); await settle(page);
  await recentShortcut(page, '06-1');
  await page.locator('.site-header a.brand').click(); await page.waitForURL(url => url.pathname === '/'); await settle(page);
  await recentShortcut(page, '06-1');
  await page.evaluate(() => { window.__discoveryDocumentSentinel = 'KO storage-denied document'; });
  await page.locator('[data-language-switcher] > summary').click();
  await clickTo(page, page.locator('[data-language-dialog][open] a[hreflang="en"]'), '/en');
  assert.equal(await page.evaluate(() => typeof window.__discoveryDocumentSentinel), 'undefined', 'Native language switch created a new document');
  assert.equal(await page.locator('[data-recent-video-shortcut]').count(), 0, 'Unavailable storage cannot preserve memory across a new document');
  await clickTo(page, page.locator('[data-published-videos] [data-video-key="06-1"] a'), videoRoute('06-1', 'en'));
  assert.equal(await page.locator('#video-05-1 [data-video-frame] iframe').count(), 1, 'Explicit EN video opening reaches the exact supplement');
  await page.locator('.back-link').click(); await page.waitForURL(url => url.pathname === '/en/academy'); await settle(page); await recentShortcut(page, '06-1', 'en');
  await page.locator('.site-header a.brand').click(); await page.waitForURL(url => url.pathname === '/en'); await settle(page); await recentShortcut(page, '06-1', 'en');
  return { persistence: 'KO and EN current-document SPA navigation retains the exact supplementary video; native KO→EN creates a new document and correctly has no persisted recent key until explicit EN video opening', newDocumentProvedBySentinel: true };
}
async function crossTab(page, config, context) {
  await go(page, videoRoute('06-1')); await expectRecent(page, '06-1'); await go(page, '/'); await recentShortcut(page, '06-1');
  const sibling = await context.newPage(); observePage(sibling);
  try {
    await go(sibling, '/academy'); await recentShortcut(sibling, '06-1');
    await sibling.evaluate(key => localStorage.removeItem(key), recentKey);
    await page.waitForFunction(() => !document.querySelector('[data-recent-video-shortcut]')); await retained(page);
    await go(sibling, videoRoute('03')); await expectRecent(sibling, '03'); await recentShortcut(page, '03'); await retained(page);
    await sibling.evaluate(() => localStorage.clear());
    await page.waitForFunction(() => !document.querySelector('[data-recent-video-shortcut]'));
    return { actualStorageEvents: ['removeItem(recent key)', 'explicit local fixture storage.clear()'], preservedBeforeIntentionalClear: true };
  } finally { await sibling.close(); }
}
async function actualTouch(page, config) {
  const touches = [];
  await page.exposeFunction('__recordDiscoveryTouch', event => touches.push(event));
  await page.addInitScript(() => { document.addEventListener('touchstart', event => window.__recordDiscoveryTouch({ url: location.href, trusted: event.isTrusted, touches: event.touches.length, target: event.target instanceof Element ? event.target.closest('a')?.getAttribute('href') : null }), { passive: true }); });
  await go(page, '/academy');
  const capabilities = await page.evaluate(() => ({ maxTouchPoints: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches, touchEvents: 'ontouchstart' in window }));
  assert.ok(capabilities.coarse && capabilities.touchEvents);
  await clickTo(page, await firstLink(page, 'ko'), videoRoute('01'), true); await expectRecent(page, '01');
  await go(page, videoRoute('06'));
  await clickTo(page, page.locator('#video-05 [data-video-navigation="06"] a[href$="#video-05-1"]'), videoRoute('06-1'), true); await expectRecent(page, '06-1');
  await page.locator('.back-link').tap(); await page.waitForURL(url => url.pathname === '/academy'); await settle(page);
  const recent = await recentShortcut(page, '06-1'); await capture(page, config, 'native-touch-recent-supplement');
  await clickTo(page, recent, videoRoute('06-1'), true); await expectRecent(page, '06-1'); await retained(page);
  assert.ok(touches.length >= 4 && touches.every(event => event.trusted && event.touches > 0), 'First-video, supplement, list return and recent links use trusted touch events');
  report.measurements.push({ engine, kind: 'actual-trusted-touch', capabilities, touches }); return { capabilities, touches };
}
async function approvedPortrait(page, config, context) {
  await go(page, '/academy'); const portrait = page.locator('.academy-brand-visual img'); await portrait.evaluate(element => element.decode());
  const src = await portrait.evaluate(element => element.currentSrc), url = new URL(src), approved = provenance.outputs.find(item => url.pathname === item.file.replace(/^public/, ''));
  assert.equal(url.origin, origin); assert.ok(approved);
  const response = await context.request.get(src, { headers: { DNT: '1', 'Sec-GPC': '1' }, maxRedirects: 0 }); assert.equal(response.status(), 200);
  assert.equal(sha256(await response.body()), approved.sha256); assert.equal(await portrait.evaluate(element => getComputedStyle(element).objectFit), 'contain');
  for (const item of provenance.outputs) assert.equal(sha256(await fs.readFile(item.file)), item.sha256);
  report.portraits.push({ engine, src, sha256: approved.sha256 });
}
async function acceptanceCases() {
  const configs = [...locales.map(locale => ({ locale, width: 320 })), ...[390, 1440].flatMap(width => ['light', 'dark'].map(theme => ({ locale: 'ko', width, theme }))), { locale: 'ko', width: 320, noJS: true }];
  for (const config of configs) await check(`layout ${config.locale} ${config.width} ${config.theme || 'light'}${config.noJS ? ' no-JS' : ''}: first video, fresh Home/Academy, episode-topic rows`, () => withPage(config, layoutCase));
  await check('approved portrait: exact supplied bytes and contain fit', () => withPage({}, approvedPortrait));
  if (!publicMode) {
    await check('recent: exact supplement survives reading-only, reload, new context and six locales', () => withPage({}, recentPersistence));
    await check('history and modal search: same-guide primary/supplement remain distinct', () => withPage({}, historyAndSearch));
    await check('invalid fragments: malformed, cross-guide and reading fragments preserve recent video', () => withPage({}, invalidFragments));
    for (const raw of ['not-a-video', '"06-1"', '{"videoKey":"06-1"}', '']) await check(`invalid storage ${JSON.stringify(raw)}: no invented shortcut; actual visit repairs`, () => withPage({ storage: { [recentKey]: raw } }, async page => {
      await go(page, '/academy'); assert.equal(await page.locator('[data-recent-video-shortcut]').count(), 0); await firstLink(page, 'ko');
      await go(page, videoRoute('06-1')); await expectRecent(page, '06-1'); await go(page, '/'); await recentShortcut(page, '06-1'); await retained(page);
    }));
    await check('storage denial: explicit opened supplement remains available in current tab', () => withPage({ storageDenied: true }, deniedStorage));
    await check('cross-tab: actual key removal and storage clear refresh shortcut', () => withPage({}, crossTab));
    await check('touch KO390: trusted first-video, supplement and recent shortcut taps', () => withPage({ touch: true }, actualTouch));
  } else await check('public GET search: real EP07 result and fresh read/save state', () => withPage({}, async page => { await go(page, '/search?q=EP.07'); assert.equal(await page.locator('main .search-page-result[href$="#video-07"]').count(), 1); await retained(page); }));
}
async function writeReport() {
  const resultsName = guardOnly ? 'guard-results.json' : 'results.json', reportName = guardOnly ? 'guard-report.md' : 'report.md';
  await fs.writeFile(path.join(output, resultsName), JSON.stringify(report, null, 2) + '\n');
  const failed = report.results.filter(result => result.status === 'FAIL');
  await fs.writeFile(path.join(output, reportName), ['# Video discovery browser verification', '', `Base: ${base}. Mode: ${guardOnly ? 'network-free guard' : baseline ? 'intentional RED baseline' : publicMode ? 'fresh public navigation' : 'local acceptance'}. Browsers: ${selection}.`, '', `Passed: ${report.results.length - failed.length}; failed: ${failed.length}. Filter: ${report.casePattern || 'none'}. Publisher SHA: ${report.publicationSha || 'not supplied'}.`, '', ...report.limits.map(limit => `- ${limit}`), '', '| Engine | Case | Result |', '| --- | --- | --- |', ...report.results.map(result => `| ${result.engine} | ${result.name.replaceAll('|', '\\|')} | ${result.status}${result.status === 'FAIL' ? `: ${result.message.split('\n')[0].replaceAll('|', '\\|')}` : ''} |`), '', `Runtime/HTTP errors: ${report.errors.length}. Blocked mutation attempts: ${report.unsafeAttempts.length}. Blocked API attempts: ${report.apiAttempts.length}. HEAD is read-only.`, '', `[Detailed receipt](${resultsName})`, ''].join('\n'));
}
try {
  await check('request guard: API pathname classification and read-only methods', guards);
  if (!guardOnly && !process.exitCode) {
    for (const selected of engines) {
      engine = selected; process.env.TEST_BROWSER_ENGINE = selected;
      try { browser = await launchBrowser(); if (baseline) await baselineCases(); else await acceptanceCases(); }
      catch (error) { report.results.push({ engine, name: 'browser execution', status: 'FAIL', message: error.stack }); process.exitCode = 1; console.error(error); }
      finally { if (browser) await browser.close(); browser = null; }
    }
    engine = 'all';
    await check('safety: zero mutations, API attempts, runtime or first-party HTTP errors', async () => { assert.deepEqual(report.unsafeAttempts, []); assert.deepEqual(report.apiAttempts, []); assert.deepEqual(report.errors, []); });
  }
} finally { if (browser) await browser.close(); await writeReport(); }
