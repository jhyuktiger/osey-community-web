import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser } from './browser-engine.mjs';
import { botComputingScheduleLookupLabels } from '../src/i18n/bot-computing-schedule-lookup-labels.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3112';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/bot-date-lookup/${engine}`;
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const errors = [], results = [];
async function fixture(width, theme, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width <= 640, hasTouch: width <= 640, javaScriptEnabled,
    reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(7000);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    return ['GET', 'HEAD'].includes(request.method()) && url.origin === new URL(base).origin && !/^\/(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) && request.resourceType() !== 'media' ? route.continue() : route.abort();
  });
  if (javaScriptEnabled) await context.addInitScript(value => {
    localStorage.setItem('odyssey-concept-theme', value);
    localStorage.setItem('osey-unlocked', '3');
    localStorage.setItem('osey-rate-seoul', '2');
  }, theme);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}
async function go(page, locale, path = '/nodes') {
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  const from = new URLSearchParams({ from: `${prefix}/search?q=BOT&shown=48` });
  await page.goto(`${base}${prefix}${path}?${from}#bot-computing-schedule`, { waitUntil: 'domcontentloaded' });
  await page.locator('#node-reference-details').evaluate(node => { node.open = true; });
  const form = page.locator('#bot-computing-schedule [data-bot-schedule-lookup]');
  await form.waitFor({ state: 'visible' });
  assert.equal(await form.locator('h3').innerText(), botComputingScheduleLookupLabels[locale].title, `${locale}: localized lookup title`);
  assert.equal(await form.getByLabel(botComputingScheduleLookupLabels[locale].date, { exact: true }).count(), 1, `${locale}: localized date label`);
  await page.evaluate(() => document.fonts.ready);
  return form;
}
async function submit(page, form, date, status, dates = []) {
  await form.locator('[data-bot-lookup-date]').fill(date);
  const result = form.locator('[data-bot-lookup-result]');
  assert.equal(await result.locator('time').count(), 0, 'editing removes stale dates before submission');
  const button = form.locator('button[type="submit"]');
  await button.focus();
  await page.keyboard.press('Enter');
  await result.locator(`xpath=self::*[@data-status="${status}"]`).waitFor();
  const times = await result.locator('time').evaluateAll(nodes => nodes.map(node => node.getAttribute('datetime')));
  for (const date of dates) assert.ok(times.includes(date), `${date}: published schedule date`);
  if (status !== 'match') assert.equal(times.length, 0, 'unpublished or invalid dates never invent a schedule');
  assert.equal(await button.evaluate(node => document.activeElement === node), true, 'submitting preserves keyboard focus');
}
try {
  const { context, page } = await fixture(390, 'light');
  try {
    const form = await go(page, 'ko');
    const originalURL = page.url();
    const storage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
    await submit(page, form, '2026-11-15', 'match', ['2026-11-16', '2026-11-17']);
    await submit(page, form, '2026-11-20', 'match', ['2026-11-21', '2026-11-22']);
    await submit(page, form, '2026-11-21', 'match', ['2026-11-26', '2026-11-27']);
    await submit(page, form, '2026-12-10', 'match', ['2026-12-11', '2026-12-12']);
    await submit(page, form, '2026-12-11', 'outside');
    await submit(page, form, '', 'invalid');
    const accessibility = await new AxeBuilder({ page }).include('[data-bot-schedule-lookup]')
      .withRules(['label', 'color-contrast', 'aria-valid-attr-value', 'button-name']).analyze();
    assert.deepEqual(accessibility.violations, []);
    assert.equal(page.url(), originalURL, 'query, search origin and fragment stay intact');
    assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), storage, 'date input never changes saved records or persists itself');
    results.push('calendar boundaries, stale-result clearing, no extrapolation, keyboard focus and saved records');
  } finally { await context.close(); }

  if (!process.env.TEST_CASE) {
    const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
    for (const locale of locales) for (const theme of ['light', 'dark']) {
      const { context, page } = await fixture(320, theme);
      try {
        const form = await go(page, locale);
        await submit(page, form, '2026-11-20', 'match', ['2026-11-21', '2026-11-22']);
        const metrics = await form.evaluate(node => ({
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          input: node.querySelector('input').getBoundingClientRect().toJSON(),
          button: node.querySelector('button').getBoundingClientRect().toJSON(),
        }));
        assert.equal(metrics.overflow, false, `${locale}/${theme}: no document overflow`);
        assert.ok(metrics.input.width <= 320 && metrics.input.height >= 44, `${locale}/${theme}: usable native date control`);
        assert.ok(metrics.button.height >= 44);
        await form.screenshot({ path: `${output}/${locale}-${theme}-320.png` });
        results.push(`${locale}/${theme}/320: complete date result and responsive controls`);
      } finally { await context.close(); }
    }
    for (const theme of ['light', 'dark']) {
      const { context, page } = await fixture(1440, theme);
      try {
        const form = await go(page, 'es');
        await submit(page, form, '2026-11-30', 'match', ['2026-12-01', '2026-12-02']);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        await form.screenshot({ path: `${output}/es-${theme}-1440.png` });
        results.push(`es/${theme}/1440: desktop keyboard form`);
      } finally { await context.close(); }
    }
    const { context, page } = await fixture(390, 'light', false);
    try {
      await page.goto(base + '/nodes', { waitUntil: 'domcontentloaded' });
      await page.locator('#node-reference-summary').click();
      await page.locator('[data-bot-schedule-disclosure] > summary').click();
      assert.equal(await page.locator('[data-bot-schedule-table] tbody tr:visible').count(), 6);
      assert.equal(await page.locator('[data-bot-schedule-lookup]').count(), 0, 'no dead lookup when JavaScript is disabled');
      assert.equal(await page.locator('[data-bot-schedule-source]').isVisible(), true);
      results.push('no-JavaScript native six-row table and source');
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []);
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ engine, base, results, errors }, null, 2));
  console.log(`PASS ${engine}: ${results.length} BOT date lookup scenarios`);
} finally { await browser.close(); }
