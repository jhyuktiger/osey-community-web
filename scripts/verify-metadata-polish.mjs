import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/inquiry-and-metadata-polish/metadata-${engine}`;
const baseline = process.env.TEST_BASELINE === '1';
const locales = baseline ? ['ko'] : (process.env.TEST_LOCALES || 'ko,en,ja,zh-CN,es,id').split(',');
const widths = baseline ? [1440] : (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const themes = baseline ? ['light'] : ['light', 'dark'];
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

function route(locale, path) { return `${locale === 'ko' ? '' : `/${locale}`}${path}`; }
async function visit(page, locale, path, selector) {
  await assertDocumentResponse(await navigateDocument(page, base + route(locale, path), { waitUntil: 'networkidle' }), path);
  await page.locator(selector).first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
}
async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function readable(page, selector, minimum, label) {
  const metrics = await page.locator(selector).evaluateAll(elements => elements.filter(el => el.getClientRects().length).map(el => {
    const style = getComputedStyle(el);
    return { text: el.textContent, font: parseFloat(style.fontSize), lineHeight: parseFloat(style.lineHeight) };
  }));
  assert.ok(metrics.length, `${label}: visible text exists`);
  for (const metric of metrics) {
    assert.ok(Math.abs(metric.font - minimum) <= .01, `${label}: expected consistent ${minimum}px text, got ${metric.font}px`);
    assert.ok(metric.lineHeight / metric.font >= 1.6 - .01, `${label}: line height remains at least 1.6`);
  }
  return { selector, minimum, metrics };
}
async function noOverflow(page, label) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${label}: no page overflow`);
}
async function actionGeometry(page, label) {
  const cards = await page.locator('.library-guide').evaluateAll(elements => elements.map(el => {
    const rect = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const textRect = node => {
      const range = document.createRange(); range.selectNodeContents(node);
      return rect(range);
    };
    const actions = el.querySelector('.library-guide-actions'), meta = el.querySelector('.library-guide-meta');
    const read = meta.querySelector('span'), date = meta.querySelector('time'), bookmark = el.querySelector('[data-guide-bookmark]');
    return { id: el.dataset.guideId, actions: rect(actions), meta: rect(meta), read: rect(read), date: rect(date), button: rect(bookmark), buttonText: textRect(bookmark.querySelector('span')), readText: textRect(read), dateText: textRect(date) };
  }));
  assert.equal(cards.length, 19, `${label}: all guide entries remain available`);
  for (const card of cards) {
    const { actions, meta, read, date, button, buttonText, readText, dateText } = card;
    assert.ok(button.height >= 44 && button.width >= 44, `${label}/${card.id}: actual bookmark target is at least 44px`);
    assert.ok(button.right <= actions.right + 1 && meta.right <= actions.right + 1, `${label}/${card.id}: actions fit their row`);
    assert.ok(Math.abs(read.y - date.y) <= 1, `${label}/${card.id}: date and reading time share a line`);
    assert.ok(Math.abs(readText.bottom - dateText.bottom) <= 1, `${label}/${card.id}: related metadata shares a baseline`);
    const separateRow = button.y >= meta.bottom - 1;
    if (separateRow) assert.ok(Math.abs(meta.width - actions.width) <= 1, `${label}/${card.id}: wrapped metadata occupies a full row`);
    else {
      assert.ok(meta.right + 7 <= button.x, `${label}/${card.id}: metadata and bookmark do not overlap`);
      assert.ok(Math.abs(readText.bottom - buttonText.bottom) <= 2, `${label}/${card.id}: inline metadata and bookmark text share a baseline`);
    }
    assert.ok(readText.height < read.height + 2 && dateText.height < date.height + 2, `${label}/${card.id}: date and reading label do not break internally`);
  }
  return cards;
}
async function capture(page, name, selector) {
  await page.locator(selector).first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${output}/${name}.png` });
}

try {
  for (const locale of locales) for (const width of widths) for (const theme of themes) {
    const label = `${locale}/${width}/${theme}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push({ label, message: error.message }));
    try {
      await check(`${label}: library metadata and list/grid alignment`, async () => {
        await visit(page, locale, '/guides', '.library-guide');
        assert.equal((await page.locator('html').getAttribute('data-theme')) || 'light', theme);
        const observed = await page.locator('.library-guide-label,.library-guide-kind,.library-guide-body > p:not(.library-guide-kind),.library-guide-meta').evaluateAll(elements => elements.filter(el => el.getClientRects().length).slice(0, 8).map(el => ({ selector: el.className, font: getComputedStyle(el).fontSize, lineHeight: getComputedStyle(el).lineHeight })));
        measurements.push({ label, phase: 'list-before-assertion', observed });
        await capture(page, `${locale}-${width}-${theme}-list`, '.library-guide');
        const typography = [];
        typography.push(await readable(page, '.library-guide-label', 13, 'topic and stage labels'));
        if (width > 600) typography.push(await readable(page, '.library-guide-kind', 13, 'guide kind'));
        assert.equal(await page.locator('.library-guide-kind').first().isVisible(), width > 600, 'kind/stage presentation retains its responsive visibility');
        assert.equal(await page.locator('.library-guide-stage').first().isVisible(), width <= 600, 'stage remains visible once at each breakpoint');
        typography.push(await readable(page, '.library-guide-body > p:not(.library-guide-kind)', 14, 'guide description'));
        typography.push(await readable(page, '.library-guide-meta', 13, 'date and reading time'));
        typography.push(await readable(page, '.library-search > p', 14, 'search hint'));
        if (width > 900) {
          const savedNoteSize = ['ja', 'zh-CN'].includes(locale) ? 14 : 13;
          typography.push(await readable(page, '.library-saved-note', savedNoteSize, 'library saved note'));
          typography.push(await readable(page, '.library-filter-note', 13, 'library filter note'));
        }
        await noOverflow(page, label);
        const list = await actionGeometry(page, `${label}/list`);
        const ids = await page.locator('.library-guide').evaluateAll(elements => elements.map(el => el.dataset.guideId));
        const bookmark = page.locator('[data-guide-bookmark]').first();
        await bookmark.click(); assert.equal(await bookmark.getAttribute('aria-pressed'), 'true', 'bookmark remains interactive');
        await bookmark.click(); assert.equal(await bookmark.getAttribute('aria-pressed'), 'false', 'bookmark can be restored');
        await page.locator('.library-view button').nth(1).click();
        await page.waitForFunction(() => document.querySelector('.library-results')?.classList.contains('library-grid'));
        assert.deepEqual(await page.locator('.library-guide').evaluateAll(elements => elements.map(el => el.dataset.guideId)), ids, 'view changes retain all guide content');
        const grid = await actionGeometry(page, `${label}/grid`);
        await noOverflow(page, `${label}/grid`);
        await capture(page, `${locale}-${width}-${theme}-grid`, '.library-guide');
        measurements.push({ label, typography, list, grid });
      });
      if (!baseline) {
        await check(`${label}: guide detail metadata`, async () => {
          await visit(page, locale, '/guides/node-basics', '.guide-meta');
          const typography = await readable(page, '.guide-meta', 13, 'detail metadata');
          for (const target of await page.locator('.guide-meta [data-guide-bookmark]').all()) {
            const box = await target.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44, 'detail bookmark stays at least 44px');
          }
          await noOverflow(page, `${label}/detail`);
          await capture(page, `${locale}-${width}-${theme}-detail`, '.guide-meta');
          measurements.push({ label, detail: typography });
        });
        await check(`${label}: FAQ category labels`, async () => {
          await visit(page, locale, '/support', '.faq-item summary small');
          const typography = await readable(page, '.faq-item summary small', 13, 'FAQ category');
          await readable(page, '.faq-heading > p', 14, 'FAQ hint');
          await noOverflow(page, `${label}/FAQ`);
          await capture(page, `${locale}-${width}-${theme}-faq`, '.faq-item summary');
          assert.equal(await page.locator('.site-footer summary').evaluate(el => getComputedStyle(el).fontSize), '12px', 'approved footer disclosure remains 12px');
          measurements.push({ label, faq: typography });
        });
      }
      await waitForDocumentRequests(page);
    } finally { await context.close(); }
  }
  await check('no browser JavaScript errors', () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, `${JSON.stringify({ base, engine, baseline, results, measurements, errors }, null, 2)}\n`);
}
