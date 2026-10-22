import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Focused Academy video acceptance checks. Use TEST_BASELINE=1 before building
// changes to retain the old geometry and an intentionally failing new contract.
// YouTube transport is isolated; this suite does not claim playback coverage.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const baseline = process.env.TEST_BASELINE === '1';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/academy-mobile-video/${baseline ? 'before' : local ? 'local' : 'public'}-${engine}`);
const widths = (process.env.TEST_WIDTHS || (baseline ? '390,1440' : '320,390,430,1440')).split(',').map(Number);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const expectedState = { [readingKey]: local ? '["02"]' : null, [savedKey]: local ? '["node-basics"]' : null };
const catalog = [
  { key: '01', guide: '01', episode: '01', id: 'lgdE_U85d4I', title: '오디세이, 어떤 프로젝트인가요? | EP.01' },
  { key: '05', guide: '05', episode: '02', id: 'ZnJChR1Oc10', title: '노드, 도대체 뭘 사는 걸까요? | EP.02' },
  { key: '03', guide: '03', episode: '03', id: 'mBJbeowHO_I', title: 'ODS는 어떻게 만들어지고 배분될까? | EP.03' },
  { key: '04', guide: '04', episode: '04', id: '6fuUSlkWnpc', title: 'ODS 스테이킹, 어떻게 작동할까요? | EP.04' },
  { key: '06', guide: '06', episode: '05', id: 'lq0XpqfWpg4', title: '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05' },
  { key: '06-1', guide: '06', episode: '05-1', id: 'DM4ZV21jXyM', title: 'VIP 등급은 어떻게 달성할까요? | EP.05-1' },
];
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, text) => locale === 'ko' ? text : dictionaries[locale]?.[text] || text;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const playerHref = video => `/academy/${video.guide}#video-${video.episode}`;
const sourceHref = video => `/academy/${video.guide}${video.key.includes('-') ? '#video-' + video.episode : ''}`;
const results = [], errors = [], measurements = [], screenshots = [], privacyRequests = [], headers = [], blockedMedia = [], settleFailures = [];
let browser;
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(filter => name.includes(filter)) && !/^(privacy:|transport:)/u.test(name)) return;
  try { const detail = await run(); results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

async function fixture(width, { theme = 'light', noJs = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', colorScheme: theme,
    javaScriptEnabled: !noJs, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    ...(local ? { storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(expectedState).map(([name, value]) => ({ name, value })) }] } } : {}),
  });
  context.setDefaultTimeout(6000);
  await context.addInitScript(({ origin, theme }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme);
    window.addEventListener('click', event => { if (event.target.closest?.('a[href^="mailto:"]')) event.preventDefault(); });
  }, { origin, theme });
  // Register before opening the first app document. Even an accidental telemetry
  // request is blocked and fails the privacy assertion rather than reaching it.
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin && /\/api\/(?:usage|presence)(?:\/|$)/u.test(url.pathname)) { privacyRequests.push({ url: url.href, method: request.method() }); await route.abort(); }
    else if (url.origin !== origin) {
      blockedMedia.push(url.href);
      if (/(^|\.)(?:youtube(?:-nocookie)?\.com|googlevideo\.com|ytimg\.com)$/u.test(url.hostname) && request.isNavigationRequest())
        await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube transport isolated for QA</title><body style="margin:0;background:#151515;color:#aaa;font:12px system-ui;display:grid;place-items:center;height:100vh">YouTube transport isolated for QA</body></html>' });
      else await route.abort();
    } else if (/\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname)) await route.abort();
    else await route.continue();
  });
  const page = await context.newPage(), requests = [];
  page.on('request', request => { if (new URL(request.url()).origin === origin) { const item = { request, noJs }; headers.push(item); requests.push(item); } });
  page.on('pageerror', error => errors.push({ kind: 'pageerror', url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ kind: 'response', url: response.url(), status: response.status() }); });
  return { context, page, noJs, requests };
}

async function close(fixture) {
  try {
    await waitForDocumentRequests(fixture.page);
    for (const item of fixture.requests) {
      const { request, noJs } = item;
      item.ignored = noJs && request.resourceType() === 'script' && request.failure()?.errorText === 'csp' && !(await request.response());
      if (!item.ignored) item.httpHeaders = await request.allHeaders();
    }
  }
  catch (error) { settleFailures.push({ url: fixture.page.url(), message: error.message }); throw error; }
  finally { await fixture.context.close(); }
}
async function go(page, locale, route) {
  const url = base + routeFor(locale, route);
  let response = await navigateDocument(page, url, { waitUntil: 'networkidle' });
  // A same-document hash goto returns null. Reload that exact target so this
  // helper still verifies an actual fresh static document response.
  if (!response) response = await page.reload({ waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.locator('main').waitFor();
  await fit(page);
  await uniqueIds(page);
}
async function fit(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal page overflow'); }
async function uniqueIds(page) {
  assert.deepEqual(await page.locator('[id]').evaluateAll(elements => { const seen = new Set(); return elements.map(e => e.id).filter(id => seen.has(id) || !seen.add(id)); }), [], 'Every ID, including both player language labels, is unique');
}
async function stored(page) { assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]), expectedState, 'Reading and saved state stay unchanged; public records remain absent'); }
async function target44(locator, label) { const r = await locator.boundingBox(); assert.ok(r && r.width >= 44 && r.height >= 44, `${label} has a 44px minimum target: ${JSON.stringify(r)}`); }
async function capture(locator, name) { const file = path.join(output, `${name}.png`); await locator.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file); }
const player = (page, video) => page.locator(`iframe[src="https://www.youtube-nocookie.com/embed/${video.id}"]`).locator('xpath=ancestor::section[1]');

async function geometry(page, locale, width, theme = 'light') {
  await go(page, locale, '/academy/06');
  const rows = [];
  for (const video of catalog.slice(4)) {
    const section = player(page, video);
    const value = await section.evaluate(section => {
      const rect = element => { const r = element?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; };
      const iframe = section.querySelector('iframe'), watch = section.querySelector('a[href^="https://www.youtube.com/watch"]'), inquiry = section.querySelector('[data-video-inquiry]');
      const title = section.querySelector('[data-video-title]') || section.querySelector('p');
      const language = section.querySelector('[data-media-language]');
      const summary = section.querySelector('a[href="#lesson-summary"]');
      const helper = section.querySelector('[data-video-actions] > span') || watch?.parentElement.querySelector(':scope > span');
      const header = section.querySelector('[data-video-header]'), actions = section.querySelector('[data-video-actions]');
      return { outer: rect(section), header: rect(header), actions: rect(actions), metadataOverflow: [header, actions].filter(Boolean).some(e => e.scrollWidth > e.clientWidth + 1), frame: rect(iframe), title: rect(title), titleText: title?.textContent, language: rect(language), summary: rect(summary), watch: rect(watch), inquiry: rect(inquiry), helper: rect(helper), anchorId: section.id || section.closest('[data-supplementary-video]')?.id || null, parentWidth: section.parentElement.getBoundingClientRect().width };
    });
    rows.push({ key: video.key, ...value });
  }
  const nav = page.locator('[data-video-navigation="06"]');
  const navigation = await nav.locator('a').evaluateAll(elements => elements.map(element => {
    const r = element.getBoundingClientRect();
    const visibleTitle = [...element.querySelectorAll('strong > span')].filter(span => { const r = span.getBoundingClientRect(); return r.width > 1 && r.height > 1; }).map(span => span.textContent).join(' ') || element.querySelector('strong')?.innerText;
    const accessibleCopy = element.cloneNode(true); accessibleCopy.querySelectorAll('[aria-hidden="true"]').forEach(e => e.remove());
    const fullTitle = element.querySelector('strong > span:not([aria-hidden="true"])'), fullStyle = fullTitle && getComputedStyle(fullTitle);
    return { text: element.innerText, visibleTitle, accessible: element.getAttribute('aria-label') || accessibleCopy.textContent, fullTitleExposed: !fullTitle || fullStyle.display !== 'none' && fullStyle.visibility !== 'hidden', x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  measurements.push({ locale, width, theme, stage: baseline ? 'before' : 'after', players: rows, navigation });
  if (locale === 'ko' && (width === 390 || width === 1440) || theme === 'dark') {
    await capture(page.locator('.lesson-page'), `${locale}-${width}-${theme}-guide06-page`);
    await capture(player(page, catalog[4]), `${locale}-${width}-${theme}-guide06-player`);
    await capture(nav, `${locale}-${width}-${theme}-guide06-navigation`);
  }
  return { rows, navigation };
}

function assertGeometry({ rows, navigation }, width, locale) {
  for (const r of rows) {
    assert.ok(Math.abs(r.frame.width / r.frame.height - 9 / 16) < .015, `${r.key}: original portrait 9:16 frame is preserved`);
    assert.ok(r.frame.height <= (width <= 760 ? 540 : 560) + 2, `${r.key}: only the frame has its viewport height cap`);
    assert.ok(r.outer.width >= Math.min(r.parentWidth, 800) - 2, `${r.key}: surrounding title and actions use full content width (${r.outer.width}px)`);
    assert.ok((r.header || r.title).width >= r.outer.width - 2, `${r.key}: title metadata is not constrained to the portrait frame`);
    assert.ok((r.actions || r.outer).width >= r.outer.width - 2, `${r.key}: paired action container uses full content width`);
    assert.equal(r.metadataOverflow, false, `${r.key}: metadata and action rows do not clip`);
    if (r.titleText.trim() === 'EP.05') assert.ok(Math.abs(r.title.y - r.language.y) <= 8, 'Compact primary episode and language share a readable row');
    else assert.ok(r.title.width >= r.outer.width - 2, 'The full supplementary title uses the full metadata width');
    for (const [key, label] of [['watch', 'YouTube'], ['inquiry', 'Inquiry'], ['summary', 'Summary']]) assert.ok(r[key]?.width >= 44 && r[key]?.height >= 44, `${r.key}: ${label} target remains 44px+`);
    assert.ok(Math.abs(r.watch.y - r.inquiry.y) <= 2, `${r.key}: YouTube and inquiry share one action row`);
    assert.ok(r.inquiry.x > r.watch.x + r.watch.width - 2, `${r.key}: the two actions are separate columns`);
    assert.ok(r.summary.y + r.summary.height <= r.frame.y + 2 && r.language.y < r.frame.y, `${r.key}: metadata, original language and summary shortcut precede the frame`);
    if (r.helper) assert.ok(r.helper.y >= Math.max(r.watch.y + r.watch.height, r.inquiry.y + r.inquiry.height) - 2, `${r.key}: playback help follows the action row`);
  }
  if (width <= 760) {
    assert.equal(rows[0].titleText.trim(), 'EP.05', 'Repeated primary page title is reduced to its compact episode label');
    assert.ok(navigation.length === 2 && Math.abs(navigation[0].y - navigation[1].y) <= 2, 'Mobile previous/next stay in two columns');
    assert.ok(navigation.every(r => r.height >= 44 && r.height <= 100), 'Mobile episode controls stay compact and touchable');
    assert.ok(navigation.every(r => /^EP\.\d{2}(?:-\d+)?$/u.test(r.visibleTitle)), 'Mobile episode controls show only compact episode labels');
  } else {
    for (const [index, video] of [catalog[3], catalog[5]].entries()) assert.ok(navigation[index].text.includes(translated(locale, video.title)), 'Desktop episode controls retain full titles');
  }
  for (const [index, video] of [catalog[3], catalog[5]].entries()) assert.ok(navigation[index].fullTitleExposed && navigation[index].accessible.includes(translated(locale, video.title)), 'Episode controls keep full titles in their accessible names');
}

async function players(page, locale) {
  assert.equal(await page.locator('.youtube-player iframe').count(), 2, 'Both published guide06 iframes render immediately');
  for (const video of catalog.slice(4)) {
    const section = player(page, video), iframe = section.locator('iframe');
    assert.equal(await iframe.getAttribute('title'), translated(locale, video.title), 'Iframe keeps the full original episode title');
    assert.equal(await iframe.getAttribute('src'), `https://www.youtube-nocookie.com/embed/${video.id}`);
    assert.doesNotMatch(await iframe.getAttribute('allow'), /(?:^|;)\s*autoplay(?:;|$)/u);
    const description = await iframe.getAttribute('aria-describedby'); assert.ok(description);
    for (const id of description.split(/\s+/u)) assert.equal(await page.locator(`[id="${id}"][data-media-language="ko"]`).count(), 1, 'Original-language IDREF resolves once');
    const watch = section.locator(`a[href="https://www.youtube.com/watch?v=${video.id}"]`);
    assert.equal(await watch.getAttribute('target'), '_blank'); assert.match(await watch.getAttribute('rel'), /noopener/u);
    assert.equal(await section.locator('[data-video-inquiry]').getAttribute('href'), routeFor(locale, `/support?inquiry=video-${video.key}#inquiry`));
    await target44(watch, 'YouTube'); await target44(section.locator('[data-video-inquiry]'), 'Video inquiry');
    assert.equal(await page.locator(`#video-${video.episode}`).count(), 1, 'Exact player anchor exists');
  }
  assert.equal(await page.locator('article#lesson-summary').count(), 1);
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').count(), 1, 'A supplement does not create a second reading record');
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
}

async function anchored(page, hash, { focus = true } = {}) {
  await page.waitForURL(url => url.hash === hash);
  await page.waitForFunction(({ hash, focus }) => { const element = document.getElementById(hash.slice(1)), r = element?.getBoundingClientRect(), header = document.querySelector('.site-header')?.getBoundingClientRect(); return !!r && r.top >= (header?.bottom || 0) + 8 && r.top < innerHeight - 80 && (!focus || document.activeElement === element); }, { hash, focus });
}

async function nativeJumps(page, locale) {
  await go(page, locale, '/academy/06?from=%2Facademy%3Fq%3DVIP&learning=rewards');
  const query = new URL(page.url()).search;
  const contextKept = () => assert.equal(new URL(page.url()).search, query, 'Native jumps preserve both from and learning query context');
  const primary = page.locator('a[href="#video-05"]'), supplement = page.locator('a[href="#video-05-1"]');
  assert.equal(await primary.count(), 1); assert.equal(await supplement.count(), 1, 'Guide06 exposes native video jump shortcuts');
  await target44(primary, 'Primary jump'); await target44(supplement, 'Supplement jump');
  const next = new URL(await page.locator('[data-video-navigation="06"] a').last().getAttribute('href'), base);
  assert.equal(next.searchParams.get('from'), '/academy?q=VIP'); assert.equal(next.searchParams.get('learning'), 'rewards'); assert.equal(next.hash, '#video-05-1');
  await primary.click(); await anchored(page, '#video-05'); contextKept();
  await supplement.click(); await anchored(page, '#video-05-1'); contextKept();
  await page.goBack(); await anchored(page, '#video-05'); contextKept();
  await player(page, catalog[4]).locator('a[href="#lesson-summary"]').click(); await anchored(page, '#lesson-summary'); contextKept();
  await page.goBack(); await anchored(page, '#video-05'); contextKept();
  await stored(page);
  return { native: ['#video-05', '#video-05-1', '#lesson-summary'], backFocus: true };
}

async function lists(page, locale) {
  await go(page, locale, '/');
  const homeVideos = page.locator('[data-published-videos] [data-video-key]');
  assert.deepEqual(await homeVideos.evaluateAll(elements => elements.map(e => e.dataset.videoKey)), catalog.map(v => v.key));
  for (const video of catalog) assert.equal(await page.locator(`[data-published-videos] [data-video-key="${video.key}"] a`).getAttribute('href'), routeFor(locale, playerHref(video)), 'Home video entries open their actual player anchors');
  await go(page, locale, '/academy');
  const published = page.locator('[data-published-videos] [data-video-key]');
  assert.deepEqual(await published.evaluateAll(elements => elements.map(e => e.dataset.videoKey)), catalog.map(v => v.key));
  for (const video of catalog) {
    const row = page.locator(`[data-published-videos] [data-video-key="${video.key}"]`), link = row.locator('a');
    assert.equal(await row.locator('h3').innerText(), translated(locale, video.title));
    const href = new URL(await link.getAttribute('href'), base);
    assert.equal(href.pathname + href.hash, routeFor(locale, playerHref(video)), 'Published video entries open an actual player anchor');
    assert.equal(href.searchParams.get('from'), routeFor(locale, '/academy'), 'Academy video entries retain their list origin');
  }
  assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(elements => elements.map(e => e.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08']);
  assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuemax'), '8');
  for (const id of ['01', '02', '03', '04', '05', '06', '07', '08']) assert.equal(new URL(await page.locator(`.lesson-list article[data-lesson-id="${id}"] > a`).getAttribute('href'), base).hash, '#lesson-summary');
  await page.locator('#academy-search').fill('5-1편');
  await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
  const supplement = page.locator('[data-published-videos] [data-video-key="06-1"] a');
  const href = new URL(await supplement.getAttribute('href'), base); assert.ok(href.searchParams.get('from')?.includes('5-1')); assert.equal(href.hash, '#video-05-1');
  await supplement.focus(); await pressKey(page, 'Enter'); await anchored(page, '#video-05-1');
  for (const link of await page.locator('.academy-video-navigation a').all()) assert.equal(new URL(await link.getAttribute('href'), page.url()).searchParams.get('from'), href.searchParams.get('from'), 'Episode and native summary controls preserve Academy return context');
  await stored(page);
  await go(page, locale, '/academy/05?learning=nodes#video-02'); await anchored(page, '#video-02');
  for (const link of await page.locator('.academy-video-navigation a').all()) {
    // Neighboring episodes outside the current path are allowed to end that
    // topic context; the current guide still retains its safe original context.
    const url = new URL(await link.getAttribute('href'), page.url()); assert.ok(!url.searchParams.has('learning') || url.searchParams.get('learning') === 'nodes');
  }
  assert.equal(new URL(page.url()).searchParams.get('learning'), 'nodes');
  await stored(page);
}

async function primaryDeepLinks(page, locale) {
  for (const video of catalog.filter(video => !video.key.includes('-'))) {
    await go(page, locale, playerHref(video)); await anchored(page, `#video-${video.episode}`);
    assert.equal(await page.locator(`#video-${video.episode} iframe`).getAttribute('src'), `https://www.youtube-nocookie.com/embed/${video.id}`, 'Primary fragment reaches its exact published iframe');
    await stored(page);
  }
}

async function search(page, locale) {
  for (const [query, video] of [['EP.02', catalog[1]], ['EP.05-1', catalog[5]]]) {
    await go(page, locale, `/search?q=${encodeURIComponent(query)}`);
    const result = page.locator('main .search-page-result');
    assert.deepEqual(await result.evaluateAll(elements => elements.map(e => e.getAttribute('href'))), [routeFor(locale, playerHref(video))], 'Published global search opens the exact player');
    assert.equal((await result.locator('strong').innerText()).trim(), translated(locale, video.title));
    await result.click(); await anchored(page, `#video-${video.episode}`); await stored(page);
  }
}

async function samePageHeaderSearch(page, locale) {
  const failures = [], evidence = [];
  // Repeat Enter because Next's same-route hash commit can fall on either side
  // of the second animation frame. Every attempt also checks Back restoration.
  for (const activation of ['keyboard-1', 'keyboard-2', 'keyboard-3', 'pointer']) {
    await go(page, locale, '/academy/06');
    await page.locator('.global-search-toggle').click();
    const input = page.locator('#global-search-input'); await input.fill('EP05');
    const result = page.locator(`#global-search-results a[href="${routeFor(locale, '/academy/06#video-05')}"]`);
    await result.waitFor();
    const selectedId = await result.getAttribute('id');
    for (let index = 0; await input.getAttribute('aria-activedescendant') !== selectedId && index < 24; index++) await input.press('ArrowDown');
    assert.equal(await input.getAttribute('aria-activedescendant'), selectedId);
    const resultScroll = await page.locator('#global-search-results').evaluate(e => e.scrollTop);
    if (activation.startsWith('keyboard')) await input.press('Enter'); else await result.click();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/06') && url.hash === '#video-05');
    let landingError;
    try { await anchored(page, '#video-05'); }
    catch (error) { landingError = error.message; failures.push(`${activation}: primary video landing did not receive focus with header clearance`); }
    const landing = await page.evaluate(() => { const r = document.getElementById('video-05').getBoundingClientRect(), h = document.querySelector('.site-header').getBoundingClientRect(); return { activeId: document.activeElement?.id, activeTag: document.activeElement?.tagName, activeLabel: document.activeElement?.getAttribute('aria-label'), top: r.top, headerBottom: h.bottom, dialogOpen: document.getElementById('global-search-dialog').open, hash: location.hash }; });
    await capture(page, `${locale}-${page.viewportSize().width}-${activation}-same-page-search-player`);
    await page.goBack();
    await page.waitForFunction(() => document.getElementById('global-search-dialog')?.open && document.activeElement === document.getElementById('global-search-input'));
    const back = { query: await input.inputValue(), selectedId: await input.getAttribute('aria-activedescendant'), scroll: await page.locator('#global-search-results').evaluate(e => e.scrollTop) };
    assert.equal(back.query, 'EP05', 'Back restores the same-page search query');
    assert.equal(back.selectedId, selectedId, 'Back restores the exact selected episode');
    assert.ok(Math.abs(back.scroll - resultScroll) < 3, 'Back restores result scroll position');
    await capture(page, `${locale}-${page.viewportSize().width}-${activation}-same-page-search-back`);
    evidence.push({ activation, selectedId, resultScroll, landing, landingError, back });
    await pressKey(page, 'Escape'); await stored(page);
  }
  measurements.push({ stage: 'same-page header search and Back', locale, width: page.viewportSize().width, evidence });
  assert.deepEqual(failures, [], 'Same-page header search sends focus to the primary video');
  return evidence;
}

async function inquiry(page, locale) {
  for (const video of catalog.slice(4)) {
    await go(page, locale, playerHref(video)); await player(page, video).locator('[data-video-inquiry]').click();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.searchParams.get('inquiry') === `video-${video.key}`);
    await page.locator('#inquiry-topic:not(:disabled)').waitFor();
    const reference = page.locator('[data-inquiry-context]'); await reference.locator('summary').click();
    assert.equal(await reference.locator('a').innerText(), translated(locale, video.title));
    assert.equal(await reference.locator('a').getAttribute('href'), routeFor(locale, sourceHref(video)), 'Inquiry metadata keeps its established source URL');
    assert.equal(await page.locator('#inquiry-template').inputValue(), '');
    if (local) {
      await page.locator('#inquiry-template').fill('academy-mobile-video-private-question');
      const mail = new URL(await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href')), body = mail.searchParams.get('body');
      for (const fact of [translated(locale, video.title), 'https://osey.app' + routeFor(locale, sourceHref(video)), `https://www.youtube.com/shorts/${video.id}`]) assert.ok(body.includes(fact));
      assert.doesNotMatch(body, /inquiry=|\?from=|\?learning=/u);
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])), /academy-mobile-video-private-question/u);
      await page.locator('#inquiry-template').fill('');
    }
    await stored(page);
  }
}

try {
  browser = await launchBrowser();
  for (const width of widths) {
    const f = await fixture(width);
    try {
      await check(`ko ${width}: ${baseline ? 'RED baseline' : 'portrait metadata actions and episode navigation'} geometry`, async () => { const value = await geometry(f.page, 'ko', width); assertGeometry(value, width, 'ko'); await players(f.page, 'ko'); await stored(f.page); return value; });
    } finally { await close(f); }
  }
  if (!baseline) {
    for (const locale of locales.filter(locale => locale !== 'ko')) {
      const f = await fixture(390);
      try { await check(`${locale} 390: translated portrait controls and immediate players`, async () => { const value = await geometry(f.page, locale, 390); assertGeometry(value, 390, locale); await players(f.page, locale); await stored(f.page); }); }
      finally { await close(f); }
    }
    {
      const f = await fixture(390, { theme: 'dark' });
      try { await check('ko 390 dark: full-width player and compact navigation', async () => { assertGeometry(await geometry(f.page, 'ko', 390, 'dark'), 390, 'ko'); assert.equal(await f.page.locator('html').getAttribute('data-theme'), 'dark'); }); }
      finally { await close(f); }
    }
    {
      const f = await fixture(390);
      try {
        await check('ko 390: native jumps reading focus and Back restore', () => nativeJumps(f.page, 'ko'));
        await check('ko 390: six published videos eight read IDs and navigation contexts', () => lists(f.page, 'ko'));
        await check('ko 390: every primary player deep link opens its correct stage', () => primaryDeepLinks(f.page, 'ko'));
        await check('ko 390: global published search targets primary and supplementary anchors', () => search(f.page, 'ko'));
        await check('ko 390: same-page header search primary focus and Back restore', () => samePageHeaderSearch(f.page, 'ko'));
        await check('ko 390: inquiry metadata keeps both exact established source URLs', () => inquiry(f.page, 'ko'));
      } finally { await close(f); }
    }
    {
      const f = await fixture(390, { noJs: true });
      try { await check('ko 390 no JavaScript: two immediate iframe players and native jumps', async () => { await go(f.page, 'ko', '/academy/06'); await players(f.page, 'ko'); await f.page.locator('a[href="#video-05-1"]').click(); await anchored(f.page, '#video-05-1', { focus: false }); await uniqueIds(f.page); }); }
      finally { await close(f); }
    }
  }
  await check('privacy: DNT GPC and no usage or presence transport', async () => {
    assert.deepEqual(privacyRequests, []); assert.ok(headers.length);
    const outgoing = [];
    for (const { request, ignored, httpHeaders: h } of headers) {
      // WebKit reports disabled-JS script tags as CSP-blocked requests even
      // though they never reach transport; these carry no actual HTTP headers.
      if (ignored) continue;
      assert.equal(h.dnt, '1', `${request.url()}: DNT header`); assert.equal(h['sec-gpc'], '1', `${request.url()}: GPC header`); outgoing.push(request.url());
    }
    return { dnt: '1', gpc: true, firstPartyRequests: outgoing.length, telemetryRequests: 0, publicRecordsSeeded: false };
  });
  await check('transport: no application HTTP runtime or settling errors', async () => { assert.deepEqual(errors, []); assert.deepEqual(settleFailures, []); });
} catch (error) { errors.push({ kind: 'suite', message: error.stack }); console.error(error.stack); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, local, engine, baseline, widths, locales, results, errors, settleFailures, privacyRequests, blockedMedia: [...new Set(blockedMedia)], screenshots, measurements }, null, 2) + '\n');
}
