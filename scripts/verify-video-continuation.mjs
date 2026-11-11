import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';

/**
 * Focused video-continuation browser contract. The caller serves an already built
 * export; this script never builds, publishes, starts a server, or plays media.
 *
 * BASE_URL=http://127.0.0.1:7601 BROWSER=all node scripts/verify-video-continuation.mjs
 * MODE=baseline OUTPUT_DIR=test-results/video-continuation/red ...  # intentional red
 * PUBLIC=1 BASE_URL=https://osey.app ...  # fresh, navigation-only public contexts
 * CASE_PATTERN='footer|history' ...       # optional focused follow-up; report says filtered
 * node scripts/verify-video-continuation.mjs --guard-only  # network-free guard assertions
 */
const publicMode = (process.env.PUBLIC || process.env.TEST_PUBLIC) === '1';
const baseline = process.env.MODE === 'baseline';
const guardOnly = process.argv.includes('--guard-only');
assert.ok(!process.env.MODE || ['baseline', 'acceptance'].includes(process.env.MODE), 'MODE must be baseline or acceptance');
assert.ok(!baseline || !publicMode, 'The red baseline is loopback only');
const base = (process.env.BASE_URL || process.env.TEST_BASE_URL || (publicMode ? 'https://osey.app' : 'http://127.0.0.1:7601')).replace(/\/$/, '');
const origin = new URL(base).origin;
if (publicMode) assert.equal(base, 'https://osey.app', 'Public verification is restricted to https://osey.app');
else assertLocalThemeFixture(base);
const requestedBrowser = process.env.BROWSER || process.env.TEST_BROWSER_ENGINE || 'all';
assert.ok(['all', 'chromium', 'webkit'].includes(requestedBrowser), 'BROWSER must be all, chromium, or webkit');
const engines = requestedBrowser === 'all' ? ['chromium', 'webkit'] : [requestedBrowser];
const output = path.resolve(process.env.OUTPUT_DIR || `test-results/video-continuation/${guardOnly ? 'request-guard-self-check' : baseline ? 'baseline' : publicMode ? 'public' : 'local'}`);
const casePattern = process.env.CASE_PATTERN ? new RegExp(process.env.CASE_PATTERN, 'i') : null;
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const episodes = [
  { episode: '01', guide: '01', key: '01' }, { episode: '02', guide: '05', key: '05' },
  { episode: '03', guide: '03', key: '03' }, { episode: '04', guide: '04', key: '04' },
  { episode: '05', guide: '06', key: '06' }, { episode: '05-1', guide: '06', key: '06-1' },
  { episode: '06', guide: '02', key: '02' }, { episode: '07', guide: '07', key: '07' },
  { episode: '08', guide: '08', key: '08' },
];
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
// Seed bookmarks in their stable library order so a real toggle/undo preserves bytes.
const preserved = { [readingKey]: '["01","07"]', [savedKey]: '["oneai-overview","node-basics"]' };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, text) => locale === 'ko' ? text : dictionaries[locale]?.[text] ?? text;
const localized = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
const routeFor = (video, locale = 'ko') => localized(locale, `/academy/${video.guide}#video-${video.episode}`);
const navFor = (page, video) => page.locator(`#video-${video.episode} [data-video-navigation="${video.key}"]`);
const footerFor = page => page.locator('[data-academy-lesson-footer]');
const report = { measuredAt: new Date().toISOString(), base, publicMode, baseline, guardOnly, engines, casePattern: process.env.CASE_PATTERN || null, publicationSha: process.env.PUBLICATION_SHA || process.env.TEST_PUBLICATION_SHA || null, results: [], errors: [], blocked: [], unsafeAttempts: [], apiAttempts: [], measurements: [], portraits: [], screenshots: [], limits: [
  'No YouTube playback, automatic advance, watch-completion event, or real viewing completion is requested or asserted.',
  'Only same-origin GET/HEAD outside API, telemetry and media are allowed. All mutation methods, off-origin traffic and external media are aborted.',
  publicMode ? 'Public: fresh contexts; no state fixtures, form, modal, bookmark, read-complete or search-input interactions. Native navigation links and direct GET search routes only.' : 'Local: DNT/GPC and loopback-only reading/bookmark/theme fixtures; active regression actions affect local storage only.',
  'Screenshots show inert/blocked iframe transport, not real video content.',
] };
await fs.mkdir(output, { recursive: true });
let browser, engine, currentPage, currentConfig, currentCheckName;

async function capture(page, config, label) {
  const name = `${engine}-${config.locale || 'ko'}-${config.width || 390}-${config.theme || 'light'}${config.noJS ? '-no-js' : ''}${config.touch ? '-touch' : ''}-${label.replace(/[^a-zA-Z0-9-]/g, '-').slice(0, 100)}.png`;
  const file = path.join(output, name);
  await page.screenshot({ path: file, animations: 'disabled' });
  report.screenshots.push(file);
}
async function check(name, action) {
  if (casePattern && !casePattern.test(name) && !name.startsWith('safety:') && !name.startsWith('request guard:')) return;
  const started = Date.now();
  currentCheckName = name;
  try {
    const detail = await action();
    report.results.push({ engine, name, status: 'PASS', milliseconds: Date.now() - started, detail });
    console.log(`PASS ${engine}: ${name}`);
  } catch (error) {
    report.results.push({ engine, name, status: 'FAIL', milliseconds: Date.now() - started, message: error.stack });
    process.exitCode = 1;
    if (currentPage && !currentPage.isClosed()) try { await capture(currentPage, currentConfig || {}, `FAIL-${name}`); } catch {}
    console.error(`FAIL ${engine}: ${name}: ${error.message}`);
  }
}
function classifyRequest(url, method, resourceType) {
  const isApi = /\/api(?:\/|$)/i.test(url.pathname);
  const telemetry = /cloudflareinsights|\/cdn-cgi\/rum|google-analytics|googletagmanager|telemetry|analytics/i.test(url.href);
  const reason = !['GET', 'HEAD'].includes(method) ? 'mutation-method'
    : isApi || telemetry ? 'API-or-telemetry'
      : url.origin !== origin || resourceType === 'media' ? 'off-origin-or-media' : null;
  return { isApi, reason };
}
function assertRequestGuard() {
  for (const route of ['/api?probe=1', '/api', '/api/presence']) {
    for (const method of ['GET', 'HEAD']) {
      assert.deepEqual(classifyRequest(new URL(route, origin), method, 'fetch'), { isApi: true, reason: 'API-or-telemetry' }, `${method} ${route} is always blocked and counted as API`);
    }
  }
  for (const route of ['/academy', '/apiary', '/academy?probe=/api']) {
    for (const method of ['GET', 'HEAD']) {
      assert.deepEqual(classifyRequest(new URL(route, origin), method, 'document'), { isApi: false, reason: null }, `${method} ${route} is an ordinary read-only route`);
    }
  }
  assert.deepEqual(classifyRequest(new URL('/api?probe=1', origin), 'POST', 'fetch'), { isApi: true, reason: 'mutation-method' });
  assert.deepEqual(classifyRequest(new URL('/academy', origin), 'POST', 'fetch'), { isApi: false, reason: 'mutation-method' });
  assert.deepEqual(classifyRequest(new URL('/cdn-cgi/rum?probe=1', origin), 'GET', 'fetch'), { isApi: false, reason: 'API-or-telemetry' });
  return { networkRequests: 0, apiRoutes: ['/api?probe=1', '/api', '/api/presence'], ordinaryReadMethods: ['GET', 'HEAD'], classificationUses: 'URL.pathname for API; URL.href for telemetry' };
}
async function fixture(config = {}) {
  const configWithDefaults = { locale: 'ko', width: 390, theme: 'light', touch: false, ...config };
  const context = await browser.newContext({
    viewport: { width: configWithDefaults.width, height: configWithDefaults.width >= 1000 ? 900 : 844 },
    reducedMotion: 'reduce', colorScheme: configWithDefaults.theme, javaScriptEnabled: !configWithDefaults.noJS,
    serviceWorkers: 'block', acceptDownloads: false,
    ...(configWithDefaults.touch ? { isMobile: true, hasTouch: true } : {}),
    ...(publicMode ? {} : { storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(preserved).map(([name, value]) => ({ name, value })).concat([{ name: 'odyssey-concept-theme', value: configWithDefaults.theme }]) }] } }),
  });
  context.setDefaultTimeout(8000);
  await protectThemeFixture(context);
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const attempt = { engine, url: url.href, method, resourceType: request.resourceType() };
    const { reason, isApi } = classifyRequest(url, method, request.resourceType());
    if (!['GET', 'HEAD'].includes(method)) report.unsafeAttempts.push(attempt);
    if (isApi) report.apiAttempts.push(attempt);
    if (!reason) return route.continue();
    report.blocked.push({ ...attempt, reason });
    if (!publicMode && ['GET', 'HEAD'].includes(method) && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname)) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><title>Inert QA player transport</title></head><body style="margin:0;background:#151c2b;height:100vh"></body></html>' });
    }
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push({ engine, url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ engine, url: response.url(), status: response.status() });
  });
  return { context, page, config: configWithDefaults };
}
async function withPage(config, run) {
  const state = await fixture(config);
  currentPage = state.page; currentConfig = state.config;
  try { return await run(state.page, state.config, state.context); }
  catch (error) {
    try { report.measurements.push({ engine, kind: 'failure-navigation-state', ...await navigationState(state.page) }); } catch {}
    try { await capture(state.page, state.config, `failure-${currentCheckName || 'unknown-case'}`); } catch {}
    throw error;
  }
  finally {
    try { await waitForDocumentRequests(state.page); } finally { await state.context.close(); currentPage = null; }
  }
}
async function navigationState(page) {
  return page.evaluate(() => ({
    url: location.href,
    activeVideo: document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') ?? null,
    continuationMode: document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') ?? null,
    summaryReturn: document.querySelector('[data-summary-video-return]')?.getAttribute('href') ?? null,
    footerVideoKeys: [...document.querySelectorAll('[data-footer-video-navigation]')].map(element => element.getAttribute('data-footer-video-navigation')),
  }));
}
async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  // Disabled JavaScript prevents RAF callbacks even inside an evaluated promise.
  // Document/network readiness and native fragment scrolling still work.
  if (currentConfig?.noJS) return;
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
}
async function go(page, route) {
  const target = new URL(route, base), before = page.url();
  const response = await navigateDocument(page, target.href, { waitUntil: 'networkidle' });
  if (response) await assertDocumentResponse(response, route);
  else assert.equal(new URL(before).pathname + new URL(before).search, target.pathname + target.search, 'No document response requires same-document navigation');
  await settle(page);
}
async function fits(page, stage) {
  const measure = await page.evaluate(() => ({ viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  assert.ok(measure.scrollWidth <= measure.viewport + 1, `${stage}: no horizontal overflow ${JSON.stringify(measure)}`);
  report.measurements.push({ engine, stage, ...measure });
}
async function usable(locator, { initialViewport = false, minimum = 44 } = {}) {
  assert.equal(await locator.count(), 1, 'One intended navigation target exists');
  if (!initialViewport) await locator.scrollIntoViewIfNeeded();
  const measured = await locator.evaluate(element => {
    const r = element.getBoundingClientRect();
    const header = document.querySelector('.site-header,header');
    const h = header?.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, viewport: [innerWidth, innerHeight], headerBottom: h && getComputedStyle(header).position === 'sticky' ? h.bottom : 0, hit: !!hit && (element === hit || element.contains(hit)), text: (element.innerText || element.textContent || '').trim().replace(/\s+/g, ' ') };
  });
  report.measurements.push({ engine, url: locator.page().url(), kind: 'usable-link', initialViewport, ...measured });
  assert.ok(measured.width >= minimum && measured.height >= minimum, `Target is at least ${minimum}px: ${JSON.stringify(measured)}`);
  assert.ok(measured.x >= -1 && measured.right <= measured.viewport[0] + 1 && measured.y >= measured.headerBottom - 1 && measured.bottom <= measured.viewport[1] + 1, `Whole target is visible below header: ${JSON.stringify(measured)}`);
  assert.ok(measured.hit, `Target center is hit-testable: ${JSON.stringify(measured)}`);
  return measured;
}
function urlParts(href) { const url = new URL(href, base); return url.pathname + url.search + url.hash; }
async function clickTo(page, link, expected, { keyboard = false, touch = false } = {}) {
  await usable(link);
  if (touch) await link.tap();
  else if (keyboard) { await link.focus(); assert.equal(await link.evaluate(element => document.activeElement === element), true); await pressKey(page, 'Enter'); }
  else await link.click();
  await page.waitForURL(url => url.pathname + url.hash === new URL(expected, base).pathname + new URL(expected, base).hash);
  await settle(page);
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).hash, new URL(expected, base).pathname + new URL(expected, base).hash);
}
async function integrated(page, video) {
  const anchor = page.locator(`#video-${video.episode}`), navigation = navFor(page, video);
  assert.equal(await navigation.count(), 1, `EP.${video.episode}: player continuation exists even in learning context`);
  const order = await anchor.locator('[data-video-frame]').evaluate(frame => {
    const next = frame.nextElementSibling, parent = frame.parentElement;
    return { nextTag: next?.tagName, nextNavigation: next?.getAttribute('data-video-navigation'), insidePlayer: !!next && !!parent?.hasAttribute('data-video-player'), actionsAfterNav: !!next?.matches('[data-video-navigation]') && !!next.nextElementSibling?.hasAttribute('data-video-actions') };
  });
  assert.equal(order.nextNavigation, video.key, `EP.${video.episode}: continuation follows frame immediately: ${JSON.stringify(order)}`);
  assert.equal(order.insidePlayer, true, 'Navigation belongs to the player section');
  assert.equal(order.actionsAfterNav, true, 'YouTube/inquiry/fallback actions follow continuation');
  const frame = anchor.locator('[data-video-frame] iframe');
  assert.equal(await frame.count(), 1, 'Immediate iframe requires no playback action');
  assert.doesNotMatch(await frame.getAttribute('allow') || '', /(?:^|;)\s*autoplay(?:;|$)/);
  const box = await frame.boundingBox();
  assert.ok(box && Math.abs(box.width / box.height - 9 / 16) < .02, 'Approved portrait video ratio stays 9:16');
  return order;
}
async function nextInFooter(page, next) {
  const footer = footerFor(page);
  assert.equal(await footer.count(), 1, 'One lesson continuation boundary exists');
  const link = footer.locator(`a[href$="#video-${next.episode}"]`);
  await usable(link);
  return link;
}
async function retainedState(page) {
  const actual = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
  assert.deepEqual(actual, publicMode ? { [readingKey]: null, [savedKey]: null } : preserved, 'Navigation never fabricates read/watch or saved state');
}
async function portrait(page, context, locale) {
  await go(page, localized(locale, '/academy'));
  const image = page.locator('.academy-brand-visual img');
  await image.evaluate(element => element.decode());
  const src = await image.evaluate(element => element.currentSrc);
  assert.equal(new URL(src).origin, origin, 'Approved image is first-party');
  const approved = provenance.outputs.find(item => new URL(src).pathname === item.file.replace(/^public/, ''));
  assert.ok(approved, 'Rendered portrait uses an approved provenance output');
  const response = await context.request.get(src, { headers: { DNT: '1', 'Sec-GPC': '1' }, maxRedirects: 0 });
  assert.equal(response.status(), 200);
  assert.equal(sha256(await response.body()), approved.sha256, 'Served approved portrait bytes remain exact');
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
  report.portraits.push({ engine, locale, src, sha256: approved.sha256 });
}
async function layoutCase(page, config) {
  const ep03 = episodes[2], epSupplement = episodes[5];
  await go(page, routeFor(ep03, config.locale));
  assert.equal(await page.locator('html').getAttribute('lang'), config.locale);
  if (publicMode) {
    const themeState = await page.evaluate(() => ({
      actualTheme: document.documentElement.getAttribute('data-theme'),
      systemPrefersDark: matchMedia('(prefers-color-scheme: dark)').matches,
      computedColorScheme: getComputedStyle(document.documentElement).colorScheme,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
    }));
    report.measurements.push({ engine, kind: 'public-theme-state', locale: config.locale, width: config.width, requestedColorScheme: config.theme, noJS: !!config.noJS, ...themeState });
  }
  if (!config.noJS && !publicMode) assert.equal(await page.locator('html').getAttribute('data-theme'), config.theme);
  await integrated(page, ep03);
  const duplicateIds = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id).filter((id, index, ids) => ids.indexOf(id) !== index));
  assert.deepEqual(duplicateIds, [], 'Player, summary and footer keep unique IDs');
  await fits(page, `${config.locale}/${config.width}/${config.theme} EP03`);
  const next = navFor(page, ep03).locator('a[href$="#video-04"]');
  await usable(next, { initialViewport: config.locale === 'ko' });
  await capture(page, config, 'ep03-player-entry');
  await clickTo(page, next, localized(config.locale, '/academy/04#video-04'), { keyboard: true });
  await go(page, localized(config.locale, '/academy/03#lesson-summary'));
  if (!config.noJS) await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
  const backToVideo = page.locator('[data-summary-video-return]');
  await usable(backToVideo, { initialViewport: true });
  assert.equal(new URL(await backToVideo.getAttribute('href'), page.url()).hash, '#video-03');
  assert.ok((await backToVideo.innerText()).includes(translated(config.locale, '영상으로 돌아가기')), 'Summary return uses the localized action label');
  await capture(page, config, 'ep03-summary-entry');
  await clickTo(page, backToVideo, routeFor(ep03, config.locale));
  await go(page, routeFor(epSupplement, config.locale));
  await integrated(page, epSupplement); await fits(page, `${config.locale}/${config.width}/${config.theme} EP05-1`);
  await usable(navFor(page, epSupplement).locator('a[href$="#video-06"]'));
  await capture(page, config, 'ep05-1-continuation');
  if (config.noJS) {
    const reading = page.locator('[data-reading-sequence]');
    assert.ok(await reading.count() > 0, 'SSR exposes reading-sequence fallback');
    await reading.locator('summary').click();
    assert.ok(await reading.locator('a[href$="#lesson-summary"]').count() > 0, 'No-JS reading links remain usable');
  }
  await retainedState(page);
  return config;
}
async function nativeChain(page, config) {
  await go(page, routeFor(episodes[0]));
  const steps = [];
  for (let index = 0; index < episodes.length; index++) {
    const video = episodes[index], next = episodes[index + 1];
    await integrated(page, video);
    if (!config.noJS) assert.equal(await footerFor(page).getAttribute('data-active-video'), video.key, 'Footer follows native active episode');
    const target = next ? routeFor(next) : `/academy/${video.guide}#lesson-summary`;
    const link = navFor(page, video).locator(next ? `a[href$="#video-${next.episode}"]` : 'a[href$="#lesson-summary"]');
    const before = page.url();
    await clickTo(page, link, target);
    steps.push({ episode: video.episode, before, after: page.url() });
  }
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
  await retainedState(page);
  return steps;
}
async function footerAndHistory(page) {
  await go(page, '/academy/04#video-04');
  const next = await nextInFooter(page, episodes[4]);
  assert.equal(await footerFor(page).getAttribute('data-active-video'), '04');
  const reading = page.locator('[data-reading-sequence]');
  assert.equal(await reading.getAttribute('open'), null, 'Video mode reading sequence is clearly collapsed');
  assert.equal(await next.getAttribute('href').then(href => new URL(href, base).pathname), '/academy/06', 'EP04 primary footer continues to EP05, not reading guide05/EP02');
  await clickTo(page, next, routeFor(episodes[4]));
  assert.equal(await footerFor(page).getAttribute('data-active-video'), '06');
  await clickTo(page, await nextInFooter(page, episodes[5]), routeFor(episodes[5]));
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06-1');
  await nextInFooter(page, episodes[6]);
  await page.goBack(); await settle(page);
  await page.waitForFunction(() => location.hash === '#video-05' && document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06');
  await nextInFooter(page, episodes[5]);
  await page.goForward(); await settle(page);
  await page.waitForFunction(() => location.hash === '#video-05-1' && document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06-1');
  await nextInFooter(page, episodes[6]);
  for (const hash of ['#video-07', '#video-unknown']) {
    await go(page, `/academy/06${hash}`);
    assert.equal(await footerFor(page).getAttribute('data-active-video'), '06', 'Cross-guide/unknown fragments cannot select unrelated videos');
  }
  await retainedState(page);
}
async function overviewAndTopics(page) {
  for (const video of episodes) {
    await go(page, `/academy/${video.guide}?learning=overview#video-${video.episode}`);
    await integrated(page, video);
  }
  for (const [guide, topic, next] of [['01', 'overview', '/academy/02?learning=overview#lesson-summary'], ['05', 'nodes', '/guides/node-basics?learning=nodes']]) {
    await go(page, `/academy/${guide}?learning=${topic}#lesson-summary`);
    await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
    const pathNav = page.locator(`[data-learning-path="${topic}"]`);
    assert.equal(await pathNav.count(), 1, 'Valid reading topic navigation remains directly available');
    assert.equal(await pathNav.evaluate(element => !!element.closest('details:not([open])')), false, 'Topic navigation is not hidden in a collapsed reading disclosure');
    await clickTo(page, pathNav.locator('[data-learning-path-next]'), next);
    assert.equal(urlParts(page.url()), next);
  }
  await retainedState(page);
}
async function terminal(page, config) {
  await go(page, localized(config.locale, '/academy/08#video-08'));
  const nav = navFor(page, episodes[8]);
  assert.ok((await nav.innerText()).includes(translated(config.locale, '현재 마지막 공개 영상입니다')), 'EP08 explicitly says it is the last published video');
  const wholeList = nav.locator(`a[href="${localized(config.locale, '/academy#academy-published-videos-title')}"]`);
  assert.equal((await wholeList.innerText()).trim(), translated(config.locale, '전체 영상 보기'));
  await clickTo(page, wholeList, localized(config.locale, '/academy#academy-published-videos-title'));
  assert.equal(await page.locator('[data-published-videos] li[data-video-key]').count(), 9);
  await go(page, localized(config.locale, '/academy/08#video-08'));
  await clickTo(page, navFor(page, episodes[8]).locator('a[href$="#lesson-summary"]'), localized(config.locale, '/academy/08#lesson-summary'));
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
  await usable(page.locator('[data-summary-video-return]'), { initialViewport: true });
  await go(page, localized(config.locale, '/academy/08'));
  assert.equal(await page.locator('[data-video-player]').count(), 1, 'Guide08 exposes the published EP08');
  assert.equal(await page.locator('[data-video-navigation]').count(), 1);
  assert.ok(await page.locator('.lesson-pagination a').count() > 0, 'Guide08 retains reading continuation');
  await retainedState(page);
}
async function filteredReturn(page) {
  assert.equal(publicMode, false);
  const target = '/academy?' + new URLSearchParams({ q: 'VIP', category: 'ODS·참여' });
  await go(page, target);
  await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'VIP');
  const row = page.locator('[data-published-videos] [data-video-key="06-1"]'), link = row.locator('a');
  await link.scrollIntoViewIfNeeded();
  const offset = await row.evaluate(element => element.getBoundingClientRect().top);
  const href = new URL(await link.getAttribute('href'), base);
  assert.equal(href.searchParams.get('from'), target, 'Published video preserves exact filtered return route');
  await clickTo(page, link, '/academy/06#video-05-1');
  await clickTo(page, navFor(page, episodes[5]).locator('a[href$="#video-06"]'), '/academy/02#video-06');
  assert.equal(await page.locator('.back-link').getAttribute('href'), target);
  await page.locator('.back-link').click();
  await page.waitForFunction(({ offset }) => {
    const row = document.querySelector('[data-published-videos] [data-video-key="06-1"]');
    return document.querySelector('#academy-search')?.value === 'VIP' && row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
  }, { offset });
  assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, target);
  assert.equal(await page.getByRole('button', { name: 'ODS·참여', exact: true }).getAttribute('aria-pressed'), 'true', 'Restored category stays selected');
  await retainedState(page);
}
async function keyboardListReturn(page, { locale }, kind) {
  const reading = kind === 'reading';
  const target = localized(locale, reading ? '/academy' : '/academy?q=VIP');
  const rowSelector = reading ? '[data-academy-results] [data-lesson-id="06"]' : '[data-published-videos] [data-video-key="06-1"]';
  const nextSelector = reading ? '[data-academy-results] [data-lesson-id="07"]' : '[data-published-videos] [data-video-key="02"]';
  const row = page.locator(rowSelector);
  const link = row.locator('a[href]');
  const back = page.locator('.back-link');
  await go(page, target);
  await page.waitForFunction(query => document.querySelector('#academy-search')?.value === query, reading ? '' : 'VIP');
  await row.evaluate(element => window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 214, behavior: 'instant' }));
  const offset = await row.evaluate(element => element.getBoundingClientRect().top);
  await clickTo(page, link, localized(locale, `/academy/06${reading ? '#lesson-summary' : '#video-05-1'}`), { keyboard: true });
  assert.equal(await back.getAttribute('href'), target);
  await back.focus();
  await pressKey(page, 'Enter');
  await page.waitForURL(url => url.pathname + url.search === target);
  await page.waitForFunction(({ rowSelector, offset }) => {
    const row = document.querySelector(rowSelector);
    return row && Math.abs(row.getBoundingClientRect().top - offset) < 12;
  }, { rowSelector, offset });
  await settle(page);
  const focused = await link.evaluate(element => ({ restored: document.activeElement === element, active: document.activeElement?.id || document.activeElement?.tagName }));
  assert.equal(focused.restored, true, `The ${kind} link must regain focus. Active element: ${focused.active}`);
  await pressKey(page, 'Tab');
  assert.equal(await page.locator(`${nextSelector} a[href]`).evaluate(element => document.activeElement === element), true, 'Tab advances to the next row');
  assert.equal(await page.locator('#academy-search').inputValue(), reading ? '' : 'VIP');
  await retainedState(page);
}
async function deferredSummaryPlayers(page, { locale }, entry) {
  const requests = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && url.pathname.startsWith('/embed/')) {
      requests.push(url.pathname.slice('/embed/'.length));
    }
  });
  const detail = localized(locale, '/academy/06');
  if (entry === 'spa') {
    await go(page, localized(locale, '/academy?q=VIP'));
    await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'VIP');
    await clickTo(page, page.locator('[data-academy-results] [data-lesson-id="06"] a'), `${detail}#lesson-summary`, { keyboard: true });
  } else await go(page, `${detail}#lesson-summary`);
  const primary = page.locator('#video-05 [data-video-frame]');
  const supplement = page.locator('#video-05-1 [data-video-frame]');
  const footprint = frame => frame.evaluate(element => {
    const { width, height, bottom } = element.getBoundingClientRect();
    return { width, height, bottom };
  });
  const before = await footprint(supplement);
  assert.ok(before.width > 100 && before.height > 100 && before.bottom <= 0, `The offscreen player keeps its layout: ${JSON.stringify(before)}`);
  assert.ok((await footprint(primary)).bottom <= 0, 'The primary player is also offscreen');
  await waitForDocumentRequests(page);
  assert.deepEqual(requests, [], 'Entering the summary must not request either offscreen YouTube iframe');
  assert.equal(await page.locator('[data-video-frame] iframe').count(), 0);

  if (entry === 'spa') {
    const returnLink = page.locator('[data-summary-video-return]');
    await clickTo(page, returnLink, `${detail}#video-05`, { keyboard: true });
    await primary.locator('iframe').waitFor({ state: 'attached' });
    await waitForDocumentRequests(page);
    assert.deepEqual(requests, ['lq0XpqfWpg4'], 'The explicit video jump wakes the selected iframe');
    await page.goBack();
    await page.waitForURL(url => url.hash === '#lesson-summary');
    await settle(page);
    assert.equal(await primary.locator('iframe').count(), 1, 'Back to summary retains the initialized player');
    await page.goForward();
    await page.waitForURL(url => url.hash === '#video-05');
    await waitForDocumentRequests(page);
    assert.deepEqual(requests, ['lq0XpqfWpg4'], 'Forward reuses the loaded iframe');
  } else {
    await supplement.evaluate(element => window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 160, behavior: 'instant' }));
    await supplement.locator('iframe').waitFor({ state: 'attached' });
    await waitForDocumentRequests(page);
    assert.deepEqual(requests, ['DM4ZV21jXyM'], 'Approaching the supplement loads it independently of the primary');
    const after = await footprint(supplement);
    assert.ok(Math.abs(after.width - before.width) < 1 && Math.abs(after.height - before.height) < 1, 'Iframe initialization keeps the frame dimensions');
  }
  await retainedState(page);
}
async function localRegression(page) {
  assert.equal(publicMode, false);
  await go(page, '/academy/03#lesson-summary');
  const progress = page.locator('.reading-progress button');
  assert.equal(await progress.getAttribute('aria-pressed'), 'false');
  await progress.click();
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).includes('03'), readingKey);
  await progress.click();
  await page.waitForFunction(key => localStorage.getItem(key) === '["01","07"]', readingKey);
  await go(page, '/guides/wallet-check');
  const bookmark = page.locator('button[data-guide-bookmark="wallet-check"]');
  assert.equal(await bookmark.getAttribute('aria-pressed'), 'false');
  await bookmark.click();
  await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]')?.getAttribute('aria-pressed') === 'true');
  await bookmark.click();
  await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]')?.getAttribute('aria-pressed') === 'false');
  await go(page, '/academy');
  await page.waitForFunction(() => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === '2');
  await go(page, '/search?q=EP.07');
  const result = page.locator('main .search-page-result');
  await result.first().waitFor();
  assert.equal(await result.count(), 1);
  await clickTo(page, result, '/academy/07#video-07');
  await page.locator('.global-search-toggle').click();
  await page.locator('#global-search-input').fill('EP.03');
  const modalResult = page.locator('#global-search-results a[href$="#video-03"]');
  await modalResult.waitFor();
  await modalResult.click();
  await page.waitForURL(url => url.pathname === '/academy/03' && url.hash === '#video-03');
  await retainedState(page);
}
async function sameGuideSearchFragment(page, config) {
  assert.equal(publicMode, false, 'Modal search interactions remain loopback only');
  await go(page, '/academy/06#video-05');
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06');
  await page.locator('.global-search-toggle').click();
  await page.locator('#global-search-input').fill('EP.05-1');
  const result = page.locator('#global-search-results a[href$="#video-05-1"]');
  await result.waitFor();
  assert.equal(await result.count(), 1, 'Search exposes the real supplementary-video result');
  assert.ok((await result.innerText()).includes('EP.05-1'));
  await clickTo(page, result, '/academy/06#video-05-1');
  report.measurements.push({ engine, kind: 'same-guide-search-arrival', ...await navigationState(page) });
  await page.waitForFunction(() => location.hash === '#video-05-1' && document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06-1');
  assert.equal(await footerFor(page).getAttribute('data-continuation-mode'), 'video', 'Same-guide search updates actual continuation state');
  await nextInFooter(page, episodes[6]);
  assert.equal(await page.locator('[data-summary-video-return]').getAttribute('href'), '#video-05-1', 'Summary return follows the search-selected supplement');
  const summaryJump = page.locator('#video-05-1 [data-video-header] a[href="#lesson-summary"]');
  await clickTo(page, summaryJump, '/academy/06#lesson-summary');
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
  assert.equal(await footerFor(page).getAttribute('data-active-video'), '06-1', 'Reading mode remembers the selected supplementary video');
  const returnToSupplement = page.locator('[data-summary-video-return]');
  assert.equal(await returnToSupplement.getAttribute('href'), '#video-05-1', 'Summary jump preserves the supplementary-video return target');
  await usable(returnToSupplement, { initialViewport: true });
  await capture(page, config, 'same-guide-search-summary-return');
  await clickTo(page, returnToSupplement, '/academy/06#video-05-1');
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06-1' && document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'video');
  await retainedState(page);
}
async function touchContinuation(page, config) {
  assert.equal(config.touch, true, 'Only this focused fixture enables mobile/touch emulation');
  await go(page, '/academy/03#video-03');
  const capabilities = await page.evaluate(() => ({ maxTouchPoints: navigator.maxTouchPoints, coarse: matchMedia('(pointer: coarse)').matches, touchEvents: 'ontouchstart' in window }));
  // The macOS WebKit port reports maxTouchPoints=0 with emulated touch enabled.
  // Preserve that metadata; actual trusted touchscreen events are asserted below.
  assert.ok(capabilities.touchEvents && capabilities.coarse, 'Context exposes touch events and a coarse pointer');
  await integrated(page, episodes[2]);
  const ep03Next = navFor(page, episodes[2]).locator('a[href$="#video-04"]');
  await usable(ep03Next, { initialViewport: true });
  await capture(page, config, 'ep03-native-touch');
  await clickTo(page, ep03Next, '/academy/04#video-04', { touch: true });
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '04');
  await go(page, '/academy/06#video-05');
  await page.evaluate(() => {
    window.__videoContinuationTouches = [];
    document.addEventListener('touchstart', event => window.__videoContinuationTouches.push({ type: event.type, trusted: event.isTrusted, touches: event.touches.length }), { passive: true });
  });
  await clickTo(page, navFor(page, episodes[4]).locator('a[href$="#video-05-1"]'), '/academy/06#video-05-1', { touch: true });
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06-1');
  await nextInFooter(page, episodes[6]);
  await clickTo(page, navFor(page, episodes[5]).locator('a[href$="#video-05"]'), '/academy/06#video-05', { touch: true });
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06');
  const summaryJump = page.locator('#video-05 [data-video-header] a[href="#lesson-summary"]');
  await clickTo(page, summaryJump, '/academy/06#lesson-summary', { touch: true });
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'reading');
  const summaryReturn = page.locator('[data-summary-video-return]');
  assert.equal(await summaryReturn.getAttribute('href'), '#video-05');
  await usable(summaryReturn, { initialViewport: true });
  await capture(page, config, 'summary-native-touch-return');
  await clickTo(page, summaryReturn, '/academy/06#video-05', { touch: true });
  await page.waitForFunction(() => document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-active-video') === '06' && document.querySelector('[data-academy-lesson-footer]')?.getAttribute('data-continuation-mode') === 'video');
  const touches = await page.evaluate(() => window.__videoContinuationTouches);
  assert.ok(touches.length >= 4 && touches.every(event => event.trusted && event.touches > 0), 'Supplement/back/summary/return were genuine trusted touchscreen events');
  report.measurements.push({ engine, kind: 'trusted-touch-continuation', ...capabilities, touches, ...await navigationState(page) });
  await retainedState(page);
  return { capabilities, trustedTouchStarts: touches.length };
}
async function baselineCases() {
  await check('RED repro: valid overview entry retains player continuation', () => withPage({}, async page => {
    await go(page, '/academy/01?learning=overview#video-01');
    await page.waitForFunction(() => !!document.querySelector('[data-learning-path="overview"]'));
    await capture(page, { width: 390, locale: 'ko', theme: 'light' }, 'overview-red-baseline');
    assert.equal(await page.locator('#video-01 [data-video-navigation="01"]').count(), 1, 'Valid overview must not suppress video continuation');
  }));
  await check('RED repro: continuation immediately follows EP03 player frame', () => withPage({}, async page => {
    await go(page, '/academy/03#video-03');
    await capture(page, { width: 390, locale: 'ko', theme: 'light' }, 'ep03-red-baseline');
    const frameOrder = await page.locator('#video-03 [data-video-frame]').evaluate(frame => ({ following: frame.nextElementSibling?.getAttribute('data-video-navigation'), followingActions: frame.nextElementSibling?.hasAttribute('data-video-actions') }));
    assert.equal(frameOrder.following, '03', `Continuation must immediately follow frame before actions: ${JSON.stringify(frameOrder)}`);
  }));
}
async function writeReport() {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  const failures = report.results.filter(result => result.status === 'FAIL');
  const lines = ['# Video continuation browser acceptance', '', `Base: ${base}. Mode: ${guardOnly ? 'network-free guard self-check' : baseline ? 'intentional red baseline' : publicMode ? 'public navigation-only' : 'local acceptance'}. Browser selection: ${requestedBrowser}.`, '', `Passed: ${report.results.length - failures.length}; failed: ${failures.length}. Filter: ${report.casePattern || 'none'}. Publisher-supplied SHA: ${report.publicationSha || 'not supplied'}.`, '', ...report.limits.map(limit => `- ${limit}`), '', '| Engine | Check | Result |', '| --- | --- | --- |', ...report.results.map(result => `| ${result.engine} | ${result.name.replaceAll('|', '\\|')} | ${result.status}${result.status === 'FAIL' ? `: ${result.message.split('\n')[0].replaceAll('|', '\\|')}` : ''} |`), '', `Runtime/HTTP errors: ${report.errors.length}. Blocked mutation attempts: ${report.unsafeAttempts.length}. Blocked API attempts: ${report.apiAttempts.length}. HEAD is read-only and is never classified as a mutation.`, '', '[Detailed results](results.json)', ''];
  await fs.writeFile(path.join(output, 'report.md'), lines.join('\n'));
}
try {
  engine = 'policy';
  await check('request guard: pathname API classification and read-only methods', assertRequestGuard);
  if (!guardOnly && !process.exitCode) {
    for (const selected of engines) {
      engine = selected;
      process.env.TEST_BROWSER_ENGINE = selected;
      try { browser = await launchBrowser(); }
      catch (error) {
        report.results.push({ engine, name: 'browser launch', status: 'FAIL', message: error.stack });
        process.exitCode = 1; console.error(`FAIL ${engine}: browser launch: ${error.message}`); continue;
      }
      try {
        if (baseline) await baselineCases();
        else {
          const configs = [...locales.map(locale => ({ locale, width: 320, theme: 'light' })), ...[390, 1440].flatMap(width => ['light', 'dark'].map(theme => ({ locale: 'ko', width, theme }))), { locale: 'ko', width: 320, theme: 'light', noJS: true }];
          for (const config of configs) await check(`layout ${config.locale} ${config.width} ${config.theme}${config.noJS ? ' no-JS' : ''}: player, next, summary return, supplement`, () => withPage(config, (page, actual) => layoutCase(page, actual)));
          await check('nine-step native player continuation chain', () => withPage({}, nativeChain));
          await check('footer episode order and same-page native history', () => withPage({}, footerAndHistory));
          await check('all overview players retain navigation; reading topics stay usable', () => withPage({}, overviewAndTopics));
          for (const locale of locales) await check(`terminal ${locale}: EP08 last, whole list, summary and guide08`, () => withPage({ locale, width: 320 }, terminal));
          for (const locale of locales) {
            await check(`keyboard list return ${locale}: reading row`, () => withPage({ locale, width: 1440 }, (page, config) => keyboardListReturn(page, config, 'reading')));
            await check(`keyboard list return ${locale}: filtered video row`, () => withPage({ locale }, (page, config) => keyboardListReturn(page, config, 'video')));
            await check(`summary embed deferral ${locale}: direct`, () => withPage({ locale }, (page, config) => deferredSummaryPlayers(page, config, 'direct')));
          }
          await check('summary embed deferral ko: SPA and history', () => withPage({}, (page, config) => deferredSummaryPlayers(page, config, 'spa')));
          await check('approved portrait bytes and fit', () => withPage({}, (page, config, context) => portrait(page, context, config.locale)));
          if (!publicMode) {
            await check('filtered Academy list return survives video continuation', () => withPage({}, filteredReturn));
            await check('small reading, saved-guide, learning-count and search regression', () => withPage({}, localRegression));
            await check('same-guide modal search fragment updates footer and summary return', () => withPage({}, sameGuideSearchFragment));
            await check('touch: KO390 native continuation, supplement, summary return', () => withPage({ touch: true }, touchContinuation));
          } else await check('public GET search and fresh read/save state', () => withPage({}, async page => {
            await go(page, '/search?q=EP.07');
            assert.equal(await page.locator('main .search-page-result[href$="#video-07"]').count(), 1);
            await retainedState(page);
          }));
        }
      } finally { await browser.close(); browser = null; }
    }
    engine = 'all';
    await check('safety: no mutation/API attempts; no runtime or first-party HTTP errors', async () => {
      assert.deepEqual(report.unsafeAttempts, []);
      assert.deepEqual(report.apiAttempts, []);
      assert.deepEqual(report.errors, []);
      for (const approved of provenance.outputs) assert.equal(sha256(await fs.readFile(approved.file)), approved.sha256, 'Local approved portrait bytes remain unchanged');
    });
  }
} finally {
  if (browser) await browser.close();
  await writeReport();
}
