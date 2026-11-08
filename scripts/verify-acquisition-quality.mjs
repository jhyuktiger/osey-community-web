import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Visible purpose and acquisition entry acceptance checks, rather than a copy
// of the component's CSS. Real YouTube observations are recorded separately.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const baseline = process.env.TEST_BASELINE === '1';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/acquisition-quality/${baseline ? 'before' : local ? 'local' : 'public'}-${engine}`);
const widths = (process.env.TEST_WIDTHS || (baseline ? '390,1440' : '320,390,430,1440')).split(',').map(Number);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const channelUrl = 'https://www.youtube.com/@Osey-j7t';
const videoFacts = [
  ['01', '01', '01', 'lgdE_U85d4I'], ['05', '05', '02', 'ZnJChR1Oc10'],
  ['03', '03', '03', 'mBJbeowHO_I'], ['04', '04', '04', '6fuUSlkWnpc'],
  ['06', '06', '05', 'lq0XpqfWpg4'], ['06-1', '06', '05-1', 'DM4ZV21jXyM'],
];
const photoHashes = {
  '/brand/osey-academy-guide-seal-v2.webp': '23377a11fbc6fa9542014732c24ab3e2ce87f4fa0867defd8addbce733d92988',
  '/brand/static/osey-academy-guide-seal-v2-640.webp': 'b51f53cb82cec892c9f31003264ab4685be98c69ff2f7725c1b641952637504b',
  '/brand/static/osey-academy-guide-seal-v2-1086.webp': '94b94c375864ef1b47d86140acebb2334472ad8a600f2d3707eaca1c1e64b822',
};
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
const homePhotoHashes = Object.fromEntries(homeProvenance.outputs.map(asset => [asset.file.replace(/^public/, ''), asset.sha256]));
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(l => l !== 'ko').map(async l => [l, JSON.parse(await fs.readFile(`src/i18n/messages/${l}.json`, 'utf8'))])));
const translate = (locale, value) => locale === 'ko' ? value : dictionaries[locale]?.[value] || value;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const readingKeys = ['odyssey-osey-reading-progress-v1', 'odyssey-osey-saved-guides-v1'];
const results = [], measurements = [], screenshots = [], errors = [], privacyRequests = [], requests = [], settleFailures = [], photos = [];
let browser;
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(filter => name.includes(filter)) && !/^(privacy:|transport:)/u.test(name)) return;
  try { const detail = await run(); results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, theme = 'light') {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', colorScheme: theme, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(6000);
  await context.addInitScript(({ origin, theme }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme);
  }, { origin, theme });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin && /\/api\/(?:usage|presence)(?:\/|$)/u.test(url.pathname)) { privacyRequests.push(url.href); return route.abort(); }
    if (url.origin !== origin) {
      if (request.isNavigationRequest() && /(^|\.)(?:youtube(?:-nocookie)?\.com)$/u.test(url.hostname)) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><title>YouTube transport isolated for geometry QA</title><body style="margin:0;background:#151515;color:#bbb;display:grid;place-items:center;height:100vh;font:12px system-ui">YouTube transport isolated for geometry QA</body></html>' });
      return route.abort();
    }
    if (/\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname)) return route.abort();
    return route.continue();
  });
  const page = await context.newPage(), outgoing = [];
  page.on('request', request => { if (new URL(request.url()).origin === origin) { const item = { request }; requests.push(item); outgoing.push(item); } });
  page.on('pageerror', error => errors.push({ kind: 'pageerror', url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ kind: 'response', url: response.url(), status: response.status() }); });
  return { context, page, outgoing };
}
async function close(f) {
  try { await waitForDocumentRequests(f.page); for (const item of f.outgoing) item.headers = await item.request.allHeaders(); }
  catch (error) { settleFailures.push({ url: f.page.url(), message: error.message }); throw error; }
  finally { await f.context.close(); }
}
async function go(page, locale, route) {
  let response = await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' });
  if (!response) response = await page.reload({ waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.locator('main').waitFor(); await fit(page);
  return response;
}
async function fit(page, region) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No document horizontal overflow');
  if (region) assert.equal(await region.evaluate(e => e.scrollWidth > e.clientWidth + 1), false, 'No clipped horizontal content in video region');
}
async function unchangedState(page) { assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), readingKeys), [null, null], 'No reading or saved records are seeded or changed'); }
async function capture(locator, name) { const file = path.join(output, `${name}.png`); await locator.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file); }
async function target44(locator, label) { const r = await locator.boundingBox(); assert.ok(r && r.width >= 44 && r.height >= 44, `${label} is at least 44px: ${JSON.stringify(r)}`); }

async function presentation(page, locale, width, theme = 'light') {
  await go(page, locale, '/academy');
  const section = page.locator('[data-published-videos]'), heading = section.locator('h2');
  const channel = section.locator(`a[href="${channelUrl}"]`);
  const rows = section.locator('li[data-video-key]');
  const cues = await rows.evaluateAll((elements, expected) => elements.map(row => {
    const candidates = [...row.querySelectorAll('span')].filter(e => [expected.short, expected.full].includes(e.textContent.trim()));
    return { key: row.dataset.videoKey, candidates: candidates.map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { text: e.textContent.trim(), width: r.width, height: r.height, visible: r.width > 2 && r.height >= 12 && s.display !== 'none' && s.visibility !== 'hidden' && s.clipPath === 'none' && s.clip === 'auto', ariaHidden: e.getAttribute('aria-hidden') }; }) };
  }), { short: translate(locale, '영상·요약'), full: translate(locale, '영상·요약 보기') });
  const value = { locale, width, theme, channelCount: await channel.count(), cues, heading: await heading.boundingBox(), region: await section.boundingBox() };
  if (await channel.count()) value.channel = await channel.boundingBox();
  measurements.push(value);
  if (locale === 'ko' || locale === 'es') await capture(section, `${locale}-${width}-${theme}-academy-published`);
  return { section, rows, channel, value };
}
async function channelContract(page, locale, value) {
  assert.equal(value.channelCount, 1, 'The Academy published-video heading offers its channel entry');
  const channel = page.locator('[data-published-videos]').locator(`a[href="${channelUrl}"]`);
  assert.equal(await channel.getAttribute('target'), '_blank'); assert.match(await channel.getAttribute('rel'), /noopener/u); assert.match(await channel.getAttribute('rel'), /noreferrer/u);
  await target44(channel, 'Heading channel link');
  const snapshot = await channel.ariaSnapshot();
  assert.ok(snapshot.includes('OSEY YouTube') && snapshot.includes(translate(locale, '새 탭에서 열림')), 'Channel identifies OSEY YouTube and announces its new-tab behavior');
  // Screenshots can scroll a tall list into view. Compare fresh rectangles in
  // the same viewport rather than mixing pre-capture and post-capture offsets.
  const section = page.locator('[data-published-videos]');
  const [first, heading, region, box] = await Promise.all([section.locator('li').first().boundingBox(), section.locator('h2').boundingBox(), section.boundingBox(), channel.boundingBox()]);
  assert.ok(box.y + box.height <= first.y + 1 && box.y >= heading.y - 16, 'Channel is available beside or below the heading, before the first video');
  assert.ok(box.x >= region.x - 1 && box.x + box.width <= region.x + region.width + 1, 'Heading channel target remains within its region');
}
async function purposeContract(page, locale, width, value) {
  assert.equal(value.cues.length, 6);
  if (width <= 760) for (const row of value.cues) assert.ok(row.candidates.some(c => c.text === translate(locale, '영상·요약') && c.visible), `${row.key}: a short video/summary purpose is visibly readable on mobile`);
  const rows = page.locator('[data-published-videos] li[data-video-key]');
  for (const row of await rows.all()) {
    const link = row.locator('a'); await target44(link, 'Published video entry');
    const accessible = (await link.ariaSnapshot()).split('\n')[0];
    const full = translate(locale, '영상·요약 보기');
    assert.equal(accessible.split(full).length - 1, 1, 'The full existing video/summary purpose occurs exactly once in the accessible link name');
    const shortCues = row.locator('[data-published-purpose]');
    if (await shortCues.count()) assert.ok((await shortCues.getAttribute('aria-hidden')) === 'true', 'Supplementary visible shorthand does not duplicate the accessible purpose');
    assert.equal(await link.locator('a, button, input, select, textarea').count(), 0, 'Video entries contain no nested interactive targets');
  }
  await fit(page, page.locator('[data-published-videos]')); await unchangedState(page);
}
async function identityAndPhoto(page, locale, route) {
  await go(page, locale, route);
  const section = page.locator('[data-published-videos]'), rows = section.locator('li[data-video-key]');
  assert.deepEqual(await rows.evaluateAll(es => es.map(e => [e.dataset.videoKey, e.dataset.videoGuideId])), videoFacts.map(v => [v[0], v[1]]));
  for (const [key, guide, episode] of videoFacts) {
    const href = new URL(await section.locator(`[data-video-key="${key}"] a`).getAttribute('href'), base);
    assert.equal(href.pathname + href.hash, routeFor(locale, `/academy/${guide}#video-${episode}`));
    assert.equal(href.searchParams.get('from'), route === '/academy' ? routeFor(locale, '/academy') : null);
  }
  if (route === '/') {
    assert.equal(await section.locator(`a[href="${channelUrl}"]`).count(), 0, 'Home retains its existing published-list hierarchy');
    assert.equal(await section.locator('[data-latest-published]').count(), 0, 'Academy latest metadata is not added to home');
    await purposeContract(page, locale, page.viewportSize().width, { cues: await rows.evaluateAll((es, label) => es.map(row => ({ key: row.dataset.videoKey, candidates: [...row.querySelectorAll('span')].filter(e => e.textContent.trim() === label).map(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { text: label, visible: r.width > 2 && r.height >= 12 && s.visibility !== 'hidden' && s.display !== 'none' && s.clipPath === 'none' && s.clip === 'auto' }; }) })), translate(locale, '영상·요약')) });
  } else {
    assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(es => es.map(e => e.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08']);
    assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuemax'), '8');
  }
  const image = page.locator(route === '/' ? '.feature-image img' : '.academy-brand-visual img');
  await image.evaluate(e => e.decode());
  const src = await image.evaluate(e => e.currentSrc), pathname = new URL(src).pathname;
  const approvedHashes = route === '/' ? homePhotoHashes : photoHashes;
  assert.ok(approvedHashes[pathname], 'The route-specific approved OSEY photo is selected');
  const bytes = await page.evaluate(async url => [...new Uint8Array(await (await fetch(url)).arrayBuffer())], src);
  assert.equal(createHash('sha256').update(Buffer.from(bytes)).digest('hex'), approvedHashes[pathname], 'The served photo bytes retain the approved hash');
  assert.equal(await image.evaluate(e => getComputedStyle(e).objectFit), 'contain');
  photos.push({ locale, route, src, sha256: approvedHashes[pathname] });
  if (locale === 'ko') await capture(page.locator(route === '/' ? '.feature-image' : '.academy-brand-visual'), `${route === '/' ? 'home' : 'academy'}-${page.viewportSize().width}-approved-photo`);
  await fit(page); await unchangedState(page);
}
async function anchored(page, hash) {
  await page.waitForURL(url => url.hash === hash);
  await page.waitForFunction(hash => { const target = document.getElementById(hash.slice(1)), r = target?.getBoundingClientRect(), h = document.querySelector('.site-header')?.getBoundingClientRect(); return r && document.activeElement === target && r.top >= (h?.bottom || 0) + 8 && r.top < innerHeight - 80; }, hash);
}
async function journeys(page) {
  await go(page, 'ko', '/academy?q=EP05');
  const link = page.locator('[data-published-videos] [data-video-key="06"] a');
  const href = new URL(await link.getAttribute('href'), base); assert.equal(href.searchParams.get('from'), '/academy?q=EP05'); assert.equal(href.hash, '#video-05');
  await link.focus(); await pressKey(page, 'Enter'); await anchored(page, '#video-05');
  await page.goBack(); await page.locator('#academy-search').waitFor(); assert.equal(await page.locator('#academy-search').inputValue(), 'EP05');
  await go(page, 'ko', '/academy/06?learning=rewards#video-05'); await anchored(page, '#video-05');
  const next = page.locator('[data-video-navigation="06"] a').last(); assert.equal(new URL(await next.getAttribute('href'), base).searchParams.get('learning'), 'rewards');
  await next.click(); await anchored(page, '#video-05-1'); assert.equal(new URL(page.url()).searchParams.get('learning'), 'rewards');
  await page.goBack(); await anchored(page, '#video-05');
  await page.locator('.global-search-toggle').click(); const input = page.locator('#global-search-input'); await input.fill('EP05');
  const result = page.locator('#global-search-results a[href="/academy/06#video-05"]'); await result.waitFor();
  await pressKey(page, 'Escape');
  await go(page, 'ko', '/search?q=EP05-1');
  assert.deepEqual(await page.locator('main .search-page-result').evaluateAll(es => es.map(e => e.getAttribute('href'))), ['/academy/06#video-05-1']);
  await unchangedState(page);
}
async function mediaIdentity(page) {
  for (const guide of ['01', '05', '03', '04', '06']) {
    const response = await go(page, 'ko', `/academy/${guide}`);
    const expected = videoFacts.filter(video => video[1] === guide);
    const initialMarkup = await response.text();
    assert.equal((initialMarkup.match(/<iframe\b/gu) || []).length, expected.length, 'Published players already exist in the initial server HTML');
    assert.deepEqual(await page.locator('.youtube-player iframe').evaluateAll(es => es.map(e => new URL(e.src).pathname.split('/').at(-1))), expected.map(video => video[3]), 'The original six videos render immediately on their five guide pages');
    for (const [, , episode, youtubeId] of expected) {
      const iframe = page.locator(`#video-${episode} iframe`);
      assert.equal(await iframe.getAttribute('src'), `https://www.youtube-nocookie.com/embed/${youtubeId}`);
      assert.doesNotMatch(await iframe.getAttribute('allow'), /(?:^|;)\s*autoplay(?:;|$)/u);
    }
    await unchangedState(page);
  }
}
async function keyboard(page) {
  await go(page, 'ko', '/academy');
  const channel = page.locator('[data-published-videos]').locator(`a[href="${channelUrl}"]`);
  await pressKey(page, 'Tab'); await channel.focus();
  assert.equal(await channel.evaluate(e => document.activeElement === e && e.matches(':focus-visible')), true, 'Heading channel supports visible keyboard focus');
  await pressKey(page, 'Tab');
  assert.equal(await page.locator('[data-published-videos] li a').first().evaluate(e => document.activeElement === e), true, 'Tab follows from heading channel to first video');
  await capture(page.locator('[data-published-videos]'), 'ko-390-keyboard-video-focus');
  await pressKey(page, 'Enter'); await anchored(page, '#video-01'); await page.goBack();
  assert.equal(new URL(page.url()).pathname, '/academy'); await unchangedState(page);
}

try {
  if (!baseline) await check('source photos: approved output bytes stay unchanged', async () => { for (const [file, expected] of Object.entries(photoHashes)) assert.equal(createHash('sha256').update(await fs.readFile(`public${file}`)).digest('hex'), expected); return photoHashes; });
  browser = await launchBrowser();
  for (const width of widths) {
    const f = await fixture(width);
    try {
      const { value } = await presentation(f.page, 'ko', width);
      await check(`ko ${width}: ${baseline ? 'RED ' : ''}channel near published heading`, () => channelContract(f.page, 'ko', value));
      if (width <= 760) await check(`ko ${width}: ${baseline ? 'RED ' : ''}visible short mobile purpose`, () => purposeContract(f.page, 'ko', width, value));
    } finally { await close(f); }
  }
  if (!baseline) {
    for (const locale of locales.filter(l => l !== 'ko')) for (const width of [320, 390]) {
      const f = await fixture(width);
      try { await check(`${locale} ${width}: translated channel purpose and long titles fit`, async () => { const { value } = await presentation(f.page, locale, width); await channelContract(f.page, locale, value); await purposeContract(f.page, locale, width, value); }); }
      finally { await close(f); }
    }
    {
      const f = await fixture(390, 'dark');
      try { await check('ko 390 dark: channel cue and focus-visible controls', async () => { const { value } = await presentation(f.page, 'ko', 390, 'dark'); await channelContract(f.page, 'ko', value); await purposeContract(f.page, 'ko', 390, value); assert.equal(await f.page.locator('html').getAttribute('data-theme'), 'dark'); await keyboard(f.page); }); }
      finally { await close(f); }
    }
    for (const [name, run] of [
      ['ko 390: home hierarchy six video eight guide and approved photo', async page => { await identityAndPhoto(page, 'ko', '/'); await identityAndPhoto(page, 'ko', '/academy'); }],
      ['ko 390: search learning native anchor and Back contexts', journeys],
      ['ko 390: six actual iframe video identities immediate and no autoplay', mediaIdentity],
    ]) {
      const f = await fixture(390);
      try { await check(name, () => run(f.page)); } finally { await close(f); }
    }
  }
  await check('privacy: opt-out before app and no usage presence or seeded records', async () => { assert.deepEqual(privacyRequests, []); assert.ok(requests.length); for (const { request, headers } of requests) { assert.equal(headers.dnt, '1', `${request.url()}: DNT header`); assert.equal(headers['sec-gpc'], '1', `${request.url()}: GPC header`); } return { dnt: '1', gpc: true, requests: requests.length, usageOrPresence: 0, seededRecords: 0 }; });
  await check('transport: no runtime HTTP or strict settle errors', async () => { assert.deepEqual(errors, []); assert.deepEqual(settleFailures, []); });
} catch (error) { errors.push({ kind: 'suite', message: error.stack }); console.error(error.stack); process.exitCode = 1; }
finally { if (browser) await browser.close(); await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, local, engine, baseline, widths, locales, results, errors, settleFailures, privacyRequests, measurements, photos, screenshots }, null, 2) + '\n'); }
