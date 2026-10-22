import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/academy-row-clarity');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const results = [], errors = [];
context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)));
const page = await context.newPage();
page.setDefaultTimeout(7000);
await fs.mkdir(output, { recursive: true });
async function goto(route, tab = page) {
  const response = await navigateDocument(tab, new URL(route, base).href, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
try {
  await check('each lesson has one title-named link and one generous keyboard target', async () => {
    await goto('/academy');
    assert.equal(await page.locator('.lesson-list article').count(), 8);
    const counts = await page.locator('.lesson-list article').evaluateAll(rows => rows.map(row => row.querySelectorAll('a').length));
    assert.deepEqual(counts, [1, 1, 1, 1, 1, 1, 1, 1], 'the same lesson must not require two tab stops');
    const first = page.locator('.lesson-list article a').first();
    await first.focus();
    const visited = [];
    for (let index = 0; index < 8; index++) {
      visited.push(await page.evaluate(() => document.activeElement?.closest('[data-lesson-id]')?.getAttribute('data-lesson-id')));
      await pressKey(page, 'Tab');
    }
    assert.deepEqual(visited, ['01', '02', '03', '04', '05', '06', '07', '08']);
    for (const row of await page.locator('.lesson-list article').all()) {
      const title = await row.locator('h3').innerText();
      assert.equal(await row.getByRole('link', { name: title, exact: true }).count(), 1, 'link name should identify the actual lesson');
      const target = await row.locator('a').boundingBox();
      const bounds = await row.boundingBox();
      assert.ok(target.height >= 44 && target.width >= bounds.width - 2, 'whole row must offer a wide touch target');
    }
  });
  await check('row index and reading cue open the lesson and preserve filtered return', async () => {
    await goto('/academy?category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81');
    await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 2);
    const first = page.locator('[data-lesson-id="07"]');
    await first.locator('.lesson-index').click();
    await page.waitForURL(url => url.pathname === '/academy/07');
    await page.waitForFunction(() => document.querySelector('.back-link')?.getAttribute('href')?.includes('category='));
    await page.locator('.back-link').click();
    await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 2);
    const last = page.locator('[data-lesson-id="08"]');
    await last.getByText('학습 가이드 읽기', { exact: true }).click();
    await page.waitForURL(url => url.pathname === '/academy/08');
    await page.locator('.back-link').click();
    await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 2);
    await page.locator('.lesson-list article a').last().focus();
    await pressKey(page, 'Enter');
    await page.waitForURL(url => url.pathname === '/academy/08');
  });
  await check('completed reading clearly offers undo and removes its stored check and badge', async () => {
    await goto('/academy/01');
    await page.evaluate(() => localStorage.removeItem('odyssey-osey-reading-progress-v1'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    const undo = page.getByRole('button', { name: /취소/ });
    assert.equal(await undo.count(), 1, 'completed state must explain that pressing it cancels the read mark');
    assert.equal(await undo.getAttribute('aria-pressed'), 'true');
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /취소/ }).click();
    assert.equal(await page.getByRole('button', { name: '읽음으로 표시', exact: true }).getAttribute('aria-pressed'), 'false');
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '[]');
    await page.locator('.back-link').click();
    await page.waitForSelector('.lesson-list');
    assert.equal(await page.locator('[data-lesson-id="01"] .lesson-read-badge').count(), 0);
    assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '0');
  });
  await check('single-row layouts remain readable and unclipped in both themes from 320 to 1440', async () => {
    for (const width of [320, 390, 768, 1440]) {
      for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 844 });
        await goto('/academy');
        await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
        await page.locator('.lesson-list').scrollIntoViewIfNeeded();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `page overflow ${width}/${theme}`);
        const first = page.locator('.lesson-list article').first();
        assert.equal(await first.locator('a').count(), 1);
        const bounds = await first.boundingBox();
        const children = await first.locator('.lesson-index, h3, .lesson-availability').evaluateAll(items => items.map(item => {
          const r = item.getBoundingClientRect(); return { x: r.x, right: r.right, y: r.y, bottom: r.bottom };
        }));
        for (const child of children) {
          assert.ok(child.x >= bounds.x - 1 && child.right <= bounds.x + bounds.width + 1, 'content stays in the row');
          assert.ok(child.y >= bounds.y - 1 && child.bottom <= bounds.y + bounds.height + 1, 'content stays inside the target');
        }
        await page.screenshot({ path: path.join(output, `academy-rows-${width}-${theme}.png`) });
      }
    }
  });
  await check('native lesson row links remain usable without JavaScript', async () => {
    const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const tab = await noJs.newPage();
      await goto('/academy', tab);
      assert.equal(await tab.locator('.lesson-list article a').count(), 8);
      await tab.locator('.lesson-list article').first().getByRole('link', { name: '오디세이, 어떤 프로젝트인가요?', exact: true }).click();
      assert.equal(new URL(tab.url()).pathname, '/academy/01');
      assert.equal(await tab.locator('.lesson-page h1').innerText(), '오디세이, 어떤 프로젝트인가요?');
    } finally { await noJs.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors }, null, 2)}\n`);
}
