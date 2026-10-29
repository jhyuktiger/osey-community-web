import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';

// Native acceptance for the approved copy brief. Active fixtures stay local;
// no external transport, API, telemetry, media, style injection or submissions.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7614').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin, engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const phase = process.env.TEST_PHASE || 'green';
assert.ok(['red', 'green'].includes(phase));
const casePattern = process.env.TEST_CASE_PATTERN ? new RegExp(process.env.TEST_CASE_PATTERN) : null;
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/plain-benefit-copy-2026-10-29/native-${phase}-${engine}`);
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const report = { base, engine, phase, casePattern: process.env.TEST_CASE_PATTERN || null, results: [], measurements: [], screenshots: [], blocked: [], errors: [], requestFailures: [], transportErrors: [], limitations: ['Loopback viewport emulation, not a physical-device test.', 'No external media playback, service submissions or backend mutations.'] };
const blockedRequests = new WeakSet(), diagnostics = [];
let browser, activeCase = 'setup';
const localized = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
const recordError = (kind, error) => report.errors.push({ case: activeCase, kind, message: error.stack || String(error) });
function classify(url, method, resource) {
  if (!['GET', 'HEAD'].includes(method)) return 'mutation';
  if (/\/api(?:\/|$)/i.test(url.pathname) || /cloudflareinsights|google-analytics|googletagmanager/i.test(url.hostname + url.pathname) || /^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname)) return 'API-or-telemetry';
  return url.origin !== origin || resource === 'media' ? 'off-origin-or-media' : null;
}
for (const route of ['/api', '/api?probe=1', '/en/api/presence']) assert.equal(classify(new URL(route, base), 'GET', 'fetch'), 'API-or-telemetry');
assert.equal(classify(new URL('/search?q=/api', base), 'GET', 'document'), null);
assert.equal(classify(new URL('/', base), 'POST', 'fetch'), 'mutation');
assert.equal(classify(new URL('https://example.com/'), 'GET', 'document'), 'off-origin-or-media');

async function capture(page, name) {
  const file = path.join(output, `${name}.png`);
  await page.screenshot({ path: file, animations: 'disabled' });
  report.screenshots.push(file);
}
async function check(name, fixture, run) {
  if (casePattern && !casePattern.test(name)) return;
  activeCase = name;
  try { await withPage(fixture, run); report.results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { report.results.push({ name, status: 'FAIL', message: error.stack || String(error) }); process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
}
async function withPage({ locale = 'ko', width = 390, theme = 'light', noJS = false } = {}, run) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme, javaScriptEnabled: !noJS, serviceWorkers: 'block', acceptDownloads: false });
  let page, primary;
  try {
    context.setDefaultTimeout(5000);
    await protectThemeFixture(context);
    await context.route('**/*', route => {
      const request = route.request(), reason = classify(new URL(request.url()), request.method(), request.resourceType());
      if (!reason) return route.continue();
      blockedRequests.add(request); report.blocked.push({ case: activeCase, url: request.url(), method: request.method(), reason });
      return route.abort('blockedbyclient');
    });
    await context.addInitScript(theme => {
      localStorage.clear(); localStorage.setItem('odyssey-concept-theme', theme);
    }, theme);
    page = await context.newPage();
    page.on('pageerror', error => recordError('pageerror', error));
    page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ case: activeCase, kind: 'HTTP', url: response.url(), status: response.status() }); });
    page.on('requestfailed', request => {
      const item = { case: activeCase, url: request.url(), method: request.method(), resource: request.resourceType(), failure: request.failure()?.errorText, policyBlocked: blockedRequests.has(request), rsc: request.headers().rsc === '1', prefetch: request.headers()['next-router-prefetch'] === '1' };
      report.requestFailures.push(item);
      diagnostics.push(request.response().then(response => {
        item.status = response?.status() || null;
        item.successfulHeadProbe = item.method === 'HEAD' && item.status === 200 && item.failure === 'net::ERR_ABORTED';
        item.cancelledPrefetch = item.method === 'GET' && item.resource === 'fetch' && item.rsc && item.prefetch && /\/__next\.[^/]+\.txt$/.test(new URL(item.url).pathname) && item.status === 200 && item.failure === 'net::ERR_ABORTED';
        // Chromium reports its intentionally disabled local JS preload as CSP.
        // This no-JS-only exception never covers ordinary fetch/RSC failures.
        item.disabledScript = noJS && item.method === 'GET' && item.resource === 'script' && item.status === null && item.failure === 'csp' && new URL(item.url).origin === origin && /^\/_next\/static\/chunks\/[^/]+\.js$/.test(new URL(item.url).pathname);
        if (!item.policyBlocked && !item.successfulHeadProbe && !item.cancelledPrefetch && !item.disabledScript) report.transportErrors.push(item);
      }).catch(error => recordError('request-diagnostic', error)));
    });
    await run(page, { locale, width, theme, noJS });
  } catch (error) {
    primary = error;
    if (page && !page.isClosed()) try { await capture(page, `${activeCase}-FAIL`); } catch (shotError) { recordError('failure-screenshot', shotError); }
    throw error;
  } finally {
    let cleanup;
    try { if (page && !page.isClosed()) await waitForDocumentRequests(page); } catch (error) { recordError('request-drain', error); cleanup = error; }
    try { await context.close(); } catch (error) { recordError('context-close', error); cleanup ||= error; }
    if (cleanup && primary) primary.stack += `\nCleanup: ${cleanup.stack}`;
    else if (cleanup) throw cleanup;
  }
}
async function go(page, locale, route) {
  const target = new URL(localized(locale, route), base);
  await assertDocumentResponse(await navigateDocument(page, target.href, { waitUntil: 'networkidle' }), target.pathname);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function cleanCopy(page) {
  assert.doesNotMatch(await page.locator('main').innerText(), /권익/u, 'Visible authored Korean copy uses easier terms');
  const metadata = await page.locator('title, meta[name="description"], meta[property="og:title"], meta[property="og:description"]').evaluateAll(nodes => nodes.map(node => node.content || node.textContent).join('\n'));
  assert.doesNotMatch(metadata, /권익/u, 'Page title and descriptions use easier terms');
}
async function fits(page, selector) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Document has no horizontal overflow');
  const values = await page.locator(selector).evaluateAll(nodes => nodes.filter(element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden').map(element => {
    const rects = [], walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT); let text;
    while ((text = walker.nextNode())) {
      if (!text.textContent.trim() || text.parentElement.closest('.sr-only')) continue;
      const range = document.createRange(); range.selectNodeContents(text);
      const inScroll = text.parentElement.closest('.node-comparison-scroll, .guide-table-scroll');
      for (const rect of range.getClientRects()) if (rect.width && rect.height && !inScroll && (rect.left < -2 || rect.right > innerWidth + 2)) rects.push({ left: rect.left, right: rect.right });
    }
    return { text: element.textContent.trim().slice(0, 100), outside: rects };
  }));
  report.measurements.push({ case: activeCase, kind: 'text-fit', values });
  assert.ok(values.length, 'Expected copy is rendered');
  assert.ok(values.every(value => !value.outside.length), 'Changed prose and controls fit viewport');
}
async function targets(page, selector) {
  const values = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => ({ text: node.textContent.trim().slice(0, 50), height: node.getBoundingClientRect().height, width: node.getBoundingClientRect().width })));
  report.measurements.push({ case: activeCase, kind: 'targets', values });
  assert.ok(values.length && values.every(value => value.height >= 43.9 && value.width >= 43.9), 'Relevant native controls retain 44px targets');
}
async function baselineNodes(page) {
  await go(page, 'ko', '/nodes');
  await cleanCopy(page);
  assert.equal(await page.getByRole('button', { name: '혜택과 권리 뜻 보기', exact: true }).count(), 1);
}
async function baselineGuide(page) {
  await go(page, 'ko', '/guides/node-basics');
  assert.match(await page.locator('.guide-heading .lead').innerText(), /가격, 구독 기간, 공통·개별 혜택/u);
  assert.match(await page.locator('.guide-body').innerText(), /나머지 혜택과 관련 규칙/u);
}
async function nodes(page, { locale, width, theme }) {
  await go(page, locale, '/nodes');
  assert.equal(await page.locator('html').getAttribute('data-theme'), theme, 'Requested native theme is applied');
  if (locale === 'ko') { await cleanCopy(page); assert.equal(await page.getByRole('button', { name: '혜택과 권리 뜻 보기', exact: true }).count(), 1); }
  await fits(page, 'main h1, .page-intro p, .participation-explainer p, .participation-definition-list dd, [data-term-help-group] button');
  await targets(page, '.node-choice, .comparison-actions > *, .node-comparison-summary button, [data-term-help-group] button:not([hidden])');
  // Native buttons reveal all source-defined rows, then compare all four nodes.
  await page.locator('.comparison-actions button').first().click();
  const allRows = page.locator('.node-comparison-summary button');
  if (await allRows.getAttribute('aria-expanded') === 'false') await allRows.click();
  const table = await page.locator('.node-comparison-table tbody tr').evaluateAll(rows => rows.map(row => [...row.children].slice(1).map(cell => cell.textContent.trim())));
  assert.equal(table.length, 9); assert.ok(table.every(row => row.length === 4));
  assert.deepEqual(table[0].map(value => value.replace(/\s*U$/, '')), ['1,000', '5,000', '10,000', '30,000']);
  assert.deepEqual(table[3], Array(4).fill('25% → 20%')); assert.deepEqual(table[4], table[3]);
  assert.deepEqual(table[5], ['100%', '100%', '150%', '200%']);
  assert.ok(table[8].every((value, index) => value.includes(['100%', '100%', '150%', '200%'][index])));
  report.measurements.push({ case: activeCase, kind: 'comparison-values', table });
  if (locale === 'ko') {
    assert.match(await page.locator('.participation-definition-list').innerText(), /주식 종류, 기준 가치, 교부 주체와 지급 시점은 표만으로 확정할 수 없습니다/u);
    assert.match(await page.locator('.node-comparison-scroll').getAttribute('aria-label'), /혜택/u);
  }
  if ((locale === 'ko' && width === 390) || ['es', 'vi'].includes(locale)) {
    const trigger = page.locator('[data-term-help-group] button[id$="-rights"]'); await trigger.click();
    await capture(page, `${locale}-${width}-${theme}-nodes`);
  }
}
const guideChecks = {
  'node-basics': /가격, 구독 기간, 공통·개별 혜택/u,
  'node-conditions': /주식의 종류, 기준 가치, 권리 배정과 지급 시점은 표만으로 확정할 수 없습니다/u,
  'market-connection': /권리의 종류, 기준 가치, 배정과 지급 시점은 별도 조건이 필요합니다/u,
  'computing-power': /컴퓨팅 파워 혜택의 비율을 현금 지급률로 합산하지 않습니다/u,
};
async function guide(page, width, id) {
  await go(page, 'ko', `/guides/${id}`); await cleanCopy(page);
  await fits(page, '.guide-heading h1, .guide-heading .lead, .guide-section h2, .guide-section p');
  assert.match(await page.locator('.guide-article').innerText(), guideChecks[id]);
  if (id === 'node-basics') assert.match(await page.locator('.guide-body').innerText(), /나머지 혜택과 관련 규칙/u);
  if (id === 'market-connection') {
    assert.match(await page.locator('.guide-body').innerText(), /100%·100%·150%·200%/u);
    assert.match(await page.locator('.guide-body').innerText(), /사업 결합이나 상장 완료가 확인됐다는 뜻은 아닙니다/u);
    if (width === 320) { await page.locator('.guide-section').nth(1).scrollIntoViewIfNeeded(); await capture(page, `ko-${width}-stock-guide`); }
  }
}
async function glossary(page) {
  await go(page, 'ko', '/nodes');
  const trigger = page.getByRole('button', { name: '혜택과 권리 뜻 보기', exact: true });
  await trigger.focus(); await pressKey(page, 'Enter');
  const definition = page.locator('[data-term-definition]');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.match(await definition.innerText(), /실제 적용 조건과 지급 여부는 별도 확인이 필요합니다/u);
  await fits(page, '[data-term-definition] p, [data-term-help-group] button');
  await pressKey(page, 'Escape');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await trigger.evaluate(element => document.activeElement === element), true);
}
async function fallback(page) {
  await go(page, 'ko', '/nodes');
  const details = page.locator('[data-term-help-group] details');
  await details.locator('summary').click(); assert.equal(await details.evaluate(element => element.open), true);
  assert.match(await details.innerText(), /혜택과 권리/u);
  assert.match(await details.innerText(), /실제 적용 조건과 지급 여부는 별도 확인이 필요합니다/u);
  assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 9);
  await fits(page, '[data-term-help-group] details'); await cleanCopy(page);
}
async function search(page) {
  await go(page, 'ko', '/');
  await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click();
  const input = page.locator('#global-search-input'); await input.fill('노드 혜택이 뭐예요');
  const options = page.getByRole('option'); await options.first().waitFor({ state: 'visible' });
  const fresh = await options.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  assert.ok(fresh.includes('/nodes') && fresh.includes('/guides/node-conditions'));
  await input.fill('권익이 뭐예요');
  assert.deepEqual((await options.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))).sort(), [...fresh].sort(), 'Legacy question keeps the same useful destinations; lexical ranking may differ');
  for (const [query, href] of [['권익', '/guides/node-conditions'], ['DAO 권익', '/guides/node-conditions'], ['주식 권익', '/guides/market-connection'], ['컴퓨팅 파워 권익', '/guides/computing-power']]) {
    await input.fill(query);
    await page.locator(`[role="option"][href="${href}"]`).waitFor({ state: 'visible' });
    const destinations = await options.evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
    assert.ok(destinations.includes(href), `${query} retains its contextual guide`);
    report.measurements.push({ case: activeCase, kind: 'legacy-keyword-destinations', query, destinations });
  }
  await input.fill('혜택과 권리가 뭐예요');
  const destination = await options.first().getAttribute('href');
  assert.ok(fresh.includes(destination), 'The combined term question retains a known rights destination');
  await pressKey(page, 'Enter'); await page.waitForURL(new URL(destination, base).href);
  await go(page, 'ko', '/guides?q=' + encodeURIComponent('권익'));
  await page.waitForFunction(() => document.querySelector('#guide-search')?.value === '권익');
  const guideIds = await page.locator('.library-guide[data-guide-id]').evaluateAll(nodes => nodes.map(node => node.dataset.guideId).sort());
  assert.deepEqual(guideIds, ['signup-guide', 'node-basics', 'node-purchase', 'market-connection', 'computing-power', 'reward-weights', 'node-conditions'].sort(), 'Library query preserves its seven original guide destinations');
  report.measurements.push({ case: activeCase, kind: 'legacy-library-destinations', query: '권익', guideIds });
  assert.doesNotMatch(await page.locator('.library-results').innerText(), /권익/u, 'Hidden aliases do not leak into result titles or descriptions');
  await go(page, 'ko', '/support');
  await page.locator('#faq-search').fill('권익');
  await page.waitForFunction(() => document.querySelectorAll('.faq-item').length === 2);
  const faqIds = await page.locator('.faq-item').evaluateAll(nodes => nodes.map(node => node.id).sort());
  assert.deepEqual(faqIds, ['qa-faq-03-01', 'qa-faq-04-07'], 'FAQ aliases stay attached to the two current source documents');
  report.measurements.push({ case: activeCase, kind: 'legacy-FAQ-destinations', query: '권익', faqIds });
}

await fs.mkdir(output, { recursive: true });
try {
  browser = await launchBrowser();
  if (phase === 'red') {
    await check('baseline-ko-390-nodes-new-terms', {}, baselineNodes);
    await check('baseline-ko-node-basics-approved-copy', {}, baselineGuide);
  } else {
    for (const locale of locales) await check(`${locale}-390-light-nodes`, { locale }, nodes);
    for (const [width, theme] of [[320, 'light'], [390, 'dark'], [1440, 'light'], [1440, 'dark']]) await check(`ko-${width}-${theme}-nodes`, { width, theme }, nodes);
    for (const id of Object.keys(guideChecks)) for (const width of [320, 1440]) await check(`ko-${width}-${id}`, { width }, page => guide(page, width, id));
    await check('ko-320-glossary-keyboard', { width: 320 }, glossary);
    await check('ko-320-no-JS-native-fallback', { width: 320, noJS: true }, fallback);
    await check('ko-390-search-new-and-legacy-question', {}, search);
  }
  await Promise.all(diagnostics);
  if (report.blocked.some(item => ['API-or-telemetry', 'mutation'].includes(item.reason))) recordError('unexpected-service-attempt', new Error(JSON.stringify(report.blocked)));
  if (report.errors.length || report.transportErrors.length) process.exitCode = 1;
} catch (error) { recordError('fatal', error); process.exitCode = 1; console.error(error.stack); }
finally {
  if (browser) try { await browser.close(); } catch (error) { recordError('browser-close', error); process.exitCode = 1; }
  await Promise.all(diagnostics);
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}
