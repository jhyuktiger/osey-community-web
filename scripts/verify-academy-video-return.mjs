import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Observable acceptance coverage for published-video list return. YouTube is
// replaced only at transport; these checks do not assert video playback.
// TEST_BASELINE=1 retains a public RED run of the exact 06 / 06-1 row contract.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const baseline = process.env.TEST_BASELINE === '1';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/academy-video-return/${baseline ? 'before' : local ? 'local' : 'public'}-${engine}`);
const widths = (process.env.TEST_WIDTHS || (baseline ? '390,1440' : '320,390,1440')).split(',').map(Number);
const locales = (process.env.TEST_LOCALES || (baseline ? 'ko' : 'ko,en,zh-CN,ja,es,id')).split(',').filter(Boolean);
assert.ok(widths.every(width => Number.isInteger(width) && width >= 320), 'TEST_WIDTHS contains viewport widths of at least 320px');
assert.ok(locales.every(locale => ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'].includes(locale)), 'TEST_LOCALES contains supported locales');
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, value) => locale === 'ko' ? value : dictionaries[locale]?.[value] || value;
const localized = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const filtered = '/academy?' + new URLSearchParams({ q: 'VIP', category: 'ODS·참여' });
const stateKeys = ['odyssey-osey-reading-progress-v1', 'odyssey-osey-saved-guides-v1'];
const catalog = [
  ['01', '01', '01', 'lgdE_U85d4I'], ['05', '05', '02', 'ZnJChR1Oc10'],
  ['03', '03', '03', 'mBJbeowHO_I'], ['04', '04', '04', '6fuUSlkWnpc'],
  ['06', '06', '05', 'lq0XpqfWpg4'], ['06-1', '06', '05-1', 'DM4ZV21jXyM'],
].map(([key, guide, episode, youtube]) => ({ key, guide, episode, youtube }));
const results = [], errors = [], measurements = [], screenshots = [], privacyRequests = [], isolatedMedia = [], settleFailures = [];
let browser, firstPartyRequests = 0;
await fs.mkdir(output, { recursive: true });

function selected(name) {
  return !process.env.TEST_CASE || process.env.TEST_CASE.split('|').some(filter => name.includes(filter)) || /^(privacy:|transport:)/u.test(name);
}
async function check(name, run) {
  if (!selected(name)) return;
  try { const detail = await run(); results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, { storageBlocked = false, noJs = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled: !noJs, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(7000);
  await context.addInitScript(({ storageBlocked }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (storageBlocked) Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('Blocked for acceptance check', 'SecurityError'); } });
  }, { storageBlocked });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin && /\/api\/(?:usage|presence)(?:\/|$)/u.test(url.pathname)) {
      privacyRequests.push({ url: url.href, method: request.method() });
      await route.abort();
    } else if (url.origin !== origin) {
      isolatedMedia.push(url.href);
      if (/(^|\.)(?:youtube(?:-nocookie)?\.com|googlevideo\.com|ytimg\.com)$/u.test(url.hostname) && request.isNavigationRequest())
        await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>YouTube transport isolated for QA</title><body style="margin:0;background:#151515;color:#aaa;font:12px system-ui;display:grid;place-items:center;height:100vh">YouTube transport isolated for QA</body></html>' });
      else await route.abort();
    } else if (/\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname)) await route.abort();
    else await route.continue();
  });
  const page = await context.newPage(), requests = [];
  page.on('request', request => { if (new URL(request.url()).origin === origin) requests.push(request); });
  page.on('pageerror', error => errors.push({ kind: 'pageerror', url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ kind: 'http', url: response.url(), status: response.status() }); });
  return { context, page, requests, noJs };
}
async function withFixture(width, options, run) {
  const f = await fixture(width, options);
  try { return await run(f.page); }
  finally {
    try {
      await waitForDocumentRequests(f.page);
      for (const request of f.requests) {
        // Disabled-JS WebKit reports CSP-blocked scripts that never transport.
        if (f.noJs && request.resourceType() === 'script' && request.failure()?.errorText === 'csp' && !(await request.response())) continue;
        const headers = await request.allHeaders();
        assert.equal(headers.dnt, '1', `${request.url()}: DNT header`);
        assert.equal(headers['sec-gpc'], '1', `${request.url()}: GPC header`);
        firstPartyRequests++;
      }
    } catch (error) { settleFailures.push({ url: f.page.url(), message: error.message }); throw error; }
    finally { await f.context.close(); }
  }
}
async function go(page, locale, route) {
  let response = await navigateDocument(page, base + localized(locale, route), { waitUntil: 'networkidle' });
  if (!response) response = await page.reload({ waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
  await page.locator('main').waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await fit(page);
}
async function fit(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal page overflow');
}
async function unchanged(page) {
  assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), stateKeys), Object.fromEntries(stateKeys.map(key => [key, null])), 'No reading or bookmark records are seeded or created by navigation');
}
async function target44(link, label) {
  const r = await link.boundingBox();
  assert.ok(r && r.width >= 44 && r.height >= 44, `${label}: 44px target (${JSON.stringify(r)})`);
}
async function capture(page, name) {
  const file = path.join(output, `${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file);
}
const videoRow = (page, key) => page.locator(`[data-published-videos] [data-video-key="${key}"]`);
async function readyList(page, query = '') {
  await page.waitForFunction(query => document.querySelector('#academy-search')?.value === query, query);
  await waitForDocumentRequests(page);
}
async function counts(page) {
  assert.deepEqual(await page.locator('[data-published-videos] [data-video-key]').evaluateAll(rows => rows.map(row => row.dataset.videoKey)), catalog.map(video => video.key), 'Six published videos retain their exact publication identities');
  assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(rows => rows.map(row => row.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08'], 'The reading outline keeps eight original IDs');
  assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuemax'), '8');
}
async function openVideo(page, locale, key, { query = '', keyboard = false } = {}) {
  await readyList(page, query);
  const video = catalog.find(item => item.key === key), row = videoRow(page, key), link = row.locator('a');
  await target44(link, `Published ${key}`);
  const href = new URL(await link.getAttribute('href'), base);
  assert.equal(href.pathname, localized(locale, `/academy/${video.guide}`));
  assert.equal(href.hash, `#video-${video.episode}`);
  // Put the chosen, fully visible row at an intentional position, preserving
  // unequal offsets for same-guide entries so a guide-id-only restore fails.
  await row.evaluate((element, top) => window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - top, behavior: 'instant' }), key === '06' ? 166 : 214);
  await waitForDocumentRequests(page);
  const before = await row.evaluate(row => ({ key: row.dataset.videoKey, guide: row.dataset.videoGuideId, top: row.getBoundingClientRect().top, scrollY }));
  assert.ok(before.scrollY > 100, 'Selected video starts below the page top');
  if (keyboard) { await link.focus(); await pressKey(page, 'Enter'); } else await link.click();
  await page.waitForURL(url => url.pathname === localized(locale, '/academy/06') && url.hash === `#video-${video.episode}`);
  await page.locator('.lesson-page h1').waitFor();
  await waitForDocumentRequests(page);
  await anchored(page, `#video-${video.episode}`);
  return { ...before, target: localized(locale, query ? filtered : '/academy'), from: href.searchParams.get('from') };
}
async function returnVideo(page, locale, before, screenshot) {
  const back = page.locator('.back-link');
  assert.equal(await back.getAttribute('href'), before.target, 'Explicit Academy return retains the exact originating list filters');
  await target44(back, 'Academy return');
  await back.click();
  await page.waitForURL(url => url.pathname + url.search === before.target);
  await readyList(page, before.target.includes('?') ? 'VIP' : '');
  const row = videoRow(page, before.key);
  let restored = false, restoreFailure;
  try { await page.waitForFunction(({ key, top }) => { const row = document.querySelector(`[data-published-videos] [data-video-key="${key}"]`); return row && Math.abs(row.getBoundingClientRect().top - top) < 12; }, before); restored = true; }
  catch (error) { restoreFailure = error.message; /* Retain the original timeout and the observed geometry. */ }
  const after = await row.evaluate(row => ({ key: row.dataset.videoKey, guide: row.dataset.videoGuideId, top: row.getBoundingClientRect().top, scrollY }));
  measurements.push({ stage: 'explicit video return', locale, width: page.viewportSize().width, before, after, restored, restoreFailure });
  if (screenshot) await capture(page, screenshot);
  await fit(page); await unchanged(page);
  assert.equal(restored, true, `Exact published row ${before.key} restores its ${before.top}px offset; observed ${after.top}px (scroll ${after.scrollY}px)`);
  assert.equal(await page.locator('#academy-search').evaluate(input => document.activeElement === input), false, 'Return does not move focus to search');
  return { before, after };
}
async function anchored(page, hash, focus = true) {
  await page.waitForURL(url => url.hash === hash);
  await page.waitForFunction(({ hash, focus }) => {
    const target = document.getElementById(hash.slice(1)), r = target?.getBoundingClientRect(), header = document.querySelector('.site-header')?.getBoundingClientRect();
    return !!r && r.top >= (header?.bottom || 0) + 8 && r.top < innerHeight - 60 && (!focus || document.activeElement === target);
  }, { hash, focus });
}
async function players(page) {
  assert.equal(await page.locator('.youtube-player iframe').count(), 2, 'Both guide06 iframes render before interaction');
  for (const video of catalog.slice(-2)) {
    const iframe = page.locator(`iframe[src="https://www.youtube-nocookie.com/embed/${video.youtube}"]`);
    assert.equal(await iframe.count(), 1);
    assert.doesNotMatch(await iframe.getAttribute('src'), /[?&]autoplay=/u);
    assert.doesNotMatch(await iframe.getAttribute('allow'), /(?:^|;)\s*autoplay(?:;|$)/u);
  }
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').count(), 1, 'Both episodes share one original guide06 reading control');
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
}
async function terminal(page, locale, width, { noJs = false } = {}) {
  await go(page, locale, '/academy/06?from=%2Facademy%3Fq%3DVIP&learning=rewards#video-05-1');
  await players(page);
  if (!noJs) await anchored(page, '#video-05-1');
  const terminal = page.locator('[data-video-navigation="06-1"]'), links = terminal.locator('a');
  assert.equal(await links.count(), 2, 'Terminal episode offers previous video and reading summary');
  const action = terminal.locator('a[href="#lesson-summary"]');
  assert.equal(await action.count(), 1, 'Terminal summary uses a native document fragment');
  assert.ok((await action.getAttribute('href')) === '#lesson-summary');
  const visibleLabel = action.locator(`strong > span${width <= 760 ? '[aria-hidden="true"]' : ':not([aria-hidden])'}`);
  assert.equal((await visibleLabel.innerText()).trim(), translated(locale, width <= 760 ? '요약 읽기' : '학습 요약 읽기'), 'The actual visible summary label uses the intended localized action');
  const labelGeometry = await visibleLabel.evaluate(label => {
    const r = label.getBoundingClientRect(), parent = label.closest('a').getBoundingClientRect(), style = getComputedStyle(label);
    return { x: r.x, y: r.y, width: r.width, height: r.height, parent: { x: parent.x, y: parent.y, width: parent.width, height: parent.height }, display: style.display, visibility: style.visibility, clipPath: style.clipPath, position: style.position, overflow: label.scrollWidth > label.clientWidth + 1 };
  });
  assert.ok(labelGeometry.width > 12 && labelGeometry.height > 12 && labelGeometry.display !== 'none' && labelGeometry.visibility === 'visible', 'The localized action is visually exposed');
  assert.equal(labelGeometry.overflow, false, 'The visible label does not clip horizontally');
  assert.equal(labelGeometry.clipPath, 'none', 'The visible label is not a clipped accessible-only title');
  assert.notEqual(labelGeometry.position, 'absolute', 'The visible label participates in the control layout');
  const p = labelGeometry.parent;
  assert.ok(labelGeometry.x >= p.x - 1 && labelGeometry.x + labelGeometry.width <= p.x + p.width + 1 && labelGeometry.y >= p.y - 1 && labelGeometry.y + labelGeometry.height <= p.y + p.height + 1, 'The visible label fits inside its link');
  const accessible = await action.evaluate(action => { const copy = action.cloneNode(true); copy.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove()); return copy.textContent.trim(); });
  assert.equal(accessible, translated(locale, '학습 요약 읽기'), 'The full accessible action remains available at every width');
  await target44(action, 'Terminal summary');
  await target44(links.first(), 'Terminal previous');
  await action.scrollIntoViewIfNeeded();
  await waitForDocumentRequests(page);
  const terminalGeometry = await links.evaluateAll(links => links.map(link => { const r = link.getBoundingClientRect(); return { text: link.innerText, width: r.width, height: r.height }; }));
  measurements.push({ stage: 'terminal controls', locale, width, noJs, links: terminalGeometry, visibleLabel: labelGeometry });
  const navigationImage = path.join(output, `${locale}-${width}${noJs ? '-nojs' : ''}-terminal-tail.png`);
  await terminal.screenshot({ path: navigationImage, animations: 'disabled' }); screenshots.push(navigationImage);
  const query = new URL(page.url()).search;
  await action.focus(); await pressKey(page, 'Enter');
  await anchored(page, '#lesson-summary', !noJs);
  assert.equal(new URL(page.url()).search, query, 'Terminal summary preserves from and learning context');
  await capture(page, `${locale}-${width}${noJs ? '-nojs' : ''}-terminal-summary`);
  if (!noJs) {
    await page.goBack(); await anchored(page, '#video-05-1');
    assert.equal(new URL(page.url()).search, query);
    await action.click(); await anchored(page, '#lesson-summary');
    assert.equal(new URL(page.url()).search, query);
  }
  await fit(page); await unchanged(page);
  return { native: '#lesson-summary', queryPreserved: true, focusTarget: noJs ? 'native fragment' : 'lesson-summary', immediateIframes: 2 };
}

try {
  browser = await launchBrowser();
  const matrix = locales.flatMap(locale => (baseline || locale === 'ko' || locale === 'es' ? widths : widths.includes(390) ? [390] : widths).map(width => ({ locale, width })));
  for (const { locale, width } of matrix) {
    for (const key of ['06', '06-1']) {
      const name = `${locale} ${width}: exact video row ${key} return`;
      await check(name, () => withFixture(width, {}, async page => {
        await go(page, locale, '/academy'); await readyList(page); await counts(page);
        const before = await openVideo(page, locale, key, { keyboard: key === '06-1' });
        await players(page);
        return returnVideo(page, locale, before, `${locale}-${width}-video-${key}-restored-list`);
      }));
    }
    if (!baseline) await check(`${locale} ${width}: native terminal summary and presentation`, () => withFixture(width, {}, page => terminal(page, locale, width)));
  }
  if (!baseline) {
    for (const key of ['06', '06-1']) {
      await check(`ko 390: filtered video ${key} storage blocked fallback`, () => withFixture(390, { storageBlocked: true }, async page => {
        await go(page, 'ko', filtered);
        const before = await openVideo(page, 'ko', key, { query: 'VIP' });
        return returnVideo(page, 'ko', before);
      }));
    }
    await check('ko 390: true video continuation returns original published row', () => withFixture(390, {}, async page => {
      await go(page, 'ko', filtered);
      const before = await openVideo(page, 'ko', '06-1', { query: 'VIP' });
      const previous = page.locator('[data-video-navigation="06-1"] a').first();
      await previous.click(); await anchored(page, '#video-05');
      const earlier = page.locator('[data-video-navigation="06"] a').first();
      await earlier.click(); await page.waitForURL(url => url.pathname === '/academy/04' && url.hash === '#video-04');
      await anchored(page, '#video-04');
      return returnVideo(page, 'ko', before, 'ko-390-continuation-restored-list');
    }));
    await check('ko 390: detail reload explicit return restores video origin', () => withFixture(390, {}, async page => {
      await go(page, 'ko', filtered);
      const before = await openVideo(page, 'ko', '06-1', { query: 'VIP' });
      await waitForDocumentRequests(page);
      await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), 'detail reload before explicit return');
      await anchored(page, '#video-05-1');
      return returnVideo(page, 'ko', before, 'ko-390-reload-explicit-restored-list');
    }));
    await check('ko 390: native browser Back preserves route filters and scroll', () => withFixture(390, {}, async page => {
      await go(page, 'ko', filtered);
      const before = await openVideo(page, 'ko', '06-1', { query: 'VIP' });
      await waitForDocumentRequests(page);
      await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), 'detail reload');
      await anchored(page, '#video-05-1');
      await page.goBack(); await readyList(page, 'VIP');
      const backTop = await videoRow(page, '06-1').evaluate(row => row.getBoundingClientRect().top);
      const after = { top: backTop, ...(await page.evaluate(() => ({ scrollY, url: location.href, historyLength: history.length, scrollRestoration: history.scrollRestoration, historyKeys: Object.keys(history.state || {}) }))) };
      // Native Back owns viewport scroll. The natural visit reveals a resume
      // panel above the list, so native scroll is not semantic row restoration.
      // Explicit .back-link restoration below must account for that added panel.
      measurements.push({ stage: 'native browser Back after detail reload', locale: 'ko', width: 390, before: { ...before, documentTop: before.top + before.scrollY }, after: { ...after, documentTop: after.top + after.scrollY }, rowDocumentTopDelta: after.top + after.scrollY - before.top - before.scrollY });
      await capture(page, 'ko-390-reload-native-back-list');
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, before.target, 'Browser Back keeps the exact route and filters');
      assert.ok(Math.abs(after.scrollY - before.scrollY) < 12, 'Browser Back preserves native viewport scroll');
      await page.goForward(); await anchored(page, '#video-05-1');
      return returnVideo(page, 'ko', before);
    }));
    for (const guard of ['unrelated lesson', 'different filters']) {
      await check(`ko 390: exact origin guard rejects ${guard}`, () => withFixture(390, {}, async page => {
        await go(page, 'ko', '/academy');
        const before = await openVideo(page, 'ko', '06-1');
        const from = guard === 'different filters' ? filtered : '/academy';
        await go(page, 'ko', `/academy/${guard === 'unrelated lesson' ? '01' : '06'}?from=${encodeURIComponent(from)}#video-${guard === 'unrelated lesson' ? '01' : '05-1'}`);
        await page.locator('.back-link').click(); await readyList(page, from === filtered ? 'VIP' : '');
        const afterTop = await videoRow(page, '06-1').evaluate(row => row.getBoundingClientRect().top);
        assert.ok(Math.abs(afterTop - before.top) > 80, 'A stale position cannot restore without both the true origin and exact list filters');
        await fit(page); await unchanged(page);
        return { guard, selectedTop: before.top, observedTop: afterTop };
      }));
    }
    for (const width of [390, 1440].filter(width => widths.includes(width))) {
      await check(`ko ${width}: reading row return regression`, () => withFixture(width, {}, async page => {
        await go(page, 'ko', filtered); await readyList(page, 'VIP');
        const row = page.locator('.lesson-list article[data-lesson-id="06"]'), link = row.locator(':scope > a');
        await row.evaluate(row => window.scrollTo({ top: window.scrollY + row.getBoundingClientRect().top - 170, behavior: 'instant' }));
        const before = await row.evaluate(row => row.getBoundingClientRect().top);
        await link.click(); await anchored(page, '#lesson-summary');
        await page.locator('.back-link').click(); await readyList(page, 'VIP');
        await page.waitForFunction(top => { const row = document.querySelector('.lesson-list article[data-lesson-id="06"]'); return row && Math.abs(row.getBoundingClientRect().top - top) < 12; }, before);
        assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, filtered);
        await fit(page); await unchanged(page);
      }));
    }
    await check('ko 390 no JavaScript: immediate players and native terminal summary', () => withFixture(390, { noJs: true }, page => terminal(page, 'ko', 390, { noJs: true })));
    if (widths.includes(320) && locales.includes('id')) await check('id 320: terminal summary label wrapping', () => withFixture(320, {}, page => terminal(page, 'id', 320)));
  }
  await check('privacy: DNT GPC no usage presence or fabricated records', async () => {
    assert.deepEqual(privacyRequests, [], 'Any usage or presence attempt is intercepted and fails this check');
    assert.ok(firstPartyRequests > 0, 'At least one first-party request was checked');
    return { DNT: '1', GPC: '1', firstPartyRequests, usageOrPresenceRequests: privacyRequests.length, seededRecords: false, youtubePlaybackClaimed: false };
  });
  await check('transport: HTTP runtime and strict request settling', async () => { assert.deepEqual(errors, []); assert.deepEqual(settleFailures, []); });
} catch (error) { errors.push({ kind: 'suite', message: error.stack }); console.error(error.stack); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, local, baseline, engine, widths, locales, results, errors, settleFailures, privacyRequests, isolatedMedia: [...new Set(isolatedMedia)], screenshots, measurements }, null, 2) + '\n');
  console.log(`Report: ${path.join(output, 'results.json')}`);
}
