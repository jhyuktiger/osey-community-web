import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { usageVideoIds } from '../src/i18n/usage-events.ts';
import { youtubeVideoId } from '../src/lib/safety.ts';
import { learningTopicIds, getTopicLearningLinks } from '../src/i18n/topic-learning.ts';
import { topicLearningLabels } from '../src/i18n/topic-learning-labels.ts';
import { nodePolicyComparisonLabels } from '../src/i18n/node-policy-comparison-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/learning-content-release');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const baseline = process.env.TEST_BASELINE === '1';
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const guides = JSON.parse(await fs.readFile('src/data/guides.json', 'utf8'));
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, text) => locale === 'ko' ? text : dictionaries[locale]?.[text] || text;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const published = getPublishedVideos(lessons);
const videoEntryPath = video => `/academy/${video.lessonId}#video-${video.episodeLabel}`;
assert.deepEqual(published.map(video => youtubeVideoId(video.youtubeUrl)).sort(), [...usageVideoIds].sort(), 'All currently published videos retain their release references');
assert.equal(lessons.length, 8, 'Publishing another video never creates a ninth reading guide');
const results = [], errors = [], privacyRequests = [], portraits = [], measurements = [], screenshots = [];
const checkedLinks = new Map();
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, { theme = 'light', javaScriptEnabled = true } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme, javaScriptEnabled,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: readingKey, value: '["01"]' }, { name: savedKey, value: '["node-basics"]' },
      { name: 'odyssey-concept-theme', value: theme },
    ] }] },
  });
  // Every UI fixture, local or public, opts out before application code runs.
  // It must neither create usage events nor add synthetic presence heartbeats.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(window, 'doNotTrack', { get: () => '1', configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true, configurable: true });
  });
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname)) {
    // Cloudflare's existing RUM is independent of the site's optional collector.
    await context.route(/https:\/\/static\.cloudflareinsights\.com\/|\/cdn-cgi\/rum(?:\?|$)/, route => route.abort());
  }
  context.setDefaultTimeout(5000);
  context.on('request', request => {
    if (new URL(request.url()).origin === new URL(base).origin && /\/api\/(usage|presence)(?:\/|$)/.test(new URL(request.url()).pathname)) privacyRequests.push({ url: request.url(), method: request.method() });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page };
}
async function close(context, page) { await waitForDocumentRequests(page); await context.close(); }
async function noOverflow(page, label = 'Document') {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${label} has no horizontal document overflow`);
}
async function go(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' }), route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await noOverflow(page, `${locale} ${route}`);
}
async function stored(page) {
  assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), '["01"]', 'Learning navigation preserves read guide IDs');
  assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '["node-basics"]', 'Learning navigation preserves saved guide IDs');
}
async function target44(locator, label) {
  const box = await locator.boundingBox();
  assert.ok(box && box.height >= 44 && box.width >= 44, `${label} has a minimum 44px target`);
}
async function screenshot(page, name) {
  const file = path.join(output, name + '.png');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: file }); screenshots.push(file);
}
async function validDestination(context, href, locale, title) {
  if (!checkedLinks.has(href)) {
    const response = await context.request.get(base + href);
    assert.equal(response.status(), 200, `Localized recommendation destination ${href}`);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${locale}"`), `Recommendation ${href} retains its locale`);
    checkedLinks.set(href, html);
  }
  const html = checkedLinks.get(href);
  assert.ok(html.includes(title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')) || html.includes(title), `Recommendation title belongs to ${href}`);
}
async function topicGuide(context, page, locale, width) {
  await go(page, locale, '/start#learning-interests');
  const root = page.locator('#learning-interests');
  const labels = topicLearningLabels[locale];
  assert.equal(await root.locator('[data-learning-topic]').count(), 6, 'All six learning topics render');
  assert.equal(await root.locator('h2').innerText(), labels.title);
  assert.equal(await root.locator('section').getAttribute('lang'), locale);
  await page.waitForFunction(() => document.activeElement?.id === 'learning-interests');
  assert.deepEqual(await root.locator('[data-learning-topic]').evaluateAll(items => items.map(item => item.dataset.learningTopic)), learningTopicIds);
  for (const [index, topic] of learningTopicIds.entries()) {
    const button = root.locator(`[data-learning-topic="${topic}"]`);
    assert.equal((await button.innerText()).trim(), labels.topics[topic].label);
    await target44(button, `${locale} ${topic}`);
    if (index === 1) {
      await root.locator('[data-learning-topic="overview"]').focus(); await pressKey(page, 'Tab');
      assert.equal(await button.evaluate(element => document.activeElement === element), true, 'Topic choices follow normal keyboard tab order');
      assert.ok(await button.evaluate(element => parseFloat(getComputedStyle(element).outlineWidth) >= 2), 'Topic choice has visible keyboard focus');
      await pressKey(page, 'Space');
    } else if (index % 2) { await button.focus(); await pressKey(page, 'Enter'); }
    else await button.click();
    await page.waitForFunction(topic => document.querySelector(`[data-learning-topic="${topic}"]`)?.getAttribute('aria-pressed') === 'true', topic);
    assert.equal(await root.locator('[aria-pressed="true"]').count(), 1, 'Exactly one topic is selected');
    const resultsId = await button.getAttribute('aria-controls');
    const region = page.locator(`[id="${resultsId}"]`);
    assert.ok((await region.innerText()).includes(labels.topics[topic].description));
    assert.equal((await region.getByRole('status').innerText()).trim(), `${labels.topics[topic].label} · ${labels.recommendations}`);
    assert.deepEqual(await region.locator('aside li').allInnerTexts(), [...labels.topics[topic].checks]);
    const expected = getTopicLearningLinks(topic, lessons.map(item => ({ ...item, title: translated(locale, item.title) })), guides.map(item => ({ ...item, title: translated(locale, item.title) })), locale);
    const links = region.locator('[data-learning-recommendation]');
    assert.deepEqual(await links.evaluateAll(items => items.map(item => ({ key: item.dataset.learningRecommendation, href: item.getAttribute('href'), title: item.querySelector('strong').textContent }))), expected.map(item => ({ key: `${topic}:${item.kind}:${item.id}`, href: item.href, title: item.title })));
    assert.equal(await links.count(), 3, 'Each topic offers one summary and two existing guides');
    for (const [index, link] of (await links.all()).entries()) {
      await target44(link, 'Recommendation');
      await validDestination(context, expected[index].href, locale, expected[index].title);
    }
    await noOverflow(page, `${locale} ${width} ${topic} selected`);
  }
  const details = page.locator('details').filter({ has: page.locator('.start-steps') });
  assert.equal(await details.count(), 1, 'Full start sequence remains a native disclosure');
  assert.equal(await details.evaluate(element => element.open), false, 'Full steps start collapsed');
  assert.equal((await details.locator('summary').innerText()).trim(), translated(locale, '전체 시작 순서 보기'));
  await target44(details.locator('summary'), 'Full start sequence');
  await details.locator('summary').focus(); await pressKey(page, 'Space');
  assert.equal(await details.evaluate(element => element.open), true, 'Keyboard expands the full start sequence');
  assert.equal(await details.locator('.start-steps > li:visible').count(), 5, 'All original start steps remain accessible');
  await details.locator('summary').click();
  await stored(page);
  if (locale === 'ko' || locale === 'en') {
    await root.locator('[data-learning-topic="nodes"]').click();
    await root.locator('h2').click();
    await root.scrollIntoViewIfNeeded();
    await screenshot(page, `${locale}-${width}-learning-topics`);
  }
}
async function policyComparison(page, locale, width, route, id) {
  await go(page, locale, `${route}#${id}`);
  const section = page.locator(`#${id}[data-policy-comparison]`), labels = nodePolicyComparisonLabels[locale];
  assert.equal(await section.count(), 1, 'The before-and-after comparison is present');
  assert.equal(await section.getAttribute('lang'), locale);
  assert.equal((await section.locator('h2').innerText()).trim(), labels.title);
  const visible = await section.innerText();
  for (const text of [labels.targetPrefix + '2026.11.08' + labels.targetSuffix, labels.retained, labels.rateNote, labels.postponedPrefix + '2026.11.01' + labels.postponedSuffix]) assert.ok(visible.includes(text), `Visible policy context: ${text}`);
  assert.deepEqual(await section.locator('thead th[scope="col"]').allInnerTexts(), [labels.benefit, labels.before, labels.after]);
  assert.deepEqual(await section.locator('tbody th[scope="row"]').allInnerTexts(), [...labels.items]);
  const rows = section.locator('tbody tr');
  assert.equal(await rows.count(), 2, 'The adjustment applies separately to two benefits');
  for (const row of await rows.all()) {
    assert.deepEqual(await row.locator('td').allInnerTexts(), ['25%', '20%']);
  }
  assert.equal(await section.locator('time[datetime="2026-11-08"]').count(), 1, 'The common effective date is shown once');
  assert.ok(await section.locator('time[datetime="2026-11-08"]').isVisible());
  assert.equal(await section.locator('time[datetime="2026-10-16"]').count(), 1, 'Only the original notice has the known announcement date');
  const details = section.locator('details'), summary = details.locator('summary');
  assert.equal(await details.evaluate(element => element.open), false, 'Secondary applicability text starts collapsed');
  await target44(summary, 'Policy context disclosure');
  await summary.focus(); await pressKey(page, 'Enter');
  assert.equal(await details.evaluate(element => element.open), true);
  assert.equal((await details.locator('p').first().innerText()).trim(), labels.applicability);
  await noOverflow(page, 'Expanded policy comparison');
  await summary.click();
  const source = section.locator('[data-policy-source="node-benefits-2026-11"]');
  assert.equal(await source.getAttribute('href'), '/sources/odyssey-node-benefits-postponement-notice.jpg');
  assert.equal(await source.getAttribute('target'), '_blank');
  assert.match(await source.getAttribute('rel'), /noopener/);
  assert.ok((await source.innerText()).includes(labels.openSource));
  const sourceMetadata = section.locator(`#${id}-source-meta`);
  assert.ok(await sourceMetadata.isVisible());
  assert.equal(await source.getAttribute('aria-describedby'), `${id}-source-meta`);
  assert.ok((await sourceMetadata.innerText()).includes(labels.sourceFormat));
  assert.ok((await sourceMetadata.innerText()).includes(labels.newTab));
  assert.equal(await sourceMetadata.locator('[data-media-kind="document"]').getAttribute('data-media-language'), 'ko');
  await target44(source, 'Original notice source');
  const sourceResponse = await page.context().request.get(base + await source.getAttribute('href'));
  assert.equal(sourceResponse.status(), 200);
  assert.match(sourceResponse.headers()['content-type'], /^image\/png/);
  const measure = await section.evaluate(element => { const box = element.getBoundingClientRect(); return { width: box.width, height: box.height, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth }; });
  assert.ok(measure.scrollWidth <= measure.clientWidth + 1, 'Compact comparison has no internal overflow');
  measurements.push({ locale, width, route, ...measure });
  await stored(page);
  if (locale === 'ko' || locale === 'en') {
    await section.locator('h2').click();
    await section.evaluate(element => element.scrollIntoView({ block: 'start' }));
    await screenshot(page, `${locale}-${width}-${id}`);
  }
}
async function portrait(context, page, locale, route) {
  const image = page.locator(route === '/' ? '.hero-feature .feature-image img' : '.academy-brand-visual img');
  await image.evaluate(element => element.decode());
  const src = await image.evaluate(element => element.currentSrc);
  const approved = (route === '/' ? homeProvenance : provenance).outputs.find(item => new URL(src).pathname === item.file.replace(/^public/, ''));
  assert.ok(approved, `Approved portrait selected: ${src}`);
  const response = await context.request.get(src);
  assert.equal(response.status(), 200);
  const sha256 = createHash('sha256').update(await response.body()).digest('hex');
  assert.equal(sha256, approved.sha256, 'Approved portrait bytes remain unchanged');
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
  portraits.push({ locale, width: page.viewportSize().width, route, source: new URL(src).pathname, sha256 });
}
async function publishedAndState(context, page, locale, width) {
  for (const route of ['/', '/academy']) {
    await go(page, locale, route);
    const section = page.locator('[data-published-videos]');
    assert.equal(await section.count(), 1);
    const rows = section.locator('[data-video-episode]');
    assert.deepEqual(await rows.evaluateAll(items => items.map(item => ({ key: item.dataset.videoKey, episode: item.dataset.videoEpisode, guide: item.dataset.videoGuideId }))),
      published.map(video => ({ key: video.key, episode: video.episodeLabel.includes('-') ? video.episodeLabel : String(video.videoEpisode), guide: video.lessonId })));
    for (const video of published) {
      const link = section.locator(`[data-video-key="${video.key}"] a`);
      assert.equal(await link.getAttribute('href'), routeFor(locale, videoEntryPath(video)));
      assert.equal((await link.locator('h3').innerText()).trim(), translated(locale, video.title));
      if (locale === 'ko') assert.equal(await link.locator('h3').evaluate(element => getComputedStyle(element).wordBreak), 'keep-all', 'Korean video titles preserve whole-word wrapping');
      await target44(link, 'Published episode');
    }
    await portrait(context, page, locale, route);
    if (route === '/') {
      assert.equal((await page.locator('.feature-caption h2').innerText()).trim(), translated(locale, lessons[0].title), 'Home first caption follows the current lesson title');
      assert.equal((await page.locator('.feature-caption p').innerText()).trim(), translated(locale, lessons[0].subtitle), 'Home first caption follows the current lesson subtitle');
    } else assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), lessons.map(item => item.id), 'Eight stable learning guide IDs remain');
    await stored(page); await noOverflow(page);
  }
  await go(page, locale, '/search?q=EP02');
  await page.waitForFunction(() => document.querySelector('#search-page-query')?.value === 'EP02');
  const result = page.locator('main .search-page-result');
  assert.deepEqual(await result.evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, '/academy/05#video-02')], 'Episode search retains guide 05 identity and targets its actual player');
  assert.equal((await result.locator('strong').innerText()).trim(), translated(locale, published[1].title));
  await stored(page);
  await page.locator('.global-search-toggle').click();
  await page.locator('#global-search-input').fill('EP.03');
  await page.waitForFunction(href => [...document.querySelectorAll('#global-search-results a')].some(item => item.getAttribute('href') === href), routeFor(locale, '/academy/03#video-03'));
  assert.deepEqual(await page.locator('#global-search-results a').evaluateAll(items => items.map(item => item.getAttribute('href'))), [routeFor(locale, '/academy/03#video-03')]);
  await page.keyboard.press('Escape');
  await noOverflow(page, 'Search results'); await stored(page);
}

try {
  if (baseline) {
    const { context, page } = await fixture(390);
    try {
      await check('baseline: topic guide requires six topic controls', async () => { await go(page, 'ko', '/start'); assert.equal(await page.locator('[data-learning-topic]').count(), 6); });
      await check('baseline: source comparison exposes before and after terms', async () => { await go(page, 'ko', '/nodes'); assert.equal(await page.locator('#node-policy[data-policy-comparison]').count(), 1); });
      await check('baseline: current published videos retain eight learning guides', async () => { await go(page, 'ko', '/academy'); assert.equal(await page.locator('[data-published-videos] [data-video-episode]').count(), published.length); });
    } finally { await close(context, page); }
  } else {
    for (const locale of locales) for (const width of widths) {
      const { context, page } = await fixture(width);
      try {
        await check(`${locale} ${width}: topic choices, localized recommendations, keyboard and full steps`, () => topicGuide(context, page, locale, width));
        await check(`${locale} ${width}: node policy before-and-after facts, applicability and original source`, () => policyComparison(page, locale, width, '/nodes', 'node-policy'));
        await check(`${locale} ${width}: update guide embeds the compact source comparison`, () => policyComparison(page, locale, width, '/guides/update-check', 'guide-policy-comparison'));
        await check(`${locale} ${width}: current public videos, dynamic home caption, approved portrait, search and saved state`, () => publishedAndState(context, page, locale, width));
      } finally { await close(context, page); }
    }
    for (const width of [390, 1440].filter(width => widths.includes(width))) await check(`${width}: dark topic guide and both policy comparisons`, async () => {
      const { context, page } = await fixture(width, { theme: 'dark' });
      try {
        for (const [route, selector, name] of [['/start', '#learning-interests', 'topics'], ['/nodes', '#node-policy', 'nodes-policy'], ['/guides/update-check', '#guide-policy-comparison', 'guide-policy']]) {
          await go(page, 'ko', route);
          assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
          await page.locator(selector).scrollIntoViewIfNeeded();
          if (route === '/start') await page.locator('[data-learning-topic="nodes"]').click();
          else await page.locator(`${selector} summary`).click();
          await page.locator(`${selector} h2`).click();
          await page.locator(selector).evaluate(element => element.scrollIntoView({ block: 'start' }));
          await noOverflow(page, 'Dark layout'); await screenshot(page, `ko-${width}-${name}-dark`);
        }
        await stored(page);
      } finally { await close(context, page); }
    });
    await check('320: full steps and source context work without JavaScript', async () => {
      const { context, page } = await fixture(320, { javaScriptEnabled: false });
      try {
        await go(page, 'ko', '/start');
        assert.equal(await page.locator('[data-learning-recommendation]').count(), 3, 'Default learning path is server rendered');
        const details = page.locator('details').filter({ has: page.locator('.start-steps') });
        await details.locator('summary').click();
        assert.equal(await details.locator('.start-steps > li:visible').count(), 5);
        await go(page, 'ko', '/nodes'); await page.locator('#node-policy summary').click();
        assert.equal(await page.locator('#node-policy details').evaluate(element => element.open), true);
        await noOverflow(page);
      } finally { await close(context, page); }
    });
    await check('all UI fixtures honor DNT and GPC without usage or presence requests', async () => { assert.deepEqual(privacyRequests, []); });
    await check('local application responses and client runtime are error free', async () => { assert.deepEqual(errors, []); });
    if (process.env.TEST_SCREENSHOTS === '1') await check('review screenshots: clean focus, topic and source comparisons, current public videos', async () => {
      for (const locale of locales) for (const width of widths) for (const theme of (process.env.TEST_SCREENSHOT_THEMES || 'light,dark').split(',')) {
        const { context, page } = await fixture(width, { theme });
        try {
          const surfaces = [['/start', '#learning-interests', 'learning-topics'], ['/nodes', '#node-policy', 'node-policy'], ['/guides/update-check', '#guide-policy-comparison', 'guide-policy-comparison'], ['/', '[data-published-videos]', 'home-public-videos'], ['/academy', '[data-published-videos]', 'academy-public-videos']];
          for (const [route, selector, name] of surfaces.filter(([, , name]) => process.env.TEST_SCREENSHOT_SURFACE !== 'videos' || name.includes('public-videos'))) {
            await go(page, locale, route);
            const section = page.locator(selector);
            if (route === '/start') await page.locator('[data-learning-topic="nodes"]').click();
            await section.locator('h2').click();
            await section.evaluate(element => element.scrollIntoView({ block: 'start' }));
            await screenshot(page, `${locale}-${width}-${name}-${theme}-review`);
            const sectionFile = path.join(output, `${locale}-${width}-${name}-${theme}-section.png`);
            await section.screenshot({ path: sectionFile }); screenshots.push(sectionFile);
          }
        } finally { await close(context, page); }
      }
    });
  }
} finally {
  await browser.close();
  const summary = { base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', baseline, checkedAt: new Date().toISOString(), results, errors, privacyRequests, portraits, measurements, screenshots, checkedDestinations: [...checkedLinks.keys()] };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(`${results.filter(result => result.status === 'PASS').length}/${results.length} checks passed; ${errors.length} application errors; ${privacyRequests.length} telemetry requests. Reports: ${output}`);
}
