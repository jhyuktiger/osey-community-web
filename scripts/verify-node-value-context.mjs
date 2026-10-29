import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, scrollHorizontally } from './browser-engine.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/node-value-context');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 1080 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const results = [], errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });
const qualifier = {
  '자료상 가격': /원문.*U.*환산.*확인/,
  '한정 발행 수량': /현재.*잔량.*아님/,
  'Odyssey 컴퓨팅 파워 인센티브': /컴퓨팅.*혜택.*현금.*수익률.*아님/,
  'BOT 클라우드 컴퓨팅 파워 혜택': /컴퓨팅.*혜택.*현금.*수익률.*아님/,
  '거래 수수료 배당 가중치': /상대.*가중치.*현금.*수익률.*아님/,
  'Odyssey DAO 생태계 분배': /실제.*분배.*조건.*확인/,
  '자료상 주식 인센티브': /실제.*부여.*조건.*확인/,
};
async function goto(route = '/nodes', target = page) {
  await assertDocumentResponse(await navigateDocument(target, `${base}${route}`, { waitUntil: 'networkidle' }));
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.stack}`); process.exitCode = 1; }
}
async function cardNotes(target = page) {
  const cards = target.locator('.node-choice');
  assert.equal(await cards.count(), 4);
  for (const card of await cards.all()) {
    const price = card.locator('.node-amount');
    const priceNote = card.locator('[data-node-note="price"]');
    const quantity = card.locator('.node-issued');
    const quantityNote = card.locator('[data-node-note="quantity"]');
    assert.equal(await priceNote.count(), 1, 'Each price needs an adjacent visible original-unit and conversion note');
    assert.equal(await quantityNote.count(), 1, 'Each issuance needs an adjacent current-stock qualification');
    assert.match(await priceNote.innerText(), /원문.*U.*환산.*확인/);
    assert.match(await quantityNote.innerText(), /현재.*잔량.*아님/);
    for (const [value, note] of [[price, priceNote], [quantity, quantityNote]]) {
      const [valueBox, noteBox] = await Promise.all([value.boundingBox(), note.boundingBox()]);
      assert.ok(valueBox && noteBox && noteBox.y >= valueBox.y + valueBox.height - 1 && noteBox.y - valueBox.y - valueBox.height <= 40, 'Note is visually adjacent below its own value');
      assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) >= 14), 'Qualification remains readable');
    }
    const name = (await card.locator('.node-choice-name').innerText()).replace(/\s+/g, ' ');
    assert.equal(await card.getByRole('checkbox', { name: `${name} 비교 선택`, exact: true }).count(), 1, 'Checkbox name excludes explanatory prose');
  }
}
async function rowNotes(target = page) {
  for (const [label, meaning] of Object.entries(qualifier)) {
    const row = target.locator('.node-comparison-table tbody tr').filter({ has: target.locator('th', { hasText: label }) });
    const note = row.locator('th [data-node-note="condition"]');
    assert.equal(await note.count(), 1, `${label}: qualification belongs inside its existing row header`);
    assert.match(await note.innerText(), meaning);
    assert.ok(await note.evaluate(element => parseFloat(getComputedStyle(element).fontSize) >= 14));
  }
  assert.equal(await target.locator('.node-comparison-table tbody tr').count(), 9, 'No disclaimer data rows added');
}
const tableSnapshot = () => page.locator('.node-comparison-table tbody tr').evaluateAll(rows => rows.map(row => ({ label: row.querySelector('th').firstChild.textContent, values: [...row.querySelectorAll('td')].map(cell => cell.textContent) })));
try {
  await check('card values carry adjacent readable unit and issuance context', async () => { await goto(); await cardNotes(); });
  await check('table conditions stay attached through selection filters history and keyboard access', async () => {
    await goto('/nodes?nodes=explorer,warrior,sage,captain');
    await page.getByRole('button', { name: '전체 9항목 보기', exact: true }).click();
    await rowNotes();
    const full = await tableSnapshot();
    await page.getByRole('button', { name: '차이만 보기', exact: true }).click();
    assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 6);
    assert.deepEqual(await tableSnapshot(), full, 'Filtering changes visibility, never sourced values');
    await page.getByRole('button', { name: '전체 9항목 보기', exact: true }).click();
    await page.getByRole('checkbox', { name: '캡틴 Captain 비교 선택', exact: true }).focus();
    await pressKey(page, 'Space');
    await rowNotes();
    assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage');
    await page.goBack();
    await page.waitForFunction(() => document.querySelectorAll('.node-choice input:checked').length === 4);
    assert.deepEqual(await tableSnapshot(), full);
    const region = page.getByRole('region', { name: '선택한 노드 혜택 비교표', exact: true });
    await region.focus();
    await scrollHorizontally(page, region);
    await page.waitForFunction(() => document.querySelector('.node-comparison-scroll').scrollLeft > 0);
    await pressKey(page, 'PageDown');
    await page.waitForFunction(() => document.querySelector('.node-comparison-scroll').scrollTop > 0);
    assert.equal(await region.evaluate(element => document.activeElement === element), true);
    await rowNotes();
    await page.getByRole('button', { name: '선택 지우기', exact: true }).click();
    assert.equal(await page.locator('.node-comparison-empty').isVisible(), true);
    await page.getByRole('button', { name: '탐험가·전사 비교하기', exact: true }).click();
    assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior');
    await page.getByRole('checkbox', { name: '전사 Warrior 비교 선택', exact: true }).focus();
    await pressKey(page, 'Space');
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
    assert.equal(await page.locator('.node-comparison-table tbody tr:visible').count(), 9);
  });
  await check('notes reflow in both themes and preserve sticky labels at 320 390 1440 and 200 percent equivalent reflow', async () => {
    for (const width of [320, 390, 1440]) for (const theme of ['light', 'dark']) for (const zoom of (width === 1440 ? [1, 2] : [1])) {
      // A desktop browser at 200% exposes half as many CSS pixels, including media queries.
      // CSS zoom alone does not model that responsive reflow in either engine.
      const cssWidth = width / zoom;
      await page.setViewportSize({ width: cssWidth, height: 1080 / zoom });
      await goto('/nodes?nodes=explorer,warrior,sage,captain');
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      if (cssWidth <= 760) await page.getByRole('button', { name: '전체 9항목 보기', exact: true }).click();
      await cardNotes(); await rowNotes();
      if (width <= 390) assert.ok((await page.locator('.node-options').boundingBox()).height <= 560, 'Readable added captions preserve a bounded compact mobile selection grid');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${width}/${theme}/${zoom}: document overflow`);
      const region = page.locator('.node-comparison-scroll');
      await region.evaluate(element => { element.scrollLeft = element.scrollWidth; element.scrollTop = 220; });
      if (cssWidth <= 760) {
        const label = page.locator('.node-comparison-table tbody th').first();
        assert.ok(await label.evaluate(element => { const rect = element.getBoundingClientRect(); return element.scrollWidth <= element.clientWidth + 1 && rect.width <= 105; }), 'Wrapped note fits sticky label width');
        assert.equal(await label.evaluate(element => getComputedStyle(element).position), 'sticky');
      }
      if (zoom === 1) await page.screenshot({ path: path.join(output, `nodes-${width}-${theme}.png`), fullPage: true });
    }
  });
  await check('without JavaScript all nine values and their context remain available', async () => {
    const plainContext = await browser.newContext({ viewport: { width: 320, height: 1080 }, javaScriptEnabled: false });
    try {
      const plain = await plainContext.newPage(); await goto('/nodes', plain);
      await cardNotes(plain); await rowNotes(plain);
      assert.equal(await plain.locator('.node-comparison-table tbody tr:visible').count(), 9);
      assert.equal(await plain.locator('.node-comparison-table tbody td:visible').count(), 18);
      assert.equal(await plain.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    } finally { await plainContext.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
}
