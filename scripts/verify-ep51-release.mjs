import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { academyCountSummary } from '../src/i18n/count-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// This acceptance suite deliberately tests the six-video catalog independently
// of legacy five-video fixtures. YouTube transport is isolated, not playback.
// Public runs never seed reading/saved records or submit authored inquiry text.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const origin = new URL(base).origin;
const local = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/ep51-release/${engine}`);
const locales = (process.env.TEST_LOCALES || 'ko,en,es').split(',').filter(Boolean);
const smokeLocales = (process.env.TEST_SMOKE_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',').filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const supportedLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
assert.ok([...locales, ...smokeLocales].every(locale => supportedLocales.includes(locale)), 'Only supported locales may be requested');
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320), 'Viewport widths are integer values of at least 320px');
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const expectedState = { [readingKey]: local ? '["01"]' : null, [savedKey]: local ? '["node-basics"]' : null };
const mainTitle = '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05';
const supplementTitle = 'VIP 등급은 어떻게 달성할까요? | EP.05-1';
const mainPath = '/academy/06#video-05';
const supplementPath = '/academy/06#video-05-1';
const supplementUrl = 'https://www.youtube.com/shorts/DM4ZV21jXyM';
const expectedCatalog = [
  ['01', '01', '01', '/academy/01'], ['05', '05', '02', '/academy/05'],
  ['03', '03', '03', '/academy/03'], ['04', '04', '04', '/academy/04'],
  ['06', '06', '05', '/academy/06'], ['06-1', '06', '05-1', supplementPath],
];
const dictionaries = Object.fromEntries(await Promise.all([...new Set([...locales, ...smokeLocales])].filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, source) => locale === 'ko' ? source : dictionaries[locale]?.[source] ?? source;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const videoEntryPath = video => `/academy/${video.lessonId}#video-${video.episodeLabel}`;
const results = [], errors = [], privacyRequests = [], authoredRequests = [], measurements = [], screenshots = [], blockedMedia = [];
const firstPartyHeaders = new Map();
let browser, activePage;
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  // Focused regression runs retain the source, privacy and transport gates.
  const required = /^(source catalog:|privacy:|transport:)/.test(name);
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE) && !required) return;
  try {
    const detail = await run();
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
    if (activePage && !activePage.isClosed()) {
      const file = path.join(output, `failure-${results.length}.png`);
      try { await activePage.screenshot({ path: file }); screenshots.push(file); } catch {}
    }
  }
}

async function fixture(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light',
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    ...(local ? { storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(expectedState).map(([name, value]) => ({ name, value })) }] } } : {}),
  });
  context.setDefaultTimeout(6000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(window, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true, configurable: true });
    // Guard against accidentally invoking an OS mail application in QA.
    window.addEventListener('click', event => {
      if (event.target.closest?.('a[href^="mailto:"]')) event.preventDefault();
    });
  });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin && /\/api\/(usage|presence)(?:\/|$)/.test(url.pathname)) {
      privacyRequests.push({ url: request.url(), method: request.method() });
      await route.abort();
    } else if (/(^|\.)(youtube(?:-nocookie)?\.com|googlevideo\.com|ytimg\.com)$/.test(url.hostname)) {
      blockedMedia.push(request.url());
      if (request.isNavigationRequest()) await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube transport isolated for QA</title><body style="margin:0;background:#111;color:#bbb;font:12px system-ui;display:grid;place-items:center;height:100vh">YouTube transport isolated for QA</body></html>' });
      else await route.abort();
    } else if (url.hostname === 'static.cloudflareinsights.com' || /\/cdn-cgi\/rum(?:\/|$)/.test(url.pathname)) await route.abort();
    else await route.continue();
  });
  context.on('request', request => {
    if (/ep51-private-qa-question/.test(request.url() + (request.postData() || ''))) authoredRequests.push({ url: request.url(), method: request.method() });
    if (new URL(request.url()).origin !== origin) return;
    const headers = request.headers();
    const signature = JSON.stringify({ dnt: headers.dnt, gpc: headers['sec-gpc'] });
    firstPartyHeaders.set(signature, (firstPartyHeaders.get(signature) || 0) + 1);
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ kind: 'pageerror', url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ kind: 'response', url: response.url(), status: response.status() });
  });
  activePage = page;
  return { context, page };
}

async function go(page, locale, route) {
  const target = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, base + target, { waitUntil: 'networkidle' }), target);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.locator('main').waitFor();
  await noOverflow(page, target);
  await uniqueIds(page);
}

async function noOverflow(page, stage) {
  const value = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  assert.ok(value.documentWidth <= value.width + 1, `${stage} has no horizontal document overflow: ${JSON.stringify(value)}`);
  measurements.push({ locale: await page.locator('html').getAttribute('lang'), stage, ...value });
}

async function uniqueIds(page) {
  const duplicates = await page.locator('[id]').evaluateAll(elements => {
    const seen = new Set();
    return elements.map(element => element.id).filter(id => seen.has(id) || !seen.add(id));
  });
  assert.deepEqual(duplicates, [], 'Every DOM ID is unique, including both VideoPlayers');
}

async function stored(page) {
  const state = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
  assert.deepEqual(state, expectedState, 'Navigation preserves reading/saved records; public runs keep both absent');
}

async function target44(locator, name) {
  const box = await locator.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${name} has a 44px minimum target`);
}

async function anchoredSupplement(page) {
  await page.waitForURL(url => url.hash === '#video-05-1');
  await page.waitForFunction(() => {
    const target = document.querySelector('#video-05-1')?.getBoundingClientRect();
    return target && target.top >= -2 && target.top < innerHeight - 100;
  });
}

async function capture(locator, name) {
  const file = path.join(output, name + '.png');
  await locator.screenshot({ path: file, animations: 'disabled' });
  screenshots.push(file);
}

async function lists(page, locale, width) {
  const videos = getPublishedVideos(lessons);
  for (const route of ['/', '/academy']) {
    await go(page, locale, route);
    const section = page.locator('[data-published-videos]');
    assert.equal(await section.count(), 1);
    const rows = section.locator('li[data-video-guide-id]');
    assert.equal(await rows.count(), 6, 'Home and Academy each expose six actual videos');
    assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.videoKey)), expectedCatalog.map(item => item[0]));
    assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.videoGuideId)), expectedCatalog.map(item => item[1]));
    for (let index = 0; index < videos.length; index++) {
      const row = rows.nth(index), link = row.locator('a');
      assert.equal(await link.getAttribute('href'), routeFor(locale, videoEntryPath(videos[index])));
      assert.equal((await row.locator('h3').innerText()).trim(), translated(locale, videos[index].title));
      await target44(link, `Published video ${videos[index].key}`);
    }
    const latest = section.locator('[data-latest-published]');
    assert.equal(await latest.count(), route === '/academy' ? 1 : 0);
    if (route === '/academy') {
      assert.equal(await latest.locator('xpath=ancestor::li').locator('h3').innerText(), translated(locale, supplementTitle), 'Only EP.05-1 is the latest video');
      assert.equal((await page.locator('.academy-note').innerText()).trim(), academyCountSummary(locale, 8, 6), 'Public count keeps eight guides and six videos');
      assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08']);
      assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuemax'), '8');
      if (locale === 'ko' || (locale === 'en' && width === 390)) await capture(section, `${locale}-${width}-academy-six-videos`);
    }
    await stored(page);
    if (route === '/') {
      await rows.nth(5).locator('a').click();
      await anchoredSupplement(page);
      assert.equal(new URL(page.url()).pathname, routeFor(locale, '/academy/06'), 'Home supplement link opens the shared guide at its actual anchor');
      await stored(page);
    }
  }
  return { videos: 6, guides: 8, latest: '06-1' };
}

async function video(page, locale, id, title) {
  const iframe = page.locator(`iframe[src="https://www.youtube-nocookie.com/embed/${id}"]`);
  assert.equal(await iframe.count(), 1, `The ${id} iframe renders immediately`);
  assert.equal(await iframe.getAttribute('title'), translated(locale, title));
  assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'), false);
  assert.ok(!(await iframe.getAttribute('allow')).split(';').some(item => item.trim() === 'autoplay'));
  const describedBy = await iframe.getAttribute('aria-describedby');
  assert.ok(describedBy, 'Each player retains original-language metadata');
  for (const id of describedBy.split(/\s+/)) {
    assert.equal(await page.locator(`[id="${id}"]`).count(), 1, 'Player language IDREF resolves exactly once');
    assert.equal(await page.locator(`[id="${id}"]`).getAttribute('data-media-language'), 'ko');
  }
  const rect = await iframe.boundingBox();
  assert.ok(rect && Math.abs(rect.width / rect.height - 9 / 16) < 0.02, 'Original portrait aspect ratio is preserved');
  const watch = page.locator(`a[href="https://www.youtube.com/watch?v=${id}"]`);
  assert.equal(await watch.count(), 1);
  assert.equal(await watch.getAttribute('target'), '_blank');
  assert.match(await watch.getAttribute('rel'), /noopener/u);
}

async function guide(page, locale, width, { screenshot = true } = {}) {
  await go(page, locale, '/academy/06');
  assert.equal(await page.locator('.youtube-player iframe').count(), 2, 'Both published videos share guide 06');
  await video(page, locale, 'lq0XpqfWpg4', mainTitle);
  await video(page, locale, 'DM4ZV21jXyM', supplementTitle);
  const primary = page.locator('#video-05[data-academy-video-anchor="video-05"]');
  assert.equal(await primary.count(), 1, 'The primary episode exposes its own stable player anchor');
  assert.equal(await primary.locator('iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/lq0XpqfWpg4');
  const supplement = page.locator('#video-05-1');
  assert.equal(await supplement.count(), 1);
  assert.ok((await supplement.innerText()).includes(translated(locale, supplementTitle)));
  assert.equal(await supplement.locator('iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/DM4ZV21jXyM');
  assert.equal(await page.locator('article#lesson-summary').count(), 1, 'One summary retains the existing guide identity');
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').count(), 1, 'The supplement creates no second reading record');
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await page.locator('.lesson-pagination a').evaluateAll(items => items.map(item => new URL(item.href).pathname)), [routeFor(locale, '/academy/05'), routeFor(locale, '/academy/07')], 'The eight-guide reading sequence remains stable');
  const inquiries = page.locator('[data-video-inquiry]');
  assert.deepEqual(await inquiries.evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, '/support?inquiry=video-06#inquiry'), routeFor(locale, '/support?inquiry=video-06-1#inquiry')]);
  await target44(inquiries.nth(1), 'Supplement inquiry');
  const primaryNavigation = page.locator('.academy-video-navigation').filter({ has: page.locator(`a[href="${routeFor(locale, supplementPath)}"]`) });
  assert.equal(await primaryNavigation.count(), 1, 'EP.05 continues directly to EP.05-1');
  const supplementNavigation = supplement.locator('.academy-video-navigation');
  assert.equal(await supplementNavigation.count(), 1);
  assert.equal(await supplementNavigation.locator(`a[href="${routeFor(locale, mainPath)}"]`).count(), 1, 'EP.05-1 links back to the exact main player anchor');
  assert.equal(await supplementNavigation.getByRole('link', { name: translated(locale, mainTitle) }).count(), 1, 'Compact navigation preserves the complete main video title in its accessible name');
  const next = primaryNavigation.locator(`a[href="${routeFor(locale, supplementPath)}"]`);
  await next.focus(); await pressKey(page, 'Enter');
  await anchoredSupplement(page);
  await waitForDocumentRequests(page);
  const navigationFocus = await page.evaluate(() => ({ id: document.activeElement?.id, tag: document.activeElement?.tagName }));
  measurements.push({ locale, width, stage: 'Keyboard primary-to-supplement activation', focused: navigationFocus });
  assert.equal(navigationFocus.id, 'video-05-1', 'Keyboard EP.05 next-video entry focuses the supplement after a same-path hash transition');
  await uniqueIds(page); await noOverflow(page, 'Anchored supplementary episode'); await stored(page);
  if (locale !== 'ko') assert.doesNotMatch(await supplement.innerText(), /[가-힣]/u, 'Supplement UI and explanatory text are localized');
  if (screenshot && (locale === 'ko' || (locale === 'en' && width === 390))) await capture(supplement, `${locale}-${width}-ep05-1-supplement`);
  await supplementNavigation.locator(`a[href="${routeFor(locale, mainPath)}"]`).click();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/06') && url.hash === '#video-05');
  await page.waitForFunction(() => {
    const target = document.querySelector('#video-05[data-academy-video-anchor="video-05"]');
    const bounds = target?.getBoundingClientRect();
    const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    return target === document.activeElement && bounds && bounds.top >= header - 2 && bounds.top < innerHeight - 100;
  }, null, { timeout: 3500 });
  await page.waitForFunction(() => {
    const main = document.querySelector('iframe[src="https://www.youtube-nocookie.com/embed/lq0XpqfWpg4"]')?.getBoundingClientRect();
    return main && main.top < innerHeight - 100 && main.bottom > 100;
  }, null, { timeout: 3500 });
  await stored(page);
  return { mainVideo: 'lq0XpqfWpg4', supplement: 'DM4ZV21jXyM', anchor: '#video-05-1', readingId: '06' };
}

async function search(page, locale) {
  for (const [query, href, title] of [['EP05-1', supplementPath, supplementTitle], ['EP05', mainPath, mainTitle]]) {
    await go(page, locale, `/search?q=${encodeURIComponent(query)}`);
    await page.waitForFunction(query => document.querySelector('#search-page-query')?.value === query, query);
    const result = page.locator('main .search-page-result');
    assert.deepEqual(await result.evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, href)], `${query} resolves only to its exact episode`);
    assert.equal((await result.locator('strong').innerText()).trim(), translated(locale, title));
    await stored(page);
  }
  await page.locator('.global-search-toggle').click();
  await page.locator('#global-search-input').fill('EP.05-1');
  await page.waitForFunction(href => [...document.querySelectorAll('#global-search-results a')].some(item => item.getAttribute('href') === href), routeFor(locale, supplementPath));
  assert.deepEqual(await page.locator('#global-search-results a').evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, supplementPath)]);
  assert.equal((await page.locator('#global-search-results a strong').innerText()).trim(), translated(locale, supplementTitle));
  await pressKey(page, 'Escape');
  await go(page, locale, '/academy');
  await page.locator('#academy-search').fill('5-1편');
  await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
  assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '06', 'Supplement aliases filter the existing reading guide 06');
  const link = page.locator('[data-published-videos] li').filter({ has: page.locator('h3', { hasText: translated(locale, supplementTitle) }) }).locator('a');
  const href = new URL(await link.getAttribute('href'), base);
  assert.equal(href.pathname, routeFor(locale, '/academy/06'));
  assert.equal(href.hash, '#video-05-1');
  assert.ok(href.searchParams.get('from')?.includes('5-1'), 'Supplement selection retains the Academy filter return context');
  await link.focus(); await pressKey(page, 'Enter');
  await anchoredSupplement(page);
  await page.locator('#video-05-1').waitFor();
  await waitForDocumentRequests(page);
  const focused = await page.evaluate(() => ({ id: document.activeElement?.id, tag: document.activeElement?.tagName }));
  measurements.push({ locale, width: page.viewportSize().width, stage: 'Keyboard Academy supplement activation', focused });
  assert.equal(focused.id, 'video-05-1', 'Keyboard Academy supplement entry focuses its exact section after navigation settles');
  await uniqueIds(page); await noOverflow(page, 'Search result supplement'); await stored(page);
  return { exactSupplement: supplementPath, exactMain: mainPath, academyAliasGuide: '06' };
}

async function inquiry(page, locale) {
  await go(page, locale, supplementPath);
  const inquiry = page.locator('#video-05-1 [data-video-inquiry]');
  await inquiry.click();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.searchParams.get('inquiry') === 'video-06-1');
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  const reference = page.locator('[data-inquiry-context]');
  await reference.waitFor();
  const referenceLink = reference.locator('a');
  await reference.locator('summary').click();
  await referenceLink.waitFor({ state: 'visible' });
  assert.equal(await referenceLink.innerText(), translated(locale, supplementTitle));
  assert.equal(await referenceLink.getAttribute('href'), routeFor(locale, supplementPath));
  assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'The trusted video reference remains separate from authored text');
  const privateQuestion = 'ep51-private-qa-question & ?';
  await page.locator('#inquiry-template').fill(privateQuestion);
  const mail = new URL(await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href'));
  const body = mail.searchParams.get('body');
  for (const expected of [privateQuestion, translated(locale, supplementTitle), 'https://osey.app' + routeFor(locale, supplementPath), supplementUrl]) assert.ok(body.includes(expected), `Prepared email retains exact trusted supplement context: ${expected}`);
  assert.doesNotMatch(body, /lq0XpqfWpg4|inquiry=|\?from=/u, 'Supplement inquiry never substitutes the main video or browser query');
  assert.doesNotMatch(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])), /ep51-private-qa-question/u, 'Authored inquiry text is not persisted');
  await noOverflow(page, 'Supplement inquiry'); await uniqueIds(page); await stored(page);
  return { context: 'video-06-1', source: routeFor(locale, supplementPath), video: supplementUrl, emailLaunched: false };
}

try {
  await check('source catalog: six videos remain on eight stable reading guides', async () => {
    const videos = getPublishedVideos(lessons);
    assert.deepEqual(videos.map(video => [video.key, video.lessonId, video.episodeLabel, video.href]), expectedCatalog);
    assert.deepEqual(lessons.map(lesson => lesson.id), ['01', '02', '03', '04', '05', '06', '07', '08']);
    assert.equal(videos[4].title, mainTitle); assert.equal(videos[4].youtubeUrl, 'https://www.youtube.com/shorts/lq0XpqfWpg4');
    assert.equal(videos[5].title, supplementTitle); assert.equal(videos[5].youtubeUrl, supplementUrl);
    for (const locale of [...new Set([...locales, ...smokeLocales])].filter(locale => locale !== 'ko')) assert.ok(dictionaries[locale][supplementTitle], `${locale} has an explicit supplementary title translation`);
    return { keys: videos.map(video => video.key), readingIds: lessons.map(lesson => lesson.id) };
  });
  browser = await launchBrowser();
  for (const locale of locales) for (const width of widths) {
    const { context, page } = await fixture(width);
    try {
      await check(`${locale} ${width}: Home and Academy six-video lists with one latest supplement`, () => lists(page, locale, width));
      await check(`${locale} ${width}: two players, exact anchors, episode navigation and unchanged reading identity`, () => guide(page, locale, width));
      await check(`${locale} ${width}: exact episode search and Academy supplement alias`, () => search(page, locale));
      await check(`${locale} ${width}: supplementary inquiry exact title, fragment and video URL`, () => inquiry(page, locale));
    } finally {
      try { await waitForDocumentRequests(page); } finally { await context.close(); activePage = undefined; }
    }
  }
  for (const locale of smokeLocales.filter(locale => !locales.includes(locale))) {
    const { context, page } = await fixture(390);
    try {
      await check(`${locale} 390: additional-locale six-video and supplementary smoke`, async () => {
        await lists(page, locale, 390); await guide(page, locale, 390, { screenshot: false });
        await go(page, locale, '/search?q=EP05-1');
        assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, supplementPath)]);
        await stored(page);
      });
    } finally {
      try { await waitForDocumentRequests(page); } finally { await context.close(); activePage = undefined; }
    }
  }
  await check('privacy: every first-party request opts out and sends no usage or presence', async () => {
    assert.deepEqual(privacyRequests, []);
    assert.deepEqual(authoredRequests, [], 'Authored inquiry text is absent from all network requests');
    assert.ok(firstPartyHeaders.size > 0);
    assert.deepEqual([...firstPartyHeaders.keys()].map(value => JSON.parse(value)), [{ dnt: '1', gpc: '1' }]);
    return { dnt: '1', gpc: true, requests: [...firstPartyHeaders.values()].reduce((a, b) => a + b, 0), localReadingSeed: local, telemetryRequests: 0 };
  });
  await check('transport: real documents and application code have no runtime or HTTP errors', async () => assert.deepEqual(errors, []));
  assert.ok(results.length > 0, 'TEST_CASE must select at least one check');
  assert.ok(!process.env.TEST_CASE || results.some(result => result.name.includes(process.env.TEST_CASE)), 'TEST_CASE must match a requested check in addition to the mandatory gates');
} catch (error) {
  errors.push({ kind: 'suite', message: error.stack }); process.exitCode = 1;
  console.error(error.stack);
} finally {
  if (browser) await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine, local, locales, smokeLocales, widths, results, errors, privacyRequests, authoredRequests, firstPartyHeaders: [...firstPartyHeaders].map(([headers, count]) => ({ ...JSON.parse(headers), count })), blockedMedia: [...new Set(blockedMedia)], screenshots, measurements }, null, 2) + '\n');
}
