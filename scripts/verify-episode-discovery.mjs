import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/episode-discovery');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const videoTitles = { '01': '오디세이, 어떤 프로젝트인가요? | EP.01', '05': '노드, 도대체 뭘 사는 걸까요? | EP.02', '03': 'ODS는 어떻게 만들어지고 배분될까? | EP.03', '04': 'ODS 스테이킹, 어떻게 작동할까요? | EP.04', '06': '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05', '06-1': 'VIP 등급은 어떻게 달성할까요? | EP.05-1', '02': 'OneAI, 어떤 서비스를 이용할 수 있을까요? | EP.06' };
const videoIds = { '01': 'lgdE_U85d4I', '05': 'ZnJChR1Oc10', '03': 'mBJbeowHO_I', '04': '6fuUSlkWnpc', '06': 'lq0XpqfWpg4', '06-1': 'DM4ZV21jXyM', '02': 'W0BkfjaXuj8' };
const publishedOrder = ['01', '05', '03', '04', '06', '06-1', '02'];
const published = getPublishedVideos(lessons);
const videoEntryPath = video => `/academy/${video.lessonId}#video-${video.episodeLabel}`;
assert.deepEqual(published.map(video => video.key), publishedOrder);
assert.deepEqual(published.map(video => video.title), publishedOrder.map(key => videoTitles[key]));
assert.deepEqual(published.map(video => video.youtubeUrl), publishedOrder.map(key => `https://www.youtube.com/shorts/${videoIds[key]}`));
const languageLabels = { ko: '영상: 한국어', en: 'Video: Korean', 'zh-CN': '视频：韩语', ja: '動画：韓国語', es: 'Vídeo: coreano', id: 'Video: Korea' };
const episodeLabels = { ko: '에피소드 2', en: 'Episode 2', 'zh-CN': '第2集', ja: 'エピソード2', es: 'Episodio 2', id: 'Episode 2' };
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, source) => locale === 'ko' ? source : dictionaries[locale]?.[source] || source;
const results = [], errors = [], portraits = [], privacyRequests = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: readingKey, value: '["01"]' }, { name: savedKey, value: '["node-basics"]' },
    ] }] },
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(window, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true, configurable: true });
  });
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname)) {
    await context.route(/https:\/\/static\.cloudflareinsights\.com\/|\/cdn-cgi\/rum(?:\?|$)/, route => route.abort());
  }
  context.on('request', request => {
    if (new URL(request.url()).origin === new URL(base).origin && /\/api\/(usage|presence)(?:\/|$)/.test(new URL(request.url()).pathname)) privacyRequests.push({ url: request.url(), method: request.method() });
  });
  context.setDefaultTimeout(5000);
  // Only YouTube transport is replaced. This fixture makes layout deterministic;
  // these checks verify the real embed URL and immediate iframe, not playback.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="ko"><title>YouTube transport fixture</title><body>Player transport fixture</body></html>',
  }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page };
}
async function close(context, page) { await waitForDocumentRequests(page); await context.close(); }
async function noOverflow(page, description = 'Document') {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${description} fits without horizontal document overflow`);
}
async function go(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' }));
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await noOverflow(page);
}
async function searchPage(page, locale, query) {
  await go(page, locale, `/search?q=${encodeURIComponent(query)}`);
  await page.waitForFunction(query => document.querySelector('#search-page-query')?.value === query, query);
}
async function expectedLinks(locator, expected, label) {
  assert.deepEqual(await locator.evaluateAll(items => items.map(item => item.getAttribute('href'))), expected, label);
}
async function assertPublishedResult(page, locale, surface, key = '05') {
  const video = published.find(item => item.key === key);
  const result = page.locator(surface === 'modal' ? '#global-search-results a' : 'main .search-page-result');
  await expectedLinks(result, [routeFor(locale, videoEntryPath(video))], `Episode ${video.episodeLabel} resolves only to its published player at stable guide ${video.lessonId}`);
  assert.equal((await result.locator('strong').innerText()).trim(), translated(locale, videoTitles[key]), 'The complete actual video title survives its question mark');
  const metadata = await result.locator('small').innerText();
  assert.ok(metadata.includes(`${translated(locale, '공개 영상 · 학습 가이드')} ${video.lessonId}`), 'Stable learning guide identity stays in secondary metadata');
  await noOverflow(page, `${surface} search`);
}
async function assertPublishedList(page, locale) {
  const section = page.locator('[data-published-videos]');
  assert.equal(await section.count(), 1, 'Each page has one distinct published video list');
  assert.deepEqual(await section.locator('[data-video-episode]').evaluateAll(items => items.map(item => ({ key: item.dataset.videoKey, episode: item.dataset.videoEpisode, guide: item.dataset.videoGuideId }))), [
    { key: '01', episode: '1', guide: '01' }, { key: '05', episode: '2', guide: '05' },
    { key: '03', episode: '3', guide: '03' }, { key: '04', episode: '4', guide: '04' },
    { key: '06', episode: '5', guide: '06' }, { key: '06-1', episode: '05-1', guide: '06' },
    { key: '02', episode: '6', guide: '02' },
  ], 'Published videos are ordered by publication episode rather than guide number');
  for (const video of published) {
    const link = section.locator(`[data-video-key="${video.key}"] a`);
    assert.equal(await link.getAttribute('href'), routeFor(locale, videoEntryPath(video)));
    assert.equal((await link.locator('h3').innerText()).trim(), translated(locale, videoTitles[video.key]));
    const bounds = await link.boundingBox();
    assert.ok(bounds && bounds.height >= 44 && bounds.width >= 44, 'Published rows have comfortable touch targets');
  }
  const latest = section.locator('[data-latest-published]');
  const isAcademy = new URL(page.url()).pathname === routeFor(locale, '/academy');
  assert.equal(await latest.count(), isAcademy ? 1 : 0, 'Only Academy marks the latest publication');
  if (isAcademy) assert.equal(await latest.locator('xpath=ancestor::li').getAttribute('data-video-key'), '02', 'EP06 is the latest publication while preserving reading guide02');
  await noOverflow(page, 'Published video rows');
}
async function assertPortrait(context, page, locale, route) {
  const selector = route === '/' ? '.hero-feature .feature-image img' : '.academy-brand-visual img';
  const image = page.locator(selector);
  assert.equal(await image.count(), 1);
  await image.evaluate(element => element.decode());
  const currentSrc = await image.evaluate(element => element.currentSrc);
  const selected = (route === '/' ? homeProvenance : provenance).outputs.find(entry => new URL(currentSrc).pathname === entry.file.replace(/^public/, ''));
  assert.ok(selected, `Browser selects an exact approved portrait variant: ${currentSrc}`);
  const response = await context.request.get(currentSrc);
  assert.equal(response.status(), 200);
  const sha256 = createHash('sha256').update(await response.body()).digest('hex');
  assert.equal(sha256, selected.sha256, 'Browser-selected portrait bytes match approved provenance');
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
  portraits.push({ locale, route, width: page.viewportSize().width, source: new URL(currentSrc).pathname, sha256 });
}
async function assertVideo(page, locale, id) {
  const video = published.find(item => item.key === id);
  assert.ok(video, `Known published video ${id}`);
  const lessonVideos = published.filter(item => item.lessonId === video.lessonId);
  assert.deepEqual(await page.locator('.youtube-player iframe').evaluateAll(items => items.map(item => item.getAttribute('src'))), lessonVideos.map(item => `https://www.youtube-nocookie.com/embed/${videoIds[item.key]}`), 'Each published video on the guide renders immediately without a click gate');
  const iframe = page.locator(`.youtube-player iframe[src="https://www.youtube-nocookie.com/embed/${videoIds[id]}"]`);
  assert.equal(await iframe.count(), 1, 'Each distinct video has exactly one player');
  const target = page.locator(`#video-${video.episodeLabel}`);
  assert.equal(await target.count(), 1, 'Each published episode has one exact fragment target');
  assert.equal(await target.locator('iframe').getAttribute('src'), `https://www.youtube-nocookie.com/embed/${videoIds[id]}`);
  assert.equal(await iframe.getAttribute('src'), `https://www.youtube-nocookie.com/embed/${videoIds[id]}`);
  assert.equal(await iframe.getAttribute('title'), translated(locale, videoTitles[id]));
  assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'), false);
  assert.equal((await iframe.getAttribute('allow')).split(';').some(value => value.trim() === 'autoplay'), false);
  const languageId = video.key === video.lessonId ? 'video-original-language' : `video-original-language-${video.episodeLabel}`;
  const source = page.locator(`[id="${languageId}"]`);
  assert.equal((await source.innerText()).trim(), languageLabels[locale]);
  assert.equal(await source.getAttribute('data-media-language'), 'ko');
  assert.equal(await iframe.getAttribute('aria-describedby'), languageId);
  const bounds = await iframe.boundingBox();
  assert.ok(Math.abs(bounds.width / bounds.height - 9 / 16) < 0.02, 'Original portrait video ratio remains');
  await noOverflow(page, 'Video detail');
}
async function stored(page) {
  assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), '["01"]', 'Visiting or continuing a video does not mark a guide read');
  assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '["node-basics"]', 'Existing bookmarks retain their stable IDs');
}

try {
  for (const locale of locales) for (const width of widths) {
    await check(`${locale} ${width}: compact EP02 search resolves only the published node video`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const query of ['EP02', 'EP2', 'EP.02', episodeLabels[locale], ...(locale === 'ko' ? ['EP2노드'] : locale === 'zh-CN' ? ['第2集节点'] : [])]) {
          await searchPage(page, locale, query);
          await assertPublishedResult(page, locale, 'page');
        }
        await page.locator('.global-search-toggle').click();
        for (const query of ['EP02', 'EP2', 'EP.02', episodeLabels[locale], ...(locale === 'ko' ? ['EP2노드'] : locale === 'zh-CN' ? ['第2集节点'] : [])]) {
          await page.locator('#global-search-input').fill(query);
          await assertPublishedResult(page, locale, 'modal');
        }
        await page.keyboard.press('Escape');
        await go(page, locale, '/academy');
        await page.waitForFunction(() => document.querySelector('#academy-search')?.value === '');
        for (const query of ['EP02', 'EP2', 'EP.02', episodeLabels[locale], ...(locale === 'ko' ? ['EP2노드'] : locale === 'zh-CN' ? ['第2集节点'] : [])]) {
          await page.locator('#academy-search').fill(query);
          assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['05']);
          await noOverflow(page, 'Academy episode filtering');
        }
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: EP06 search stays on stable OneAI guide02 across search surfaces`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const query of ['EP06', 'EP6', 'EP.06', '6편', 'EP6 OneAI']) {
          await searchPage(page, locale, query);
          await assertPublishedResult(page, locale, 'page', '02');
        }
        await page.locator('.global-search-toggle').click();
        await page.locator('#global-search-input').fill('EP6 OneAI');
        await assertPublishedResult(page, locale, 'modal', '02');
        await page.keyboard.press('Escape');
        await go(page, locale, '/academy');
        await page.locator('#academy-search').fill('EP.06');
        assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['02']);
        await stored(page);
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: seven published videos are distinct from eight stable learning guides`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const route of ['/', '/academy']) {
          await go(page, locale, route);
          await assertPublishedList(page, locale);
          await assertPortrait(context, page, locale, route);
          if (route === '/academy') {
            assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08']);
            assert.equal((await page.locator('#curriculum-title').innerText()).trim(), translated(locale, '학습 가이드'));
            assert.equal(await page.locator('[data-published-videos] .lesson-list').count(), 0);
          }
          if (locale === 'ko' || locale === 'en') {
            await page.locator('[data-published-videos]').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(output, `${locale}-${width}-${route === '/' ? 'home' : 'academy'}-published.png`) });
          }
        }
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: published 01 to 05 continuation and reading 01 to 02 remain separate`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '/academy/01');
        await assertVideo(page, locale, '01');
        await stored(page);
        const videoNext = page.locator('.academy-video-navigation a');
        await expectedLinks(videoNext, [routeFor(locale, '/academy/05#video-02')], 'EP.01 continues to the actual EP.02 player at guide05');
        assert.equal(await page.locator('.academy-video-navigation').getAttribute('aria-label'), translated(locale, '공개 영상 이어보기'));
        assert.equal(await page.locator('.lesson-pagination > a').last().getAttribute('href'), routeFor(locale, '/academy/02#lesson-summary'));
        assert.ok((await page.locator('.lesson-pagination > a').last().innerText()).includes(`${translated(locale, '다음 학습 가이드 ·')} 02`));
        await videoNext.click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05') && url.hash === '#video-02');
        await assertVideo(page, locale, '05');
        await stored(page);
        await expectedLinks(page.locator('.academy-video-navigation a'), [routeFor(locale, '/academy/01#video-01'), routeFor(locale, '/academy/03#video-03')], 'EP.02 links to the actual EP.01 and EP.03 players');
        assert.equal(await page.locator('.lesson-pagination > a').last().getAttribute('href'), routeFor(locale, '/academy/06#lesson-summary'));
        assert.ok((await page.locator('.lesson-pagination > a').last().innerText()).includes(`${translated(locale, '다음 학습 가이드 ·')} 06`));
        if (locale === 'ko' || locale === 'en') {
          await page.locator('.academy-video-navigation').scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(output, `${locale}-${width}-episode-continuation.png`) });
        }
        await go(page, locale, '/academy/07');
        assert.equal(await page.locator('.academy-video-navigation').count(), 0, 'Unpublished guide invents no video continuation');
        assert.equal(await page.locator('.youtube-player iframe').count(), 0);
        await stored(page);
      } finally { await close(context, page); }
    });
  }
  for (const locale of locales) await check(`${locale}: all seven published episode destinations and continuation links`, async () => {
    const { context, page } = await fixture(390);
    try {
      for (const [index, video] of published.entries()) {
        for (const query of [`EP.${video.episodeLabel}`, `${video.episodeLabel}편`]) {
          await searchPage(page, locale, query);
          await expectedLinks(page.locator('main .search-page-result'), [routeFor(locale, videoEntryPath(video))], 'Each episode resolves only its exact published player anchor');
        }
        await go(page, locale, videoEntryPath(video));
        assert.equal(new URL(page.url()).hash, `#video-${video.episodeLabel}`);
        await assertVideo(page, locale, video.key);
        const neighbors = [published[index - 1], published[index + 1]].filter(Boolean);
        const navigation = page.locator(`[data-video-navigation="${video.key}"]`);
        await expectedLinks(navigation.locator('a'), neighbors.map(item => routeFor(locale, videoEntryPath(item))), 'Video continuation follows publication order, including exact player fragments on the same guide');
        for (const neighbor of neighbors) assert.equal(await navigation.getByRole('link', { name: translated(locale, neighbor.title) }).count(), 1, 'Compact mobile navigation retains each full video title in its accessible name');
        await stored(page);
      }
    } finally { await close(context, page); }
  });
  for (const locale of locales.filter(locale => locale === 'ko' || locale === 'en')) {
    await check(`${locale}: normalized episode variants, boundaries and ordinary topic queries`, async () => {
      const { context, page } = await fixture(390);
      try {
        for (const query of ['EP 02', 'ＥＰ．０２', 'Episode 2', 'EP2 OneAI']) {
          await searchPage(page, locale, query);
          await assertPublishedResult(page, locale, 'page');
        }
        for (const query of ['EP20', 'EP2 wallet']) {
          await searchPage(page, locale, query);
          await expectedLinks(page.locator('main .search-page-result'), [], 'Different episode or unmatched conjunctive term yields no result');
        }
        await searchPage(page, locale, 'node');
        const result = page.locator(`main .search-page-result[href="${routeFor(locale, '/academy/05#video-02')}"]`);
        assert.equal(await result.count(), 1, 'Ordinary topic search still reaches stable node guide05');
        assert.equal((await result.locator('strong').innerText()).trim(), translated(locale, videoTitles['05']));
      } finally { await close(context, page); }
    });
  }
  for (const width of widths) {
    if (!locales.includes('ko')) continue;
    await check(`ko ${width}: published row entry preserves Academy search and category through video continuation`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, 'ko', '/academy');
        await page.getByRole('button', { name: '프로젝트', exact: true }).click();
        await page.locator('#academy-search').fill('EP.01');
        await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'EP.01' && new URLSearchParams(location.search).get('category') === '프로젝트');
        const original = new URL(page.url()).pathname + new URL(page.url()).search;
        await page.locator('[data-published-videos] [data-video-guide-id="01"] a').click();
        await page.waitForURL(url => url.pathname === '/academy/01' && url.hash === '#video-01');
        assert.equal(new URL(page.url()).searchParams.get('from'), original, 'Published row carries its actual filtered Academy origin');
        await page.locator('.academy-video-navigation a').click();
        await page.waitForURL(url => url.pathname === '/academy/05' && url.hash === '#video-02');
        assert.equal(new URL(page.url()).searchParams.get('from'), original);
        await stored(page);
        await page.waitForFunction(original => document.querySelector('.back-link')?.getAttribute('href') === original, original);
        await page.locator('.back-link').click();
        await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.01');
        assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, original);
        assert.equal(await page.getByRole('button', { name: '프로젝트', exact: true }).getAttribute('aria-pressed'), 'true');
      } finally { await close(context, page); }
    });
    await check(`ko ${width}: filter origin, search Back and manual learning state survive video continuation`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, 'ko', '/academy');
        await page.locator('#academy-search').fill('EP.01');
        await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'EP.01');
        const original = new URL(page.url()).pathname + new URL(page.url()).search;
        const row = page.locator('.lesson-list [data-lesson-id="01"]');
        await row.locator('a.lesson-link').click();
        await page.waitForURL(url => url.pathname === '/academy/01');
        assert.equal(new URL(page.url()).searchParams.get('from'), original);
        const next = page.locator('.academy-video-navigation a');
        await page.waitForFunction(original => new URL(document.querySelector('.academy-video-navigation a')?.href || location.href).searchParams.get('from') === original, original);
        await next.focus();
        await pressKey(page, 'Shift+Tab'); await pressKey(page, 'Tab');
        assert.equal(await next.evaluate(element => document.activeElement === element), true, 'Published continuation is reachable in keyboard tab order');
        assert.ok(await next.evaluate(element => parseFloat(getComputedStyle(element).outlineWidth) >= 2), 'Published continuation has a visible keyboard focus');
        const bounds = await next.boundingBox();
        assert.ok(bounds.height >= 44 && bounds.width >= 44);
        await pressKey(page, 'Enter');
        await page.waitForURL(url => url.pathname === '/academy/05' && url.hash === '#video-02');
        assert.equal(new URL(page.url()).searchParams.get('from'), original);
        await page.waitForFunction(original => document.querySelector('.back-link')?.getAttribute('href') === original, original);
        await stored(page);
        const mark = page.locator('.reading-progress button[aria-pressed]');
        assert.equal(await mark.getAttribute('aria-pressed'), 'false');
        await mark.click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '[]').includes('05'), readingKey);
        assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), readingKey), ['01', '05']);
        await page.locator('.back-link').click();
        await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.01');
        assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, original);
        assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['01']);
        await go(page, 'ko', '/');
        await page.locator('.global-search-toggle').click();
        await page.locator('#global-search-input').fill('EP2');
        const searchResult = page.locator('#global-search-results a[href="/academy/05#video-02"]');
        const selectedId = await searchResult.getAttribute('id');
        await searchResult.click();
        await page.waitForURL(url => url.pathname === '/academy/05' && !url.search && url.hash === '#video-02');
        await page.goBack();
        await page.waitForFunction(() => document.querySelector('#global-search-dialog')?.open && document.querySelector('#global-search-input')?.value === 'EP2');
        assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), selectedId);
        assert.equal(await page.locator('#global-search-input').evaluate(element => document.activeElement === element), true);
        await assertPublishedResult(page, 'ko', 'modal');
        await page.screenshot({ path: path.join(output, `ko-${width}-episode-search-back.png`) });
      } finally { await close(context, page); }
    });
  }
  for (const locale of locales) {
    await check(`${locale} 320: published rows and reading links fit narrow screens`, async () => {
      const { context, page } = await fixture(320);
      try {
        for (const route of ['/', '/academy']) { await go(page, locale, route); await assertPublishedList(page, locale); }
        await go(page, locale, '/academy/05');
        await assertVideo(page, locale, '05');
        await page.locator('.academy-video-navigation').scrollIntoViewIfNeeded();
        await noOverflow(page, 'Narrow video continuation');
        if (locale === 'en' || locale === 'es') await page.screenshot({ path: path.join(output, `${locale}-320-episode-continuation.png`) });
      } finally { await close(context, page); }
    });
  }
  for (const locale of locales.filter(locale => locale === 'ko' || locale === 'en')) {
    await check(`${locale} 320: no-JavaScript published rows and video continuation retain useful native links`, async () => {
      const { context, page } = await fixture(320, false);
      try {
        for (const route of ['/', '/academy']) {
          await go(page, locale, route); await assertPublishedList(page, locale);
          if (route === '/academy') assert.equal(await page.locator('.lesson-list article').count(), 8);
        }
        await page.locator('[data-video-guide-id="01"] a').click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/01') && url.hash === '#video-01');
        await assertVideo(page, locale, '01');
        assert.equal(await page.locator('.lesson-pagination > a').last().getAttribute('href'), routeFor(locale, '/academy/02#lesson-summary'));
        await page.locator('.academy-video-navigation a').click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05') && url.hash === '#video-02');
        await assertVideo(page, locale, '05');
        assert.equal(await page.locator('.lesson-pagination > a').last().getAttribute('href'), routeFor(locale, '/academy/06#lesson-summary'));
        await go(page, locale, '/academy/07');
        assert.equal(await page.locator('.academy-video-navigation').count(), 0);
      } finally { await close(context, page); }
    });
  }
  await check('episode discovery honors DNT and GPC without usage or presence requests', async () => assert.deepEqual(privacyRequests, []));
  await check('episode discovery has no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, playerTransport: 'YouTube-only HTML fixture; real embed URLs asserted, playback not tested', results, errors, portraits, privacyRequests }, null, 2) + '\n');
}
