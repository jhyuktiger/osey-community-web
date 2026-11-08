import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { lessons } from '../src/data/academy.ts';

// READABILITY_SMOKE=1 runs only the desktop home regression probes. The full
// matrix uses endpoint widths for every route and intermediate widths for the
// three composed views most affected by translations. It never changes zoom,
// font sizes, source HTML, or the shared request-settling contract.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id,vi').split(',').map(value => value.trim()).filter(Boolean);
const smoke = process.env.READABILITY_SMOKE === '1';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/locale-readability');
const allContent = process.env.TEST_ALL_CONTENT === '1';
const guides = JSON.parse(await fs.readFile('src/data/guides.json', 'utf8'));
const detailRoutes = allContent ? [...lessons.map(lesson => `/academy/${lesson.id}`), ...guides.map(guide => `/guides/${guide.id}`)] : [];
const routes = [...new Set(['', '/academy', '/academy/01', '/nodes', '/staking', '/guides', '/guides/node-basics', '/support', '/about', '/start', '/search?q=node', '/dashboard', ...detailRoutes])];
const intermediateRoutes = ['', '/academy', '/support'];
const scopedRoutes = process.env.TEST_ROUTES?.split(',');
const scopedWidths = process.env.TEST_WIDTHS?.split(',').map(Number);
const latinTableLocales = ['en', 'es', 'id', 'vi'];
if (scopedRoutes) assert.ok(scopedRoutes.every(route => routes.includes(route)), 'Scoped routes must be in the normal matrix');
if (scopedWidths) assert.ok(scopedWidths.every(width => Number.isInteger(width) && width >= 320 && width <= 1920), 'Valid scoped viewport widths');
const portrait = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const homePortrait = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json', 'utf8'));
const checkedAssets = new Map();
const results = [], measurements = [], runtimeErrors = [], transportErrors = [], requestFailures = [], requestDiagnostics = [];
const blocked = [], apiAttempts = [], mutationAttempts = [], blockedRequests = new WeakSet();
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const routeFor = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}` || '/';
const fileFor = (locale, route, width, theme = 'light') => `${locale}-${route.split('?')[0].replace(/^\//, '').replaceAll('/', '-') || 'home'}-${width}-${theme}.png`;

async function check(name, run) {
  const started = Date.now();
  try {
    await run();
    results.push({ name, status: 'PASS', ms: Date.now() - started });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', ms: Date.now() - started, message: error.stack || String(error) });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

async function fixture(locale, width, theme = 'light') {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
  context.setDefaultTimeout(5000);
  await protectThemeFixture(context);
  await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const record = { locale, width, theme, url: url.href, method, resource: request.resourceType() };
    const api = /\/api(?:\/|$)/i.test(url.pathname);
    if (api) apiAttempts.push(record);
    if (!['GET', 'HEAD'].includes(method)) mutationAttempts.push(record);
    const inertVideo = method === 'GET' && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname);
    if (inertVideo) return route.fulfill({ contentType: 'text/html', body: '<html lang="en"><title>Inert player transport</title><body></body></html>' });
    if (api || !['GET', 'HEAD'].includes(method) || url.origin !== origin || request.resourceType() === 'media' || /^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname)) {
      blockedRequests.add(request); blocked.push(record); return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', error => runtimeErrors.push({ locale, width, theme, url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) {
      transportErrors.push({ locale, width, theme, url: response.url(), status: response.status() });
    }
  });
  page.on('requestfailed', request => {
    if (blockedRequests.has(request)) return;
    if (new URL(request.url()).origin === new URL(base).origin) {
      const record = { locale, width, theme, url: request.url(), method: request.method(), resource: request.resourceType(), failure: request.failure()?.errorText };
      record.rsc = request.headers().rsc === '1';
      record.prefetch = request.headers()['next-router-prefetch'] === '1';
      requestFailures.push(record);
      requestDiagnostics.push(request.response().then(response => {
        record.status = response?.status() || null;
        // Next's successful HEAD preflight deliberately has no response body;
        // Chromium reports ERR_ABORTED after receiving its HTTP 200 headers.
        // Preserve that evidence rather than hiding the event or calling the
        // completed probe a broken document. Every other failure stays fatal.
        record.successfulHeadProbe = record.method === 'HEAD' && record.status === 200 && record.failure === 'net::ERR_ABORTED';
        // Preserve intentional cancellation of successful Next prefetch payloads
        // separately from failed documents, assets and ordinary fetches.
        record.cancelledPrefetch = record.method === 'GET' && record.resource === 'fetch' && record.rsc && record.prefetch && /\/__next\.[^/]+\.txt$/.test(new URL(record.url).pathname) && record.status === 200 && record.failure === 'net::ERR_ABORTED';
        if (!record.successfulHeadProbe && !record.cancelledPrefetch) transportErrors.push(record);
      }));
    }
  });
  return { context, page };
}

async function closeFixture({ page, context }) {
  // Always close, including when the unchanged 5-second settle assertion fails.
  try { await waitForDocumentRequests(page); }
  finally { await context.close(); }
}

async function visit(page, locale, route) {
  const localized = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, `${base}${localized}`, { waitUntil: 'networkidle' }), localized);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale, 'Document language follows selected locale');
}

async function layoutMetrics(page, locale, route, width, theme) {
  const values = await page.evaluate(() => {
    const visible = element => {
      const style = getComputedStyle(element);
      if (!element.getClientRects().length || style.visibility === 'hidden' || style.display === 'none' || element.closest('.sr-only')) return false;
      for (let current = element; current && current !== document.body; current = current.parentElement) {
        const value = getComputedStyle(current), rect = current.getBoundingClientRect();
        if (rect.width <= 1 && rect.height <= 1 && /hidden|clip/.test(value.overflow) && (value.clip !== 'auto' || value.clipPath !== 'none')) return false;
      }
      return true;
    };
    const describe = element => {
      if (element.id) return `#${element.id}`;
      const classes = [...element.classList].slice(0, 3).map(value => `.${CSS.escape(value)}`).join('');
      const parent = element.parentElement;
      const index = parent ? [...parent.children].indexOf(element) + 1 : 1;
      return `${element.tagName.toLowerCase()}${classes}:nth-child(${index})`;
    };
    const summary = element => ({ selector: describe(element), text: element.textContent.trim().replace(/\s+/g, ' ').slice(0, 110) });
    const rectsFor = element => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const rectangles = [];
      let text;
      while ((text = walker.nextNode())) {
        if (!text.textContent.trim() || !visible(text.parentElement)) continue;
        const range = document.createRange();
        range.selectNodeContents(text);
        rectangles.push(...[...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0));
      }
      return rectangles;
    };
    // These are deliberate, independently scrollable comparison/filter areas.
    // Their viewport itself still has to fit, and their children must fit the
    // scroll content. Offscreen table columns are not page overflow failures.
    const scrollRegion = element => {
      const region = element.closest('.node-comparison-scroll, .guide-table-scroll, .filter-pills, .library-categories, .faq-categories');
      return region && /auto|scroll/.test(getComputedStyle(region).overflowX) ? region : null;
    };
    const textSelectors = 'main h1, main h2, main h3, main h4, main p, main li, main dt, main dd, main summary, main label, main button, main .button, main .text-link, main .resource-link, main .lesson-availability, main .lesson-meta, main .guide-meta, main [data-search-preview], main [data-checklist-answer], main [data-checklist-current-check], main [data-node-note], main [data-academy-reading-minutes], main [data-video-duration-seconds], main [data-published-short-title], main [data-inquiry-subject-preview], main [data-inquiry-auto-subject], header a, header button, header summary, footer a';
    const text = [...document.querySelectorAll(textSelectors)].filter(visible);
    const textOverflow = [], clippedText = [], headings = [];
    for (const element of text) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const lines = rectsFor(element);
      const scroll = scrollRegion(element);
      // Horizontal fit matters throughout the document, even below the fold.
      if (!scroll && lines.some(line => line.left < -1 || line.right > innerWidth + 1)) {
        textOverflow.push({ ...summary(element), left: Math.min(...lines.map(line => line.left)), right: Math.max(...lines.map(line => line.right)) });
      }
      if (!['inline', 'contents'].includes(style.display) && lines.some(line => line.left < rect.left - 2 || line.right > rect.right + 2)) {
        textOverflow.push({ ...summary(element), reason: 'text escapes its own label or block', width: rect.width });
      }
      // Inspect real clipping ancestors, rather than treating all scrollWidth
      // differences (including table scrolling and image masks) as failures.
      for (let parent = element; parent && parent !== document.body; parent = parent.parentElement) {
        const parentStyle = getComputedStyle(parent);
        const parentRect = parent.getBoundingClientRect();
        const clipX = /hidden|clip/.test(parentStyle.overflowX);
        const clipY = /hidden|clip/.test(parentStyle.overflowY);
        if ((clipX && lines.some(line => line.left < parentRect.left - 2 || line.right > parentRect.right + 2)) ||
            (clipY && lines.some(line => line.top < parentRect.top - 2 || line.bottom > parentRect.bottom + 2))) {
          clippedText.push({ ...summary(element), ancestor: describe(parent) });
          break;
        }
      }
      if (/^H[123]$/.test(element.tagName)) {
        const tops = [];
        for (const line of lines) if (!tops.some(top => Math.abs(top - line.top) < 3)) tops.push(line.top);
        headings.push({ ...summary(element), lines: tops.length, width: rect.width, height: rect.height, font: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight), letterSpacing: parseFloat(style.letterSpacing) || 0, fontFamily: style.fontFamily, overflowWrap: style.overflowWrap, wordBreak: style.wordBreak });
      }
    }
    const containers = '.hero-feature, .hero-actions, .home-search, .quick-paths > a, .academy-tools, .lesson-list article, .lesson-availability, .academy-channel, .library-guide, .faq-item summary, .inquiry-template, .source-preview, .node-choice, .staking-period, .participation-next, .journey-grid li, .search-page-result, .node-comparison-scroll, .guide-table-scroll';
    const containerOverflow = [...document.querySelectorAll(containers)].filter(visible).flatMap(element => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const scroll = scrollRegion(element);
      const outsideViewport = (!scroll || scroll === element) && (rect.left < -1 || rect.right > innerWidth + 1);
      const uncontainedContent = element.scrollWidth > element.clientWidth + 2 && !/auto|scroll/.test(style.overflowX);
      return outsideViewport || uncontainedContent ? [{ ...summary(element), clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, left: rect.left, right: rect.right }] : [];
    });
    const inputs = [...document.querySelectorAll('main input:not([type="radio"]):not([type="checkbox"]), main textarea, main select')].filter(visible).map(element => {
      const rect = element.getBoundingClientRect();
      return { selector: describe(element), left: rect.left, right: rect.right, width: rect.width, font: parseFloat(getComputedStyle(element).fontSize) };
    });
    const caption = document.querySelector('.node-comparison-table caption');
    const captionRegion = caption?.closest('.node-comparison-scroll');
    const tableCaption = caption && captionRegion ? { width: caption.getBoundingClientRect().width, regionWidth: captionRegion.clientWidth } : null;
    return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, headings, inspectedText: text.length, textOverflow, clippedText, containerOverflow, inputs, tableCaption };
  });
  const measurement = { locale, route: route || '/', width, theme, ...values };
  measurements.push(measurement);
  assert.ok(values.documentWidth <= width + 1, `Page ${values.documentWidth}px exceeds ${width}px viewport`);
  assert.equal(values.textOverflow.length, 0, `Text overflow: ${JSON.stringify(values.textOverflow)}`);
  assert.equal(values.clippedText.length, 0, `Clipped labels: ${JSON.stringify(values.clippedText)}`);
  assert.equal(values.containerOverflow.length, 0, `Card/form overflow: ${JSON.stringify(values.containerOverflow)}`);
  assert.ok(values.inputs.every(input => input.left >= -1 && input.right <= width + 1 && input.width > 0), `Form fields fit: ${JSON.stringify(values.inputs)}`);
  assert.ok(values.headings.length > 0, 'Page exposes visible headings');
  assert.ok(values.headings.every(heading => heading.lines > 0), 'Visible headings expose real display text, including aria-hidden scan titles');
  if (latinTableLocales.includes(locale) && width <= 760 && values.tableCaption) {
    assert.ok(values.tableCaption.width <= values.tableCaption.regionWidth + 1, 'Node source/condition caption wraps within the visible scroll region');
  }
  if (locale === 'id' && route === '' && width === 1440) {
    const h1 = values.headings.find(heading => heading.selector === '#home-title');
    assert.ok(h1 && h1.lines <= 3, `Indonesian desktop hero has ${h1?.lines} lines; expected at most 3`);
  }
  if (locale === 'ja' || locale === 'zh-CN') {
    const compressed = values.headings.filter(heading => heading.letterSpacing / heading.font < -0.0201);
    assert.equal(compressed.length, 0, `CJK headings avoid tight Latin tracking: ${JSON.stringify(compressed)}`);
  }
  return measurement;
}

async function approvedPortrait(page) {
  const image = page.locator('.feature-image img, .academy-brand-visual img');
  assert.equal(await image.count(), 1, 'One approved portrait in the original frame');
  await image.evaluate(element => element.decode());
  const value = await image.evaluate(element => ({ src: element.currentSrc, loaded: element.complete && element.naturalWidth > 0, objectFit: getComputedStyle(element).objectFit }));
  assert.ok(value.loaded, 'Approved portrait loads');
  assert.equal(value.objectFit, 'contain', 'Portrait retains the full approved canvas');
  const approved = await page.locator('.feature-image img').count() ? homePortrait : portrait;
  const selected = approved.outputs.find(asset => new URL(value.src).pathname === asset.file.replace(/^public/, ''));
  assert.ok(selected, `Portrait uses an approved source: ${value.src}`);
  if (!checkedAssets.has(value.src)) {
    const response = await page.context().request.get(value.src);
    assert.equal(response.status(), 200, 'Approved portrait source returns HTTP 200');
    assert.equal(createHash('sha256').update(await response.body()).digest('hex'), selected.sha256, 'Approved portrait bytes are unchanged');
    checkedAssets.set(value.src, selected.sha256);
  }
  return value;
}

async function capture(page, locale, route, width, theme = 'light') {
  const screenshot = fileFor(locale, route, width, theme);
  await page.screenshot({ path: path.join(output, screenshot), fullPage: true });
  return screenshot;
}

try {
  for (const locale of locales) {
    assert.ok(['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(locale), `Unsupported locale: ${locale}`);
    const widths = smoke ? [1440] : scopedWidths || [320, 390, 768, 1440];
    for (const width of widths) {
      const fixtureValue = await fixture(locale, width);
      const { page } = fixtureValue;
      try {
        const selectedRoutes = smoke ? [''] : scopedRoutes || ([320, 1440].includes(width) ? routes : intermediateRoutes);
        for (const route of selectedRoutes) {
          await check(`${locale} ${width} light ${route || '/'}`, async () => {
            await visit(page, locale, route);
            // Record screenshot evidence even when an assertion demonstrates a
            // baseline regression. Failed cases also preserve their geometry.
            if ((width === 390 || width === 1440) && ['', '/academy'].includes(route) || width === 320 && ['/academy/01', '/guides/node-basics'].includes(route)) {
              await capture(page, locale, route, width);
            }
            if (route === '' || route === '/academy') await approvedPortrait(page);
            await layoutMetrics(page, locale, route, width, 'light');
            if (route === '/nodes' && latinTableLocales.includes(locale) && width <= 760) {
              const region = page.locator('.node-comparison-scroll');
              await region.evaluate(element => { element.scrollLeft = element.scrollWidth - element.clientWidth; });
              const caption = await region.locator('caption').evaluate(element => ({
                left: element.getBoundingClientRect().left,
                right: element.getBoundingClientRect().right,
                regionLeft: element.closest('.node-comparison-scroll').getBoundingClientRect().left,
                regionRight: element.closest('.node-comparison-scroll').getBoundingClientRect().right,
              }));
              assert.ok(caption.left >= caption.regionLeft - 1 && caption.right <= caption.regionRight + 1, 'Source/condition caption stays readable while columns scroll');
              await region.evaluate(element => { element.scrollLeft = 0; });
            }
            if (route === '/search?q=node') {
              await page.locator('a.search-page-result').first().waitFor({ state: 'visible' });
              const prefix = locale === 'ko' ? '/' : `/${locale}/`;
              const links = await page.locator('a.search-page-result').evaluateAll(elements => elements.map(element => element.getAttribute('href')));
              assert.ok(links.length > 0 && links.every(href => href?.startsWith(prefix)), 'Search results remain in the selected language');
            }
          });
        }
        if (width === 320 && !smoke && !scopedRoutes) await check(`${locale} 320 mobile menu labels, theme and persistent language entry`, async () => {
          await visit(page, locale, '');
          await page.locator('#menu-toggle').click();
          const menu = page.locator('#mobile-navigation');
          await menu.waitFor({ state: 'visible' });
          assert.ok(await menu.locator('[data-theme-toggle=menu]').isVisible(), 'Theme switch is available inside the compact menu');
          assert.ok(await page.locator('header [data-language-switcher] > summary').isVisible(), 'Language entry stays in the header');
          await capture(page, locale, '/menu', width);
          await layoutMetrics(page, locale, '/menu', width, 'light');
          await page.keyboard.press('Escape');
          assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false', 'Menu closes with Escape');
        });
      } finally {
        await check(`${locale} ${width} requests settle before closing`, () => closeFixture(fixtureValue));
      }
    }
    if (!smoke && !scopedRoutes) {
      const fixtureValue = await fixture(locale, 390, 'dark');
      try {
        for (const route of ['', '/guides/node-basics']) await check(`${locale} 390 dark ${route || '/'}`, async () => {
          await visit(fixtureValue.page, locale, route);
          assert.equal(await fixtureValue.page.locator('html').getAttribute('data-theme'), 'dark');
          await capture(fixtureValue.page, locale, route, 390, 'dark');
          if (!route) await approvedPortrait(fixtureValue.page);
          await layoutMetrics(fixtureValue.page, locale, route, 390, 'dark');
        });
      } finally {
        await check(`${locale} dark requests settle before closing`, () => closeFixture(fixtureValue));
      }
    }
  }
  await Promise.all(requestDiagnostics);
  await check('layout fixtures do not call APIs or mutate services', () => { assert.deepEqual(apiAttempts, []); assert.deepEqual(mutationAttempts, []); });
  await check('no browser JavaScript errors', () => assert.deepEqual(runtimeErrors, []));
  await check('no failed internal documents, assets or fetches', () => assert.deepEqual(transportErrors, []));
} finally {
  await browser.close();
  await Promise.all(requestDiagnostics);
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, locales, smoke, allContent, scopedRoutes, scopedWidths, browser: process.env.TEST_BROWSER_ENGINE || 'chromium', results, measurements, approvedAssets: Object.fromEntries(checkedAssets), runtimeErrors, transportErrors, requestFailures, blocked, apiAttempts, mutationAttempts }, null, 2)}\n`);
}
