import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3014';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/ux-launch-2026-11-10/nodes/${engine}`;
const browser = await launchBrowser();
const results = [], errors = [], measurements = [], blockedRequests = [];
const nativePages = new WeakSet();
await fs.mkdir(output, { recursive: true });
async function fixture(width = 390, theme = 'light', javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(5000);
  if (javaScriptEnabled) await context.addInitScript(value => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
    if (location.protocol === 'http:' || location.protocol === 'https:') localStorage.setItem('odyssey-concept-theme', value);
  }, theme);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method()) || url.origin !== new URL(base).origin || /^\/api(?:\/|$)/u.test(url.pathname)) {
      blockedRequests.push({ method: request.method(), url: request.url() });
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  if (!javaScriptEnabled) nativePages.add(page);
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}
async function go(page, route = '/nodes') {
  // Each fragment fixture is a direct document entry, not a same-page hash change.
  if (page.url() !== 'about:blank') await page.goto('about:blank');
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'domcontentloaded', timeout: 45000 }), route);
  await page.locator('#node-selection-title').waitFor();
  if (!nativePages.has(page)) await page.locator('.node-comparison-enhanced').waitFor();
  await page.evaluate(() => document.fonts.ready);
}
async function focusedVisible(page, id) {
  try {
    await page.waitForFunction(id => {
      const target = document.getElementById(id), header = document.querySelector('.site-header');
      if (!target || document.activeElement !== target || !target.getClientRects().length) return false;
      const box = target.getBoundingClientRect();
      return box.top >= header.getBoundingClientRect().bottom - 1 && box.top < innerHeight - 30;
    }, id);
  } catch (error) {
    const state = await page.evaluate(id => ({ url: location.href, id, activeId: document.activeElement?.id, activeTag: document.activeElement?.tagName, top: document.getElementById(id)?.getBoundingClientRect().top, headerBottom: document.querySelector('.site-header')?.getBoundingClientRect().bottom, referenceOpen: document.querySelector('#node-reference-details')?.open }), id);
    throw new Error(`${error.message}; focus boundary ${JSON.stringify(state)}`);
  }
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
try {
  // Moving the notices ahead again would push the first task below the initial viewport.
  await check('selection is available first while the sourced notices remain a keyboard disclosure after comparison', async () => {
    for (const width of [320, 390, 1440]) for (const theme of ['light', 'dark']) {
      const { context, page } = await fixture(width, theme);
      try {
        await go(page);
        const selection = await page.locator('#node-selection-title').boundingBox();
        measurements.push({ width, theme, selectionTop: selection.y });
        assert.ok(selection.y < 650, `${width}/${theme}: initial selection heading y=${selection.y}`);
        const reference = page.locator('#node-reference-details');
        assert.equal(await reference.evaluate(element => element.open), false);
        for (const id of ['bot-computing-schedule', 'node-policy']) {
          assert.equal(await page.locator(`#${id}`).evaluate(element => element.closest('#node-reference-details') !== null), true, `${id}: secondary notice is folded`);
          assert.equal(await page.locator(`#${id}`).isVisible(), false);
        }
        const summary = page.locator('#node-reference-summary'), summaryBox = await summary.boundingBox();
        const noticeGap = await page.evaluate(() => document.querySelector('#node-reference-summary').getBoundingClientRect().top - document.querySelector('.node-comparison').getBoundingClientRect().bottom);
        measurements.push({ width, theme, noticeGap });
        assert.ok(noticeGap >= 0 && noticeGap < 80, `notice access follows the comparison without another content block (gap=${noticeGap})`);
        assert.ok(summaryBox.height >= 44, 'native disclosure has a touch target');
        await page.screenshot({ path: `${output}/nodes-${width}-${theme}-first.png` });
        await summary.focus(); await pressKey(page, 'Enter');
        assert.equal(await reference.evaluate(element => element.open), true);
        assert.equal(await page.locator('#node-policy tbody tr:visible').count(), 2);
        assert.deepEqual(await page.locator('#node-policy tbody td').allTextContents(), ['25%', '20%', '25%', '20%']);
        await page.locator('[data-bot-schedule-disclosure] > summary').focus(); await pressKey(page, 'Space');
        assert.equal(await page.locator('[data-bot-schedule-table] tbody tr:visible').count(), 6);
        assert.equal(await page.locator('[data-bot-schedule-source]').getAttribute('href'), '/sources/odyssey-notice-005-bot-distribution-global-2026-11-08.png');
        await page.locator('#node-policy details > summary').click();
        assert.equal(await page.locator('#node-policy [data-policy-source]').getAttribute('href'), '/sources/odyssey-node-benefits-postponement-notice.jpg');
        assert.equal(await page.locator('#node-policy a[href="/sources/odyssey-node-benefits-notice-2026-10-16.png"]').count(), 1);
        const axe = await new AxeBuilder({ page }).include('#node-reference-details').withRules(['color-contrast', 'link-name', 'aria-valid-attr-value']).analyze();
        assert.deepEqual(axe.violations, []);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      } finally { await context.close(); }
    }
  });
  // Without opening the ancestors first, WebKit cannot reach a folded canonical notice.
  await check('canonical notice and reference fragments reveal their ancestors and receive visible focus', async () => {
    const { context, page } = await fixture();
    try {
      for (const id of ['bot-computing-schedule', 'node-policy', 'node-reference-details', 'node-selection-title', 'node-comparison-title']) {
        await go(page, `/nodes?nodes=sage,captain#${id}`);
        if (!id.endsWith('-title')) await page.waitForFunction(() => document.querySelector('#node-reference-details').open);
        await focusedVisible(page, id);
        assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
        measurements.push(await page.locator(`#${id}`).evaluate(element => ({ id: element.id, top: element.getBoundingClientRect().top, focused: document.activeElement === element })));
        await page.screenshot({ path: `${output}/fragment-${id}.png` });
      }
      await page.getByRole('navigation', { name: '노드 안내 바로가기' }).getByRole('link', { name: '노드 선택', exact: true }).click();
      await focusedVisible(page, 'node-selection-title');
      await page.goBack(); await focusedVisible(page, 'node-comparison-title');
      await page.goForward(); await focusedVisible(page, 'node-selection-title');
      await go(page, '/nodes?nodes=sage,captain#bot-computing-schedule');
      await page.waitForFunction(() => document.querySelector('#node-reference-details').open);
      await focusedVisible(page, 'bot-computing-schedule');
      await page.locator('#node-reference-summary').click();
      assert.equal(await page.locator('#node-reference-details').evaluate(element => element.open), false);
      await page.evaluate(() => { location.hash = 'node-policy'; });
      await focusedVisible(page, 'node-policy');
      assert.equal(await page.locator('#node-reference-details').evaluate(element => element.open), true);
      await page.locator('#node-reference-summary').click();
      await page.goBack(); await focusedVisible(page, 'bot-computing-schedule');
      assert.equal(await page.locator('#node-reference-details').evaluate(element => element.open), true);
    } finally { await context.close(); }
  });
  await check('native disclosure and all original conditions remain usable with JavaScript disabled', async () => {
    const { context, page } = await fixture(320, 'light', false);
    try {
      await go(page);
      assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 9);
      await page.locator('#node-reference-summary').click();
      assert.equal(await page.locator('#node-policy tbody tr:visible').count(), 2);
      await page.locator('[data-bot-schedule-disclosure] > summary').click();
      assert.equal(await page.locator('[data-bot-schedule-table] tbody tr:visible').count(), 6);
      await page.locator('#node-policy details > summary').click();
      assert.equal(await page.locator('#node-policy [data-policy-source]').isVisible(), true);
      assert.equal(await page.locator('#node-policy a[href="/sources/odyssey-node-benefits-notice-2026-10-16.png"]').isVisible(), true);
      assert.equal(await page.locator('#node-reference-details [data-term-help-group]').count(), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: `${output}/nodes-native-320.png` });
    } finally { await context.close(); }
  });
  if (process.env.TEST_FOREIGN_LOCALES === '1') await check('six translated notice deep links retain the source facts, focus and narrow layout', async () => {
    const expectedDates = [
      [null, '2026-11-15', '2026-11-16', '2026-11-17'],
      ['2026-11-16', '2026-11-20', '2026-11-21', '2026-11-22'],
      ['2026-11-21', '2026-11-25', '2026-11-26', '2026-11-27'],
      ['2026-11-26', '2026-11-30', '2026-12-01', '2026-12-02'],
      ['2026-12-01', '2026-12-05', '2026-12-06', '2026-12-07'],
      ['2026-12-06', '2026-12-10', '2026-12-11', '2026-12-12'],
    ];
    for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) for (const [width, theme] of [[320, 'light'], [1440, 'dark']]) {
      const { context, page } = await fixture(width, theme);
      try {
        for (const id of ['bot-computing-schedule', 'node-policy']) {
          await go(page, `/${locale}/nodes?nodes=sage,captain#${id}`);
          await page.waitForFunction(() => document.querySelector('#node-reference-details').open);
          await focusedVisible(page, id);
          const entryFocus = await page.locator(`#${id}`).evaluate(element => ({ entryTargetTop: element.getBoundingClientRect().top, entryFocused: document.activeElement === element }));
          assert.equal(await page.locator('html').getAttribute('lang'), locale);
          assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
          const summary = page.locator('#node-reference-summary');
          assert.doesNotMatch(await summary.innerText(), /[가-힣]/u, `${locale}: translated notice control`);
          assert.ok((await summary.boundingBox()).height >= 44);
          if (id === 'bot-computing-schedule') {
            await page.locator('[data-bot-schedule-disclosure] > summary').focus(); await pressKey(page, 'Enter');
            const rows = page.locator('[data-bot-schedule-table] tbody tr');
            assert.equal(await rows.filter({ visible: true }).count(), 6);
            assert.deepEqual(await rows.evaluateAll(rows => rows.map(row => ['data-subscription-start', 'data-subscription-end', 'data-distributed-at', 'data-rewards-from'].map(name => row.getAttribute(name)))), expectedDates);
            assert.equal(await page.locator('[data-bot-schedule-source]').getAttribute('href'), '/sources/odyssey-notice-005-bot-distribution-global-2026-11-08.png');
          } else {
            assert.equal(await page.locator('#node-policy tbody tr:visible').count(), 2);
            assert.deepEqual(await page.locator('#node-policy tbody td').allTextContents(), ['25%', '20%', '25%', '20%']);
            await page.locator('#node-policy details > summary').focus(); await pressKey(page, 'Enter');
            assert.equal(await page.locator('#node-policy [data-policy-source]').getAttribute('href'), '/sources/odyssey-node-benefits-postponement-notice.jpg');
          }
          const dimensions = { ...await page.evaluate(id => ({
            locale: document.documentElement.lang, id, width: innerWidth,
            selectionDocumentTop: document.querySelector('#node-selection-title').getBoundingClientRect().top + scrollY,
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
          }), id), ...entryFocus };
          measurements.push(dimensions);
          assert.equal(dimensions.overflow, false, `${locale}/${width}/${id}: no horizontal overflow`);
          await page.screenshot({ path: `${output}/${locale}-${width}-${theme}-${id}.png` });
        }
      } finally { await context.close(); }
    }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine, results, errors, measurements, blockedRequests }, null, 2));
}
