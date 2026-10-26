import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';

// This verifier never builds, serves or deploys the site. Active interactions
// are loopback-only; PUBLIC=1 is fresh-context, read-only public navigation.
// Use distinct OUTPUT_DIRs for baseline, local, focused and public evidence.
const publicMode = process.env.PUBLIC === '1';
const baseline = process.env.MODE === 'baseline';
const guardOnly = process.argv.includes('--guard-only');
const casePattern = process.env.CASE_PATTERN ? new RegExp(process.env.CASE_PATTERN, 'i') : null;
const base = (process.env.BASE_URL || (publicMode ? 'https://osey.app' : 'http://127.0.0.1:7603')).replace(/\/$/, '');
const origin = new URL(base).origin;
if (publicMode) assert.equal(base, 'https://osey.app'); else assertLocalThemeFixture(base);
assert.ok(!baseline || !publicMode, 'Baseline must use loopback');
const selection = process.env.BROWSER || 'all';
assert.ok(['all', 'chromium', 'webkit'].includes(selection));
const engines = selection === 'all' ? ['chromium', 'webkit'] : [selection];
const kind = guardOnly ? 'guard' : baseline ? 'baseline' : publicMode ? 'public' : casePattern ? 'focused' : 'local';
const output = path.resolve(process.env.OUTPUT_DIR || `test-results/vietnamese-locale/${kind}`);
const dict = baseline || guardOnly ? {} : JSON.parse(await fs.readFile('src/i18n/messages/vi.json', 'utf8'));
const t = key => dict[key] || key;
const previousLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const allLocales = [...previousLocales, 'vi'];
const videos = getPublishedVideos(lessons);
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const recentKey = 'odyssey-osey-academy-recent-video-v1';
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const report = { base, publicMode, baseline, guardOnly, selection, publicationSha: process.env.PUBLICATION_SHA || null, measuredAt: new Date().toISOString(), results: [], errors: [], apiAttempts: [], unsafeAttempts: [], blocked: [], screenshots: [], measurements: [], portraits: [], limits: [
  'Only same-origin GET/HEAD outside API/telemetry is allowed. External media and mutations are blocked; actual media playback and physical-device usability are not claimed.',
  publicMode ? 'Fresh public contexts: no injected device state, input/forms, read/save or storage mutations. Native video navigation may naturally record a recent-video key.' : 'Active Vietnamese search, filters, drafts, read/save and trusted touch affect loopback fixtures only, with DNT/GPC.',
  'Requested color scheme is separate from actual resolved theme. No-JS skips RAF and reports its real fallback colors.',
] };
await fs.mkdir(output, { recursive: true });
let engine = 'policy', browser, activePage, activeConfig, currentCase;

function classify(url, method, resourceType) {
  const isApi = /\/api(?:\/|$)/i.test(url.pathname);
  const telemetry = /cloudflareinsights|google-analytics|googletagmanager|telemetry/i.test(url.hostname + url.pathname) || /^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname);
  const reason = !['GET', 'HEAD'].includes(method) ? 'mutation-method' : isApi || telemetry ? 'API-or-telemetry' : url.origin !== origin || resourceType === 'media' ? 'off-origin-or-media' : null;
  return { isApi, reason };
}
function guard() {
  for (const method of ['GET', 'HEAD']) {
    for (const route of ['/api', '/api?probe=1', '/api/presence']) assert.deepEqual(classify(new URL(route, base), method, 'fetch'), { isApi: true, reason: 'API-or-telemetry' });
    for (const route of ['/vi', '/vi/academy', '/vi/analytics', '/apiary', '/vi/search?q=/api']) assert.deepEqual(classify(new URL(route, base), method, 'document'), { isApi: false, reason: null });
  }
  assert.equal(classify(new URL('/vi', base), 'POST', 'fetch').reason, 'mutation-method');
  assert.equal(classify(new URL('https://www.youtube.com/embed/test'), 'GET', 'document').reason, 'off-origin-or-media');
  return { networkRequests: 0, APIClassification: 'URL.pathname', readOnlyMethods: ['GET', 'HEAD'] };
}
async function check(name, run) {
  if (casePattern && !casePattern.test(name) && !name.startsWith('safety:') && !name.startsWith('request guard:')) return;
  currentCase = name; const started = Date.now();
  try { const detail = await run(); report.results.push({ engine, name, status: 'PASS', milliseconds: Date.now() - started, detail }); console.log(`PASS ${engine}: ${name}`); }
  catch (error) { report.results.push({ engine, name, status: 'FAIL', milliseconds: Date.now() - started, message: error.stack }); process.exitCode = 1; console.error(`FAIL ${engine}: ${name}: ${error.message}`); }
}
async function themeState(page) {
  return page.evaluate(() => ({ dataTheme: document.documentElement.dataset.theme || null, colorScheme: getComputedStyle(document.documentElement).colorScheme, background: getComputedStyle(document.body).backgroundColor, systemDark: matchMedia('(prefers-color-scheme: dark)').matches }));
}
async function capture(page, config, label) {
  const actual = await themeState(page);
  const file = path.join(output, `${engine}-${config.width}-${config.theme}-actual-${actual.dataTheme || 'unset'}${config.noJS ? '-no-js' : ''}-${label.replace(/[^a-z0-9-]/gi, '-').slice(0, 95)}.png`);
  await page.screenshot({ path: file, animations: 'disabled' }); report.screenshots.push(file);
  report.measurements.push({ engine, kind: 'screenshot-theme', file, ...actual });
}
async function fixture(config) {
  const actual = { width: 390, theme: 'light', ...config };
  const context = await browser.newContext({ viewport: { width: actual.width, height: actual.height || (actual.width >= 1000 ? 900 : 844) }, colorScheme: actual.theme, reducedMotion: 'reduce', javaScriptEnabled: !actual.noJS, serviceWorkers: 'block', acceptDownloads: false,
    ...(actual.touch ? { isMobile: true, hasTouch: true } : {}),
    ...(publicMode ? {} : { storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: 'odyssey-concept-theme', value: actual.theme }] }] } }),
  });
  context.setDefaultTimeout(8000); await protectThemeFixture(context);
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const { isApi, reason } = classify(url, method, request.resourceType());
    const item = { engine, url: url.href, method, resourceType: request.resourceType() };
    if (isApi) report.apiAttempts.push(item);
    if (!['GET', 'HEAD'].includes(method)) report.unsafeAttempts.push(item);
    if (!reason) return route.continue();
    report.blocked.push({ ...item, reason });
    if (!publicMode && method === 'GET' && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname)) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><title>Inert video transport</title><body></body></html>' });
    return route.abort('blockedbyclient');
  });
  if (!publicMode) await context.addInitScript(() => {
    window.addEventListener('click', event => { if (event.target.closest?.('a[href^="mailto:"]')) event.preventDefault(); });
  });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push({ engine, url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ engine, url: response.url(), status: response.status() }); });
  return { page, context, config: actual };
}
async function withPage(config, run) {
  const state = await fixture(config); activePage = state.page; activeConfig = state.config; let failure;
  try { return await run(state.page, state.config, state.context); }
  catch (error) { failure = error; try { await capture(state.page, state.config, `FAIL-${currentCase}`); } catch {} throw error; }
  finally {
    let cleanupFailure;
    try { await waitForDocumentRequests(state.page); }
    catch (error) { if (failure) failure.stack += `\nRequest cleanup: ${error.stack}`; else cleanupFailure = error; }
    try { await state.context.close(); }
    catch (error) {
      if (failure) failure.stack += `\nContext cleanup: ${error.stack}`;
      else if (cleanupFailure) cleanupFailure.stack += `\nContext cleanup: ${error.stack}`;
      else cleanupFailure = error;
    } finally { activePage = null; activeConfig = null; }
    if (!failure && cleanupFailure) throw cleanupFailure;
  }
}
async function settle(page, noJS = activeConfig?.noJS) {
  if (noJS) return;
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
}
async function go(page, route) {
  const target = new URL(route, base), before = new URL(page.url());
  const response = await navigateDocument(page, target.href, { waitUntil: 'domcontentloaded' });
  if (response) await assertDocumentResponse(response, route);
  else assert.equal(before.pathname + before.search, target.pathname + target.search, 'A response-less navigation only changes the existing document fragment');
  await page.waitForURL(url => url.pathname === target.pathname && url.search === target.search && url.hash === target.hash, { waitUntil: 'commit' });
  await settle(page);
}
async function fit(page, label) {
  const info = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  assert.ok(info.scrollWidth <= info.width + 1, `${label} no page overflow: ${JSON.stringify(info)}`);
  report.measurements.push({ engine, kind: 'layout', label, ...info });
}
async function usable(link) {
  await link.scrollIntoViewIfNeeded();
  const r = await link.evaluate(element => { const box = element.getBoundingClientRect(), hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2); return { x: box.x, right: box.right, width: box.width, height: box.height, viewport: innerWidth, hit: !!hit && (hit === element || element.contains(hit)) }; });
  assert.ok(r.width >= 44 && r.height >= 44 && r.x >= -1 && r.right <= r.viewport + 1 && r.hit, `Native target remains usable: ${JSON.stringify(r)}`);
}
async function localized(page) {
  assert.equal(await page.locator('html').getAttribute('lang'), 'vi');
  const text = await page.locator('main').innerText();
  assert.doesNotMatch(text, /[가-힣]/, 'Vietnamese main content has no untranslated Korean');
  assert.ok(/[ăâđêôơưàáảãạằắầấềếờớừứịộự]/i.test(text), 'Vietnamese prose with real diacritics is present');
  assert.ok((await page.locator('main h1').first().innerText()).trim());
}
async function metadata(page, route) {
  const canonical = `https://osey.app${route}`;
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), canonical);
  assert.equal(await page.locator('link[rel="alternate"][hreflang]').count(), 8, 'Seven editions plus x-default');
  assert.equal(await page.locator('link[rel="alternate"][hreflang="vi"]').getAttribute('href'), canonical);
  assert.equal(await page.locator('meta[property="og:locale"]').getAttribute('content'), 'vi_VN');
}
async function routeLayout(page, config) {
  const routes = ['/vi', '/vi/start', '/vi/about', '/vi/nodes', '/vi/staking', '/vi/academy', '/vi/guides', '/vi/support', '/vi/analytics'];
  for (const route of routes) {
    await go(page, route); await localized(page); await fit(page, `${config.width}/${config.theme} ${route}`);
    if (route === '/vi' && config.width <= 360) {
      const title = await page.locator('#home-title').evaluate(h => {
        const prefix = [...h.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.includes('Một'));
        const range = document.createRange(); range.selectNodeContents(prefix);
        return { prefixY: range.getBoundingClientRect().y, emphasisY: h.lastElementChild.getBoundingClientRect().y, font: parseFloat(getComputedStyle(h).fontSize) };
      });
      assert.ok(Math.abs(title.prefixY - title.emphasisY) <= title.font / 4, `The short Vietnamese article stays with its phrase at320px: ${JSON.stringify(title)}`);
      report.measurements.push({ engine, kind: 'compact-Vietnamese-title', ...title });
    }
    if (!config.noJS && !publicMode) assert.equal((await themeState(page)).dataTheme, config.theme);
    if (['/vi', '/vi/about', '/vi/start'].includes(route)) await metadata(page, route);
    if (['/vi', '/vi/academy', '/vi/guides', '/vi/support'].includes(route)) await capture(page, config, route.slice(4) || 'home');
    if (route === '/vi/academy') {
      const first = page.locator('[data-first-video-shortcut] a'); await usable(first);
      assert.equal(new URL(await first.getAttribute('href'), base).pathname, '/vi/academy/01');
      assert.equal(new URL(await first.getAttribute('href'), base).hash, '#video-01');
      assert.equal(await first.locator('[data-video-duration-seconds="101"]').count(), 1);
      assert.equal(await page.locator('[data-published-videos] li[data-video-key]').count(), 8);
      assert.equal(await page.locator('[data-media-language="ko"]').count() > 0, true, 'Actual Korean video language remains labeled');
      assert.equal(await page.locator('.lesson-list article[data-lesson-id]').count(), 8);
    }
  }
}
async function allLearningEntries(page, config) {
  for (const lesson of lessons) { await go(page, `/vi/academy/${lesson.id}#lesson-summary`); await localized(page); await fit(page, `reading ${lesson.id}`); }
  for (const video of videos) {
    await go(page, `/vi/academy/${video.lessonId}#video-${video.episodeLabel}`);
    const frame = page.locator(`#video-${video.episodeLabel} iframe`); assert.equal(await frame.count(), 1);
    assert.doesNotMatch(await frame.getAttribute('allow') || '', /(?:^|;)\s*autoplay(?:;|$)/);
    const nav = page.locator(`#video-${video.episodeLabel} [data-video-navigation="${video.key}"]`); assert.equal(await nav.count(), 1);
    const next = videos[videos.indexOf(video) + 1];
    if (next) assert.equal(await nav.locator(`a[href$="#video-${next.episodeLabel}"]`).count(), 1);
    await fit(page, `video ${video.episodeLabel}`);
  }
  await capture(page, config, 'last-video');
}
async function nativeVideoChain(page, config) {
  await go(page, '/vi/academy');
  const first = page.locator('[data-first-video-shortcut] a'); await usable(first); await first.click();
  for (const [index, video] of videos.entries()) {
    await page.waitForURL(url => url.pathname === `/vi/academy/${video.lessonId}` && url.hash === `#video-${video.episodeLabel}`, { waitUntil: 'commit' });
    const frame = page.locator(`#video-${video.episodeLabel} iframe`); await frame.waitFor({ state: 'attached' });
    const nav = page.locator(`#video-${video.episodeLabel} [data-video-navigation="${video.key}"]`); await nav.waitFor(); await settle(page);
    if (!publicMode) await page.waitForFunction(({ key, recentKey }) => localStorage.getItem(recentKey) === key, { key: video.key, recentKey });
    const next = videos[index + 1];
    if (next) { const link = nav.locator(`a[href$="#video-${next.episodeLabel}"]`); await usable(link); await link.click(); }
    else { assert.equal(await nav.locator('a[href*="/vi/academy#academy-published-videos-title"]').count(), 1); await capture(page, config, 'native-last-video'); }
  }
  return { firstNativeClick: true, nativeEpisodeOrder: videos.map(video => video.episodeLabel), supplementDistinct: true };
}
async function searchCases(page) {
  for (const query of ['node là gì', 'node la gi', 'staking', 'EP.05-1', 'điều kiện', 'dieu kien']) {
    await go(page, `/vi/search?q=${encodeURIComponent(query)}`);
    const links = page.locator('main .search-page-result'); await links.first().waitFor();
    const hrefs = await links.evaluateAll(nodes => nodes.map(n => n.getAttribute('href')));
    assert.ok(hrefs.length && hrefs.every(href => href.startsWith('/vi/')), 'Vietnamese results stay in their edition');
    if (query === 'EP.05-1') assert.ok(hrefs.some(href => href.endsWith('#video-05-1')));
    await localized(page); await fit(page, query);
  }
  if (publicMode) return;
  await go(page, '/vi/guides'); await page.locator('#guide-search').fill('node');
  await page.waitForFunction(() => document.querySelectorAll('.library-guide').length > 0);
  assert.ok((await page.locator('.library-guide').count()) < 19, 'Vietnamese library search narrows results');
  await fit(page, 'filtered guides');
}
async function learningState(page, config) {
  await go(page, '/vi/academy/03#lesson-summary');
  const read = page.getByRole('button', { name: t('읽음으로 표시'), exact: true }); await read.click();
  assert.equal(await page.getByRole('button', { name: t('읽음 표시 취소'), exact: true }).getAttribute('aria-pressed'), 'true');
  await go(page, '/vi/guides/node-basics'); await page.locator('[data-guide-bookmark="node-basics"]').first().click();
  const state = await page.evaluate(({ readingKey, savedKey }) => ({ read: localStorage.getItem(readingKey), saved: localStorage.getItem(savedKey) }), { readingKey, savedKey });
  assert.deepEqual(JSON.parse(state.read), ['03']); assert.deepEqual(JSON.parse(state.saved), ['node-basics']);
  await go(page, '/vi/academy/06#video-05-1'); await page.waitForFunction(key => localStorage.getItem(key) === '06-1', recentKey);
  await go(page, '/vi/academy');
  const recent = page.locator('[data-recent-video-shortcut="06-1"] a'); await usable(recent);
  assert.equal(new URL(await recent.getAttribute('href'), base).hash, '#video-05-1');
  assert.ok((await recent.innerText()).includes(t('최근 연 영상 다시 열기')));
  await capture(page, config, 'recent-video');
  await go(page, '/academy/03#lesson-summary'); assert.equal(await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).getAttribute('aria-pressed'), 'true');
  const after = await page.evaluate(({ readingKey, savedKey }) => ({ read: localStorage.getItem(readingKey), saved: localStorage.getItem(savedKey) }), { readingKey, savedKey }); assert.deepEqual(after, state);
}
async function languagePicker(page, config) {
  const touches = []; await page.exposeFunction('__recordVietnameseTouch', event => touches.push(event));
  await page.addInitScript(() => document.addEventListener('touchstart', event => window.__recordVietnameseTouch({ trusted: event.isTrusted, touches: event.touches.length }), { passive: true }));
  await go(page, '/guides?q=node&topic=nodes&sort=title');
  const summary = page.locator('[data-language-switcher] > summary'); const before = await summary.boundingBox();
  if (config.touch) await summary.tap(); else await summary.click();
  const options = config.width < 761 ? page.locator('[data-language-dialog][open] a[hreflang]') : page.locator('[data-language-switcher][open] a[hreflang]');
  assert.equal(await options.count(), 7);
  const vi = options.filter({ hasText: 'Tiếng Việt' }); assert.equal(await vi.getAttribute('hreflang'), 'vi'); await usable(vi);
  const opened = await summary.boundingBox(); assert.ok(Math.abs(before.x - opened.x) <= 1, 'Opening selector never shifts header tools');
  if (config.touch) await vi.tap(); else await vi.click();
  await page.waitForURL(url => url.pathname === '/vi/guides' && url.searchParams.get('q') === 'node' && url.searchParams.get('topic') === 'nodes' && url.searchParams.get('sort') === 'title');
  await settle(page); await localized(page); await fit(page, 'language selection');
  assert.equal(await page.locator('header [data-language-switcher] > summary').innerText(), 'VI');
  if (config.touch) { assert.ok(touches.length >= 2 && touches.every(item => item.trusted), 'Actual trusted touch selects seventh language'); report.measurements.push({ engine, kind: 'trusted-touch', touches, maxTouchPoints: await page.evaluate(() => navigator.maxTouchPoints) }); }
  await capture(page, config, 'language-selected');
}
async function inquiry(page, config) {
  await go(page, '/vi/support#inquiry'); await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  const mail = page.locator('.inquiry-template a[href^="mailto:"]').first(); await mail.click();
  await page.locator('#inquiry-body-error').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#inquiry-body-error').innerText(), t('문의 본문을 입력하세요.'));
  await page.locator('#inquiry-subject-details > summary').click();
  const subject = 'Hỏi về điều kiện tham gia & ODS', body = 'Tôi cần xác nhận điều kiện node trước khi tham gia.\nCảm ơn OSEY!';
  await page.locator('#inquiry-subject').fill(subject); await page.locator('#inquiry-template').fill(body);
  assert.ok((await page.locator('[data-inquiry-count="body"]').innerText()).includes(String(body.length)));
  assert.match(await page.locator('[data-inquiry-count="body"]').innerText(), /ký tự/);
  const url = new URL(await mail.getAttribute('href')); assert.equal(url.pathname, '0sey7ya@gmail.com');
  assert.equal(url.searchParams.get('subject'), subject); assert.ok(url.searchParams.get('body').includes(body.replaceAll('\n', '\r\n')));
  assert.doesNotMatch(url.searchParams.get('body'), /[가-힣]/); await fit(page, 'inquiry draft'); await capture(page, config, 'inquiry-draft');
}
async function portrait(page, config, context) {
  await go(page, '/vi/academy'); const img = page.locator('.academy-brand-visual img'); await img.evaluate(element => element.decode());
  const src = await img.evaluate(element => element.currentSrc), url = new URL(src), expected = provenance.outputs.find(item => url.pathname === item.file.replace(/^public/, ''));
  assert.equal(url.origin, origin); assert.ok(expected);
  const response = await context.request.get(src, { headers: { DNT: '1', 'Sec-GPC': '1' }, maxRedirects: 0 }); assert.equal(response.status(), 200);
  const hash = sha256(await response.body()); assert.equal(hash, expected.sha256); assert.equal(await img.evaluate(element => getComputedStyle(element).objectFit), 'contain'); report.portraits.push({ engine, src, sha256: hash });
}
async function acceptance() {
  const configs = [{ width: 320 }, { width: 390 }, { width: 1440 }, { width: 390, theme: 'dark' }, { width: 1440, theme: 'dark' }, { width: 320, noJS: true }];
  for (const config of configs) await check(`Vietnamese routes ${config.width}/${config.theme || 'light'}${config.noJS ? '/no-JS' : ''}`, () => withPage(config, routeLayout));
  await check('Vietnamese eight reading guides and eight published video entries', () => withPage({}, allLearningEntries));
  await check('Vietnamese native first-next-supplement video continuation chain', () => withPage({}, nativeVideoChain));
  await check('approved original portrait bytes and fit', () => withPage({}, portrait));
  if (publicMode) await check('Vietnamese public GET search with accents and episode', () => withPage({}, searchCases));
  if (!publicMode) {
    await check('Vietnamese accented and plain question search plus library filter', () => withPage({}, searchCases));
    await check('Vietnamese read/save/recent supplement keeps canonical device IDs', () => withPage({}, learningState));
    await check('Vietnamese native desktop language selection keeps query context', () => withPage({ width: 1440 }, languagePicker));
    await check('Vietnamese trusted mobile touch reaches seventh language without shift', () => withPage({ width: 320, height: 640, touch: true }, languagePicker));
    await check('Vietnamese inquiry validation and unsent manual mail draft', () => withPage({}, inquiry));
  }
  for (const locale of previousLocales) await check(`existing ${locale} edition retains native seventh-language option`, () => withPage({ width: 1440, noJS: true }, async page => {
    await go(page, locale === 'ko' ? '/' : `/${locale}`); assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert.equal(await page.locator('[data-language-switcher] a[hreflang="vi"]').count(), 1); await fit(page, locale);
  }));
}
async function writeReport() {
  const jsonName = guardOnly ? 'guard-results.json' : 'results.json', mdName = guardOnly ? 'guard-report.md' : 'report.md';
  await fs.writeFile(path.join(output, jsonName), JSON.stringify(report, null, 2) + '\n');
  await fs.writeFile(path.join(output, mdName), ['# Vietnamese locale browser verification', '', `Base: ${base}. Public: ${publicMode}. Baseline: ${baseline}. Filter: ${process.env.CASE_PATTERN || 'none'}.`, `Passed ${report.results.filter(x => x.status === 'PASS').length}/${report.results.length}. Publisher SHA: ${report.publicationSha || 'not supplied'}.`, '', ...report.limits.map(limit => `- ${limit}`), '', '| Engine | Case | Result |', '| --- | --- | --- |', ...report.results.map(x => `| ${x.engine} | ${x.name.replaceAll('|', '\\|')} | ${x.status} |`), '', `Runtime/HTTP errors: ${report.errors.length}; API attempts: ${report.apiAttempts.length}; mutations: ${report.unsafeAttempts.length}.`, `[Detailed receipt](${jsonName})`, ''].join('\n'));
}
try {
  await check('request guard: API pathname, methods and external media', guard);
  if (!guardOnly) for (const selected of engines) {
    engine = selected; process.env.TEST_BROWSER_ENGINE = selected;
    try {
      browser = await launchBrowser();
      if (baseline) {
        await check('RED native seventh Vietnamese language option exists', () => withPage({ noJS: true }, async page => { await go(page, '/'); assert.equal(await page.locator('[data-language-switcher] a[hreflang="vi"]').count(), 1); }));
      } else await acceptance();
    } catch (error) { report.results.push({ engine, name: 'browser execution', status: 'FAIL', message: error.stack }); process.exitCode = 1; }
    finally {
      try { if (browser) await browser.close(); }
      catch (error) { report.errors.push({ engine, kind: 'browser-cleanup', message: error.stack }); process.exitCode = 1; }
      finally { browser = null; }
    }
  }
  if (!guardOnly) { engine = 'all'; await check('safety: no API/mutation/runtime/HTTP errors', () => { assert.deepEqual(report.apiAttempts, []); assert.deepEqual(report.unsafeAttempts, []); assert.deepEqual(report.errors, []); }); }
} finally {
  try { if (browser) await browser.close(); }
  catch (error) { report.errors.push({ engine, kind: 'final-browser-cleanup', message: error.stack }); process.exitCode = 1; }
  finally { await writeReport(); }
}
