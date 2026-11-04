import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Read-only transport: no analytics, external media, writes or actual playback.
// Baseline intentionally exercises the public pre-fix behavior and records RED.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3017').replace(/\/$/u, '');
const origin = new URL(base).origin;
const baseline = process.env.TEST_BASELINE === '1';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || (baseline ? 'ko' : allLocales.join(','))).split(',').filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const themes = (process.env.TEST_THEMES || 'light').split(',');
const motion = process.env.TEST_REDUCED_MOTION || 'reduce';
const stage = baseline ? 'baseline' : ['127.0.0.1', 'localhost'].includes(new URL(base).hostname) ? 'local' : 'public';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/search-reading-fixes-2026-11-04/${stage}-${engine}`);
assert.ok(locales.every(locale => allLocales.includes(locale)), 'Supported locales');
assert.ok(widths.every(width => Number.isInteger(width) && width >= 320), 'Viewport widths >= 320');
assert.ok(themes.every(theme => ['light', 'dark'].includes(theme)), 'Light/dark themes');
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'))])));
const t = (locale, text) => locale === 'ko' ? text : dictionaries[locale]?.[text] || text;
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const results = [], errors = [], consoleMessages = [], requestFailures = [], blocked = [], observations = [], screenshots = [];
let browser, requestCount = 0, stoppedAfterFailure = false;
await fs.mkdir(output, { recursive: true });

async function capture(page, name) {
  const file = path.join(output, `${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled' });
  screenshots.push(file);
}
async function visit(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' }), route);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function fit(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal page overflow');
}
async function test(name, locale, width, theme, run) {
  if (stoppedAfterFailure) return;
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(filter => name.includes(filter))) return;
  const started = Date.now();
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: motion, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(8000);
  context.setDefaultNavigationTimeout(20000);
  await context.addInitScript(({ theme, origin }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme);
  }, { theme, origin });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const reason = url.origin !== origin ? 'external' : !['GET', 'HEAD'].includes(request.method()) ? 'write' : /(?:^|\/)(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) ? 'telemetry' : request.resourceType() === 'media' ? 'media' : null;
    if (reason) { blocked.push({ name, reason, url: request.url(), method: request.method(), type: request.resourceType() }); await route.abort('blockedbyclient'); }
    else await route.continue();
  });
  const page = await context.newPage(), requests = [], fixtureErrors = [];
  page.on('request', request => { if (new URL(request.url()).origin === origin && !/(?:^|\/)(?:api|cdn-cgi)(?:\/|$)/u.test(new URL(request.url()).pathname)) requests.push(request); });
  page.on('console', message => { if (['error', 'warning'].includes(message.type())) consoleMessages.push({ name, url: page.url(), type: message.type(), text: message.text(), location: message.location() }); });
  page.on('requestfailed', request => requestFailures.push({ name, url: request.url(), failure: request.failure() }));
  page.on('pageerror', error => { const detail = { name, url: page.url(), message: error.message }; errors.push(detail); fixtureErrors.push(detail); });
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) { const detail = { name, url: response.url(), status: response.status() }; errors.push(detail); fixtureErrors.push(detail); } });
  let failure, detail;
  try { detail = await run(page); await fit(page); assert.equal(await page.locator('html').getAttribute('data-theme'), theme, 'Requested theme is actually active'); }
  catch (error) { failure = error; try { await capture(page, `${locale}-${width}-${theme}-${name.replace(/[^a-z0-9]+/giu, '-')}-failure`); } catch {} }
  finally {
    try {
      await waitForDocumentRequests(page);
      for (const request of requests) {
        const headers = await request.allHeaders();
        assert.equal(headers.dnt, '1', `${request.url()}: DNT`);
        assert.equal(headers['sec-gpc'], '1', `${request.url()}: GPC`);
        assert.ok(['GET', 'HEAD'].includes(request.method()), 'Read-only first-party request');
        requestCount++;
      }
    } catch (error) { failure ||= error; }
    await context.close();
  }
  if (fixtureErrors.length && !failure) failure = new Error(`Runtime/HTTP errors: ${JSON.stringify(fixtureErrors)}`);
  const record = { name, locale, width, theme, elapsedMs: Date.now() - started, status: failure ? 'FAIL' : 'PASS', detail, ...(failure ? { message: failure.stack } : {}) };
  results.push(record);
  await fs.writeFile(path.join(output, 'progress.json'), JSON.stringify({ base, baseline, engine, locales, widths, themes, motion, results, errors, consoleMessages, requestFailures, observations, requestCount, blocked, screenshots }, null, 2));
  console.log(`${record.status} ${locale} ${width} ${theme}: ${name}${failure ? `: ${failure.message}` : ''}`);
  if (failure) { process.exitCode = 1; if (process.env.TEST_FAIL_FAST === '1') stoppedAfterFailure = true; }
}
async function readyAcademy(page, query) {
  await page.waitForFunction(query => document.querySelector('#academy-search')?.value === query, query);
  await waitForDocumentRequests(page);
}
async function academyBody(page, locale, width, theme) {
  const query = t(locale, '탐험가'), category = t(locale, 'ODS·참여');
  await visit(page, locale, `/academy?${new URLSearchParams({ q: query, category })}`);
  await readyAcademy(page, query);
  const ids = await page.locator('[data-academy-results] [data-lesson-id]').evaluateAll(rows => rows.map(row => row.dataset.lessonId));
  observations.push({ kind: 'academy-body', locale, width, query, ids });
  assert.ok(ids.includes('05'), `Visible body keyword “${query}” finds lesson05; actual ${ids.join(',') || 'none'}`);
  const selected = page.locator('.academy-tools button[aria-pressed="true"]');
  assert.equal((await selected.innerText()).trim(), t(locale, category));
  const target = page.locator('[data-academy-results] [data-lesson-id="05"] a').first();
  const href = new URL(await target.getAttribute('href'), base);
  assert.equal(href.pathname, routeFor(locale, '/academy/05'));
  await target.click();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/05'));
  // Confirm the tested keyword is actual published teaching text, not only metadata.
  assert.ok((await page.locator('.lesson-body').innerText()).includes(query), 'The keyword is visible in the lesson body');
  await page.locator('.back-link').click();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/academy') && url.searchParams.get('q') === query && url.searchParams.get('category') === category);
  await readyAcademy(page, query);
  assert.equal((await selected.innerText()).trim(), t(locale, category));
  await capture(page, `${locale}-${width}-${theme}-academy-body-filter`);
  return { query, ids, category, returnUrl: page.url() };
}
async function anchored(page, hash) {
  await page.waitForURL(url => url.hash === hash);
  await page.waitForFunction(hash => {
    const target = document.getElementById(hash.slice(1)), box = target?.getBoundingClientRect(), header = document.querySelector('.site-header')?.getBoundingClientRect();
    return box && box.top >= (header?.bottom || 0) + 8 && box.top < innerHeight - 60 && document.activeElement === target;
  }, hash);
}
async function manualWheelTo(page, locator) {
  for (let count = 0; count < 18; count++) {
    const box = await locator.boundingBox();
    assert.ok(box, 'Manual-scroll target exists');
    if (box.y > 100 && box.y + Math.min(box.height, 100) < 780) return;
    await page.mouse.move(12, 700);
    await page.mouse.wheel(0, Math.max(-680, Math.min(680, box.y - 210)));
    await page.waitForTimeout(90);
  }
  assert.fail('Native wheel scrolling did not reveal the intended control');
}
async function videoReturn(page, locale, width, theme) {
  const from = routeFor(locale, '/academy') + '?' + new URLSearchParams({ q: 'VIP', category: t(locale, 'ODS·참여') });
  const params = new URLSearchParams({ from });
  await visit(page, locale, `/academy/06?${params}#video-05`);
  await anchored(page, '#video-05');
  const query = new URL(page.url()).search;
  const supplementarySummary = page.locator('#video-05-1 [data-video-header] a[href="#lesson-summary"]');
  await manualWheelTo(page, supplementarySummary);
  assert.equal(new URL(page.url()).hash, '#video-05', 'Manual scrolling does not rewrite the selected hash');
  const historyBeforeSummary = await page.evaluate(() => history.length);
  await supplementarySummary.click();
  await anchored(page, '#lesson-summary');
  assert.equal(await page.evaluate(() => history.length), historyBeforeSummary + 1, 'A clicked summary creates exactly one native fragment history entry');
  const back = page.locator('[data-summary-video-return]');
  const supplementaryHref = await back.getAttribute('href');
  observations.push({ kind: 'clicked-summary-return', locale, width, supplementaryHref, url: page.url() });
  await capture(page, `${locale}-${width}-${theme}-supplementary-summary-return`);
  assert.equal(supplementaryHref, '#video-05-1', 'The clicked supplementary summary returns to EP.05-1 after manual scrolling');
  assert.ok((await back.innerText()).includes('EP.05-1'));
  await page.goBack(); await anchored(page, '#video-05');
  await page.goForward(); await anchored(page, '#lesson-summary');
  assert.equal(await back.getAttribute('href'), '#video-05-1', 'Forward restores the clicked player of this exact summary history entry');
  await back.focus(); await pressKey(page, 'Enter'); await anchored(page, '#video-05-1');
  assert.equal(new URL(page.url()).search, query);
  await page.goBack(); await anchored(page, '#lesson-summary');
  assert.equal(await back.getAttribute('href'), '#video-05-1');
  await page.goForward(); await anchored(page, '#video-05-1');
  // Reverse the stale-hash situation: scroll to the first player, then use its own jump.
  const source = page.locator('#video-05 [data-video-header] a[href="#lesson-summary"]');
  await manualWheelTo(page, source);
  assert.equal(new URL(page.url()).hash, '#video-05-1');
  const historyBeforeReverse = await page.evaluate(() => history.length);
  await source.focus(); await pressKey(page, 'Enter'); await anchored(page, '#lesson-summary');
  assert.equal(await page.evaluate(() => history.length), historyBeforeReverse + 1, 'A keyboard summary creates exactly one native fragment history entry');
  assert.equal(await back.getAttribute('href'), '#video-05', 'The clicked first-player summary restores EP.05');
  await page.goBack(); await anchored(page, '#video-05-1');
  await page.goForward(); await anchored(page, '#lesson-summary');
  assert.equal(await back.getAttribute('href'), '#video-05', 'Forward restores the reverse summary history entry');
  await back.click(); await anchored(page, '#video-05');
  assert.equal(new URL(page.url()).search, query);
  return { supplementaryHref, reverseHref: '#video-05', queryPreserved: true, keyboard: true, backForward: true };
}
const resultIds = page => page.locator('.search-page-result').evaluateAll(links => links.map(link => link.id));
async function searchReady(page, query) {
  await page.waitForFunction(query => document.querySelector('#search-page-query')?.value === query, query);
  await waitForDocumentRequests(page);
}
async function fullSearch(page, locale, width, theme) {
  const query = t(locale, '노드');
  await visit(page, locale, `/search?${new URLSearchParams({ q: query })}`);
  await searchReady(page, query);
  const first = await resultIds(page), more = page.locator('[data-search-more]');
  assert.equal(first.length, 24, 'Broad node query starts with24 results');
  const totalNode = page.locator('[data-search-total]').first();
  const totalValue = await totalNode.count() ? await totalNode.getAttribute('data-search-total') : null;
  const total = Number(totalValue);
  observations.push({ kind: 'full-search-initial', locale, width, query, count: first.length, totalValue, more: await more.count() });
  assert.ok(Number.isInteger(total) && total > 24, 'The complete match count exceeds24');
  assert.equal(await more.count(), 1, 'The truncated results offer more');
  const moreBox = await more.boundingBox();
  assert.ok(moreBox?.width >= 44 && moreBox?.height >= 44, 'More has a44px target');
  await more.focus(); await pressKey(page, 'Enter');
  await page.waitForFunction(count => document.querySelectorAll('.search-page-result').length === count, Math.min(48, total));
  let ids = await resultIds(page);
  assert.equal(new URL(page.url()).searchParams.get('q'), query);
  assert.equal(new URL(page.url()).searchParams.get('shown'), '48');
  await page.waitForFunction(() => document.activeElement === document.querySelectorAll('.search-page-result')[24]);
  assert.deepEqual(ids.slice(0, 24), first, 'Expansion retains the original ordered results');
  await waitForDocumentRequests(page); await page.goBack();
  await page.waitForFunction(() => document.querySelectorAll('.search-page-result').length === 24);
  await page.waitForFunction(() => document.activeElement === document.querySelector('[data-search-more]'));
  assert.deepEqual(await resultIds(page), first, 'Back collapses to the original24 and restores the More control');
  await waitForDocumentRequests(page); await page.goForward();
  await page.waitForFunction(count => document.querySelectorAll('.search-page-result').length === count, Math.min(48, total));
  assert.deepEqual(await resultIds(page), ids, 'Forward restores the same ordered expanded results');
  const firstNew = page.locator('.search-page-result').nth(24);
  await firstNew.click();
  await page.waitForURL(url => url.pathname !== routeFor(locale, '/search'));
  await waitForDocumentRequests(page); await page.goBack();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/search') && url.searchParams.get('shown') === '48');
  await searchReady(page, query);
  assert.deepEqual(await resultIds(page), ids, 'Detail Back retains the48-result expansion');
  while (await more.count()) {
    const before = ids;
    await more.click();
    await page.waitForFunction(count => document.querySelectorAll('.search-page-result').length > count, before.length);
    ids = await resultIds(page);
    assert.deepEqual(ids.slice(0, before.length), before, 'Every expansion retains its stable prefix');
    assert.ok(ids.length <= total, 'Expansion never exceeds total');
    assert.equal(new Set(ids).size, ids.length, 'No duplicate identities');
  }
  assert.equal(ids.length, total, 'All matching results become reachable');
  assert.equal(new Set(ids).size, total);
  await capture(page, `${locale}-${width}-${theme}-full-search-expanded`);
  const final = page.locator('.search-page-result').last(), finalId = await final.getAttribute('id'), href = await final.getAttribute('href');
  await final.click();
  await page.waitForURL(url => url.pathname !== routeFor(locale, '/search'));
  await waitForDocumentRequests(page); await page.goBack();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/search'));
  await searchReady(page, query);
  if (process.env.TEST_SEARCH_BACK_EXPANSION !== '0') {
    assert.equal((await resultIds(page)).length, total, 'Back retains the expanded result count');
    assert.equal(await page.locator(`#${finalId}`).count(), 1, 'The selected late result is reachable after Back');
  }
  await page.locator('#search-page-query').fill('OneAI');
  await waitForDocumentRequests(page);
  await page.locator('form[role="search"] button[type="submit"]').click();
  await page.waitForURL(url => url.searchParams.get('q') === 'OneAI');
  await searchReady(page, 'OneAI');
  assert.ok((await resultIds(page)).length <= 24, 'A new query resets the result limit');
  assert.equal(new URL(page.url()).searchParams.has('shown'), false, 'The submitted new query drops expansion state');
  return { query, initial: first.length, expanded: total, selected: { finalId, href }, newQuery: 'OneAI' };
}
async function modalAll(page, locale, width, theme) {
  const query = t(locale, '노드');
  await visit(page, locale, '/academy');
  await page.locator('.global-search-toggle:not(:disabled)').click();
  const dialog = page.locator('#global-search-dialog'), input = page.locator('#global-search-input');
  await dialog.waitFor({ state: 'visible' }); await input.fill(query);
  await page.waitForFunction(() => document.querySelectorAll('#global-search-results > a').length === 24);
  const all = page.locator('[data-search-all-results]');
  assert.equal(await all.count(), 1, 'The compact search offers full results');
  const allBox = await all.boundingBox();
  assert.ok(allBox?.width >= 44 && allBox?.height >= 44, 'Full-results link has a44px target');
  const href = new URL(await all.getAttribute('href'), base);
  assert.equal(href.pathname, routeFor(locale, '/search'));
  assert.equal(href.searchParams.get('q'), query);
  await all.focus(); await pressKey(page, 'Enter');
  await page.waitForURL(url => url.pathname === routeFor(locale, '/search') && url.searchParams.get('q') === query);
  await searchReady(page, query);
  assert.equal(await dialog.evaluate(dialog => dialog.open), false, 'Navigation closes the compact search');
  await waitForDocumentRequests(page); await page.goBack();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/academy'));
  await dialog.waitFor({ state: 'visible' });
  assert.equal(await input.inputValue(), query, 'Back restores the compact search query');
  assert.equal(await input.evaluate(input => document.activeElement === input), true, 'Back restores search-input focus');
  await capture(page, `${locale}-${width}-${theme}-modal-full-results-back`);
  await pressKey(page, 'Escape'); await dialog.waitFor({ state: 'hidden' });
  await waitForDocumentRequests(page); await page.goForward();
  await page.waitForURL(url => url.pathname === routeFor(locale, '/search'));
  assert.equal(await dialog.evaluate(dialog => dialog.open), false, 'Forward keeps the compact search closed');
  return { query, destination: href.pathname + href.search, restored: true };
}
try {
  browser = await launchBrowser();
  for (const locale of locales) for (const width of widths) for (const theme of themes) {
    await test('academy body query and filter return', locale, width, theme, page => academyBody(page, locale, width, theme));
    await test('clicked video summary return', locale, width, theme, page => videoReturn(page, locale, width, theme));
    await test('full search expansion and reset', locale, width, theme, page => fullSearch(page, locale, width, theme));
    await test('compact search all-results continuation', locale, width, theme, page => modalAll(page, locale, width, theme));
  }
} finally {
  if (browser) await browser.close();
  const report = { base, baseline, engine, locales, widths, themes, motion, results, errors, consoleMessages, requestFailures, observations, requestCount, blocked, screenshots };
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(`Report: ${path.join(output, 'report.json')}\nChecks: ${results.filter(item => item.status === 'PASS').length} passed, ${results.filter(item => item.status === 'FAIL').length} failed; ${errors.length} runtime/HTTP errors`);
}
