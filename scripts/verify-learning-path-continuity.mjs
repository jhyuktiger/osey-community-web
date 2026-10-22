import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { getTopicLearningPath, learningTopicIds, topicLearningContentHref } from '../src/lib/learning-path-context.ts';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/learning-path-continuity');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',').filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const supported = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
assert.ok(locales.length && locales.every(locale => supported.includes(locale)));
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320));
const results = [], measurements = [], errors = [], privacy = [];
const noScriptPages = new WeakSet();
const origin = new URL(base).origin;
const localPreview = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname);
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const fixtureState = localPreview ? { [readingKey]: '["01"]', [savedKey]: '["node-basics"]' } : { [readingKey]: null, [savedKey]: null };
const videoIds = { '01': 'lgdE_U85d4I', '05': 'ZnJChR1Oc10', '03': 'mBJbeowHO_I', '04': '6fuUSlkWnpc', '06': 'lq0XpqfWpg4', '06-1': 'DM4ZV21jXyM' };
const videoOrder = ['01', '05', '03', '04', '06', '06-1'];
const publishedVideos = getPublishedVideos(lessons);
const videoEntryPath = video => `/academy/${video.lessonId}#video-${video.episodeLabel}`;
assert.deepEqual(publishedVideos.map(video => video.key), videoOrder);
assert.deepEqual(publishedVideos.map(video => video.youtubeUrl), videoOrder.map(key => `https://www.youtube.com/shorts/${videoIds[key]}`));
const lessonOrder = ['01', '02', '03', '04', '05', '06', '07', '08'];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(fragment => fragment && name.includes(fragment))) return;
  try {
    const detail = await run();
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

async function fixture(width, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce',
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, ...options,
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(fixtureState).filter(([, value]) => value !== null).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(5000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  await context.route(/https:\/\/(?:static\.)?cloudflareinsights\.com\//u, route => route.abort());
  await context.route(/\/cdn-cgi\/rum(?:\?|$)/u, route => route.abort());
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  const page = await context.newPage();
  if (options.javaScriptEnabled === false) noScriptPages.add(page);
  const requests = [];
  page.on('request', request => requests.push({ url: request.url(), method: request.method(), headers: request.allHeaders(), request }));
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message, stack: error.stack }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page, requests };
}

async function go(page, locale, route) {
  const url = base + routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, url, { waitUntil: 'networkidle' }), url);
  await waitForDocumentRequests(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function learningState(page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);
}

async function assertPrivate(page, requests) {
  const state = await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl }));
  if (!noScriptPages.has(page)) assert.deepEqual(state, { dnt: '1', gpc: true });
  const firstParty = await Promise.all(requests.filter(request => new URL(request.url).origin === origin).map(async entry => ({
    url: entry.url, method: entry.method, headers: await entry.headers,
    resourceType: entry.request.resourceType(), failure: entry.request.failure(), responseStatus: (await entry.request.response())?.status() ?? null,
  })));
  assert.ok(firstParty.length, 'The real first-party document was requested');
  // With JavaScript disabled, Chromium reports its CSP-blocked script preload
  // as a Request containing only a referrer. It has no response and never goes
  // onto the wire. Keep that evidence separate from actual outgoing requests.
  const blockedScripts = firstParty.filter(request => noScriptPages.has(page) && request.resourceType === 'script' && request.failure?.errorText === 'csp' && request.responseStatus === null);
  const outgoing = firstParty.filter(request => !blockedScripts.includes(request));
  const missingHeaders = outgoing.filter(request => request.headers.dnt !== '1' || request.headers['sec-gpc'] !== '1');
  if (missingHeaders.length) privacy.push({ url: page.url(), missingHeaders });
  for (const request of outgoing) {
    assert.equal(request.headers.dnt, '1', `${request.url}: DNT request header`);
    assert.equal(request.headers['sec-gpc'], '1', `${request.url}: GPC request header`);
  }
  const synthetic = firstParty.filter(request => /\/api\/(?:usage|presence)(?:\/|$|\?)/u.test(new URL(request.url).pathname));
  assert.deepEqual(synthetic, [], 'Opted-out browser checks create no usage/presence requests');
  privacy.push({ url: page.url(), javaScriptEnabled: !noScriptPages.has(page), dntHeader: '1', gpcHeader: '1', dnt: state.dnt, gpc: state.gpc, firstPartyRequests: outgoing.length, cspBlockedScripts: blockedScripts.map(request => ({ url: request.url, failure: request.failure, responseStatus: request.responseStatus })), syntheticRequests: synthetic.length });
}

async function closeFixture(context, page, requests) {
  try { await waitForDocumentRequests(page); await assertPrivate(page, requests); }
  finally { await context.close(); }
}

async function noOverflow(page, stage) {
  const geometry = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  measurements.push({ stage, url: page.url(), ...geometry });
  assert.ok(geometry.documentWidth <= geometry.width + 1, `${stage}: document fits ${geometry.width}px`);
  return geometry;
}

async function selectedTopic(page, topic) {
  await page.waitForFunction(id => document.querySelector(`[data-learning-topic="${id}"]`)?.getAttribute('aria-pressed') === 'true', topic);
  assert.equal(await page.locator('[data-learning-topic][aria-pressed="true"]').count(), 1);
  assert.equal(new URL(page.url()).searchParams.get('topic'), topic);
  assert.equal(new URL(page.url()).hash, '#learning-interests');
}

async function summaryEntry(page, { keyboard = false } = {}) {
  assert.equal(new URL(page.url()).hash, '#lesson-summary');
  await page.waitForFunction(() => document.activeElement?.id === 'lesson-summary');
  await page.waitForFunction(() => {
    const target = document.getElementById('lesson-summary')?.getBoundingClientRect();
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    return target && header && target.top >= header.bottom + 8 && target.top < header.bottom + 200;
  });
  const geometry = await page.locator('#lesson-summary').evaluate(element => ({
    top: element.getBoundingClientRect().top, focusVisible: element.matches(':focus-visible'),
    outlineWidth: parseFloat(getComputedStyle(element).outlineWidth), outlineStyle: getComputedStyle(element).outlineStyle,
  }));
  if (keyboard) {
    assert.equal(geometry.focusVisible, true, 'The keyboard entry retains a visible focus destination');
    assert.ok(geometry.outlineWidth >= 2 && geometry.outlineStyle !== 'none');
  }
  measurements.push({ stage: 'summary-focus', url: page.url(), ...geometry });
  assert.deepEqual(await learningState(page), fixtureState, 'Navigation does not mark read or change saved guides');
}

async function switchLanguage(page, destination) {
  await page.locator('[data-language-switcher] summary').click();
  await waitForDocumentRequests(page);
  await page.locator(`[data-language-switcher] a[hreflang="${destination}"]`).click();
  await page.waitForFunction(locale => document.documentElement.lang === locale, destination);
  await waitForDocumentRequests(page);
}

async function hrefEquals(link, expected) {
  assert.equal(await link.count(), 1, `One link leads to ${expected}`);
  assert.equal(await link.getAttribute('href'), expected);
}

async function contextualPage(page, locale, topic, index) {
  const references = getTopicLearningPath(topic);
  const item = references[index];
  await page.waitForURL(url => url.pathname === routeFor(locale, `/${item.kind === 'lesson' ? 'academy' : 'guides'}/${item.id}`) && url.searchParams.get('learning') === topic);
  assert.equal(new URL(page.url()).pathname, routeFor(locale, `/${item.kind === 'lesson' ? 'academy' : 'guides'}/${item.id}`));
  assert.equal(new URL(page.url()).searchParams.get('learning'), topic);
  await page.locator(`[data-learning-path="${topic}"]`).waitFor();
  const returns = page.locator(`[data-learning-path-return="${topic}"]`);
  assert.equal(await returns.count(), item.kind === 'lesson' ? 1 : 2);
  assert.deepEqual(await returns.evaluateAll(links => links.map(link => link.getAttribute('href'))), Array.from({ length: item.kind === 'lesson' ? 1 : 2 }, () => routeFor(locale, `/start?topic=${topic}#learning-interests`)));
  assert.equal(await page.locator('.lesson-pagination, .lesson-next-step').count(), 0, 'The topic has one continuation sequence');
  if (index < references.length - 1) {
    await hrefEquals(page.locator('[data-learning-path-next]'), topicLearningContentHref(topic, references[index + 1], locale));
    assert.equal(await page.locator('[data-learning-path-terminal]').count(), 0);
  } else {
    assert.equal(await page.locator('[data-learning-path-next]').count(), 0);
    await page.locator('[data-learning-path-terminal]').waitFor();
    await hrefEquals(page.locator('[data-learning-path-finish]'), routeFor(locale, `/start?topic=${topic}#learning-interests`));
  }
  if (index > 0) await hrefEquals(page.locator('[data-learning-path-previous]'), topicLearningContentHref(topic, references[index - 1], locale));
  if (item.kind === 'lesson') await summaryEntry(page);
  await noOverflow(page, `${locale} ${topic} step ${index + 1}`);
  assert.deepEqual(await learningState(page), fixtureState);
}

try {
  for (const locale of locales) await check(`${locale} browserBack restores selected nodes topic`, async () => {
    const { context, page, requests } = await fixture(390);
    try {
      await go(page, locale, '/start');
      await page.locator('[data-learning-topic="nodes"]').click();
      await page.locator('[data-learning-recommendation="nodes:lesson:05"]').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
      await contextualPage(page, locale, 'nodes', 0);
      await waitForDocumentRequests(page);
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForURL(url => url.pathname === routeFor(locale, '/start'));
      await waitForDocumentRequests(page);
      await page.screenshot({ path: path.join(output, `${locale}-390-browser-back.png`) });
      assert.equal(await page.locator('[data-learning-topic="nodes"]').getAttribute('aria-pressed'), 'true', 'Browser Back restores the selected nodes topic');
      assert.equal(new URL(page.url()).searchParams.get('topic'), 'nodes');
      assert.equal(new URL(page.url()).hash, '#learning-interests');
      assert.deepEqual(await learningState(page), fixtureState);
      await page.goForward({ waitUntil: 'networkidle' });
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
      await contextualPage(page, locale, 'nodes', 0);
      await waitForDocumentRequests(page);
      await page.reload({ waitUntil: 'networkidle' });
      await contextualPage(page, locale, 'nodes', 0);
      await page.locator('[data-learning-path-return="nodes"]').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/start'));
      await selectedTopic(page, 'nodes');
    } finally { await closeFixture(context, page, requests); }
  });

  for (const [localeIndex, locale] of locales.entries()) {
    await check(`${locale} 320 topic URLs keyboard and selection history`, async () => {
      const { context, page, requests } = await fixture(320);
      try {
        await go(page, locale, '/start');
        for (const topic of learningTopicIds) {
          const button = page.locator(`[data-learning-topic="${topic}"]`);
          await button.focus(); await pressKey(page, 'Enter');
          await selectedTopic(page, topic);
          assert.ok((await button.boundingBox()).height >= 44, 'Topic choices have 44px touch targets');
          assert.equal(await button.evaluate(element => element === document.activeElement && element.matches(':focus-visible')), true, 'Keyboard selection keeps visible focus on its topic choice');
          const references = getTopicLearningPath(topic);
          for (const item of references) await hrefEquals(page.locator(`[data-learning-recommendation="${topic}:${item.kind}:${item.id}"]`), topicLearningContentHref(topic, item, locale));
          assert.equal(await page.locator('[data-learning-recommendation]').count(), 3);
          await noOverflow(page, `${locale} 320 selected ${topic}`);
        }
        const selectedHistoryLength = await page.evaluate(() => history.length);
        await page.locator('[data-learning-topic="oneai"]').click();
        assert.equal(await page.evaluate(() => history.length), selectedHistoryLength, 'Selecting the same topic does not add history churn');
        await waitForDocumentRequests(page);
        await page.goBack(); await selectedTopic(page, 'rewards');
        await waitForDocumentRequests(page);
        await page.goForward(); await selectedTopic(page, 'oneai');
        await waitForDocumentRequests(page);
        await page.reload({ waitUntil: 'networkidle' }); await selectedTopic(page, 'oneai');
        assert.equal(await page.evaluate(() => history.length), selectedHistoryLength, 'Reload does not rewrite the selected topic');
        await page.screenshot({ path: path.join(output, `${locale}-320-topics.png`) });
        assert.deepEqual(await learningState(page), fixtureState);
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 390 complete topic forward sequence and terminal return`, async () => {
      const topic = learningTopicIds[localeIndex % learningTopicIds.length];
      const { context, page, requests } = await fixture(390);
      try {
        await go(page, locale, `/start?topic=${topic}#learning-interests`);
        await selectedTopic(page, topic);
        const first = getTopicLearningPath(topic)[0];
        await page.locator(`[data-learning-recommendation="${topic}:${first.kind}:${first.id}"]`).click();
        for (let index = 0; index < 3; index++) {
          await contextualPage(page, locale, topic, index);
          if (index < 2) {
            const next = page.locator('[data-learning-path-next]');
            assert.ok((await next.boundingBox()).height >= 44, 'Path continuation has a 44px touch target');
            await next.click();
          }
        }
        await page.screenshot({ path: path.join(output, `${locale}-390-${topic}-terminal.png`) });
        await page.locator('[data-learning-path-finish]').click();
        await selectedTopic(page, topic);
        return { topic, path: getTopicLearningPath(topic), terminalReturn: new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash };
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 1440 fresh deep links and language roundtrip retain exact context`, async () => {
      const other = locale === 'en' ? 'ko' : 'en';
      const { context, page, requests } = await fixture(1440);
      try {
        await go(page, locale, '/start?topic=nodes#learning-interests');
        await selectedTopic(page, 'nodes');
        await switchLanguage(page, other); await selectedTopic(page, 'nodes');
        assert.equal(new URL(page.url()).pathname, routeFor(other, '/start'));
        await switchLanguage(page, locale); await selectedTopic(page, 'nodes');
        await go(page, locale, '/academy/05?learning=nodes#lesson-summary');
        await contextualPage(page, locale, 'nodes', 0);
        await switchLanguage(page, other); await contextualPage(page, other, 'nodes', 0);
        await switchLanguage(page, locale); await contextualPage(page, locale, 'nodes', 0);
        await page.locator('[data-learning-path-return="nodes"]').click(); await selectedTopic(page, 'nodes');
        await go(page, locale, '/guides/issuance-supply?learning=ods');
        await contextualPage(page, locale, 'ods', 1);
        await hrefEquals(page.locator('[data-learning-path-next]'), routeFor(locale, '/guides/computing-power?learning=ods'));
        assert.equal(await page.locator('[data-learning-path] a[href*="return-pool"]').count(), 0, 'ODS continues to computing power');
        await page.locator('[data-learning-path-next]').click(); await contextualPage(page, locale, 'ods', 2);
        await page.locator('[data-learning-path-finish]').click(); await selectedTopic(page, 'ods');
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 390 reading library focuses summary and preserves its filtered origin`, async () => {
      const { context, page, requests } = await fixture(390);
      try {
        await go(page, locale, '/academy');
        assert.deepEqual(await page.locator('.lesson-list [data-lesson-id]').evaluateAll(items => items.map(item => item.dataset.lessonId)), lessonOrder);
        assert.deepEqual(await page.locator('[data-published-videos] [data-video-key]').evaluateAll(items => items.map(item => item.dataset.videoKey)), videoOrder);
        assert.deepEqual(await page.locator('[data-published-videos] [data-video-guide-id]').evaluateAll(items => items.map(item => item.dataset.videoGuideId)), ['01', '05', '03', '04', '06', '06']);
        await page.locator('#academy-search').fill('EP.02');
        await page.waitForFunction(() => document.querySelectorAll('.lesson-list [data-lesson-id]').length === 1);
        const entry = page.locator('[data-lesson-id="05"] .lesson-link');
        const href = new URL(await entry.getAttribute('href'), base);
        assert.equal(href.hash, '#lesson-summary');
        assert.equal(href.searchParams.get('from'), routeFor(locale, '/academy?q=EP.02'));
        assert.equal(href.searchParams.has('learning'), false);
        await entry.focus(); await pressKey(page, 'Enter');
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
        await summaryEntry(page, { keyboard: true });
        assert.equal(await page.locator('[data-learning-path]').count(), 0);
        assert.deepEqual(await page.locator('.lesson-pagination a').evaluateAll(links => links.map(link => new URL(link.href).pathname)), [routeFor(locale, '/academy/04'), routeFor(locale, '/academy/06')]);
        assert.deepEqual(await page.locator('.academy-video-navigation a').evaluateAll(links => links.map(link => new URL(link.href).pathname)), [routeFor(locale, '/academy/01'), routeFor(locale, '/academy/03')]);
        await page.screenshot({ path: path.join(output, `${locale}-390-reading-summary.png`) });
        await page.locator('.back-link').click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy'));
        await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.02');
        assert.deepEqual(await page.locator('.lesson-list [data-lesson-id]').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['05']);
        assert.deepEqual(await learningState(page), fixtureState);
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 1440 published video entry keeps all six video IDs and the eight reading guides`, async () => {
      const { context, page, requests } = await fixture(1440);
      try {
        for (const video of publishedVideos) {
          await go(page, locale, '/academy');
          const entry = page.locator(`[data-published-videos] [data-video-key="${video.key}"] a`);
          const expectedHref = routeFor(locale, videoEntryPath(video));
          assert.equal(await entry.getAttribute('href'), expectedHref, 'Each video entry reaches its own primary or supplementary player anchor');
          await entry.click(); await page.waitForURL(url => url.pathname === routeFor(locale, `/academy/${video.lessonId}`));
          assert.equal(new URL(page.url()).hash, new URL(expectedHref, base).hash);
          assert.equal(new URL(page.url()).searchParams.has('learning'), false);
          const iframe = page.locator(`.youtube-player iframe[src="https://www.youtube-nocookie.com/embed/${videoIds[video.key]}"]`);
          await iframe.waitFor();
          assert.equal(await iframe.count(), 1);
          const target = page.locator(`#video-${video.episodeLabel}`);
          assert.equal(await target.count(), 1, 'The linked video fragment has one rendered target');
          assert.equal(await target.locator('iframe').getAttribute('src'), `https://www.youtube-nocookie.com/embed/${videoIds[video.key]}`);
          const guideVideos = publishedVideos.filter(item => item.lessonId === video.lessonId);
          assert.deepEqual(await page.locator('.youtube-player iframe').evaluateAll(items => items.map(item => item.getAttribute('src'))), guideVideos.map(item => `https://www.youtube-nocookie.com/embed/${videoIds[item.key]}`));
          assert.notEqual(await page.evaluate(() => document.activeElement?.id), 'lesson-summary');
          assert.deepEqual(await learningState(page), fixtureState);
        }
        return { videoOrder, videoIds, lessonOrder };
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 1440 invalid duplicate malformed and wrong-page topic context falls back`, async () => {
      const { context, page, requests } = await fixture(1440);
      try {
        for (const search of ['learning=unknown', 'learning=nodes&learning=nodes', 'learning=nodes&learning=ods', 'learning=ods', 'learning=%ZZ', 'learning=%6eodes%00']) {
          await go(page, locale, `/academy/05?${search}`);
          assert.equal(await page.locator('[data-learning-path], [data-learning-path-return]').count(), 0, search);
          assert.equal(await page.locator('.lesson-pagination').count(), 1, 'Ordinary guide sequence remains available');
          assert.equal(new URL(await page.locator('.back-link').getAttribute('href'), base).pathname, routeFor(locale, '/academy'));
        }
        for (const search of ['topic=unknown', 'topic=nodes&topic=nodes', 'topic=%ZZ']) {
          await go(page, locale, `/start?${search}#learning-interests`);
          assert.equal(await page.locator('[data-learning-topic="overview"]').getAttribute('aria-pressed'), 'true');
        }
        for (const search of ['learning=ods', 'learning=nodes&learning=nodes', 'learning=%ZZ']) {
          await go(page, locale, `/guides/node-basics?${search}`);
          assert.equal(await page.locator('[data-learning-path], [data-learning-path-return]').count(), 0, search);
          assert.equal(await page.locator('.guide-reading-nav').count(), 1, 'The ordinary guide contents remain available');
        }
        await go(page, locale, '/academy/05?learning=ods#lesson-summary');
        await switchLanguage(page, locale === 'en' ? 'ko' : 'en');
        assert.equal(new URL(page.url()).searchParams.has('learning'), false, 'Language switching drops invalid membership');
        assert.deepEqual(await learningState(page), fixtureState);
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} 390 JavaScript-disabled reading and video baselines remain usable`, async () => {
      const { context, page, requests } = await fixture(390, { javaScriptEnabled: false });
      try {
        await go(page, locale, '/academy');
        const entry = page.locator('[data-lesson-id="05"] .lesson-link');
        assert.equal(new URL(await entry.getAttribute('href'), base).hash, '#lesson-summary');
        await entry.click(); await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
        await summaryEntry(page);
        assert.equal(await page.locator('.youtube-player iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/ZnJChR1Oc10');
        await noOverflow(page, `${locale} no JavaScript reading`);
        await go(page, locale, '/academy');
        await page.locator('[data-published-videos] [data-video-guide-id="05"] a').click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
        assert.equal(new URL(page.url()).hash, '#video-02');
        assert.equal(await page.locator('.youtube-player iframe').count(), 1);
        assert.equal(await page.locator('#video-02[data-academy-video-anchor="video-02"] iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/ZnJChR1Oc10');
      } finally { await closeFixture(context, page, requests); }
    });

    await check(`${locale} approved Academy seal photo fits mobile and desktop`, async () => {
      const provenanceFile = process.env.TEST_PORTRAIT_PROVENANCE || 'assets/brand/osey-academy-guide-seal-v2-provenance.json';
      const provenance = JSON.parse(await fs.readFile(provenanceFile, 'utf8'));
      const hash = bytes => createHash('sha256').update(bytes).digest('hex');
      assert.equal(hash(await fs.readFile(provenance.privateOriginal)), provenance.sha256);
      for (const key of ['reference', 'insert', 'alternateInsert', 'prompt']) {
        const source = provenance[key];
        assert.equal(hash(await fs.readFile(source.file)), source.sha256, `The retained ${key} matches its provenance`);
      }
      for (const item of provenance.outputs) assert.equal(hash(await fs.readFile(item.file)), item.sha256);
      const { context, page, requests } = await fixture(widths[0]);
      try {
        await go(page, locale, '/academy');
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await waitForDocumentRequests(page);
          const frame = page.locator('.academy-brand-visual');
          const portrait = frame.locator('img');
          await portrait.evaluate(image => image.decode());
          const currentSrc = await portrait.evaluate(image => image.currentSrc);
          const selected = provenance.outputs.find(item => new URL(currentSrc).pathname === item.file.replace(/^public/u, ''));
          assert.ok(selected, 'The browser selects an approved seal composite variant');
          const response = await context.request.get(currentSrc);
          assert.equal(response.status(), 200);
          assert.equal(hash(await response.body()), selected.sha256);
          const geometry = await portrait.evaluate(image => {
            const imageBox = image.getBoundingClientRect(), frameBox = image.parentElement.getBoundingClientRect();
            const ratio = image.naturalWidth / image.naturalHeight;
            const width = Math.min(imageBox.width, imageBox.height * ratio), height = width / ratio;
            return { image: imageBox.toJSON(), frame: frameBox.toJSON(), objectFit: getComputedStyle(image).objectFit,
              photo: { x: imageBox.x + (imageBox.width - width) / 2, y: imageBox.y + (imageBox.height - height) / 2, width, height },
              viewport: innerWidth };
          });
          assert.equal(geometry.objectFit, 'contain', 'The entire approved photo, including palm and seal, stays visible');
          assert.ok(geometry.frame.x >= 0 && geometry.frame.right <= width + 1);
          assert.ok(geometry.photo.x >= geometry.frame.x - 1 && geometry.photo.y >= geometry.frame.y - 1);
          assert.ok(geometry.photo.x + geometry.photo.width <= geometry.frame.right + 1);
          assert.ok(geometry.photo.y + geometry.photo.height <= geometry.frame.bottom + 1);
          // Bounds observed independently in the approved 1586×992 composite.
          // The selected bytes and contain geometry prove this palm-side mark
          // remains inside every responsive frame, without image-only DOM overlays.
          const seal = {
            x: geometry.photo.x + geometry.photo.width * 176 / 1586,
            y: geometry.photo.y + geometry.photo.height * 253 / 992,
            width: geometry.photo.width * 242 / 1586,
            height: geometry.photo.height * 242 / 992,
          };
          assert.ok(seal.x >= geometry.frame.x && seal.y >= geometry.frame.y);
          assert.ok(seal.x + seal.width <= geometry.frame.right && seal.y + seal.height <= geometry.frame.bottom);
          assert.ok(seal.width >= 40, 'The Academy seal keeps a recognizable size at 320px');
          measurements.push({ stage: 'approved-seal-photo', locale, width, variant: selected.file, sha256: selected.sha256, seal, ...geometry });
          await noOverflow(page, `${locale} ${width} seal photo`);
          await frame.scrollIntoViewIfNeeded();
          await page.screenshot({ path: path.join(output, `${locale}-${width}-academy-seal.png`) });
        }
        if (localeIndex === 0) {
          await go(page, locale, '/');
          for (const width of widths) {
            await page.setViewportSize({ width, height: 900 }); await waitForDocumentRequests(page);
            await page.locator('.feature-image img').evaluate(image => image.decode());
            assert.equal(await page.locator('.feature-image img').evaluate(image => getComputedStyle(image).objectFit), 'contain');
            await noOverflow(page, `${width} home seal photo`);
            await page.locator('.feature-image').scrollIntoViewIfNeeded();
            await page.screenshot({ path: path.join(output, `${locale}-${width}-home-seal.png`) });
          }
        }
        return { provenanceFile, sourceSha256: provenance.sha256 };
      } finally { await closeFixture(context, page, requests); }
    });
  }
  await check('approved photo fallback keeps mobile and desktop frame geometry', async () => {
    const locale = locales[0];
    const blockedComposite = /\/brand\/(?:static\/)?osey-academy-guide-seal-v2[^/]*\.webp(?:\?|$)/u;
    const reports = [];
    for (const width of [320, 1440]) {
      const baseline = await fixture(width);
      let before;
      try {
        await go(baseline.page, locale, '/academy');
        await baseline.page.locator('.academy-brand-visual img').evaluate(image => image.decode());
        before = await baseline.page.locator('.academy-brand-visual').boundingBox();
      } finally { await closeFixture(baseline.context, baseline.page, baseline.requests); }
      // WebKit retains decoded images across a reload. A fresh context makes
      // the failure real, with interception installed before the first load.
      const { context, page, requests } = await fixture(width);
      const intercepted = [];
      await context.route(blockedComposite, route => { intercepted.push(route.request().url()); return route.abort(); });
      try {
        await go(page, locale, '/academy');
        await page.waitForFunction(() => document.querySelector('.academy-brand-visual img')?.getAttribute('src')?.includes('/brand/osey-brand.webp'));
        await page.locator('.academy-brand-visual img').evaluate(image => image.decode());
        assert.ok(intercepted.length, 'The composite was actually requested and aborted before fallback');
        const after = await page.locator('.academy-brand-visual').boundingBox();
        for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[key] - after[key]) <= 1, `Image fallback preserves frame ${key}`);
        await noOverflow(page, `${width} approved photo fallback`);
        assert.deepEqual(await learningState(page), fixtureState);
        await page.locator('.academy-brand-visual').scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(output, `${locale}-${width}-academy-fallback.png`) });
        reports.push({ width, before, after, intercepted });
      } finally { await closeFixture(context, page, requests); }
    }
    return reports;
  });
  if (process.env.TEST_USAGE_PROBE === '1') await check('LOCAL actual-export native topic clicks each reach the intercepted collector', async () => {
    assert.ok(localPreview, 'The opt-in collector probe can run only against a local loopback preview');
    const context = await browser.newContext({
      viewport: { width: 390, height: 900 }, reducedMotion: 'reduce',
      extraHTTPHeaders: { DNT: '0' },
    });
    context.setDefaultTimeout(5000);
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '0' });
      Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => false });
    });
    await context.route(/https:\/\/(?:static\.)?cloudflareinsights\.com\//u, route => route.abort());
    await context.route(/\/cdn-cgi\/rum(?:\?|$)/u, route => route.abort());
    const events = [], presence = [];
    await context.route(url => url.origin === origin && url.pathname === '/api/usage', async route => {
      events.push(route.request().postDataJSON());
      await route.fulfill({ status: 204 });
    });
    await context.route(url => url.origin === origin && url.pathname === '/api/presence', async route => {
      presence.push(route.request().method());
      await route.fulfill({ status: 204 });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push({ url: page.url(), message: error.message, stack: error.stack }));
    const responses = [], consoleMessages = [], failedRequests = [];
    page.on('response', response => {
      if (new URL(response.url()).origin !== origin) return;
      responses.push({ url: response.url(), status: response.status(), contentType: response.headers()['content-type'] });
      if (response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
    });
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) consoleMessages.push({ type: message.type(), text: message.text() }); });
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), failure: request.failure() }));
    try {
      await go(page, locales[0], '/start');
      for (const topic of ['nodes', 'ods', 'staking']) {
        await page.locator(`[data-learning-topic="${topic}"]`).click();
        try { await selectedTopic(page, topic); }
        catch (error) {
          measurements.push({ stage: 'local-collector-failure', topic, url: page.url(), selected: await page.locator('[data-learning-topic][aria-pressed="true"]').getAttribute('data-learning-topic'), events, responses, consoleMessages, failedRequests });
          await page.screenshot({ path: path.join(output, 'local-collector-failure.png') });
          throw error;
        }
      }
      await waitForDocumentRequests(page);
      assert.deepEqual(events.filter(event => event.event === 'learning_topic').map(event => event.target), ['nodes', 'ods', 'staking'], 'Every native topic selection is collected after history changes');
      return { interceptedOnly: true, topicEvents: events.filter(event => event.event === 'learning_topic'), totalInterceptedEvents: events.length, interceptedPresenceRequests: presence.length };
    } finally { await waitForDocumentRequests(page); await context.close(); }
  });
  await check('no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
  assert.ok(results.length, 'TEST_CASE must select at least one check');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, results, measurements, errors, privacy }, null, 2) + '\n');
}
