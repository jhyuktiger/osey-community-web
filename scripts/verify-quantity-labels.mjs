import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/language-access/quantity-${engine}`);
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const names = ['Explorer', 'Warrior', 'Sage', 'Captain'];
const months = {
  ko: ['1개월', '6개월', '12개월', '36개월'],
  en: ['1 month', '6 months', '12 months', '36 months'],
  'zh-CN': ['1个月', '6个月', '12个月', '36个月'],
  ja: ['1か月', '6か月', '12か月', '36か月'],
  es: ['1 mes', '6 meses', '12 meses', '36 meses'],
  id: ['1 bulan', '6 bulan', '12 bulan', '36 bulan'],
};
const reading = { ko: '약 4분', en: 'About 4 minutes', 'zh-CN': '约4分钟', ja: '約4分', es: 'Aprox. 4 minutos', id: 'Sekitar 4 menit' };
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const route = (locale, page) => `${base}${locale === 'ko' ? '' : `/${locale}`}${page}`;

async function check(name, run) {
  try {
    await run();
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack || String(error) });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

async function visit(page, locale, target) {
  await assertDocumentResponse(await navigateDocument(page, route(locale, target), { waitUntil: 'networkidle' }), target);
  await page.locator('main h1').waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function assertFits(page, locale, width, target) {
  const metrics = await page.evaluate(() => {
    const selectors = '.node-choice-name, .node-choice-detail strong, .library-guide-meta, .guide-meta';
    const escaped = [...document.querySelectorAll(selectors)].flatMap(element => {
      if (!element.getClientRects().length) return [];
      const box = element.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      const text = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
      return text.some(rect => rect.left < box.left - 2 || rect.right > box.right + 2 || rect.left < -1 || rect.right > innerWidth + 1)
        ? [{ selector: element.className || element.tagName, text: element.textContent.trim() }] : [];
    });
    return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, escaped };
  });
  measurements.push({ locale, width, target, ...metrics });
  assert.ok(metrics.documentWidth <= width + 1, `${target} document overflow: ${JSON.stringify(metrics)}`);
  assert.deepEqual(metrics.escaped, [], `${target} quantity/name text fits its container`);
}

try {
  for (const locale of locales) for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 1080 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push({ locale, width, message: error.message }));
    try {
      await check(`${locale}/${width}: node names, complete months and unchanged comparison values`, async () => {
        await visit(page, locale, '/nodes');
        await page.locator('.node-comparison-enhanced').waitFor();
        const tableRows = page.locator('.node-comparison-table tbody tr');
        const visible = () => page.locator('.node-comparison-table tbody tr:visible');
        const toggle = page.locator('.node-comparison-summary button');
        assert.equal(await visible().count(), 3, 'Explorer/Warrior still have exactly three different conditions');
        assert.deepEqual(await page.locator('.node-choice-detail strong').allTextContents(), months[locale]);
        assert.deepEqual(await tableRows.nth(7).locator('td').allTextContents(), months[locale].slice(0, 2));
        assert.equal(await page.locator('.node-choice-name small').count(), locale === 'ko' ? 4 : 0);
        assert.equal(await page.locator('.node-comparison-table thead th small').count(), locale === 'ko' ? 2 : 0);
        const accessible = await page.getByRole('checkbox').evaluateAll(inputs => inputs.map(input => input.getAttribute('aria-label')));
        for (let index = 0; index < names.length; index++) {
          assert.equal(accessible[index].split(names[index]).length - 1, 1, 'Accessible node name includes the canonical name exactly once');
          if (locale !== 'ko') assert.equal(await page.locator('.node-choice-name').nth(index).innerText(), names[index]);
        }
        await toggle.click();
        assert.equal(await visible().count(), 9, 'Full mode reveals all source conditions');
        await page.locator('.comparison-actions button').first().click();
        assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage,captain');
        assert.equal(await visible().count(), 9);
        assert.deepEqual(await tableRows.nth(0).locator('td').allTextContents(), ['1,000 U', '5,000 U', '10,000 U', '30,000 U']);
        assert.deepEqual(await tableRows.nth(1).locator('td').evaluateAll(cells => cells.map(cell => cell.textContent.match(/[\d,]+/)[0])), ['10,000', '1,000', '300', '100']);
        for (const index of [3, 4]) assert.deepEqual(await tableRows.nth(index).locator('td').allTextContents(), ['25% → 20%', '25% → 20%', '25% → 20%', '25% → 20%']);
        assert.deepEqual(await tableRows.nth(5).locator('td').allTextContents(), ['100%', '100%', '150%', '200%']);
        assert.deepEqual(await tableRows.nth(7).locator('td').allTextContents(), months[locale]);
        assert.deepEqual(await tableRows.nth(8).locator('td').evaluateAll(cells => cells.map(cell => cell.textContent.match(/\d+%/)[0])), ['100%', '100%', '150%', '200%']);
        await toggle.click();
        assert.equal(await visible().count(), 6, 'All four nodes still have exactly six different conditions');
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await assertFits(page, locale, width, '/nodes');
        await page.locator('.node-selection').screenshot({ path: path.join(output, `${locale}-${width}-nodes.png`) });
      });
      await check(`${locale}/${width}: complete guide reading time in library and detail`, async () => {
        await visit(page, locale, '/guides');
        const guide = page.locator('[data-guide-id="botchain-carypact"]');
        assert.equal(await guide.locator('.library-guide-meta span').innerText(), reading[locale]);
        await assertFits(page, locale, width, '/guides');
        await guide.screenshot({ path: path.join(output, `${locale}-${width}-guide-list.png`) });
        await visit(page, locale, '/guides/botchain-carypact');
        assert.equal(await page.locator('.guide-meta > span').first().innerText(), reading[locale]);
        await assertFits(page, locale, width, '/guides/botchain-carypact');
        await page.locator('.guide-heading').screenshot({ path: path.join(output, `${locale}-${width}-guide-detail.png`) });
      });
    } finally {
      try { await waitForDocumentRequests(page); }
      finally { await context.close(); }
    }
  }
  assert.deepEqual(errors, [], 'No browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ engine, results, measurements, errors }, null, 2) + '\n');
}
