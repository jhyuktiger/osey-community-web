import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { learningPathLabels } from '../src/i18n/learning-path-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, scrollHorizontally, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7581').replace(/\/$/u, '');
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || fileURLToPath(new URL('../test-results/library-learning-fixes-2026-11-05/', import.meta.url)), engine);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id,vi').split(',').filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '320,1440').split(',').map(Number);
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const expectedState = { [readingKey]: '["01","02"]', [savedKey]: '["node-basics"]' };
const lessonIds = ['01', '02', '03', '04', '05', '06', '07', '08'];
const report = { base, engine, date: new Date().toISOString(), results: [], measurements: [], screenshots: [], errors: [], privacy: [] };
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
report.browserVersion = browser.version();
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const state = page => page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]);

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try {
    const detail = await run();
    report.results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    report.results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2));
}

async function fixture(width, theme, run) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce',
    serviceWorkers: 'block', acceptDownloads: false,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...expectedState, 'odyssey-concept-theme': theme }).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(8000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    navigator.sendBeacon = () => false;
  });
  const blocked = [], outgoing = [], errors = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /\/api(?:\/|$)|\/cdn-cgi\/rum/u.test(url.pathname)) {
      blocked.push({ url: url.href, method: request.method(), type: request.resourceType() });
      await route.abort('blockedbyclient');
    } else {
      const headers = await request.allHeaders();
      outgoing.push({ url: url.href, method: request.method(), dnt: headers.dnt, gpc: headers['sec-gpc'] });
      await route.continue();
    }
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  try { return await run(page); }
  finally {
    try {
      await waitForDocumentRequests(page);
      const privacy = await page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl }));
      report.privacy.push({ width, theme, ...privacy, outgoingRequests: outgoing.length, blocked });
      assert.deepEqual(privacy, { dnt: '1', gpc: true });
      assert.ok(outgoing.length > 0, 'The native browser requested the first-party document');
      assert.deepEqual(outgoing.filter(request => request.dnt !== '1' || request.gpc !== '1'), [], 'DNT and GPC accompany every outgoing request');
      report.errors.push(...errors);
      assert.deepEqual(errors, [], 'No browser runtime or first-party HTTP errors');
    } finally { await context.close(); }
  }
}

async function go(page, locale, route) {
  const url = base + routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, url, { waitUntil: 'networkidle' }), url);
  await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
  await page.evaluate(() => document.fonts.ready);
  await waitForDocumentRequests(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function noOverflow(page, stage) {
  const geometry = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  report.measurements.push({ stage, url: page.url(), ...geometry });
  assert.ok(geometry.documentWidth <= geometry.width + 1, `${stage}: no horizontal page overflow`);
}

function captureCase(locale, width, theme) {
  return (locale === 'ko' && [320, 1440].includes(width)) || (locale === 'en' && width === 320) || (locale === 'vi' && width === 320);
}

async function screenshot(page, locator, name) {
  await locator.scrollIntoViewIfNeeded();
  await waitForDocumentRequests(page);
  const target = path.join(output, `${name}.png`);
  await locator.screenshot({ path: target, animations: 'disabled' });
  report.screenshots.push({ name, url: page.url(), path: target });
}

async function compactTables(page, locale, width, theme) {
  const tables = [];
  for (const [guide, count] of [['staking-terms', 1], ['oneai-overview', 2]]) {
    await go(page, locale, `/guides/${guide}`);
    const regions = page.locator('.guide-table-scroll');
    assert.equal(await regions.count(), count, `${guide} table count`);
    assert.equal(await page.locator('.guide-table-scroll[data-compact="true"]').count(), count, 'Only the approved short two-column tables opt into compact layout');
    for (const [index, region] of (await regions.all()).entries()) {
      await region.scrollIntoViewIfNeeded();
      const geometry = await region.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        const table = element.querySelector('table');
        const cells = [...table.querySelectorAll('th,td')].map(cell => {
          const rect = cell.getBoundingClientRect(), css = getComputedStyle(cell);
          return { text: cell.textContent.trim(), x: rect.x, right: rect.right, width: rect.width, height: rect.height, clientWidth: cell.clientWidth, scrollWidth: cell.scrollWidth, fontSize: parseFloat(css.fontSize), visibility: css.visibility, display: css.display };
        });
        return { width: bounds.width, x: bounds.x, right: bounds.right, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, tableWidth: table.getBoundingClientRect().width, columns: table.querySelectorAll('thead th').length, describedby: element.getAttribute('aria-describedby'), cells };
      });
      assert.equal(geometry.columns, 2);
      assert.ok(geometry.scrollWidth <= geometry.clientWidth + 1, `${locale}/${width}/${guide}/${index}: both columns fit`);
      assert.ok(geometry.tableWidth <= geometry.width + 1);
      assert.equal(geometry.describedby, null, 'A compact table has no horizontal-scroll instruction');
      for (const cell of geometry.cells) {
        assert.ok(cell.width > 0 && cell.height > 0 && cell.visibility !== 'hidden' && cell.display !== 'none');
        assert.ok(cell.x >= geometry.x - 1 && cell.right <= geometry.right + 1, 'Every cell lies inside the visible table region');
        assert.ok(cell.scrollWidth <= cell.clientWidth + 2, `Cell text is not horizontally clipped: ${cell.text}`);
        assert.ok(cell.fontSize >= 13, 'Compact tables preserve readable type size');
      }
      const detail = { url: page.url(), locale, viewportWidth: width, theme, guide, index, ...geometry };
      tables.push(detail);
      report.measurements.push({ stage: 'compact-table', ...detail });
      if (captureCase(locale, width, theme)) await screenshot(page, region, `${locale}-${width}-${theme}-${guide}-table-${index + 1}`);
    }
    await noOverflow(page, `${locale}/${width}/${theme}/${guide}`);
  }
  return tables.length;
}

async function finalBeginnerFooter(page, locale, width, theme) {
  await go(page, locale, '/academy/05?learning=overview#lesson-summary');
  const navigation = page.locator('[data-learning-path="overview"]');
  await navigation.waitFor();
  assert.equal(await navigation.locator('[data-learning-path-next]').count(), 0);
  assert.equal(await navigation.locator('[data-learning-path-terminal]').count(), 1);
  const finish = navigation.locator('[data-learning-path-finish]');
  const more = navigation.locator('[data-learning-path-more]');
  assert.equal(await finish.getAttribute('href'), routeFor(locale, '/start#participation-checklist'));
  assert.equal(await finish.evaluate(element => element.classList.contains('button')), true, 'The participation checklist remains the primary action');
  assert.equal(await more.count(), 1);
  assert.equal(await more.getAttribute('href'), routeFor(locale, '/academy#curriculum-title'));
  assert.equal((await more.innerText()).trim(), learningPathLabels[locale].overview.more);
  await navigation.scrollIntoViewIfNeeded();
  const bounds = await more.boundingBox();
  assert.ok(bounds.width >= 44 && bounds.height >= 44, 'The additional reading link retains a touch target');
  assert.deepEqual(await state(page), expectedState, 'Reaching the terminal step preserves read and saved marks');
  await noOverflow(page, `${locale}/${width}/${theme}/final-footer`);
  if (captureCase(locale, width, theme)) {
    await screenshot(page, navigation, `${locale}-${width}-${theme}-beginner-final-footer`);
    await page.screenshot({ path: path.join(output, `${locale}-${width}-${theme}-beginner-footer-context.png`), animations: 'disabled' });
  }
  if (locale === 'ko' && width === 320) { await more.focus(); await pressKey(page, 'Enter'); }
  else await more.click();
  await page.waitForURL(url => url.pathname.replace(/\/$/u, '') === routeFor(locale, '/academy') && url.hash === '#curriculum-title');
  await waitForDocumentRequests(page);
  await page.waitForFunction(() => document.querySelectorAll('[data-academy-results] [data-lesson-id]').length === 8);
  assert.equal(await page.locator('#academy-search').inputValue(), '');
  assert.equal(new URL(page.url()).search, '', 'The full lesson list starts without query/category/path filters');
  assert.deepEqual(await page.locator('[data-academy-results] [data-lesson-id]').evaluateAll(elements => elements.map(element => element.dataset.lessonId)), lessonIds);
  assert.deepEqual(await state(page), expectedState, 'Opening all eight lessons preserves read and saved marks');
  await page.waitForFunction(() => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === '2');
  assert.equal(await page.locator('.lesson-read-badge').count(), 2);
  await noOverflow(page, `${locale}/${width}/${theme}/all-eight-lessons`);
  report.measurements.push({ stage: 'full-list-click', locale, width, theme, href: page.url(), resultCount: 8, readMarks: 2, label: learningPathLabels[locale].overview.more });
}

async function normalSearch(page, locale) {
  await go(page, locale, '/guides?q=node&stage=nodes&sort=title&view=grid');
  await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
  assert.equal(await page.locator('#guide-stage').inputValue(), 'nodes');
  assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
  assert.ok(await page.locator('.library-grid').isVisible());
  await page.locator('#guide-search').fill('');
  await page.locator('#guide-search').pressSequentially('node', { delay: 40 });
  await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === 'node');
  const resultIds = await page.locator('.library-guide').evaluateAll(elements => elements.map(element => element.dataset.guideId));
  assert.ok(resultIds.includes('node-basics'), 'Normal search and the nodes filter retain a relevant result');
  const target = page.locator('[data-guide-id="node-basics"] h3 a');
  await target.click();
  await page.waitForURL(url => url.pathname.replace(/\/$/u, '') === routeFor(locale, '/guides/node-basics'));
  await waitForDocumentRequests(page);
  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
  await waitForDocumentRequests(page);
  const query = new URL(page.url()).searchParams;
  assert.equal(query.get('q'), 'node');
  assert.equal(query.get('stage'), 'nodes');
  assert.equal(query.get('sort'), 'title');
  assert.equal(query.get('view'), 'grid');
  assert.equal(await page.locator('#guide-stage').inputValue(), 'nodes');
  assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
  assert.ok(await page.locator('.library-grid').isVisible());
  assert.deepEqual(await page.locator('.library-guide').evaluateAll(elements => elements.map(element => element.dataset.guideId)), resultIds);
  assert.deepEqual(await state(page), expectedState);
  await noOverflow(page, `${locale}/normal-search-and-back`);
  return { resultIds, restored: { q: 'node', stage: 'nodes', sort: 'title', view: 'grid' } };
}

try {
  for (const locale of locales) {
    const cases = widths.map(width => ({ width, theme: 'light' }));
    if (locale === 'ko' && !process.env.TEST_WIDTHS) cases.push({ width: 390, theme: 'light' });
    if (['ko', 'en'].includes(locale) && process.env.TEST_DARK !== '0') for (const width of [320, 1440].filter(value => widths.includes(value))) cases.push({ width, theme: 'dark' });
    for (const { width, theme } of cases) await check(`${locale} ${width} ${theme} compact tables and final beginner link`, () => fixture(width, theme, async page => {
      const compactTableCount = await compactTables(page, locale, width, theme);
      await finalBeginnerFooter(page, locale, width, theme);
      return { compactTableCount, finalLinkClicks: 1, lessonResults: 8 };
    }));
  }

  for (const locale of ['ko', 'en'].filter(value => locales.includes(value))) await check(`${locale} 320 wide tables retain scrolling`, () => fixture(320, 'light', async page => {
    for (const guide of ['node-conditions', 'reading-sources']) {
      await go(page, locale, `/guides/${guide}`);
      const regions = page.locator('.guide-table-scroll');
      assert.ok(await regions.count() > 0);
      for (const region of await regions.all()) {
        assert.equal(await region.getAttribute('data-compact'), null);
        await region.scrollIntoViewIfNeeded();
        const geometry = await region.evaluate(element => ({ width: element.clientWidth, scrollWidth: element.scrollWidth, scrollLeft: element.scrollLeft, describedby: element.getAttribute('aria-describedby') }));
        assert.ok(geometry.scrollWidth > geometry.width + 1, 'Wide tables retain horizontal scrolling');
        assert.ok(geometry.describedby, 'A wide table retains its accessible scrolling hint');
        await page.locator(`[id="${geometry.describedby}"]`).waitFor({ state: 'visible' });
        await scrollHorizontally(page, region);
        await page.waitForFunction(element => element.scrollLeft > 0, await region.elementHandle());
        report.measurements.push({ stage: 'wide-table', locale, guide, ...geometry, scrolled: await region.evaluate(element => element.scrollLeft) });
      }
      await noOverflow(page, `${locale}/320/wide-${guide}`);
    }
    return { retainedWideGuides: ['node-conditions', 'reading-sources'] };
  }));

  for (const locale of ['ko', 'en'].filter(value => locales.includes(value))) {
    const width = locale === 'ko' ? 390 : 1440;
    await check(`${locale} ${width} normal guide search filter detail Back`, () => fixture(width, 'light', page => normalSearch(page, locale)));
    await check(`${locale} 320 additional reading link limited to final beginner step`, () => fixture(320, 'light', async page => {
      const routes = ['/academy/01?learning=overview#lesson-summary', '/academy/02?learning=overview#lesson-summary', '/academy/05#lesson-summary', '/guides/signup-guide?learning=oneai', '/guides/node-conditions?learning=nodes'];
      for (const route of routes) {
        await go(page, locale, route);
        assert.equal(await page.locator('[data-learning-path-more]').count(), 0, `${route}: no final-beginner-only link`);
        await noOverflow(page, `${locale}/no-additional-link/${route}`);
      }
      return { routes };
    }));
  }
} finally {
  await browser.close();
  report.counts = {
    passed: report.results.filter(result => result.status === 'PASS').length,
    failed: report.results.filter(result => result.status === 'FAIL').length,
    compactTableMeasurements: report.measurements.filter(item => item.stage === 'compact-table').length,
    finalLinkClicks: report.measurements.filter(item => item.stage === 'full-list-click').length,
    retainedWideTableMeasurements: report.measurements.filter(item => item.stage === 'wide-table').length,
    runtimeOrHttpErrors: report.errors.length,
  };
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.counts));
}
