import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/inquiry-metadata-polish/${engine}/metadata-enlarged-text`;
const locales = (process.env.TEST_LOCALES || 'ko,en,ja,zh-CN,es,id').split(',');
const themes = (process.env.TEST_THEMES || 'light,dark').split(',');
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function geometry(page, label) {
  const observed = await page.locator('.library-guide').evaluateAll(elements => elements.map(el => {
    const rect = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
    const text = node => {
      const range = document.createRange(); range.selectNodeContents(node);
      return { ...rect(range), content: node.textContent, lineHeight: parseFloat(getComputedStyle(node).lineHeight) };
    };
    const meta = el.querySelector('.library-guide-meta');
    return { id: el.dataset.guideId, font: parseFloat(getComputedStyle(meta).fontSize), actions: rect(el.querySelector('.library-guide-actions')), meta: rect(meta), read: text(meta.querySelector('span')), date: text(meta.querySelector('time')), bookmark: rect(el.querySelector('[data-guide-bookmark]')) };
  }));
  measurements.push({ label, scrollWidth: await page.evaluate(() => document.documentElement.scrollWidth), cards: observed });
  assert.equal(observed.length, 19, `${label}: all guide entries remain available`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${label}: 200% text must not cause horizontal page overflow`);
  for (const card of observed) {
    const { actions, meta, read, date, bookmark } = card;
    assert.ok(Math.abs(card.font - 26) < .01, `${label}/${card.id}: metadata actually scales to 200%`);
    assert.ok(meta.x >= actions.x - 1 && meta.right <= actions.right + 1, `${label}/${card.id}: metadata stays inside its action row`);
    for (const [kind, text] of [['reading time', read], ['date', date]]) {
      assert.ok(text.content.trim().length > 0, `${label}/${card.id}: ${kind} remains available`);
      assert.ok(text.height <= text.lineHeight + 1, `${label}/${card.id}: each ${kind} label stays complete on its own line`);
      assert.ok(text.x >= meta.x - 1 && text.right <= meta.right + 1, `${label}/${card.id}: ${kind} remains visible within the metadata width`);
    }
    assert.ok(bookmark.width >= 44 && bookmark.height >= 44, `${label}/${card.id}: bookmark retains its actual 44px target`);
    assert.ok(bookmark.x >= actions.x - 1 && bookmark.right <= actions.right + 1, `${label}/${card.id}: bookmark fits the action row`);
  }
}

try {
  for (const locale of locales) for (const theme of themes) {
    const label = `${locale}/320/${theme}/text200`;
    await check(`${label}: complete metadata and usable bookmarks without overflow`, async () => {
      const context = await browser.newContext({ viewport: { width: 320, height: 900 }, reducedMotion: 'reduce' });
      await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
      const page = await context.newPage(); page.setDefaultTimeout(5000);
      page.on('pageerror', error => errors.push({ label, message: error.message }));
      try {
        const route = `${locale === 'ko' ? '' : `/${locale}`}/guides`;
        await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
        await page.locator('.library-guide').first().waitFor({ state: 'visible' });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        await waitForDocumentRequests(page);
        assert.equal((await page.locator('html').getAttribute('data-theme')) || 'light', theme);
        await page.locator('#guide-filter-toggle').click();
        const recent = await page.locator('#guide-filter-panel .library-recent').boundingBox();
        assert.ok(recent.width >= 44 && recent.height >= 44, 'enlarged recent-update control retains its 44px target');
        await page.locator('#guide-filter-toggle').click();
        for (const view of ['list', 'grid']) {
          if (view === 'grid') {
            await page.locator('.library-view button').nth(1).click();
            await page.waitForFunction(() => document.querySelector('.library-results')?.classList.contains('library-grid'));
          }
          await page.locator('.library-guide-actions').first().scrollIntoViewIfNeeded();
          await page.screenshot({ path: `${output}/${locale}-320-${theme}-text200-${view}.png` });
          await geometry(page, `${label}/${view}`);
        }
        const bookmark = page.locator('[data-guide-bookmark]').first();
        await bookmark.click(); assert.equal(await bookmark.getAttribute('aria-pressed'), 'true', 'enlarged bookmark remains interactive');
        await bookmark.click(); assert.equal(await bookmark.getAttribute('aria-pressed'), 'false', 'enlarged bookmark can be restored');
        await waitForDocumentRequests(page);
      } finally { await context.close(); }
    });
  }
  await check('no browser JavaScript errors', () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, `${JSON.stringify({ base, engine, width: 320, textScale: 200, locales, themes, results, measurements, errors }, null, 2)}\n`);
}
