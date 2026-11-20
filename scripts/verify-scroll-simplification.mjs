import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3112').replace(/\/$/u, '');
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/scroll-simplification/' + engine);
const baselineDir = process.env.TEST_BASELINE_DIR || '/private/tmp/osey-scroll-baseline';
const routes = ['/', '/start', '/about', '/nodes', '/staking', '/academy', '/academy/bitcoin', '/guides', '/support', '/academy/01', '/academy/bitcoin/transactions-and-fees', '/guides/computing-power'];
const hubs = new Set(['/', '/about', '/support', '/academy', '/academy/bitcoin']);
// Public baseline 03c77ac: Chrome returns hash history entries to their heading,
// losing the added 300px on same-page and cross-page Back at both widths.
// Keep that observed limitation explicit. WebKit preserves the interior offset.
const chromeHashHistoryBaseline = { revision: '03c77ac', scrollDelta: -300 };
const hashTargets = [
  ['/about', 'oneai'], ['/about', 'roadmap'],
  ['/academy', 'academy-published-videos-title'],
  ...['history', 'technology', 'money', 'evidence', 'practice'].map(group => ['/academy/bitcoin', 'bitcoin-group-' + group]),
  ['/academy/bitcoin/resources', 'bitcoin-whitepaper'],
  ['/nodes', 'node-preparation-title'],
  ['/staking', 'staking-m-title'], ['/staking', 'staking-check-title'],
  ['/support', 'site-help-videos'],
];
const saved = {
  'osey-unlocked': '3',
  'osey-rate-seoul': '2',
  'odyssey-osey-reading-progress-v1': '["01","05"]',
  'odyssey-osey-saved-guides-v1': '["node-basics"]',
};
const results = [], errors = [], measurements = [], historyMeasurements = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

function localized(locale, route) {
  return locale === 'ko' ? route : '/' + locale + (route === '/' ? '' : route);
}
function filename(route, width) {
  return (route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')) + '-' + width + '.json';
}

async function fixture(width, theme = 'light', javaScriptEnabled = true, seedRecords = true) {
  const context = await browser.newContext({
    viewport: { width, height: width < 700 ? 844 : 900 }, isMobile: width < 700, hasTouch: width < 700,
    colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block', javaScriptEnabled,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...(seedRecords ? saved : {}), 'odyssey-concept-theme': theme }).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(7000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const readable = ['GET', 'HEAD'].includes(request.method()) && url.origin === origin;
    const excluded = /^\/(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) || request.resourceType() === 'media';
    return readable && !excluded ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  return { context, page, javaScriptEnabled };
}
async function go(page, route, locale = 'ko', javaScriptEnabled = true) {
  await assertDocumentResponse(await navigateDocument(page, base + localized(locale, route), { waitUntil: 'domcontentloaded' }), route);
  if (javaScriptEnabled) await page.locator('.global-search-toggle:not(:disabled)').waitFor({ timeout: base === 'https://osey.app' ? 15000 : 7000 });
  await page.evaluate(() => document.fonts.ready);
}
async function storage(page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(saved));
}
async function fit(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal document overflow');
}
async function visibleFocus(page, id) {
  await page.waitForFunction(id => {
    const node = document.getElementById(id);
    if (!node || document.activeElement !== node || !node.getClientRects().length) return false;
    let ancestor = node.parentElement?.closest('details');
    while (ancestor) { if (!ancestor.open) return false; ancestor = ancestor.parentElement?.closest('details'); }
    const box = node.getBoundingClientRect();
    return box.top >= document.querySelector('.site-header').getBoundingClientRect().bottom - 2 && box.top < innerHeight - 30;
  }, id);
}
async function check(name, width, theme, run, javaScriptEnabled = true) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const seedRecords = !name.startsWith('measure-') && !name.startsWith('long-es-');
  const { context, page } = await fixture(width, theme, javaScriptEnabled, seedRecords);
  try {
    const outcome = await run(page);
    if (javaScriptEnabled) {
      const expected = seedRecords ? saved : Object.fromEntries(Object.keys(saved).map(key => [key, null]));
      assert.deepEqual(await storage(page), expected, 'Existing game, learning and bookmark records stay intact');
    }
    await fit(page);
    const status = outcome?.knownBaseline ? 'KNOWN_BASELINE' : 'PASS';
    results.push({ name, width, theme, status, ...(outcome || {}) });
    console.log(status, engine, name, width, theme);
  } catch (error) {
    results.push({ name, width, theme, status: 'FAIL', error: error.stack, url: page.url() });
    console.error('FAIL', engine, name, width, theme, error.message);
    await page.screenshot({ path: path.join(output, name.replace(/[^a-z0-9-]/giu, '-') + '-' + width + '-' + theme + '-failure.png') });
    process.exitCode = 1;
  } finally { await context.close(); }
}
async function baselineHeight(route, width) {
  try { return JSON.parse(await fs.readFile(path.join(baselineDir, filename(route, width)), 'utf8')).scrollHeight; }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}
async function settleFrames(page) {
  await page.evaluate(() => new Promise(resolve => {
    let frames = 0;
    const next = () => { if (++frames === 10) resolve(); else requestAnimationFrame(next); };
    requestAnimationFrame(next);
  }));
}

try {
  for (const width of [390, 1440]) {
    await check('compact-contract', width, 'light', async page => {
      await go(page, '/');
      const disclosures = page.locator('main details[data-content-disclosure]');
      assert.ok(await disclosures.count() > 0, 'Supporting home content has native compact disclosures');
      assert.equal(await disclosures.locator('xpath=self::*[@open]').count(), 0, 'Supporting content starts closed on ordinary entry');
      const summary = disclosures.first().locator(':scope > summary');
      assert.ok((await summary.boundingBox()).height >= 44, 'Disclosure has a usable touch target');
      await summary.focus();
      await pressKey(page, 'Enter');
      assert.equal(await disclosures.first().evaluate(node => node.open), true);
      assert.equal(await summary.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true);
      await pressKey(page, 'Enter');
      assert.equal(await disclosures.first().evaluate(node => node.open), false);
      assert.equal(await summary.evaluate(node => node === document.activeElement), true, 'Closing keeps focus on its control');
    });
    for (const route of routes) {
      await check('measure-' + (route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')), width, 'light', async page => {
        await go(page, route);
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        const before = await baselineHeight(route, width);
        measurements.push({ route, width, theme: 'light', height, baselineHeight: before, removedPixels: before === null ? null : before - height });
        if (before !== null && hubs.has(route)) assert.ok(before - height >= 150, 'The main hub is materially shorter than the measured baseline');
        if (route === '/') assert.equal(await page.locator('main .hero-actions a[href="/start"]').isVisible(), true);
        if (route === '/academy') {
          const resume = page.locator('.academy-resume > a.button');
          assert.equal(await resume.isVisible(), true);
          assert.equal(await resume.getAttribute('href'), '/academy/01?learning=overview#lesson-summary', 'A fresh visitor can start the beginner sequence');
        }
        if (route === '/academy/bitcoin') assert.equal(await page.locator('main a[href="/academy/bitcoin/money-and-trust"]').first().isVisible(), true);
        if (route === '/guides/computing-power') {
          await page.locator('[data-bot-schedule-lookup]').waitFor({ state: 'visible' });
          await page.locator('[data-bot-lookup-date]').fill('2026-11-20');
          await page.locator('[data-bot-schedule-lookup] button[type="submit"]').click();
          const result = page.locator('[data-bot-lookup-result]');
          await page.waitForFunction(() => document.querySelector('[data-bot-lookup-result]')?.dataset.status === 'match');
          assert.deepEqual(await result.locator('time').evaluateAll(nodes => nodes.map(node => node.dateTime)), ['2026-11-16', '2026-11-20', '2026-11-21', '2026-11-22']);
        }
      });
    }
    await check('direct-fold-fragments', width, 'light', async page => {
      for (const [route, id] of hashTargets) {
        await page.goto('about:blank');
        await go(page, route + '#' + id);
        await visibleFocus(page, id);
        const target = page.locator('[id="' + id + '"]');
        if (await target.evaluate(node => node.tagName === 'DETAILS')) assert.equal(await target.evaluate(node => node.open), true, id + ': targeted disclosure opens');
        await fit(page);
      }
    });
    await check('repeat-anchor-history-and-reader-focus', width, 'light', async page => {
      await go(page, '/about#oneai');
      await visibleFocus(page, 'oneai');
      const disclosure = page.locator('#oneai').locator('xpath=ancestor-or-self::details[@data-content-disclosure][1]');
      assert.equal(await disclosure.count(), 1);
      const summary = disclosure.locator(':scope > summary');
      await summary.click();
      assert.equal(await disclosure.evaluate(node => node.open), false);
      await page.locator('main nav a[href="#oneai"]').click();
      await visibleFocus(page, 'oneai');
      assert.equal(await disclosure.evaluate(node => node.open), true, 'A repeated same-fragment click reopens its content');
      await page.locator('main nav a[href="#roadmap"]').click();
      await visibleFocus(page, 'roadmap');
      const searchButton = page.locator('.global-search-toggle');
      await searchButton.focus({ preventScroll: true });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      assert.equal(await searchButton.evaluate(node => node === document.activeElement), true, 'Settled fragment handling does not steal a later reader focus');
    });
    for (const navigation of ['same-page', 'cross-page']) {
      await check('interior-history-' + navigation, width, 'light', async page => {
        const targetId = navigation === 'cross-page' ? 'roadmap' : 'oneai';
        await page.goto('about:blank');
        await go(page, '/about#' + targetId);
        await visibleFocus(page, targetId);
        const top = await page.evaluate(() => scrollY);
        if (width < 700) {
          // Playwright cannot wheel a mobile WebKit viewport. A real pointer
          // event establishes reader intent before moving the document 300px.
          await page.touchscreen.tap(16, 500);
          await page.evaluate(() => scrollTo({ top: scrollY + 300, behavior: 'instant' }));
        } else {
          await page.mouse.move(200, 600);
          await page.mouse.wheel(0, 300);
        }
        await page.waitForFunction(y => Math.abs(scrollY - y - 300) < 3, top);
        await settleFrames(page);
        const before = await page.evaluate(id => ({ y: scrollY, headingTop: document.getElementById(id).getBoundingClientRect().top }), targetId);
        assert.ok(Math.abs(before.y - top - 300) < 3, 'The reader moved inside the expanded content');
        const history = { navigation, targetId, width, before, after: null, scrollDelta: null };
        historyMeasurements.push(history);
        if (navigation === 'same-page') {
          // DOM activation keeps the reader's current viewport. Playwright's
          // auto-scroll to the distant topic nav would change the history entry.
          await page.locator('main nav a[href="#roadmap"]').evaluate(link => link.click());
          await visibleFocus(page, 'roadmap');
        } else {
          await page.locator('main a[href="/guides/market-connection"]').first().evaluate(link => link.click());
          await page.waitForURL(url => url.pathname === '/guides/market-connection');
          await page.locator('.guide-article').waitFor();
        }
        await page.goBack();
        await page.waitForURL(base + '/about#' + targetId);
        await page.waitForFunction(id => {
          const target = document.getElementById(id);
          return target?.closest('details[data-content-disclosure]')?.open;
        }, targetId);
        await settleFrames(page);
        const after = await page.evaluate(id => ({ y: scrollY, headingTop: document.getElementById(id).getBoundingClientRect().top }), targetId);
        history.after = after;
        history.scrollDelta = after.y - before.y;
        if (engine === 'chromium') {
          assert.ok(Math.abs(history.scrollDelta - chromeHashHistoryBaseline.scrollDelta) < 3, 'Chrome retains the precisely observed public hash-history limitation');
        } else {
          assert.ok(Math.abs(history.scrollDelta) < 3, 'Back preserves the reading position inside the disclosure');
          assert.ok(after.headingTop < 0, 'Back keeps the reader inside the content below its heading');
        }
        const control = page.locator('.global-search-toggle');
        await control.focus({ preventScroll: true });
        await settleFrames(page);
        assert.equal(await control.evaluate(node => node === document.activeElement), true, 'History handling preserves a later reader focus');
        if (engine === 'chromium') return { knownBaseline: chromeHashHistoryBaseline, observedScrollDelta: history.scrollDelta };
      });
    }
    await check('search-return', width, 'light', async page => {
      const route = '/search?' + new URLSearchParams({ q: '노드', shown: '48' });
      await go(page, route);
      await page.waitForFunction(() => document.getElementById('search-page-query')?.value === '노드');
      const result = page.locator('#search-page-result-guide-node-basics');
      await result.waitFor();
      await result.focus();
      const offset = await result.evaluate(node => node.getBoundingClientRect().top);
      await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname === '/guides/node-basics');
      await page.goBack();
      await page.waitForURL(base + route);
      await page.waitForFunction(() => document.activeElement?.id === 'search-page-result-guide-node-basics');
      assert.equal(await page.locator('#search-page-query').inputValue(), '노드');
      assert.ok(Math.abs(await result.evaluate(node => node.getBoundingClientRect().top) - offset) < 15, 'Selected search result retains its viewport position');
    });
  }
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    await check('localized-fold-' + locale, 320, 'light', async page => {
      await go(page, '/', locale);
      const summaries = page.locator('main details[data-content-disclosure] > summary');
      assert.ok(await summaries.count() > 0);
      assert.ok((await summaries.first().innerText()).trim().length > 0);
      if (locale !== 'ko') assert.doesNotMatch(await summaries.first().innerText(), /[가-힣]/u, 'The disclosure control is translated');
      await summaries.first().focus();
      await pressKey(page, 'Enter');
      assert.equal(await summaries.first().evaluate(node => node.parentElement.open), true);
      await go(page, '/about#oneai', locale);
      await visibleFocus(page, 'oneai');
    });
  }
  for (const route of ['/', '/about', '/support', '/academy', '/academy/bitcoin']) {
    await check('dark-' + (route === '/' ? 'home' : route.slice(1).replaceAll('/', '-')), 390, 'dark', async page => {
      await go(page, route);
      const summary = page.locator('main details[data-content-disclosure] > summary').first();
      await summary.waitFor();
      await summary.focus();
      await pressKey(page, 'Enter');
      assert.equal(await summary.evaluate(node => node.parentElement.open && node === document.activeElement && node.matches(':focus-visible')), true);
      await page.screenshot({ path: path.join(output, route.slice(1).replaceAll('/', '-') + '-dark-390.png') });
    });
  }
  for (const route of ['/about', '/support']) {
    await check('long-es-' + route.slice(1), 390, 'light', async page => {
      await go(page, route, 'es');
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      const before = await baselineHeight('/es' + route, 390);
      measurements.push({ route: '/es' + route, width: 390, height, baselineHeight: before, removedPixels: before === null ? null : before - height });
      if (before !== null) assert.ok(before - height >= 150, 'The longer translated page is shorter than its baseline');
      await page.screenshot({ path: path.join(output, 'es-' + route.slice(1) + '-390.png') });
    });
  }
  await check('native-disclosure-without-JavaScript', 390, 'light', async page => {
    await go(page, '/', 'ko', false);
    const disclosure = page.locator('main details[data-content-disclosure]').first();
    assert.equal(await disclosure.evaluate(node => node.open), false);
    const before = await disclosure.evaluate(node => node.getBoundingClientRect().height);
    await disclosure.locator(':scope > summary').click();
    assert.equal(await disclosure.evaluate(node => node.open), true);
    assert.ok(await disclosure.evaluate(node => node.getBoundingClientRect().height) > before + 40, 'The native control reveals its content without a script');
    await go(page, '/guides/computing-power', 'ko', false);
    const schedule = page.locator('[data-bot-schedule-disclosure]');
    await schedule.locator(':scope > summary').click();
    assert.equal(await page.locator('[data-bot-schedule-table] tbody tr:visible').count(), 6);
  }, false);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, engine, results, errors, measurements, historyMeasurements }, null, 2));
}
