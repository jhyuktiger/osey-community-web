import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3017').replace(/\/$/, '');
const origin = new URL(base);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname), 'Active learning checks require a disposable loopback fixture');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id,vi').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const themes = (process.env.TEST_THEMES || 'light').split(',');
assert.ok(locales.every(locale => ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(locale)));
assert.ok(widths.every(width => Number.isInteger(width) && width >= 320 && width <= 1920));
assert.ok(themes.every(theme => ['light', 'dark'].includes(theme)));
const output = process.env.TEST_REPORT_DIR
  ? path.resolve(process.env.TEST_REPORT_DIR)
  : fileURLToPath(new URL(`../test-results/flow-copy-fixes-2026-11-02/topic-guide/${engine}/`, import.meta.url));
const keys = {
  visit: 'odyssey-osey-academy-resume-v1',
  context: 'odyssey-osey-academy-resume-context-v1',
  read: 'odyssey-osey-reading-progress-v1',
};
const thirdStep = {
  ko: '3개 중 3번째', en: 'Step 3 of 3', 'zh-CN': '第 3 项，共 3 项', ja: '全 3 件中 3 件目',
  es: 'Paso 3 de 3', id: 'Langkah 3 dari 3', vi: 'Bước 3/3',
};
const report = { base, engine, locales, widths, themes, results: [], measurements: [], screenshots: [], blocked: [], errors: [], requestFailures: [], transportErrors: [] };
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

function requestPolicy(url, method, resource) {
  if (!['GET', 'HEAD'].includes(method)) return 'mutation';
  if (/(?:^|\/)api(?:\/|$)/i.test(url.pathname)) return 'api';
  if (/cloudflareinsights|google-analytics|googletagmanager/i.test(url.hostname) || /^\/cdn-cgi\//i.test(url.pathname)) return 'telemetry';
  if (url.origin !== origin.origin || resource === 'media' || /\.pdf$/i.test(url.pathname)) return 'external-or-media';
  return null;
}

async function go(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
}

async function expectUrl(page, route) {
  const expected = new URL(base + route);
  await page.waitForURL(url => url.pathname === expected.pathname && url.search === expected.search && url.hash === expected.hash);
}

async function storedState(page) {
  return page.evaluate(keys => ({
    visit: localStorage.getItem(keys.visit),
    context: JSON.parse(localStorage.getItem(keys.context) || 'null'),
    read: JSON.parse(localStorage.getItem(keys.read) || 'null'),
  }), keys);
}

async function measure(page, name, stage, selector) {
  const value = await page.locator(selector).evaluateAll(elements => {
    const textOverflow = [];
    for (const element of elements) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.textContent.trim()) continue;
        const parent = node.parentElement;
        if (!parent.getClientRects().length || parent.closest('.sr-only')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        if ([...range.getClientRects()].some(rect => rect.width > 0 && (rect.left < -2 || rect.right > innerWidth + 2))) textOverflow.push(node.textContent.trim());
      }
    }
    return {
      roots: elements.length, viewport: { width: innerWidth, height: innerHeight },
      documentWidth: document.documentElement.scrollWidth, textOverflow,
      bounds: elements.map(element => element.getBoundingClientRect().toJSON()),
    };
  });
  report.measurements.push({ name, stage, url: page.url(), ...value, state: await storedState(page) });
  assert.ok(value.roots > 0, `${stage}: target exists`);
  assert.ok(value.documentWidth <= value.viewport.width + 1, `${stage}: document fits the viewport (${value.documentWidth}/${value.viewport.width})`);
  assert.deepEqual(value.textOverflow, [], `${stage}: text stays inside the viewport`);
}

async function capture(page, name, stage, selector) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  await page.locator(selector).scrollIntoViewIfNeeded();
  const file = path.join(output, `${name}-${stage}.png`);
  await page.screenshot({ path: file, animations: 'disabled' });
  report.screenshots.push({ name, stage, file, url: page.url() });
}

async function check(locale, width, theme) {
  const name = `${locale}-${width}-${theme}`;
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  const context = await browser.newContext({
    viewport: { width, height: width >= 1000 ? 1000 : 844 }, colorScheme: theme, reducedMotion: 'reduce',
    serviceWorkers: 'block', acceptDownloads: false, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  const blocked = new WeakSet(), diagnostics = [];
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const reason = requestPolicy(url, request.method(), request.resourceType());
    if (!reason) return route.continue();
    blocked.add(request);
    report.blocked.push({ name, url: url.href, method: request.method(), resource: request.resourceType(), reason });
    return route.abort('blockedbyclient');
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => report.errors.push({ name, kind: 'pageerror', message: error.stack, url: page.url() }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin.origin && response.status() >= 400) report.errors.push({ name, kind: 'HTTP', url: response.url(), status: response.status() });
  });
  page.on('requestfailed', request => {
    if (blocked.has(request)) return;
    diagnostics.push(request.response().then(response => {
      const status = response?.status() || null;
      const aborted = request.failure()?.errorText === 'net::ERR_ABORTED';
      // Next dev streams RSC responses until navigation replaces their consumer.
      // A completed 200 RSC response cancelled on navigation is recorded separately.
      const requestUrl = new URL(request.url());
      const cancelledRsc = aborted && request.method() === 'GET' && request.resourceType() === 'fetch' && request.headers().rsc === '1' && status === 200 &&
        requestUrl.origin === origin.origin && (requestUrl.searchParams.has('_rsc') || /\/__next\.[^/]+\.txt$/.test(requestUrl.pathname));
      const cancelledHead = aborted && request.method() === 'HEAD' && status === 200;
      const row = { name, url: request.url(), method: request.method(), resource: request.resourceType(), failure: request.failure()?.errorText, status, cancelledRsc, cancelledHead };
      report.requestFailures.push(row);
      if (!cancelledRsc && !cancelledHead) report.transportErrors.push(row);
    }).catch(error => report.errors.push({ name, kind: 'request-diagnostic', message: error.stack })));
  });
  let failure;
  try {
    await go(page, `${prefix}/start?topic=nodes#learning-interests`);
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert.deepEqual(await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl })), { dnt: '1', gpc: true });
    assert.deepEqual(await storedState(page), { visit: null, context: null, read: null }, 'Each walkthrough starts with no learning records');
    const first = page.locator('[data-learning-recommendation="nodes:lesson:05"]');
    await first.waitFor({ state: 'visible' });
    assert.equal(await first.getAttribute('href'), `${prefix}/academy/05?learning=nodes#lesson-summary`);
    await measure(page, name, 'topic', '#learning-interests');
    await first.click();
    await expectUrl(page, `${prefix}/academy/05?learning=nodes#lesson-summary`);
    const read = page.locator('.reading-progress > button[aria-pressed="false"]');
    await read.waitFor({ state: 'visible' });
    assert.equal((await storedState(page)).read, null, 'Visiting a lesson does not mark it read');
    await read.click();
    await page.locator('.reading-progress > button[aria-pressed="true"]').waitFor();
    assert.deepEqual((await storedState(page)).read, ['05'], 'Only the explicitly selected lesson is marked read');
    await measure(page, name, 'lesson', '[data-learning-path="nodes"]');
    const next = page.locator('[data-learning-path="nodes"] [data-learning-path-next]');
    assert.equal(await next.getAttribute('href'), `${prefix}/guides/node-basics?learning=nodes`);
    await next.click();
    await expectUrl(page, `${prefix}/guides/node-basics?learning=nodes`);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || 'null')?.guideId === 'node-basics', keys.context);
    assert.deepEqual(await storedState(page), { visit: '05', context: { id: '05', topic: 'nodes', guideId: 'node-basics' }, read: ['05'] });
    await measure(page, name, 'first-guide', '[data-learning-path="nodes"]');
    assert.equal(await next.getAttribute('href'), `${prefix}/guides/node-conditions?learning=nodes`);
    await next.click();
    await expectUrl(page, `${prefix}/guides/node-conditions?learning=nodes`);
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || 'null')?.guideId === 'node-conditions', keys.context);
    const guideTitle = await page.locator('h1').innerText();
    assert.equal(await page.locator('[data-learning-path="nodes"] [data-learning-path-terminal]').count(), 1);
    assert.equal(await page.locator('[data-learning-path="nodes"] [data-learning-path-next]').count(), 0);
    await measure(page, name, 'current-guide', '[data-learning-path="nodes"]');
    await capture(page, name, 'guide-context', '[data-learning-path="nodes"]');
    await page.locator('header a.brand').first().click();
    await expectUrl(page, prefix || '/');
    const card = page.locator('[data-home-academy-kind="guide"][data-home-academy-mode="resume"][data-learning-resume="nodes"]');
    await card.waitFor({ state: 'visible' });
    assert.equal(await card.getAttribute('href'), `${prefix}/guides/node-conditions?learning=nodes`, 'Home resumes the guide actually visited');
    assert.equal(await card.locator('#home-academy-title').innerText(), guideTitle, 'Home shows the current guide title');
    assert.equal(await card.locator('.feature-topline > span').nth(1).innerText(), thirdStep[locale], 'Home shows the third step of the selected three-part path');
    assert.deepEqual(await storedState(page), { visit: '05', context: { id: '05', topic: 'nodes', guideId: 'node-conditions' }, read: ['05'] }, 'Guide visits update continuation without adding reading completions');
    assert.equal(await card.locator('[data-home-video-episode]').count(), 0, 'A guide does not claim a lesson video episode');
    await measure(page, name, 'home-card', '[data-home-academy-kind="guide"]');
    await capture(page, name, 'home-card', '[data-home-academy-kind="guide"]');
    await card.click();
    await expectUrl(page, `${prefix}/guides/node-conditions?learning=nodes`);
    assert.equal(await page.locator('h1').innerText(), guideTitle, 'The home card opens the intended guide with its topic');
    assert.deepEqual((await storedState(page)).read, ['05'], 'Reopening the guide does not mark anything else completed');
    await waitForDocumentRequests(page);
    await Promise.all(diagnostics);
    assert.deepEqual(report.errors.filter(row => row.name === name), [], 'No unexpected page or HTTP errors');
    assert.deepEqual(report.transportErrors.filter(row => row.name === name), [], 'No unexpected request failures');
    assert.deepEqual(report.blocked.filter(row => row.name === name && row.reason !== 'external-or-media'), [], 'DNT/GPC suppress API and measurement attempts');
  } catch (error) {
    failure = error;
    await page.screenshot({ path: path.join(output, `${name}-FAIL.png`), animations: 'disabled' }).catch(() => {});
  } finally {
    await context.close();
    await Promise.all(diagnostics);
    report.results.push({ name, status: failure ? 'FAIL' : 'PASS', ...(failure ? { message: failure.stack } : {}) });
    if (failure) process.exitCode = 1;
    console.log(`${failure ? 'FAIL' : 'PASS'} ${name}${failure ? ': ' + failure.message : ''}`);
  }
}

try {
  for (const locale of locales) for (const width of widths) for (const theme of themes) await check(locale, width, theme);
  assert.ok(report.results.length > 0);
  assert.deepEqual(report.errors, [], 'No page errors across the complete walkthrough matrix');
  assert.deepEqual(report.transportErrors, [], 'No unexpected transport errors across the complete walkthrough matrix');
} finally {
  await browser.close();
  report.limits = ['Disposable local browser contexts and viewport emulation; no physical-device or observed-human claim.', 'Real native page controls only; no seeded learning records, external transport, media playback or remote mutations.', 'A guide visit is continuation state, not proof of guide completion.'];
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
}
