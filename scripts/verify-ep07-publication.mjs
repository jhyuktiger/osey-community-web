import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';

// Focused EP07 publication acceptance. No playback is requested or asserted.
// Active fixtures are loopback only. Public mode is GET-only, has no seeded
// storage, and never opens forms/modals or invokes read/save/copy/media actions.
const publicMode = process.env.TEST_PUBLIC === '1';
const channelOnly = process.env.TEST_CASE_PATTERN === 'channel';
assert.ok(!process.env.TEST_CASE_PATTERN || channelOnly, 'Only the focused channel follow-up filter is supported');
assert.ok(!publicMode || !channelOnly, 'Public QA always runs the complete GET-only publication matrix');
const base = (process.env.TEST_BASE_URL || (publicMode ? 'https://osey.app' : 'http://127.0.0.1:7601')).replace(/\/$/, '');
const origin = new URL(base).origin;
if (publicMode) assert.equal(base, 'https://osey.app', 'Public QA is restricted to exactly https://osey.app');
else assertLocalThemeFixture(base);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const reportRoot = path.resolve('test-results/ep07-publication');
const suite = publicMode ? 'public' : channelOnly ? 'local-channel' : 'local';
const output = path.join(reportRoot, `${suite}-${engine}`);
const localeNames = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
// Read at execution time, after the coordinating agent's build-ready gate.
const [durationSources, provenance, ...messageData] = await Promise.all([
  fs.readFile('assets/content/academy-video-duration-sources.json', 'utf8').then(JSON.parse),
  fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8').then(JSON.parse),
  ...localeNames.filter(locale => locale !== 'ko').map(locale => fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8').then(JSON.parse)),
]);
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
const evidence = durationSources.items.find(item => item.videoId === 'j_dO-7a8OSY');
const content = {
  ...lessons.find(lesson => lesson.id === '07'),
  academyDescription: 'ODYSSEY·BOT Chain·CaryPact·OneAI를 알아보는 공개 영상 8편과 학습 가이드 8편. 한국어 영상과 6개 언어의 학습 요약을 OSEY Academy에서 만나보세요.',
  channelDescription: '프로젝트 소개부터 노드·ODS·OneAI와 AI 사업 구상까지, 공개 영상 목록에서 궁금한 내용을 골라보세요.',
};
const dictionaries = Object.fromEntries(localeNames.filter(locale => locale !== 'ko').map((locale, index) => [locale, messageData[index]]));
const translated = (locale, source) => locale === 'ko' ? source : dictionaries[locale]?.[source] ?? source;
const localized = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const preserved = { [readingKey]: '["01","07"]', [savedKey]: '["node-basics","oneai-overview"]' };
const guideIds = ['01', '02', '03', '04', '05', '06', '07', '08'];
const keys = ['01', '05', '03', '04', '06', '06-1', '02', '07'];
const videoIds = ['lgdE_U85d4I', 'ZnJChR1Oc10', 'mBJbeowHO_I', '6fuUSlkWnpc', 'lq0XpqfWpg4', 'DM4ZV21jXyM', 'W0BkfjaXuj8', 'j_dO-7a8OSY'];
const browseCounts = {
  ko: ['공개 영상 8편', '학습 가이드 8편'], en: ['8 published videos', '8 learning guides'],
  'zh-CN': ['公开视频 8 部', '学习指南 8 篇'], ja: ['公開動画 8 本', '学習ガイド 8 編'],
  es: ['8 vídeos publicados', '8 guías de aprendizaje'], id: ['8 video tersedia', '8 panduan belajar'],
};
const videos = getPublishedVideos(lessons);
const playerSource = 'https://www.youtube-nocookie.com/embed/j_dO-7a8OSY';
const matrices = channelOnly ? [
  ...localeNames.map(locale => ({ locale, width: 390, theme: 'light' })),
  { locale: 'ko', width: 1440, theme: 'light' },
] : publicMode ? [
  { locale: 'ko', width: 1440, theme: 'light' },
  { locale: 'ko', width: 390, theme: 'dark' },
  { locale: 'es', width: 320, theme: 'light' },
  { locale: 'ko', width: 320, theme: 'light', noJS: true },
] : [
  ...localeNames.map(locale => ({ locale, width: 390, theme: 'light' })),
  { locale: 'ko', width: 1440, theme: 'light' },
  { locale: 'ko', width: 390, theme: 'dark' },
  { locale: 'ko', width: 320, theme: 'light' },
  { locale: 'ko', width: 320, theme: 'light', noJS: true },
];
const results = [], errors = [], blocked = [], unsafeAttempts = [], privacyAttempts = [], measurements = [], portraits = [], screenshots = [];
let browser;
await fs.mkdir(output, { recursive: true });

async function check(name, action) {
  try {
    const detail = await action();
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    process.exitCode = 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

async function sourceGate() {
  assert.equal(content.videoTitle, '오디세이의 AI 사업은 어디까지 확장될까요? | EP.07');
  assert.equal(evidence.title, content.videoTitle);
  assert.equal(evidence.videoId, 'j_dO-7a8OSY');
  assert.equal(evidence.durationSeconds, 168);
  assert.equal(evidence.channelId, 'UCJJLwe0HspZLyAvL_Dnmyjg');
  assert.equal(evidence.sourceUrl, 'https://www.youtube.com/watch?v=j_dO-7a8OSY');
  assert.deepEqual(lessons.map(lesson => lesson.id), guideIds, 'Eight persisted learning identities stay fixed');
  assert.deepEqual(videos.map(video => video.key), keys);
  assert.deepEqual(videos.map(video => video.youtubeUrl.split('/').at(-1)), videoIds);
  const lesson = lessons.find(lesson => lesson.id === '07');
  assert.equal(lesson.title, '오디세이의 AI 사업은 어디까지 확장될까요?');
  assert.equal(lesson.videoEpisode, 7);
  assert.equal(lesson.youtubeUrl, 'https://www.youtube.com/shorts/j_dO-7a8OSY');
  assert.equal(lesson.points.length, 3);
  assert.match(lesson.points[0], /OneAI.*AI 서비스/u);
  assert.match(lesson.points[1], /Token 허브.*AI 모델 API/u);
  assert.match(lesson.points[2], /GPU 클라우드.*연산 자원/u);
  assert.match(lesson.summary, /세 가지 AI 사업 영역/u);
  assert.equal(lesson.videoDurationSeconds, 168);
  assert.equal(lesson.videoAspect, 'portrait');
  assert.equal(lesson.videoOriginalLanguage, 'ko');
  assert.equal(lessons.find(lesson => lesson.id === '08').youtubeUrl, null);
  assert.match(content.summary, /Token 허브는 ODS 코인 거래소를 뜻하지 않습니다/u);
  assert.match(content.summary, /완성·현재 운영·매출·투자 수익을 보장하지 않습니다/u);
  for (const locale of localeNames.filter(locale => locale !== 'ko')) {
    for (const source of [content.title, content.subtitle, ...content.points, content.summary, content.videoTitle, content.videoShortTitle, content.academyDescription, content.channelDescription]) {
      assert.ok(dictionaries[locale][source] && dictionaries[locale][source] !== source, `${locale}: EP07 has an explicit translation: ${source}`);
    }
  }
  for (const image of provenance.outputs) assert.equal(hash(await fs.readFile(image.file)), image.sha256, 'Approved portrait bytes stay unchanged');
  return { videos: videos.length, guides: lessons.length, videoId: evidence.videoId, seconds: 168, portraitOutputs: provenance.outputs.length };
}

async function fixture(config) {
  const context = await browser.newContext({
    viewport: { width: config.width, height: 900 }, reducedMotion: 'reduce', colorScheme: config.theme,
    javaScriptEnabled: !config.noJS, serviceWorkers: 'block', acceptDownloads: false,
    ...(publicMode ? {} : { storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(preserved).map(([name, value]) => ({ name, value })).concat([{ name: 'odyssey-concept-theme', value: config.theme }]) }] } }),
  });
  context.setDefaultTimeout(6500);
  await protectThemeFixture(context);
  // This final route overrides the shared guard only to make it stricter and,
  // locally, replace the external iframe navigation with inert HTML.
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const privacy = /\/api\/|cloudflareinsights|\/cdn-cgi\/rum|google-analytics|googletagmanager/i.test(url.href);
    if (request.method() !== 'GET') {
      // Browser/Next link probes can use HEAD. They remain blocked by the
      // GET-only policy, but are not mutation or authored-data attempts.
      const attempt = { url: url.href, method: request.method() };
      blocked.push({ ...attempt, mode: 'aborted-non-GET' });
      if (request.method() !== 'HEAD') unsafeAttempts.push(attempt);
      return route.abort();
    }
    if (privacy) {
      if (/\/api\//.test(url.pathname)) privacyAttempts.push({ url: url.href, method: request.method() });
      blocked.push({ url: url.href, method: request.method(), mode: 'aborted-API-or-telemetry' });
      return route.abort();
    }
    if (url.origin !== origin || request.resourceType() === 'media') {
      blocked.push({ url: url.href, mode: publicMode ? 'aborted' : 'isolated' });
      if (!publicMode && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname)) {
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ko"><head><title>Inert player transport fixture</title></head><body style="margin:0;background:#121212;height:100vh"></body></html>' });
      }
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page };
}

async function go(page, locale, route) {
  const response = await navigateDocument(page, base + localized(locale, route), { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await noOverflow(page, route);
  const duplicates = await page.locator('[id]').evaluateAll(elements => {
    const ids = elements.map(element => element.id);
    return ids.filter((id, index) => ids.indexOf(id) !== index);
  });
  assert.deepEqual(duplicates, [], 'DOM IDs remain unique');
}

async function noOverflow(page, stage) {
  const size = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth }));
  assert.ok(size.document <= size.viewport + 1, `${stage} fits ${JSON.stringify(size)}`);
  measurements.push({ stage, ...size });
}

async function stored(page) {
  // Public mode reads only these existing keys; it never seeds or changes them.
  const state = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
  assert.deepEqual(state, publicMode ? { [readingKey]: null, [savedKey]: null } : preserved);
}

async function destination(locator, locale, pathname, fragment) {
  assert.equal(await locator.count(), 1);
  const href = new URL(await locator.getAttribute('href'), base);
  assert.equal(href.pathname, localized(locale, pathname));
  assert.equal(href.hash, fragment);
  return href;
}

async function portrait(context, page, config, route) {
  const image = page.locator(route === '/' ? '.feature-image img' : '.academy-brand-visual img');
  await image.evaluate(element => element.decode());
  const src = await image.evaluate(element => element.currentSrc);
  const selected = (route === '/' ? homeProvenance : provenance).outputs.find(output => new URL(src).pathname === output.file.replace(/^public/, ''));
  assert.ok(selected, 'Browser retains an approved portrait source');
  assert.equal(new URL(src).origin, origin);
  const response = await context.request.get(src, { headers: { DNT: '1', 'Sec-GPC': '1' }, maxRedirects: 0 });
  assert.equal(response.status(), 200);
  assert.equal(hash(await response.body()), selected.sha256);
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
  portraits.push({ locale: config.locale, width: config.width, route, src, sha256: selected.sha256 });
}

async function list(page, config, route) {
  const { locale } = config;
  const section = page.locator('[data-published-videos]');
  assert.equal(await section.count(), 1);
  const rows = section.locator('li[data-video-key]');
  assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.videoKey)), keys);
  assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.videoGuideId)), ['01', '05', '03', '04', '06', '06', '02', '07']);
  for (const [index, video] of videos.entries()) {
    await destination(rows.nth(index).locator('a'), locale, `/academy/${video.lessonId}`, `#video-${video.episodeLabel}`);
    assert.equal((await rows.nth(index).locator('h3').innerText()).trim(), translated(locale, video.title));
  }
  const latest = page.locator('[data-latest-video-shortcut] a');
  await destination(latest, locale, '/academy/07', '#video-07');
  assert.ok((await latest.innerText()).includes('EP.07'));
  assert.ok((await latest.innerText()).includes(translated(locale, content.videoShortTitle)));
  const last = rows.last();
  assert.equal((await last.locator('[data-media-language]').innerText()).length > 0, true);
  assert.equal(await last.locator('[data-media-language]').getAttribute('data-media-language'), 'ko');
  assert.equal(await last.locator('time').getAttribute('datetime'), 'PT168S');
  assert.ok((await last.locator('time').innerText()).includes('2:48'));
  if (route === '/academy') {
    assert.equal(await section.locator('[data-latest-published]').count(), 1);
    assert.equal(await last.locator('[data-latest-published]').count(), 1);
    assert.deepEqual(await page.locator('[data-academy-browse] a').allTextContents(), browseCounts[locale]);
    assert.ok((await page.locator('.academy-channel').innerText()).includes(translated(locale, content.channelDescription)));
    assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), guideIds);
    assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuemax'), '8');
  } else assert.equal(await section.locator('[data-latest-published]').count(), 0);
}

async function player(page, config) {
  const { locale, width } = config;
  if (!config.noJS) assert.equal(await page.locator('html').getAttribute('data-theme'), config.theme);
  const frame = page.locator('[data-video-frame] iframe');
  await frame.waitFor({ state: 'attached' });
  assert.equal(await frame.count(), 1, 'Player iframe appears immediately without a play action');
  assert.equal(await frame.getAttribute('src'), playerSource);
  assert.equal(await frame.getAttribute('title'), translated(locale, content.videoTitle));
  assert.doesNotMatch(await frame.getAttribute('allow'), /(?:^|;)\s*autoplay(?:;|$)/);
  const languageId = await frame.getAttribute('aria-describedby');
  assert.ok(languageId);
  assert.equal(await page.locator(`[id="${languageId}"]`).count(), 1);
  assert.equal(await page.locator(`[id="${languageId}"]`).getAttribute('data-media-language'), 'ko');
  const duration = page.locator('[data-video-header] time');
  assert.equal(await duration.getAttribute('data-video-duration-seconds'), '168');
  assert.equal((await duration.innerText()).trim(), '2:48');
  const bounds = await frame.boundingBox();
  assert.ok(bounds && Math.abs(bounds.width / bounds.height - 9 / 16) < .02, '9:16 player is preserved');
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1 && bounds.height <= 900, 'Portrait fits desktop/mobile viewport width and height');
  measurements.push({ locale, width, theme: config.theme, player: bounds });
  assert.equal(await page.locator('#video-07[data-academy-video-anchor="video-07"]').count(), 1);
  assert.equal((await page.locator('h1').innerText()).trim(), translated(locale, content.title));
  assert.equal((await page.locator('.lesson-page-intro .lead').innerText()).trim(), translated(locale, content.subtitle));
  assert.ok((await page.locator('.lesson-body').innerText()).includes(translated(locale, content.summary)));
  const watch = page.locator('a[href="https://www.youtube.com/watch?v=j_dO-7a8OSY"]');
  assert.equal(await watch.count(), 1);
  assert.equal(await watch.getAttribute('target'), '_blank');
  assert.match(await watch.getAttribute('rel'), /noopener/);
  assert.equal(await page.locator('[data-video-inquiry]').getAttribute('href'), localized(locale, '/support?inquiry=video-07#inquiry'));
  const navigation = page.locator('[data-video-navigation="07"]');
  await destination(navigation.locator('a').first(), locale, '/academy/02', '#video-06');
  assert.equal(await navigation.locator('a').last().getAttribute('href'), '#lesson-summary');
  assert.equal(await page.locator('#lesson-summary').count(), 1);
  await destination(page.locator('.lesson-pagination a').last(), locale, '/academy/08', '#lesson-summary');
}

async function search(page, config) {
  const { locale } = config;
  await go(page, locale, '/search?q=EP.07');
  const results = page.locator('main .search-page-result');
  await results.first().waitFor();
  assert.equal(await results.count(), 1);
  await destination(results, locale, '/academy/07', '#video-07');
  assert.equal((await results.locator('strong').innerText()).trim(), translated(locale, content.videoTitle));
  if (publicMode) return;
  await page.locator('.global-search-toggle').click();
  await page.locator('#global-search-input').fill('EP.07');
  const modalResults = page.locator('#global-search-results a');
  await page.waitForFunction(() => document.querySelectorAll('#global-search-results a').length === 1 && document.querySelector('#global-search-results a')?.getAttribute('href')?.includes('/academy/07'));
  await destination(modalResults, locale, '/academy/07', '#video-07');
  assert.equal((await modalResults.locator('strong').innerText()).trim(), translated(locale, content.videoTitle));
  await noOverflow(page, 'EP07 search modal');
  await pressKey(page, 'Escape');
  await go(page, locale, '/academy?q=EP.07');
  await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
  assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '07');
  const matchingVideo = page.locator('[data-published-videos] [data-video-key="07"] a');
  const href = await destination(matchingVideo, locale, '/academy/07', '#video-07');
  assert.ok(href.searchParams.get('from')?.includes('EP.07'), 'Academy query context survives the EP07 link');
  await stored(page);
}

async function inquiry(page, config) {
  assert.equal(publicMode, false, 'Inquiry inspection is loopback only');
  const { locale } = config;
  await go(page, locale, '/academy/07#video-07');
  await page.locator('[data-video-inquiry]').click();
  await page.waitForURL(url => url.pathname === localized(locale, '/support') && url.search === '?inquiry=video-07' && url.hash === '#inquiry');
  const reference = page.locator('[data-inquiry-context]');
  await reference.waitFor();
  assert.ok((await reference.innerText()).includes(translated(locale, content.videoTitle)));
  assert.equal(await reference.locator('input,textarea,select').count(), 0, 'Reference metadata is separate from editable draft text');
  const link = reference.locator('a');
  assert.equal(await link.getAttribute('href'), localized(locale, '/academy/07'));
  assert.equal(await page.locator('#inquiry-template').inputValue(), '');
  assert.equal(await page.locator('#inquiry-situation').inputValue(), '');
  await noOverflow(page, 'EP07 inquiry reference');
  await stored(page);
}

async function capture(page, config, label) {
  const filename = `${config.locale}-${config.width}-${config.theme}${config.noJS ? '-no-js' : ''}-${label}.png`;
  const file = path.join(output, filename);
  await page.screenshot({ path: file, animations: 'disabled' });
  screenshots.push(file);
}

async function channelMatrix(config) {
  const { context, page } = await fixture(config);
  try {
    await go(page, config.locale, '/academy');
    assert.equal(await page.locator('html').getAttribute('data-theme'), config.theme);
    const section = page.locator('.academy-channel');
    assert.ok((await section.innerText()).includes(translated(config.locale, content.channelDescription)), 'Channel description covers AI business concepts without a stale latest-episode limit');
    assert.doesNotMatch(await section.innerText(), /EP\.01부터 EP\.06/u);
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), translated(config.locale, content.academyDescription));
    await stored(page);
    await section.scrollIntoViewIfNeeded();
    await noOverflow(page, 'Updated Academy channel copy');
    await capture(page, config, 'channel-copy');
    return { ...config, channelDescription: translated(config.locale, content.channelDescription) };
  } finally {
    try { await waitForDocumentRequests(page); } finally { await context.close(); }
  }
}

async function auditInitialSafetyEvidence() {
  const initial = JSON.parse(await fs.readFile(path.join(reportRoot, `local-${engine}`, 'results.json'), 'utf8'));
  assert.equal(initial.matrixCases, 10);
  assert.equal(initial.results.filter(result => result.name.endsWith(': EP07 publication') && result.status === 'PASS').length, 10);
  assert.ok(initial.unsafeAttempts.every(request => request.method === 'HEAD'), 'Initial non-GET attempts contain only blocked HEAD probes');
  assert.deepEqual(initial.privacyAttempts, []);
  assert.deepEqual(initial.errors, []);
  return { initialReport: `local-${engine}/results.json`, functionalMatrixPasses: 10, blockedHeadProbes: initial.unsafeAttempts.length,
    note: 'Initial safety failure was an overstrict test assertion classifying blocked HEAD probes as mutations. Original failure evidence remains preserved.' };
}

async function matrix(config) {
  const { context, page } = await fixture(config);
  try {
    for (const route of ['/', '/academy']) {
      await go(page, config.locale, route);
      await list(page, config, route);
      await portrait(context, page, config, route);
      await stored(page);
      if (route === '/academy' && config.locale === 'ko') {
        await page.locator('[data-published-videos]').scrollIntoViewIfNeeded();
        await capture(page, config, 'published-eight');
      }
    }
    // Native links are inspected in both modes. Only local fixtures activate them.
    if (!publicMode) {
      await page.locator('[data-latest-video-shortcut] a').click();
      await page.waitForURL(url => url.pathname === localized(config.locale, '/academy/07') && url.hash === '#video-07');
    } else await go(page, config.locale, '/academy/07#video-07');
    await player(page, config);
    await stored(page);
    await capture(page, config, 'ep07');
    if (!publicMode) {
      const navigation = page.locator('[data-video-navigation="07"]');
      await navigation.locator('a').first().click();
      await page.waitForURL(url => url.pathname === localized(config.locale, '/academy/02') && url.hash === '#video-06');
    } else await go(page, config.locale, '/academy/02#video-06');
    const next = page.locator('[data-video-navigation="02"] a').last();
    await destination(next, config.locale, '/academy/07', '#video-07');
    if (!publicMode) {
      await next.click();
      await page.waitForURL(url => url.pathname === localized(config.locale, '/academy/07') && url.hash === '#video-07');
      await page.locator('[data-video-navigation="07"] a[href="#lesson-summary"]').click();
      await page.waitForURL(url => url.hash === '#lesson-summary');
      await noOverflow(page, 'Native EP07 summary fallback');
    }
    if (!config.noJS) {
      await search(page, config);
      if (!publicMode) await inquiry(page, config);
    }
    if (config.locale === 'ko' && config.width === 390 && config.theme === 'light' && !publicMode) {
      await go(page, config.locale, '/academy/08');
      assert.equal(await page.locator('[data-video-frame], [data-video-navigation]').count(), 0, 'Guide08 retains no published video');
      await stored(page);
    }
    return { ...config, publishedVideos: 8, stableGuides: 8, immediateEmbed: playerSource, seconds: 168, mediaLanguage: 'ko', activeActions: !publicMode };
  } catch (error) {
    try { await capture(page, config, 'failure'); } catch {}
    throw error;
  } finally {
    try { await waitForDocumentRequests(page); } finally { await context.close(); }
  }
}

async function writeReport() {
  const report = { base, publicMode, suite, engine, matrixCases: matrices.length, publicationSha: process.env.TEST_PUBLICATION_SHA || null,
    playerTransport: publicMode ? 'All external media aborted; no playback' : 'External YouTube iframe navigation replaced with inert HTML; no playback',
    results, errors, unsafeAttempts, privacyAttempts, blocked, measurements, portraits, screenshots };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  const summaries = [];
  for (const mode of ['local', 'local-channel', 'public']) for (const browserEngine of ['chromium', 'webkit']) {
    try { summaries.push(JSON.parse(await fs.readFile(path.join(reportRoot, `${mode}-${browserEngine}`, 'results.json'), 'utf8'))); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const lines = ['# EP07 publication browser QA', '', 'Focused publication checks. Iframe URLs and portrait layout are verified; playback is not tested.', '',
    '| Mode | Engine | Matrix cases | Checks passed | Failed | SHA supplied by publisher |', '| --- | --- | ---: | ---: | ---: | --- |',
    ...summaries.map(item => `| ${item.suite || (item.publicMode ? 'public' : 'local')} | ${item.engine} | ${item.matrixCases} | ${item.results.filter(result => result.status === 'PASS').length} | ${item.results.filter(result => result.status === 'FAIL').length} | ${item.publicationSha || '—'} |`), '',
    'Local: all six locales at 390px; KO 1440px light, 390px dark, 320px, and no-JavaScript 320px. Public: fresh KO 1440px light, KO 390px dark, ES 320px, and KO no-JavaScript 320px contexts.', '',
    'Guards: DNT/GPC, non-GET/API/telemetry/media/off-origin blocking. Active actions and storage seeds are restricted to loopback. Public runs do not open inquiry forms, modals, read/save controls, copy controls, or media.', '',
    'Initial fixture history: obsolete .academy-note and overstrict return-query expectations were corrected before the retained full matrix. Both retained initial full matrices passed all 10 functional cases. Their final safety assertion failed because blocked HEAD probes were classified as mutations; the targeted follow-up independently audits those original request records. No HEAD request was allowed through the GET-only guard. The separate product issue was stale EP06 channel copy, now covered by seven targeted channel cases per engine after rebuilding.', '',
    ...summaries.flatMap(item => [`## ${item.suite || (item.publicMode ? 'public' : 'local')} ${item.engine}`, '', ...item.results.map(result => `- ${result.status}: ${result.name}${result.status === 'FAIL' ? ` — ${result.message.split('\n')[0]}` : ''}`), '', `[Detailed result](${item.suite || (item.publicMode ? 'public' : 'local')}-${item.engine}/results.json)`, '']),
  ];
  await fs.writeFile(path.join(reportRoot, 'browser-report.md'), lines.join('\n') + '\n');
}

try {
  await check('Source: frozen EP07 evidence, eight published videos, eight guide identities, translations and approved portrait hashes', sourceGate);
  // A failed source gate is never followed by tests against an old build.
  if (!process.exitCode) {
    browser = await launchBrowser();
    for (const config of matrices) await check(`${config.locale} ${config.width} ${config.theme}${config.noJS ? ' no-JavaScript native links' : ''}: ${channelOnly ? 'Academy channel copy' : 'EP07 publication'}`, () => channelOnly ? channelMatrix(config) : matrix(config));
    if (channelOnly && await fs.access(path.join(reportRoot, `local-${engine}`, 'results.json')).then(() => true, () => false)) {
      await check('Evidence audit: initial 10 functional cases passed; only HEAD probes were blocked, no mutation/API/runtime failures', auditInitialSafetyEvidence);
    }
    await check('Safety: no mutation or API requests attempted; all non-GET, telemetry and external media blocked', () => {
      assert.deepEqual(unsafeAttempts, []);
      assert.deepEqual(privacyAttempts, []);
    });
    await check('Transport: no runtime or first-party HTTP failures', () => assert.deepEqual(errors, []));
  }
} finally {
  if (browser) await browser.close();
  await writeReport();
}
