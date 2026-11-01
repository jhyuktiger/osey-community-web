import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/node-search-polish/desktop');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, reducedMotion: 'reduce' });
const page = await context.newPage();
page.setDefaultTimeout(5000);
const results = [], measurements = [], errors = [];
page.on('pageerror', error => errors.push(error.message));
await fs.mkdir(output, { recursive: true });
const rows = () => page.locator('.node-comparison-table tbody tr:visible');
const toggle = () => page.locator('.node-comparison-summary button');
const expected = [
  ['자료상 가격', '1,000 U', '5,000 U', '10,000 U', '30,000 U'],
  ['한정 발행 수량', '10,000개', '1,000개', '300개', '100개'],
  ['Odyssey 기본 컴퓨팅 파워', '제공 표기', '제공 표기', '제공 표기', '제공 표기'],
  ['Odyssey 컴퓨팅 파워 인센티브', '25% → 20%', '25% → 20%', '25% → 20%', '25% → 20%'],
  ['BOT 클라우드 컴퓨팅 파워 혜택', '25% → 20%', '25% → 20%', '25% → 20%', '25% → 20%'],
  ['거래 수수료 배당 가중치', '100%', '100%', '150%', '200%'],
  ['Odyssey DAO 생태계 분배', '항목 미기재', '항목 미기재', '제공 표기', '제공 표기'],
  ['OneAI 구독 제공 기간', '1개월', '6개월', '12개월', '36개월'],
  ['자료상 주식 인센티브', '100% 상당', '100% 상당', '150% 상당', '200% 상당'],
];
async function goto(query = '') {
  await assertDocumentResponse(await navigateDocument(page, `${base}/nodes${query}`, { waitUntil: 'networkidle' }));
  await page.locator('.node-comparison-enhanced').waitFor();
}
async function settled() {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function sourceCells() {
  return page.locator('.node-comparison-table tbody tr').evaluateAll(items => items.map(row => Array.from(row.children, cell => cell.tagName === 'TH' ? cell.firstChild.textContent : cell.textContent)));
}
try {
  await check('default measurements expose three differences and summary at desktop and mobile widths', async () => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1080 }); await goto();
      measurements.push({ width, summaryVisible: await page.locator('.node-comparison-summary').isVisible(),
        visibleRows: await rows().locator('th').evaluateAll(cells => cells.map(cell => cell.firstChild.textContent)),
        tableHeight: (await page.locator('.node-comparison-table').boundingBox()).height,
        regionHeight: (await page.locator('.node-comparison-scroll').boundingBox()).height,
        sourceCells: await sourceCells() });
      await page.locator('.node-comparison').screenshot({ path: path.join(output, `default-${width}.png`) });
    }
    for (const sample of measurements) {
      assert.equal(sample.summaryVisible, true, `${sample.width}px summary must be visible after enhancement`);
      assert.deepEqual(sample.visibleRows, ['자료상 가격', '한정 발행 수량', 'OneAI 구독 제공 기간']);
    }
  });
  await check('all widths and themes reveal every source value and caveat with accurate captions', async () => {
    for (const width of [1440, 768, 760, 390, 320]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const theme of ['light', 'dark']) {
        await goto();
        await page.evaluate(theme => { localStorage.setItem('odyssey-concept-theme', theme); document.documentElement.dataset.theme = theme; }, theme);
        assert.equal(await rows().count(), 3, `${width}/${theme} default`);
        assert.ok(await page.locator('.node-comparison-summary').isVisible());
        assert.match(await page.locator('.node-comparison-summary').innerText(), /차이 3항목.*같은 조건 6항목/);
        assert.match(await page.locator('.node-comparison-table caption').innerText(), /차이가 있는 3항목 표시/);
        await toggle().click(); assert.equal(await rows().count(), 9);
        assert.equal(await toggle().getAttribute('aria-expanded'), 'true');
        assert.match(await page.locator('.node-comparison-table caption').innerText(), /전체 9항목 표시/);
        await page.getByRole('button', { name: '전체 비교', exact: true }).click();
        assert.deepEqual(await sourceCells(), expected);
        const notes = await page.locator('.node-comparison-table [data-node-note="condition"]:visible').allTextContents();
        assert.deepEqual(notes, ['원문 U 단위 · 환산 별도 확인', '현재 잔량 아님', '컴퓨팅 혜택 · 현금 수익률 아님 · 20% 조정 시행 2026.11.08로 연기', '컴퓨팅 혜택 · 현금 수익률 아님 · 20% 조정 시행 2026.11.08로 연기', '상대 가중치 · 현금 수익률 아님', '실제 분배 조건 확인 필요', '실제 부여 조건 확인 필요']);
        await toggle().click(); assert.equal(await rows().count(), 6);
        assert.match(await page.locator('.node-comparison-summary').innerText(), /같은 조건 3항목/);
        assert.match(await page.locator('.node-comparison-table caption').innerText(), /차이가 있는 6항목 표시/);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${width}/${theme} page overflow`);
        const audit = await new AxeBuilder({ page }).include('.node-comparison').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(audit.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), [], `${width}/${theme}`);
      }
    }
  });
  await check('URL selections handle zero single invalid and all nodes with back forward recovery', async () => {
    await page.setViewportSize({ width: 1440, height: 1080 });
    for (const query of ['?nodes=', '?nodes=invalid']) {
      await goto(query); assert.equal(await rows().count(), 0);
      assert.ok(await page.getByText('비교할 노드를 선택해 주세요.', { exact: true }).isVisible());
      await page.getByRole('button', { name: '탐험가·전사 비교하기', exact: true }).click();
      assert.equal(await rows().count(), 3);
      assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior');
    }
    await goto('?nodes=explorer,invalid');
    assert.equal(await rows().count(), 9); assert.equal(await toggle().count(), 0);
    assert.match(await page.locator('.node-comparison-summary').innerText(), /1종 선택/);
    await page.getByRole('button', { name: '전체 비교', exact: true }).click(); assert.equal(await rows().count(), 6);
    assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage,captain');
    await page.getByRole('button', { name: '선택 지우기', exact: true }).click(); assert.equal(await rows().count(), 0);
    await page.goBack(); assert.equal(await rows().count(), 6);
    await page.goBack(); assert.equal(await rows().count(), 9);
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
    await page.goForward(); assert.equal(await rows().count(), 6);
    await page.goForward(); assert.equal(await rows().count(), 0);
  });
  await check('visible mode toggle keeps keyboard focus and mode across responsive boundaries', async () => {
    await page.setViewportSize({ width: 390, height: 1080 }); await goto();
    await toggle().focus(); await pressKey(page, 'Enter'); assert.equal(await rows().count(), 9);
    for (const width of [760, 768, 1440, 320, 390]) {
      await page.setViewportSize({ width, height: 1080 }); await settled();
      assert.ok(await toggle().evaluate(item => item === document.activeElement), `${width}px focus lost`);
      assert.equal(await rows().count(), 9, `${width}px mode lost`);
    }
    await pressKey(page, 'Enter'); assert.equal(await rows().count(), 3);
    for (const width of [761, 901]) {
      await page.setViewportSize({ width: 390, height: 1080 }); await settled();
      const jump = page.locator('.node-comparison-jump');
      await jump.waitFor({ state: 'visible' });
      await jump.focus();
      assert.ok(await jump.evaluate(item => item === document.activeElement), 'mobile jump must hold focus before it disappears');
      await page.setViewportSize({ width, height: 1080 }); await settled();
      await page.waitForFunction(() => document.activeElement?.id === 'node-comparison-title');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'node-comparison-title');
      await page.waitForFunction(() => {
        const title = document.querySelector('#node-comparison-title').getBoundingClientRect();
        return title.y >= document.querySelector('.site-header').getBoundingClientRect().bottom - 1 && title.bottom <= innerHeight + 1;
      });
    }
  });
  await check('comparison controls provide 44px targets and touch toggles expose all nine rows', async () => {
    for (const width of [1440, 768, 760, 390, 320]) {
      await page.setViewportSize({ width, height: 1080 }); await goto();
      for (const control of await page.locator('.comparison-actions button, .node-comparison-summary button').all()) {
        const box = await control.boundingBox(); assert.ok(box.height >= 44 && box.width >= 44, `${width}px target ${JSON.stringify(box)}`);
      }
    }
    const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    try {
      const mobile = await touch.newPage();
      await assertDocumentResponse(await navigateDocument(mobile, `${base}/nodes`, { waitUntil: 'networkidle' }));
      await mobile.locator('.node-comparison-summary button').tap();
      assert.equal(await mobile.locator('.node-comparison-table tbody tr:visible').count(), 9);
    } finally { await touch.close(); }
  });
  await check('200 percent text and short viewports retain readable controls and reachable conditions', async () => {
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 600 }); await goto();
      await page.addStyleTag({ content: '.node-comparison p, .node-comparison button, .node-comparison caption, .node-comparison th, .node-comparison td, .node-comparison small, .node-comparison [data-node-note] { font-size: 200% !important; }' });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await toggle().click(); assert.equal(await rows().count(), 9);
      await page.getByRole('button', { name: '전체 비교', exact: true }).click();
      const region = page.locator('.node-comparison-scroll');
      await region.evaluate(item => { item.scrollTop = item.scrollHeight; item.scrollLeft = item.scrollWidth; });
      const last = await rows().last().locator('td').last().boundingBox();
      const bounds = await region.boundingBox();
      assert.ok(last.x + last.width <= bounds.x + bounds.width + 1 && last.y + last.height <= bounds.y + bounds.height + 1);
      await page.locator('.node-comparison-summary').screenshot({ path: path.join(output, `large-text-${width}.png`) });
    }
  });
  await check('no JavaScript retains all nine conditions and truthful full table caption at all widths', async () => {
    for (const width of [1440, 768, 760, 390, 320]) {
      const plain = await browser.newContext({ viewport: { width, height: 1080 }, javaScriptEnabled: false });
      try {
        const document = await plain.newPage();
        await assertDocumentResponse(await navigateDocument(document, `${base}/nodes`, { waitUntil: 'networkidle' }));
        assert.equal(await document.locator('.node-comparison-table tbody tr:visible').count(), 9);
        assert.equal(await document.locator('.node-comparison-summary').isVisible(), false);
        assert.match(await document.locator('.node-comparison-table caption').innerText(), /전체 9항목 표시/);
        assert.equal(await document.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      } finally { await plain.close(); }
    }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, measurements, errors }, null, 2) + '\n');
}
