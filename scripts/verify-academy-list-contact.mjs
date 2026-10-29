import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { LOCALES, localePath } from '../src/i18n/locales.ts';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7613').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/academy-list-contact/native-${engine}`);
const locales = (process.env.TEST_LOCALES || LOCALES.join(',')).split(',');
assert.ok(locales.every(locale => LOCALES.includes(locale)));
const pattern = process.env.TEST_CASE_PATTERN ? new RegExp(process.env.TEST_CASE_PATTERN) : null;
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const label = (locale, text) => locale === 'ko' ? text : dictionaries[locale][text] || text;
const report = { base, engine, locales, results: [], measurements: [], screenshots: [], errors: [], blocked: [], requestFailures: [], transportErrors: [], limits: ['Loopback viewport emulation, not physical devices or real external playback.', 'Same-origin GET/HEAD only; local privacy/theme fixtures, no external navigation, mailto or submissions.'] };
let browser, active = 'setup';
const diagnostics = [];
await fs.mkdir(output, { recursive: true });

function policy(url, method, type) {
  if (!['GET', 'HEAD'].includes(method)) return 'mutation';
  if (/\/api(?:\/|$)/i.test(url.pathname) || /cloudflareinsights|google-analytics|googletagmanager/i.test(url.hostname + url.pathname) || /^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname)) return 'API-or-telemetry';
  if (url.origin !== origin || type === 'media' || /\.pdf$/i.test(url.pathname)) return 'external-or-media';
  return null;
}
for (const route of ['/api', '/en/api/usage']) assert.equal(policy(new URL(route, base), 'GET', 'fetch'), 'API-or-telemetry');
assert.equal(policy(new URL('/search?q=/api', base), 'GET', 'document'), null);
assert.equal(policy(new URL('/', base), 'POST', 'fetch'), 'mutation');

async function shot(page, suffix, selector) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  const file = path.join(output, `${active}-${suffix}.png`);
  if (selector) await page.locator(selector).first().screenshot({ path: file, animations: 'disabled' });
  else await page.screenshot({ path: file, animations: 'disabled' });
  report.screenshots.push(file);
}
async function go(page, locale, route, hydrated = true) {
  await assertDocumentResponse(await navigateDocument(page, base + localePath(route, locale), { waitUntil: 'domcontentloaded' }), route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  if (hydrated) await page.locator('[data-theme-toggle="header"]:not(:disabled)').waitFor({ state: 'attached' });
}
async function fit(page, selector) {
  const value = await page.locator(selector).evaluateAll(roots => {
    const violations = [];
    for (const root of roots) {
      const bounds = root.getBoundingClientRect(), walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim() || node.parentElement.closest('.sr-only')) continue;
        const range = document.createRange(); range.selectNodeContents(node);
        for (const rect of range.getClientRects()) if (rect.width > 0 && (rect.left < bounds.left - 2 || rect.right > bounds.right + 2 || rect.left < -2 || rect.right > innerWidth + 2)) violations.push(node.textContent.trim());
      }
    }
    return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, roots: roots.length, violations };
  });
  report.measurements.push({ case: active, kind: 'fit', selector, ...value });
  assert.ok(value.roots > 0 && value.documentWidth <= value.viewport + 1 && !value.violations.length, `Visible text must fit: ${JSON.stringify(value)}`);
}
async function check(name, options, run) {
  if (pattern && !pattern.test(name)) return;
  active = name;
  const javaScriptEnabled = options.javaScriptEnabled !== false;
  const context = await browser.newContext({ viewport: { width: options.width, height: 900 }, colorScheme: options.theme, reducedMotion: 'reduce', javaScriptEnabled, serviceWorkers: 'block', acceptDownloads: false });
  const blocked = new WeakSet(); let page, primary;
  try {
    await protectThemeFixture(context);
    await context.addInitScript(theme => { try { localStorage.setItem('odyssey-concept-theme', theme); } catch {} }, options.theme);
    if (options.badges) await context.addInitScript(() => { localStorage.setItem('odyssey-osey-reading-progress-v1', '["01"]'); localStorage.setItem('odyssey-osey-academy-resume-v1', '05'); });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url()), reason = policy(url, request.method(), request.resourceType());
      if (!reason) return route.continue();
      const inert = request.method() === 'GET' && request.isNavigationRequest() && url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname);
      report.blocked.push({ case: name, url: url.href, method: request.method(), reason, inert });
      if (inert) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Local inert video fixture</title>' });
      blocked.add(request); return route.abort('blockedbyclient');
    });
    page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', error => report.errors.push({ case: name, kind: 'pageerror', message: error.stack }));
    page.on('console', message => { if (message.type() === 'error' && /hydrat|Minified React|invalid.*html/i.test(message.text())) report.errors.push({ case: name, kind: 'hydration', message: message.text() }); });
    page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ case: name, kind: 'HTTP', url: response.url(), status: response.status() }); });
    page.on('requestfailed', request => {
      const row = { case: name, url: request.url(), method: request.method(), type: request.resourceType(), error: request.failure()?.errorText, blocked: blocked.has(request), rsc: request.headers().rsc === '1', prefetch: request.headers()['next-router-prefetch'] === '1' };
      report.requestFailures.push(row);
      diagnostics.push(request.response().then(response => {
        row.status = response?.status() || null;
        row.successfulHeadProbe = row.method === 'HEAD' && row.status === 200 && row.error === 'net::ERR_ABORTED';
        row.cancelledSuccessfulPrefetch = row.method === 'GET' && row.type === 'fetch' && row.rsc && row.prefetch && /\/__next\.[^/]+\.txt$/.test(new URL(row.url).pathname) && row.status === 200 && row.error === 'net::ERR_ABORTED';
        row.disabledScript = !javaScriptEnabled && row.method === 'GET' && row.type === 'script' && row.status === null && row.error === 'csp' && new URL(row.url).origin === origin && /^\/_next\/static\/chunks\/[^/]+\.js$/.test(new URL(row.url).pathname);
        if (!row.blocked && !row.successfulHeadProbe && !row.cancelledSuccessfulPrefetch && !row.disabledScript) report.transportErrors.push(row);
      }).catch(error => report.errors.push({ case: name, kind: 'diagnostic', message: error.stack })));
    });
    await run(page, javaScriptEnabled);
  } catch (error) {
    primary = error;
    if (page && !page.isClosed()) try { await shot(page, 'FAIL'); } catch (capture) { report.errors.push({ case: name, kind: 'capture', message: capture.stack }); }
  } finally {
    if (page && !page.isClosed()) try { await waitForDocumentRequests(page); } catch (error) { primary ||= error; report.errors.push({ case: name, kind: 'drain', message: error.stack }); }
    try { await context.close(); } catch (error) { primary ||= error; }
    report.results.push({ name, status: primary ? 'FAIL' : 'PASS', ...(primary ? { message: primary.stack } : {}) });
    if (primary) process.exitCode = 1;
    console.log(`${primary ? 'FAIL' : 'PASS'} ${name}${primary ? ': ' + primary.message : ''}`);
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2));
  }
}

async function rows(page, locale, width, hydrated = true, badges = false) {
  await go(page, locale, '/academy', hydrated);
  assert.equal(await page.locator('.lesson-list [data-lesson-id]').count(), 8);
  assert.equal(await page.locator('[data-published-videos] [data-video-key]').count(), 9);
  if (badges) {
    await page.locator('[data-resume-lesson="05"]').waitFor();
    assert.equal(await page.locator('[data-lesson-id="01"] .lesson-read-badge').count(), 1);
  }
  const values = await page.locator('.lesson-list [data-lesson-id]').evaluateAll(elements => elements.map(row => {
    const box = element => { if (!element) return null; const r = element.getBoundingClientRect(), s = getComputedStyle(element); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height, fontSize: parseFloat(s.fontSize), text: element.textContent.trim() }; };
    const link = row.querySelector('a'), availability = row.querySelector('.lesson-availability'), time = availability.querySelector('[data-academy-reading-minutes]'), language = availability.querySelector('[data-media-language]'), cue = availability.querySelector('.text-link');
    const naturalWidth = element => { if (!element) return 0; const style = getComputedStyle(element), canvas = document.createElement('canvas'), context = canvas.getContext('2d'); context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; return context.measureText(element.textContent.trim()).width; };
    return { id: row.dataset.lessonId, row: box(row), link: box(link), index: box(row.querySelector('.lesson-index')), title: box(row.querySelector('h3')), availability: box(availability), time: box(time), language: box(language), cue: box(cue), grid: getComputedStyle(link).gridTemplateColumns, metadataFits: naturalWidth(time) + naturalWidth(language) + (parseFloat(getComputedStyle(availability).columnGap) || 0) <= availability.clientWidth + 1, describedBy: link.getAttribute('aria-describedby'), missingDescriptions: (link.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && !document.getElementById(id)) };
  }));
  report.measurements.push({ case: active, kind: 'lesson-rectangles', values });
  if (['ko', 'es', 'vi'].includes(locale) && [320, 390, 1440].includes(width)) {
    await page.locator('.lesson-list [data-lesson-id]').first().scrollIntoViewIfNeeded();
    await shot(page, 'rows');
  }
  for (const value of values) {
    assert.ok(value.link.height >= 44 && value.cue.height >= 44, `${value.id}: native row and reading cue retain 44px height: ${JSON.stringify(value)}`);
    assert.deepEqual(value.missingDescriptions, [], `${value.id}: all accessible descriptions exist`);
    assert.ok(value.describedBy.includes(`lesson-time-${value.id}`));
    if (width <= 760) {
      if (value.language && value.metadataFits) assert.ok(Math.abs(value.time.y - value.language.y) <= 2, `${value.id}: reading time and video language share one visual row when they fit; time top=${value.time.y}, language top=${value.language.y}`);
      for (const metadata of [value.time, value.language, value.cue].filter(Boolean)) assert.ok(metadata.fontSize >= 14, `${value.id}: mobile metadata must be at least14px: ${JSON.stringify(metadata)}`);
      assert.ok(value.cue.y >= Math.max(value.time.bottom, value.language?.bottom || 0) - 1, `${value.id}: reading action sits below metadata`);
      if (!value.language) {
        assert.ok(value.cue.y - value.time.bottom <= 16, `${value.id}: no unused language line: ${JSON.stringify(value)}`);
      }
    } else {
      assert.equal(value.grid.trim().split(/\s+/).length, 3, `${value.id}: desktop retains three columns`);
      assert.ok(value.index.right <= value.title.x + 1 && value.title.right <= value.availability.x + 1, `${value.id}: desktop columns do not overlap`);
    }
    for (const child of [value.index, value.title, value.availability, value.time, value.language, value.cue].filter(Boolean)) assert.ok(child.x >= value.link.x - 1 && child.right <= value.link.right + 1 && child.y >= value.link.y - 1 && child.bottom <= value.link.bottom + 1, `${value.id}: row content fits native target: ${JSON.stringify(child)}`);
  }
  await fit(page, '.lesson-list');
}

async function contact(page, locale, width, hydrated = true) {
  await go(page, locale, '/', hydrated);
  const href = localePath('/support#official-links', locale), inquiryHref = localePath('/support#inquiry', locale);
  const card = page.locator(`.journey-section a[href="${href}"]`);
  report.measurements.push({ case: active, kind: 'official-card', title: await card.locator('h3').innerText(), description: await card.locator('p').innerText(), href: await card.getAttribute('href') });
  if (['ko', 'es', 'vi'].includes(locale)) await shot(page, 'card', '.journey-section');
  assert.equal((await card.locator('h3').innerText()).trim(), label(locale, '공식 사이트·자료 확인'));
  assert.equal((await card.locator('p').innerText()).trim(), label(locale, '자료의 설명과 현재 서비스 적용 조건을 함께 확인하세요.'));
  await fit(page, '.journey-section');
  const channels = page.locator('section[aria-labelledby="home-contact-title"]');
  const official = channels.locator('a[href="https://www.odyssey.site/"]');
  assert.equal(await official.count(), 1);
  assert.equal(await official.getAttribute('target'), '_blank');
  assert.ok((await official.getAttribute('rel')).split(/\s+/).includes('noopener'));
  assert.equal(await channels.locator(`a[href="${inquiryHref}"]`).count(), 1);
  await fit(page, 'section[aria-labelledby="home-contact-title"]');
  await card.focus(); await pressKey(page, 'Enter');
  await page.waitForURL(url => url.pathname === localePath('/support', locale) && url.hash === '#official-links');
  await waitForDocumentRequests(page);
  await page.waitForFunction(() => document.activeElement?.id === 'official-links');
  await pressKey(page, 'Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), 'https://www.odyssey.site/');
  await pressKey(page, 'Tab');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), inquiryHref);
  await pressKey(page, 'Enter');
  await page.waitForURL(url => url.hash === '#inquiry');
  await page.waitForFunction(enabled => document.activeElement?.id === (enabled ? 'inquiry-title' : 'inquiry'), hydrated);
  report.measurements.push({ case: active, kind: 'keyboard-inquiry', pathname: new URL(page.url()).pathname, hash: new URL(page.url()).hash, focus: await page.evaluate(() => document.activeElement?.id) });
  if (locale === 'ko' && width === 390) await shot(page, 'inquiry');
  await page.goBack(); await page.waitForURL(url => url.hash === '#official-links');
  await waitForDocumentRequests(page);
  await page.goBack(); await page.waitForURL(url => url.pathname === localePath('/', locale) && !url.hash);
  await waitForDocumentRequests(page);
  const inquiry = page.locator(`section[aria-labelledby="home-contact-title"] a[href="${inquiryHref}"]`);
  await inquiry.focus(); await pressKey(page, 'Enter');
  await page.waitForURL(url => url.pathname === localePath('/support', locale) && url.hash === '#inquiry');
  await page.waitForFunction(enabled => document.activeElement?.id === (enabled ? 'inquiry-title' : 'inquiry'), hydrated);
  await waitForDocumentRequests(page);
}

try {
  browser = await launchBrowser();
  for (const locale of locales) {
    const samples = [[390, 'light'], [390, 'dark'], [320, 'light'], ...(locale === 'ko' ? [[768, 'light'], [768, 'dark'], [1440, 'light'], [1440, 'dark']] : [])];
    for (const [width, theme] of samples) {
      await check(`${locale}-${width}-${theme}-rows`, { width, theme }, (page, hydrated) => rows(page, locale, width, hydrated));
      await check(`${locale}-${width}-${theme}-contact`, { width, theme }, (page, hydrated) => contact(page, locale, width, hydrated));
    }
  }
  if (locales.includes('ko')) for (const kind of ['rows', 'contact']) await check(`ko-390-light-ssr-${kind}`, { width: 390, theme: 'light', javaScriptEnabled: false }, (page, hydrated) => kind === 'rows' ? rows(page, 'ko', 390, hydrated) : contact(page, 'ko', 390, hydrated));
  for (const [locale, width] of [['ko', 390], ['es', 320], ['vi', 320]].filter(([locale]) => locales.includes(locale))) await check(`${locale}-${width}-light-badges`, { width, theme: 'light', badges: true }, page => rows(page, locale, width, true, true));
  for (const locale of locales.filter(locale => ['es', 'vi'].includes(locale))) await check(`${locale}-1440-light-rows`, { width: 1440, theme: 'light' }, page => rows(page, locale, 1440));
  await Promise.all(diagnostics);
  assert.deepEqual(report.errors, [], 'No page, hydration, HTTP or drain errors');
  assert.deepEqual(report.transportErrors, [], 'No unexplained native request failures');
  assert.deepEqual(report.blocked.filter(value => ['mutation', 'API-or-telemetry'].includes(value.reason)), [], 'Privacy fixture prevents APIs and telemetry');
} catch (error) { report.errors.push({ case: active, kind: 'fatal', message: error.stack }); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  report.summary = { checks: report.results.length, pass: report.results.filter(value => value.status === 'PASS').length, fail: report.results.filter(value => value.status === 'FAIL').length, errors: report.errors.length, transportErrors: report.transportErrors.length };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.summary));
}
