import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { LOCALES, stripLocale } from '../src/i18n/locales.ts';

// Active disclosure fixtures are loopback-only. No public mode, input, sending,
// font/style injection, helper-timeout changes, or production request fixtures.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7603').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin, engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const locales = (process.env.TEST_LOCALES || LOCALES.join(',')).split(',').map(s => s.trim());
assert.ok(locales.length && locales.every(s => LOCALES.includes(s)), 'Supported locales');
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/multilingual-layout/focused-${engine}`);
const casePattern = process.env.TEST_CASE_PATTERN ? new RegExp(process.env.TEST_CASE_PATTERN) : null;
const report = { base, engine, locales, casePattern: process.env.TEST_CASE_PATTERN || null, results: [], measurements: [], screenshots: [], errors: [], blocked: [], requestFailures: [], transportErrors: [], limitations: ['Loopback viewport emulation; no real media playback or physical-device claim.', 'Opened source-defined disclosures only; no input, submission, clipboard, wallet or external navigation.'] };
const blockedRequests = new WeakSet(), requestDiagnostics = [];
let browser, activeCase = 'setup';
const localized = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;
function editionLink(href, locale) {
  if (typeof href !== 'string' || !href.startsWith('/') || href.startsWith('//')) return false;
  const url = new URL(href, base);
  return url.origin === origin && (locale === 'ko' ? stripLocale(url.pathname) === url.pathname : url.pathname === `/${locale}` || url.pathname.startsWith(`/${locale}/`));
}
const recordError = (kind, error) => report.errors.push({ case: activeCase, kind, message: error.stack || String(error) });
function classify(url, method, resource) {
  if (!['GET', 'HEAD'].includes(method)) return 'mutation';
  if (/\/api(?:\/|$)/i.test(url.pathname) || /cloudflareinsights|google-analytics|googletagmanager/i.test(url.hostname + url.pathname) || /^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname)) return 'API-or-telemetry';
  return url.origin !== origin || resource === 'media' ? 'off-origin-or-media' : null;
}
function guard() {
  for (const url of ['/api', '/api?probe=1', '/api/presence', '/en/api']) assert.equal(classify(new URL(url, base), 'GET', 'fetch'), 'API-or-telemetry');
  for (const url of ['/apiary', '/search?q=/api', '/en/academy']) assert.equal(classify(new URL(url, base), 'GET', 'document'), null);
  assert.equal(classify(new URL('/', base), 'POST', 'fetch'), 'mutation');
  assert.equal(classify(new URL('https://example.com/'), 'GET', 'document'), 'off-origin-or-media');
  for (const locale of LOCALES) assert.ok(editionLink(localized(locale, '/academy'), locale));
  assert.equal(editionLink('/vi/academy', 'ko'), false);
  assert.equal(editionLink('//example.com/academy', 'ko'), false);
  report.measurements.push({ kind: 'safety-guard', beforeBrowserLaunch: true, APIClassification: 'URL.pathname', methods: ['GET', 'HEAD'], loopback: new URL(base).hostname });
}
async function capture(page, label, selector) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  const file = path.join(output, `${activeCase}-${label}`.replace(/[^a-z0-9_.-]/gi, '-') + '.png');
  if (selector) await page.locator(selector).first().screenshot({ path: file, animations: 'disabled' });
  else await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
  report.screenshots.push(file);
}
async function check(page, name, run) {
  if (casePattern && !casePattern.test(name) && !name.startsWith('no-')) return;
  activeCase = name;
  try { await run(); report.results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) {
    if (page && !page.isClosed()) try { await capture(page, 'FAIL'); } catch (shotError) { recordError('failure-screenshot', shotError); }
    report.results.push({ name, status: 'FAIL', message: error.stack || String(error) }); process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`);
  }
}
async function withPage(locale, width, run) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light', serviceWorkers: 'block', acceptDownloads: false });
  let page, primary;
  try {
    await protectThemeFixture(context);
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url()), method = request.method(), reason = classify(url, method, request.resourceType());
      if (!reason) return route.continue();
      const inert = method === 'GET' && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname);
      report.blocked.push({ case: activeCase, url: url.href, method, reason, inert });
      if (!inert) blockedRequests.add(request);
      return inert ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><title>Inert local video transport</title><body></body></html>' }) : route.abort('blockedbyclient');
    });
    await context.addInitScript(() => window.addEventListener('click', event => { if (event.target.closest?.('a[href^="mailto:"]')) event.preventDefault(); }));
    page = await context.newPage();
    page.on('pageerror', error => recordError('pageerror', error));
    page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ case: activeCase, kind: 'HTTP', url: response.url(), status: response.status() }); });
    page.on('requestfailed', request => {
      const item = { case: activeCase, url: request.url(), method: request.method(), resource: request.resourceType(), failure: request.failure()?.errorText, policyBlocked: blockedRequests.has(request), rsc: request.headers().rsc === '1', prefetch: request.headers()['next-router-prefetch'] === '1' };
      report.requestFailures.push(item);
      requestDiagnostics.push(request.response().then(response => {
        item.status = response?.status() || null;
        item.successfulHeadProbe = item.method === 'HEAD' && item.status === 200 && item.failure === 'net::ERR_ABORTED';
        item.cancelledPrefetch = item.method === 'GET' && item.resource === 'fetch' && item.rsc && item.prefetch && /\/__next\.[^/]+\.txt$/.test(new URL(item.url).pathname) && item.status === 200 && item.failure === 'net::ERR_ABORTED';
        if (!item.policyBlocked && !item.successfulHeadProbe && !item.cancelledPrefetch) report.transportErrors.push(item);
      }).catch(error => report.errors.push({ case: item.case, kind: 'request-diagnostic', message: error.stack })));
    });
    await run(page, locale, width);
  } catch (error) { primary = error; throw error; }
  finally {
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
  await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); });
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function measure(page, selector, { hangul = false, punctuation = false, required = true } = {}) {
  const values = await page.locator(selector).evaluateAll((nodes, options) => {
    const rect = r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
    const hidden = e => {
      for (let p = e; p; p = p.parentElement) {
        const s = getComputedStyle(p), r = p.getBoundingClientRect();
        if (s.display === 'none' || s.visibility === 'hidden' || p.matches('.sr-only') || (s.position === 'absolute' && r.width <= 2 && r.height <= 2 && (s.clipPath !== 'none' || s.clip !== 'auto'))) return true;
      }
      return false;
    };
    return nodes.filter(e => e.getClientRects().length && !hidden(e)).map(e => {
      const box = e.getBoundingClientRect(), chars = [], lines = [], violations = [], walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let node, text = '';
      while ((node = walker.nextNode())) {
        if (hidden(node.parentElement)) continue;
        for (const part of new Intl.Segmenter(document.documentElement.lang, { granularity: 'grapheme' }).segment(node.textContent)) {
          const range = document.createRange(); range.setStart(node, part.index); range.setEnd(node, part.index + part.segment.length);
          const rs = [...range.getClientRects()].filter(r => r.width > .01 && r.height > 0), start = text.length; text += part.segment;
          if (!rs.length) continue;
          const r = rs[0]; chars.push({ text: part.segment, start, top: r.top, width: r.width });
          let line = lines.find(line => Math.abs(line.top - r.top) < 3); if (!line) lines.push(line = { top: r.top, text: '' }); line.text += part.segment;
          const scroll = node.parentElement.closest('.node-comparison-scroll, .guide-table-scroll');
          if (!scroll && rs.some(v => v.left < -2 || v.right > innerWidth + 2)) violations.push('text outside viewport');
          const cell = node.parentElement.closest('th, td'), own = cell || e, ownStyle = getComputedStyle(own), ownBox = own.getBoundingClientRect();
          if (!['inline', 'contents'].includes(ownStyle.display) && rs.some(v => v.left < ownBox.left - 2 || v.right > ownBox.right + 2)) violations.push('text outside own block/cell');
          for (let p = node.parentElement; p && p !== document.body; p = p.parentElement) {
            const s = getComputedStyle(p), pr = p.getBoundingClientRect();
            if ((/hidden|clip/.test(s.overflowX) && rs.some(v => v.left < pr.left - 2 || v.right > pr.right + 2)) || (/hidden|clip/.test(s.overflowY) && rs.some(v => v.top < pr.top - 2 || v.bottom > pr.bottom + 2))) { violations.push('clipped display text'); break; }
          }
        }
      }
      if (options.hangul) for (const match of text.matchAll(/[가-힣]+/gu)) {
        const word = chars.filter(c => c.start >= match.index && c.start < match.index + match[0].length), tops = new Set(word.map(c => Math.round(c.top / 3)));
        // Emergency wrapping is valid when a whole word is wider than its text column.
        if (tops.size > 1 && word.reduce((sum, c) => sum + c.width, 0) <= box.width - 1) violations.push(`ordinary Hangul word split: ${match[0]}`);
      }
      if (options.punctuation && lines.some(line => /^[・·]$/.test(line.text.trim()))) violations.push('standalone middle-dot line');
      return { text: text.trim(), box: rect(box), lines: lines.sort((a, b) => a.top - b.top), violations: [...new Set(violations)], renderedGraphemes: chars.length, diacritics: chars.filter(c => /[ăâđêôơưàáảãạằắầấềếờớừứịộự]/i.test(c.text)).length };
    });
  }, { hangul, punctuation });
  report.measurements.push({ case: activeCase, route: new URL(page.url()).pathname, selector, values });
  if (required) assert.ok(values.length, `Required feature is visible: ${selector}`);
  assert.ok(values.every(v => !v.violations.length), `Readable display text ${selector}: ${JSON.stringify(values.filter(v => v.violations.length))}`);
  return values;
}
async function opened(page, selector) {
  const details = page.locator(selector); assert.ok(await details.count(), `Required disclosure exists: ${selector}`);
  for (const item of await details.all()) { if (!await item.isVisible()) continue; if (!await item.getAttribute('open') && !await item.evaluate(e => e.open)) await item.locator(':scope > summary').click(); assert.equal(await item.evaluate(e => e.open), true); }
}
async function fit(page, roots, links = '') {
  const geometry = await page.locator(roots).evaluateAll(nodes => nodes.filter(e => e.getClientRects().length).map(e => ({ text: e.textContent.trim().slice(0, 55), left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right, width: innerWidth })));
  report.measurements.push({ case: activeCase, kind: 'card-viewports', geometry });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Document fits viewport');
  assert.ok(geometry.length && geometry.every(r => r.left >= -1 && r.right <= r.width + 1), 'Opened card viewports fit');
  await measure(page, `:is(${roots}) :is(p, h2, h3, li, summary, label)`, { required: true });
  if (links) for (const link of await page.locator(links).all()) if (await link.isVisible()) assert.ok((await link.boundingBox()).height >= 43.9, 'Native opened-state links retain 44px target height');
}
async function orderedParagraphs(page, selector) {
  const rows = await page.locator(selector).evaluateAll(nodes => nodes.filter(e => e.getClientRects().length).map(e => ({ text: e.textContent.trim(), top: e.getBoundingClientRect().top, bottom: e.getBoundingClientRect().bottom, lineHeight: parseFloat(getComputedStyle(e).lineHeight) })));
  report.measurements.push({ case: activeCase, kind: 'ordered-paragraphs', selector, rows });
  assert.ok(rows.length > 1 && rows.every(r => r.text && r.bottom > r.top && r.lineHeight > 0), 'Opened paragraphs remain substantive');
  assert.ok(rows.every((r, i) => !i || r.top >= rows[i - 1].bottom - 1), 'Consecutive paragraphs remain ordered and non-overlapping');
}
async function academy(page, locale, width) {
  await go(page, locale, '/academy'); await capture(page, 'hero', '.academy-hero');
  const boxes = await page.locator('.academy-hero').evaluate(hero => { const box = e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }; }; return { hero: box(hero), copy: box(hero.firstElementChild), portrait: box(hero.querySelector('.academy-brand-visual')) }; });
  report.measurements.push({ case: activeCase, kind: 'academy-composition', width, boxes });
  if (locale === 'ko') assert.ok(boxes.portrait.left >= boxes.copy.right - 1, 'Korean 640px editorial composition stays two-column');
  else { assert.ok(boxes.copy.width >= boxes.hero.width - 2, 'Translated Academy copy receives the full hero width'); assert.ok(boxes.portrait.top >= boxes.copy.bottom - 1, 'Translated Academy portrait follows the copy'); }
}
async function states(page, locale, section) {
  if (section === 'journey') {
    await go(page, locale, '/'); await capture(page, 'journey', '[data-home-journey]');
    await fit(page, '[data-home-journey]', '[data-home-journey] a');
    await measure(page, '[data-home-journey] li');
    const links = page.locator('[data-home-journey] ol > li > a');
    assert.equal(await page.locator('[data-home-journey] ol > li').count(), 3, 'Three native ordered steps remain visible');
    assert.deepEqual((await page.locator('[data-home-journey] [data-journey-step]').allTextContents()).map(text => text.trim()), ['1', '2', '3']);
    assert.deepEqual(await links.evaluateAll(nodes => nodes.map(e => e.getAttribute('href'))), [
      localized(locale, '/about'), localized(locale, '/academy/01?learning=overview#lesson-summary'), localized(locale, '/start#participation-checklist'),
    ], 'Numbered journey actions retain their exact destinations and edition');
    assert.equal(await page.locator('[data-journey-line]').count(), 0, 'The navigation has no simulated progress line');
  } else if (section === 'start') {
    await go(page, locale, '/start'); await opened(page, '[data-topic-disclosure], details:has(> .start-steps)');
    await capture(page, 'start-open'); await fit(page, '[data-topic-disclosure], .start-steps, [data-beginner-intro]', '[data-learning-recommendation], .start-steps a');
    assert.equal(await page.locator('[data-beginner-intro] ol > li').count(), 3, 'Three introductory takeaways remain in source order');
    assert.deepEqual(await page.locator('.start-steps .start-number').allTextContents(), ['01', '02', '03', '04', '05'], 'The full start sequence keeps its five ordered steps');
    const links = await page.locator('[data-learning-recommendation]').evaluateAll(nodes => nodes.map(e => e.getAttribute('href')));
    assert.ok(links.length && links.every(href => editionLink(href, locale)), 'Learning recommendations retain the selected locale');
  } else if (section === 'lesson05') {
    await go(page, locale, '/academy/05'); await opened(page, '[data-technical-details]');
    await capture(page, 'lesson05-open'); await fit(page, '[data-node-learning-summary]', '[data-node-learning-summary] a');
    assert.equal(await page.locator('[data-node-policy-change] + section').getAttribute('aria-labelledby'), 'node-learning-conditions-title', 'Policy is followed by conditions');
    await orderedParagraphs(page, '[data-technical-details] > div > p');
  } else if (section === 'policy') {
    await go(page, locale, '/nodes'); await opened(page, '[data-policy-comparison] details');
    await capture(page, 'node-policy-open', '[data-policy-comparison]'); await fit(page, '[data-policy-comparison]', '[data-policy-comparison] a');
    await measure(page, '[data-policy-comparison] th, [data-policy-comparison] td');
    if (locale === 'ja') { await capture(page, 'condition-notes', '.node-comparison-scroll'); await measure(page, '[data-node-note="condition"]', { punctuation: true }); }
  } else if (section === 'inquiry-summary') {
    await go(page, locale, '/support');
    await capture(page, 'subject', '#inquiry-subject-details');
    const composition = await page.locator('#inquiry-subject-details > summary').evaluate(summary => {
      const box = element => { const r = element.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }; };
      const style = getComputedStyle(summary), full = box(summary);
      return { summary: full, contentWidth: full.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), preview: box(summary.querySelector('[data-inquiry-subject-preview]')), automatic: box(summary.querySelector('[data-inquiry-auto-subject]')), edit: box(summary.lastElementChild) };
    });
    report.measurements.push({ case: activeCase, kind: 'inquiry-subject-composition', composition });
    assert.ok(composition.preview.width >= composition.contentWidth - 2, 'Mobile subject preview has a full reading row');
    assert.ok(composition.edit.top >= composition.preview.bottom - 1 && composition.automatic.top >= composition.preview.bottom - 1, 'Subject metadata and edit cue follow the preview');
    await fit(page, '#inquiry-subject-details');
  } else if (section === 'inquiry') {
    await go(page, locale, '/support?inquiry=video-01#inquiry');
    await page.locator('[data-inquiry-context]').waitFor({ state: 'visible' });
    await opened(page, '#inquiry-subject-details, #inquiry-situation-details, [data-inquiry-context-details]');
    await capture(page, 'inquiry-open', '#inquiry'); await fit(page, '#inquiry', '#inquiry [data-inquiry-context] a');
    await measure(page, '[data-inquiry-subject-preview], [data-inquiry-auto-subject], [data-inquiry-context-details] summary');
    const href = await page.locator('[data-inquiry-context-details] a').getAttribute('href');
    assert.ok(editionLink(href, locale), 'Inquiry context retains the selected locale');
    if (locale === 'vi') { const prose = await measure(page, '#inquiry p'); assert.ok(prose.some(p => p.diacritics > 0), 'Vietnamese rendered graphemes include real diacritics'); }
  }
}
await fs.mkdir(output, { recursive: true });
try {
  guard(); browser = await launchBrowser();
  for (const locale of locales) for (const width of locale === 'ko' ? [640] : [600, 640, 760, 768]) await check(null, `${locale}-${width}-academy`, () => withPage(locale, width, page => academy(page, locale, width)));
  // Keep routes independent: a failure preserves its evidence and does not skip
  // other required disclosures. Missing source-defined features are failures.
  for (const locale of locales) for (const width of [320, 390]) await withPage(locale, width, async page => {
    for (const section of ['journey', 'start', 'lesson05', 'policy', 'inquiry-summary', 'inquiry']) await check(page, `${locale}-${width}-${section}-opened`, () => states(page, locale, section));
  });
  if (locales.includes('ko')) await withPage('ko', 390, async page => {
    await check(page, 'ko-390-checklist-words', async () => {
      await go(page, 'ko', '/start'); await capture(page, 'network', '[data-checklist-item="network"]');
      const answers = await measure(page, '[data-checklist-answer="network"]', { hangul: true }); assert.notEqual(answers[0].lines.at(-1)?.text.trim(), '다.', 'Network answer has no stranded sentence ending');
    });
    await check(page, 'ko-390-search-words', async () => { await go(page, 'ko', '/search?q=node'); await capture(page, 'search'); await measure(page, '[data-search-preview]', { hangul: true }); });
    await check(page, 'ko-390-definition-words', async () => { await go(page, 'ko', '/staking'); await capture(page, 'definitions', '.participation-definition-list'); await measure(page, '.participation-definition-list dd', { hangul: true }); });
  });
  await Promise.all(requestDiagnostics);
  await check(null, 'no-API-or-service-mutation-attempts', () => assert.deepEqual(report.blocked.filter(item => ['API-or-telemetry', 'mutation'].includes(item.reason)), []));
  await check(null, 'no-failed-document-asset-or-ordinary-fetch-requests', () => assert.deepEqual(report.transportErrors, []));
  await check(null, 'no-runtime-or-internal-HTTP-errors', () => assert.deepEqual(report.errors, []));
} catch (error) { recordError('fatal', error); process.exitCode = 1; console.error(error.stack); }
finally {
  try { if (browser) await browser.close(); } catch (error) { recordError('browser-close', error); process.exitCode = 1; }
  await Promise.all(requestDiagnostics);
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}
