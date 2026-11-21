import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { getSiteHelpCurrentGuide, siteHelpCurrentGuideLabels } from '../src/i18n/site-help-current-guide.ts';

const base = (process.env.TEST_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3017').replace(/\/$/, '');
const origin = new URL(base).origin;
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || allLocales.join(',')).split(',').map(value => value.trim()).filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
assert.ok(locales.length && locales.every(locale => allLocales.includes(locale)), 'TEST_LOCALES must name supported site editions');
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320), 'TEST_WIDTHS must contain CSS viewport widths of at least 320');
if (process.env.ENGINE && !process.env.TEST_BROWSER_ENGINE) process.env.TEST_BROWSER_ENGINE = process.env.ENGINE;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || process.env.REPORT_DIR || fileURLToPath(new URL(`../private-reports/findability-search/${engine}`, import.meta.url)));
const bookmarkKey = 'odyssey-osey-saved-guides-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const resumeContextKey = 'odyssey-osey-academy-resume-context-v1';
const questions = {
  ko: ['노드가 뭐예요', '원금 언제 찾아요'],
  en: ['what is a node', 'when can I get my principal back'],
  'zh-CN': ['节点是什么', '本金什么时候可以取出'],
  ja: ['ノードとは何ですか', '元本はいつ引き出せますか'],
  es: ['qué es un nodo', 'cuándo puedo retirar mi dinero'],
  id: ['apa itu node', 'kapan pokok bisa ditarik'],
  vi: ['node là gì', 'khi nào tôi có thể rút tiền gốc'],
};
const tutorialTitles = {
  'source-check': '출처와 원문 확인하기',
  'term-help': '어려운 용어 뜻 보기',
  'node-comparison': '원하는 노드만 비교하기',
  'staking-period': '스테이킹 기간 비교 방법 · 이전 화면',
  'academy-learning': 'Academy에서 학습하기',
  'search-inquiry': '검색하고 문의하기',
  'language-device': '언어 바꾸고 화면 살펴보기',
};
const results = [], errors = [], observations = [], blockedRequests = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const routeFor = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
const ids = page => page.locator('.library-guide').evaluateAll(items => items.map(item => item.dataset.guideId));

async function visit(page, locale, route) {
  const destination = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, base + destination, { waitUntil: 'networkidle' }), destination);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale, 'The requested language edition remains active');
}

async function libraryReady(page, query) {
  await page.waitForFunction(q => document.querySelector('#guide-search')?.value === q && !document.querySelector('#guide-stage')?.disabled, query);
}

async function guideQuery(page, query, required) {
  await page.locator('#guide-search').fill(query);
  await page.waitForFunction(({ query, required }) => new URL(location.href).searchParams.get('q') === query && required.every(id => document.querySelector(`.library-guide[data-guide-id="${id}"]`)), { query, required });
  return { query, ids: await ids(page), url: page.url() };
}

async function capture(page, label) {
  await page.screenshot({ path: path.join(output, `${label}.png`), animations: 'disabled' });
}

async function fixture(locale, width) {
  const name = `${locale}-${width}`;
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(8000);
  context.setDefaultNavigationTimeout(15000);
  await context.addInitScript(({ bookmarkKey, origin }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    // Fresh context: this fixture saves known guides but never marks a lesson read.
    if (location.origin === origin) localStorage.setItem(bookmarkKey, '["node-basics","staking-howto","rewards-and-withdrawals"]');
  }, { bookmarkKey, origin });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /(?:^|\/)(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) || request.resourceType() === 'media') {
      blockedRequests.push({ fixture: name, method: request.method(), type: request.resourceType(), url: request.url() });
      await route.abort('blockedbyclient');
    } else await route.continue();
  });
  const page = await context.newPage();
  const fixtureErrors = [];
  page.on('pageerror', error => { const record = { fixture: name, url: page.url(), message: error.message }; errors.push(record); fixtureErrors.push(record); });
  const dictionary = locale === 'ko' ? {} : JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
  const t = korean => locale === 'ko' ? korean : dictionary[korean];
  let stage = 'guide question discovery', failure;
  const detail = { locale, width, queries: [], players: [] };
  const started = Date.now();
  try {
    await visit(page, locale, '/guides');
    await libraryReady(page, '');
    for (const [query, required] of [
      [questions[locale][0], ['node-basics']],
      [questions[locale][1], ['staking-howto', 'rewards-and-withdrawals']],
      [t('오디세이와 OneAI는 어떤 역할인가요?'), ['project-overview']],
    ]) detail.queries.push(await guideQuery(page, query, required));

    stage = 'guide filter and URL preservation';
    const params = new URLSearchParams({ q: questions[locale][1], stage: 'start', topic: 'token', saved: '1', sort: 'title', view: 'grid' });
    await visit(page, locale, `/guides?${params}`);
    await libraryReady(page, questions[locale][1]);
    await page.waitForFunction(() => document.querySelectorAll('.library-guide').length === 1 && document.querySelector('.library-guide')?.getAttribute('data-guide-id') === 'staking-howto');
    assert.deepEqual(await ids(page), ['staking-howto'], 'Question intent respects saved, stage and topic restrictions');
    await page.locator('#guide-search').fill(`${questions[locale][1]} 99999`);
    await page.waitForFunction(() => document.querySelectorAll('.library-guide').length === 0);
    assert.equal(await page.locator('[data-recover-filter]').count(), 0, 'An unknown qualifier does not gain intent-based recovery');
    await guideQuery(page, questions[locale][1], ['staking-howto']);
    const preserved = new URL(page.url()).searchParams;
    for (const [key, value] of params) assert.equal(preserved.get(key), value, `${key} remains in the library URL`);
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    detail.filteredUrl = page.url();
    await page.locator('.library-guide').scrollIntoViewIfNeeded();
    await capture(page, `${name}-filtered-guide`);

    stage = 'global tutorial discovery and actual library navigation';
    await page.locator('.global-search-toggle:not(:disabled)').click();
    await page.locator('#global-search-dialog').waitFor({ state: 'visible' });
    for (const query of [t('사이트 이용 영상'), t('원하는 노드만 비교하기')]) {
      await page.locator('#global-search-input').fill(query);
      const result = page.locator('#search-result-page-site-help-videos');
      await result.waitFor({ state: 'visible' });
      assert.equal(await result.getAttribute('href'), routeFor(locale, '/support#site-help-videos'));
      assert.equal(await page.locator(`#global-search-results a[href="${routeFor(locale, '/support#site-help-videos')}"]`).count(), 1, 'Seven localized topics share one tutorial search entry');
      assert.equal(await result.locator('strong').first().innerText(), t('사이트 이용 영상'));
      detail.queries.push({ query, tutorialHref: await result.getAttribute('href') });
    }
    await page.locator('#search-result-page-site-help-videos').click();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.hash === '#site-help-videos');
    const heading = page.locator('#site-help-videos');
    await heading.waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const heading = document.querySelector('#site-help-videos');
      const box = heading?.getBoundingClientRect(), header = document.querySelector('.site-header')?.getBoundingClientRect();
      return box && box.top >= (header?.bottom || 0) - 2 && box.bottom <= innerHeight;
    });
    detail.libraryLanding = { url: page.url(), heading: await heading.innerText(), box: await heading.boundingBox(), focused: await heading.evaluate(element => document.activeElement === element) };
    assert.equal(await page.locator('[data-site-help-video-library] [data-help-video-open]').count(), 7);
    await capture(page, `${name}-tutorial-library`);

    stage = 'localized tutorial players';
    for (const [kind, title] of Object.entries(tutorialTitles)) {
      const launcher = page.locator(`[data-site-help-video-library] [data-help-video-kind="${kind}"]`);
      const currentGuide = getSiteHelpCurrentGuide(kind, locale);
      const currentLabels = siteHelpCurrentGuideLabels[locale];
      assert.ok((await launcher.innerText()).includes(currentGuide?.title ?? t(title)), `${kind}: visible localized title`);
      await launcher.click();
      const dialog = page.locator(`[data-help-video-dialog][open][data-help-video-active-kind="${kind}"]`);
      await dialog.waitFor({ state: 'visible' });
      if (currentGuide) {
        assert.equal(await dialog.getAttribute('data-help-entry-view'), 'guide');
        assert.equal(await dialog.locator('[data-help-current-step]').count(), 3);
        assert.equal(await dialog.locator('[data-help-video-player]').count(), 0, 'Retired guidance never mounts media by default');
        assert.equal(await dialog.locator('[data-help-current-link]').getAttribute('href'), routeFor(locale, currentGuide.href));
        await dialog.locator('[data-help-video-archive]').click();
        assert.equal(await dialog.getAttribute('data-help-entry-view'), 'video');
        assert.ok((await dialog.locator('[data-help-archive-warning]').innerText()).includes(currentGuide.warning));
      }
      const player = dialog.locator('[data-help-video-player]');
      const version = kind === 'node-comparison' && locale === 'ja' ? 3 : 2;
      const expected = `/media/usage-${kind}-${locale}-v${version}`;
      assert.equal(await player.getAttribute('src'), `${expected}.mp4`, `${kind}: selected page-language recording`);
      assert.equal(await player.getAttribute('poster'), `${expected}.${kind === 'source-check' ? 'webp' : 'jpg'}`, `${kind}: matching localized poster`);
      const videoTitle = currentGuide ? `${currentGuide.title} · ${currentLabels.archiveTitle}` : t(title);
      assert.equal(await player.getAttribute('aria-label'), videoTitle);
      assert.equal(await dialog.locator('h2').innerText(), videoTitle);
      detail.players.push({ kind, src: await player.getAttribute('src'), title: await dialog.locator('h2').innerText() });
      if (currentGuide) {
        await dialog.locator('[data-help-current-back]').click();
        assert.equal(await dialog.getAttribute('data-help-entry-view'), 'guide');
        assert.equal(await dialog.locator('[data-help-video-player]').count(), 0);
        assert.equal(await dialog.locator('h2').evaluate(element => document.activeElement === element), true);
      }
      await pressKey(page, 'Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await launcher.evaluate(element => document.activeElement === element), true, 'Closing a guide or video returns focus to the launcher');
    }

    stage = 'same-page Support search preserves the FAQ query and Back restoration';
    await visit(page, locale, '/support?q=node#faq');
    await page.locator('.global-search-toggle:not(:disabled)').click();
    const supportQuery = t('원하는 노드만 비교하기');
    await page.locator('#global-search-input').fill(supportQuery);
    const supportResult = page.locator('#search-result-page-site-help-videos');
    await supportResult.waitFor({ state: 'visible' });
    assert.equal(await supportResult.getAttribute('href'), '#site-help-videos', 'The same-page tutorial result uses a fragment destination');
    await supportResult.click();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.hash === '#site-help-videos' && url.searchParams.get('q') === 'node');
    await page.waitForFunction(() => document.activeElement?.id === 'site-help-videos');
    detail.samePageLibrary = { url: page.url(), focused: await heading.evaluate(element => document.activeElement === element) };
    await page.goBack();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.hash === '#faq' && url.searchParams.get('q') === 'node');
    await page.locator('#global-search-dialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#global-search-input').inputValue(), supportQuery, 'Back restores the exact tutorial search');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), 'search-result-page-site-help-videos', 'Back restores the selected library result');
    await pressKey(page, 'Escape');
    await page.locator('#global-search-dialog').waitFor({ state: 'hidden' });

    stage = 'full search page tutorial discovery';
    const query = t('출처와 원문 확인하기');
    await visit(page, locale, `/search?${new URLSearchParams({ q: query })}`);
    await page.waitForFunction(q => document.querySelector('#search-page-query')?.value === q, query);
    const fullResult = page.locator(`.search-page-result[href="${routeFor(locale, '/support#site-help-videos')}"]`);
    await fullResult.waitFor({ state: 'visible' });
    assert.equal(await fullResult.count(), 1);

    stage = 'guide visit to real Academy navigation and recent badge';
    await visit(page, locale, '/guides/node-conditions?learning=nodes');
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || 'null')?.guideId === 'node-conditions', resumeContextKey);
    if (width < 1000) {
      await page.locator('#menu-toggle:not(:disabled)').click();
      await page.locator(`#mobile-navigation > a[href="${routeFor(locale, '/academy')}"]`).click();
    } else await page.locator(`.desktop-nav > a[href="${routeFor(locale, '/academy')}"]`).click();
    await page.waitForURL(url => url.pathname === routeFor(locale, '/academy'));
    await page.locator('[data-academy-results]').waitFor();
    const resume = page.locator('.academy-resume a.button').first();
    await page.waitForFunction(href => document.querySelector('.academy-resume a.button')?.getAttribute('href') === href, routeFor(locale, '/guides/node-conditions?learning=nodes'));
    assert.equal(await resume.getAttribute('href'), routeFor(locale, '/guides/node-conditions?learning=nodes'));
    assert.equal(await page.locator('[data-resume-lesson]').count(), 0, 'Guide-only visit does not label an unvisited lesson as recent');
    assert.equal(await page.locator('#lesson-resume-05').count(), 0, 'Lesson 05 has no incorrect recent badge');
    assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuenow'), '0');
    const readIds = await page.evaluate(key => JSON.parse(localStorage.getItem(key) || '[]'), readKey);
    assert.deepEqual(readIds, [], 'Navigation never auto-completes a lesson');
    detail.recent = { resumeHref: await resume.getAttribute('href'), badges: await page.locator('[data-resume-lesson]').count(), readIds };
    await page.locator('[data-lesson-id="05"]').scrollIntoViewIfNeeded();
    await capture(page, `${name}-guide-recent`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal overflow at the tested width');
    await waitForDocumentRequests(page);
    assert.deepEqual(fixtureErrors, [], 'No browser runtime errors');
  } catch (error) {
    failure = error;
    try {
      detail.failureState = await page.evaluate(() => ({ url: location.href,
        active: { tag: document.activeElement?.tagName, id: document.activeElement?.id, className: document.activeElement?.className },
        libraryHeading: document.querySelector('#site-help-videos')?.getBoundingClientRect().toJSON(),
        openDialogs: [...document.querySelectorAll('dialog[open]')].map(dialog => dialog.id),
      }));
    } catch {}
    try { await capture(page, `${name}-failure`); } catch {}
  } finally {
    try { await waitForDocumentRequests(page); }
    catch (error) { failure ??= error; }
    await context.close();
  }
  if (!failure && fixtureErrors.length) failure = new Error(`Browser runtime errors including cleanup: ${JSON.stringify(fixtureErrors)}`);
  observations.push(detail);
  const result = { name, status: failure ? 'FAIL' : 'PASS', ms: Date.now() - started, stage: failure ? stage : 'complete', ...(failure ? { message: failure.stack || String(failure) } : {}) };
  results.push(result);
  console.log(`${result.status} ${name}${failure ? ` (${stage}): ${failure.message}` : ''}`);
  if (failure) process.exitCode = 1;
}

try {
  for (const locale of locales) for (const width of widths) await fixture(locale, width);
} finally {
  await browser.close();
  if (errors.length) process.exitCode = 1;
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine, locales, widths, results, errors, observations, blockedRequests, limits: 'Native browser UI and configured recording/poster verification only; media bytes are blocked and no audio playback is evaluated.' }, null, 2));
  console.log(`Findability search report: ${output}`);
}
