import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument, scrollHorizontally, waitForDocumentRequests } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/mobile-node-comparison');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 1080 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const results = [], errors = [];
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });
async function goto(route = '/nodes') {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }));
}
async function settled() {
  await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(resolve));
    await Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})));
  });
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
const visibleRows = () => page.locator('.node-comparison-table tbody tr:visible');
const fullToggle = () => page.getByRole('button', { name: '전체 9항목 보기', exact: true });
try {
  await check('without JavaScript the mobile comparison retains all nine sourced conditions', async () => {
    const noScript = await browser.newContext({ viewport: { width: 320, height: 1080 }, javaScriptEnabled: false });
    try {
      const plain = await noScript.newPage();
      await assertDocumentResponse(await navigateDocument(plain, `${base}/nodes`, { waitUntil: 'networkidle' }));
      assert.equal(await plain.locator('.node-comparison-table tbody tr:visible').count(), 9);
      assert.equal(await plain.locator('.node-comparison-table tbody td:visible').count(), 18);
      assert.equal(await plain.locator('.node-comparison-summary').isVisible(), false);
      assert.match(await plain.locator('.node-comparison-table caption').innerText(), /전체 9항목 표시/);
      const returnLink = plain.getByRole('link', { name: '비교할 노드 바꾸기', exact: true });
      assert.equal(await returnLink.getAttribute('href'), '#node-selection-title');
      await returnLink.click();
      assert.equal(new URL(plain.url()).hash, '#node-selection-title');
      // Disabled page JavaScript cannot run recurring RAF/timer callbacks.
      // Observe the native smooth scroll from Node without moving it ourselves.
      const scrollDeadline = Date.now() + 5000;
      const header = await plain.locator('.site-header').boundingBox();
      let selection = await plain.locator('#node-selection-title').boundingBox();
      while (selection.y < header.y + header.height - 1 && Date.now() < scrollDeadline) {
        await new Promise(resolve => setTimeout(resolve, 100));
        selection = await plain.locator('#node-selection-title').boundingBox();
      }
      assert.ok(selection.y >= 73 && selection.y < 500, `no-JS selection heading y=${selection.y}`);
      assert.equal(await plain.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    } finally { await noScript.close(); }
  });
  await check('mobile selection becomes compact and both default node values fit at 320 and 390px', async () => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 1080 }); await goto();
      const cards = await page.locator('.node-options').boundingBox();
      // Adjacent unit/issuance notes add 85px across the two mobile rows; keep a bounded compact grid.
      assert.ok(cards.height <= 560, `${width}px selection grid is ${cards.height}px high`);
      const box = await page.locator('.node-comparison-scroll').boundingBox();
      const row = visibleRows().first();
      const label = await row.locator('th').boundingBox();
      const second = await row.locator('td').nth(1).boundingBox();
      assert.ok(label.width <= 108, `${width}px item label takes ${label.width}px`);
      assert.ok(second.x + second.width <= box.x + box.width + 1, `${width}px second node value is off screen`);
    }
  });
  await check('mobile shows computed differences first and can reveal every sourced condition', async () => {
    await page.setViewportSize({ width: 390, height: 1080 }); await goto();
    assert.deepEqual(await visibleRows().locator('th').evaluateAll(cells => cells.map(cell => cell.firstChild.textContent)), ['자료상 가격', '한정 발행 수량', 'OneAI 구독 제공 기간']);
    assert.match(await page.locator('.node-comparison-summary').innerText(), /같은 조건 6항목/);
    await fullToggle().click(); assert.equal(await visibleRows().count(), 9);
    await page.getByRole('button', { name: '차이만 보기', exact: true }).click();
    await page.getByRole('button', { name: '전체 비교', exact: true }).click();
    assert.equal(await visibleRows().count(), 6);
    assert.match(await page.locator('.node-comparison-summary').innerText(), /같은 조건 3항목/);
    await fullToggle().click(); assert.equal(await visibleRows().count(), 9);
  });
  await check('all four node columns retain every label and source value in canonical order', async () => {
    await goto('/nodes?nodes=explorer,warrior,sage,captain'); await fullToggle().click();
    assert.deepEqual(await page.locator('.node-comparison-table thead th small').allTextContents(), ['Explorer', 'Warrior', 'Sage', 'Captain']);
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
    assert.deepEqual(await page.locator('.node-comparison-table tbody tr').evaluateAll(rows => rows.map(row => Array.from(row.children, cell => cell.tagName === 'TH' ? cell.firstChild.textContent : cell.textContent))), expected);
    assert.equal(await page.getByRole('link', { name: '공식 사이트·자료 확인', exact: true }).getAttribute('href'), '/support#official-links');
    assert.ok(await page.getByText('이 사이트에서는 노드 구매를 진행하지 않습니다', { exact: true }).isVisible());
  });
  await check('single and empty selections avoid a misleading zero-difference summary and preserve history', async () => {
    await goto('/nodes?nodes=explorer,invalid');
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
    assert.equal(await visibleRows().count(), 9);
    assert.equal(await fullToggle().count(), 0);
    assert.match(await page.locator('.node-comparison-summary').innerText(), /1종 선택/);
    await page.getByRole('button', { name: '전체 비교', exact: true }).click();
    assert.equal(new URL(page.url()).searchParams.get('nodes'), 'explorer,warrior,sage,captain');
    await page.getByRole('button', { name: '선택 지우기', exact: true }).click();
    assert.equal(new URL(page.url()).searchParams.get('nodes'), '');
    assert.ok(await page.getByText('비교할 노드를 선택해 주세요.', { exact: true }).isVisible());
    await page.goBack(); assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 4);
    await page.goBack(); assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
    assert.equal(await visibleRows().count(), 9);
    await goto('/nodes?nodes=');
    await page.getByRole('button', { name: '탐험가·전사 비교하기', exact: true }).click();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
  });
  await check('keyboard comparison jump moves focus and controls retain 44px targets', async () => {
    await goto();
    const jump = page.getByRole('link', { name: '선택한 2종 비교 보기', exact: true });
    assert.ok((await jump.boundingBox()).height >= 44);
    await jump.focus(); await pressKey(page, 'Enter');
    assert.ok(await page.locator('#node-comparison-title').evaluate(item => item === document.activeElement));
    const heading = await page.locator('#node-comparison-title').boundingBox();
    assert.ok(heading.y >= 73 && heading.y < 500, `comparison heading y=${heading.y}`);
    const toggle = fullToggle();
    assert.ok((await toggle.boundingBox()).height >= 44);
    await toggle.focus(); await pressKey(page, 'Enter');
    assert.equal(await visibleRows().count(), 9);
    const checkbox = page.getByRole('checkbox', { name: '전사 Warrior 비교 선택', exact: true });
    await checkbox.focus(); await pressKey(page, 'Space');
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 1);
  });
  await check('comparison return preserves selected nodes and restores a visible selection focus through Back', async () => {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      // Back ends at the same fragment; reset the document before the next width.
      await goto('/nodes');
      await goto('/nodes?nodes=sage,captain#node-comparison-title');
      const returnLink = page.getByRole('link', { name: '비교할 노드 바꾸기', exact: true });
      assert.ok((await returnLink.boundingBox()).height >= 44, `${width}px return target must be at least 44px high`);
      await returnLink.focus(); await pressKey(page, 'Enter');
      await page.waitForFunction(() => document.activeElement?.id === 'node-selection-title');
      assert.equal(new URL(page.url()).hash, '#node-selection-title');
      assert.equal(new URL(page.url()).searchParams.get('nodes'), 'sage,captain');
      assert.deepEqual(await page.getByRole('checkbox', { checked: true }).evaluateAll(inputs => inputs.map(input => input.getAttribute('aria-label'))), ['현자 Sage 비교 선택', '캡틴 Captain 비교 선택']);
      const selection = await page.locator('#node-selection-title').boundingBox();
      const header = await page.locator('.site-header').boundingBox();
      assert.ok(selection.y >= header.y + header.height - 1 && selection.y + selection.height <= 1081, `${width}px selection heading is outside the viewport`);
      assert.equal(await page.locator('#node-selection-title').evaluate(item => getComputedStyle(item).outlineStyle), 'solid');
      // A repeated native fragment activation must focus the destination again.
      await returnLink.focus(); await pressKey(page, 'Enter');
      await page.waitForFunction(() => document.activeElement?.id === 'node-selection-title');
      const warrior = page.getByRole('checkbox', { name: '전사 Warrior 비교 선택', exact: true });
      await warrior.focus(); await pressKey(page, 'Space');
      await page.waitForURL(url => url.searchParams.get('nodes') === 'warrior,sage,captain');
      await waitForDocumentRequests(page);
      assert.equal(new URL(page.url()).searchParams.get('nodes'), 'warrior,sage,captain');
      assert.ok(await warrior.evaluate(item => item === document.activeElement), 'pending hash focus must not take focus from the user’s next control');
      await page.goBack();
      await page.waitForFunction(() => Array.from(document.querySelectorAll('.node-choice input:checked')).length === 2);
      assert.equal(new URL(page.url()).searchParams.get('nodes'), 'sage,captain');
      await page.goBack();
      await page.waitForFunction(() => document.activeElement?.id === 'node-comparison-title');
      assert.equal(new URL(page.url()).hash, '#node-comparison-title');
      assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
    }
  });
  await check('node basics guide hands off to the comparison destination and retains browser return', async () => {
    await page.setViewportSize({ width: 390, height: 1080 });
    await goto('/guides/node-basics');
    const compare = page.getByRole('main').getByRole('link', { name: '노드 유형 비교하기', exact: true });
    assert.equal(await compare.getAttribute('href'), '/nodes#node-comparison-title');
    assert.ok((await compare.boundingBox()).height >= 44);
    await compare.click();
    await page.waitForURL('**/nodes#node-comparison-title');
    await page.waitForFunction(() => document.activeElement?.id === 'node-comparison-title');
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
    await page.goBack(); await page.waitForURL('**/guides/node-basics');
    assert.ok(await page.getByRole('heading', { level: 1, name: '네 가지 노드 비교', exact: true }).isVisible());
  });
  for (const [name, selector] of [['jump link', '.node-comparison-jump']]) {
    await check(`resizing hidden mobile node ${name} preserves keyboard focus on the comparison heading`, async () => {
      for (const width of [761, 901]) {
        await page.setViewportSize({ width: 390, height: 1080 }); await goto();
        await page.locator(selector).focus();
        await page.setViewportSize({ width, height: 1080 });
        await settled();
        assert.equal(await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName), 'node-comparison-title', `${selector} at ${width}px lost focus`);
        await page.waitForFunction(() => {
          const heading = document.querySelector('#node-comparison-title').getBoundingClientRect();
          const header = document.querySelector('.site-header').getBoundingClientRect();
          return heading.y >= header.bottom - 1 && heading.bottom <= innerHeight + 1;
        });
        const heading = await page.locator('#node-comparison-title').boundingBox();
        const header = await page.locator('.site-header').boundingBox();
        assert.ok(heading.y >= header.y + header.height - 1 && heading.y + heading.height <= 1081, `${selector} at ${width}px leaves the focused heading outside the viewport`);
        await page.setViewportSize({ width: 390, height: 1080 });
        const stable = page.getByRole('button', { name: '전체 비교', exact: true });
        await stable.focus(); await page.setViewportSize({ width, height: 1080 }); await settled();
        assert.ok(await stable.evaluate(item => item === document.activeElement), 'visible controls must keep their own focus');
      }
    });
  }
  await check('mobile table keeps item labels and node headers aligned while scrolling both axes', async () => {
    await page.setViewportSize({ width: 390, height: 1080 });
    await goto('/nodes?nodes=explorer,warrior,sage,captain'); await fullToggle().click();
    const region = page.locator('.node-comparison-scroll'); await region.scrollIntoViewIfNeeded();
    const start = await region.evaluate(item => {
      const label = item.querySelector('tbody th').getBoundingClientRect();
      return { x: label.x, width: item.clientWidth, scrollWidth: item.scrollWidth, height: item.clientHeight, scrollHeight: item.scrollHeight };
    });
    assert.ok(start.scrollWidth > start.width); assert.ok(start.scrollHeight > start.height);
    await scrollHorizontally(page, region);
    await page.waitForFunction(() => document.querySelector('.node-comparison-scroll').scrollLeft > 0);
    await region.evaluate(item => { item.scrollLeft = item.scrollWidth; item.scrollTop = 180; });
    const end = await region.evaluate(item => {
      const box = item.getBoundingClientRect(), header = item.querySelector('thead th').getBoundingClientRect();
      const label = item.querySelector('tbody th').getBoundingClientRect();
      const lastHeader = item.querySelector('thead th:last-child').getBoundingClientRect();
      const lastCell = item.querySelector('tbody td:last-child').getBoundingClientRect();
      return { x: label.x, top: header.y - box.y, align: lastHeader.x - lastCell.x, right: lastHeader.right, regionRight: box.right };
    });
    assert.ok(Math.abs(end.x - start.x) <= 1, `label moved ${end.x - start.x}px`);
    assert.ok(end.top >= 0 && end.top <= 3, `header offset ${end.top}px`);
    assert.ok(Math.abs(end.align) <= 1); assert.ok(end.right <= end.regionRight + 1);
  });
  await check('all widths show computed differences and pass light/dark accessibility', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const theme of ['light', 'dark']) {
        await goto();
        await page.evaluate(theme => { localStorage.setItem('odyssey-concept-theme', theme); document.documentElement.dataset.theme = theme; }, theme);
        await settled();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${width}/${theme}`);
        assert.equal(await visibleRows().count(), 3);
        assert.equal(await page.locator('.node-comparison-summary').isVisible(), true);
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(audit.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), [], `${width}/${theme}`);
        await page.bringToFront(); await settled();
        await page.locator('.node-selection').scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(output, `nodes-${width}-${theme}.png`), fullPage: true });
      }
    }
    assert.deepEqual(errors, []);
  });
  await check('reduced motion keeps node state feedback instant', async () => {
    await page.setViewportSize({ width: 390, height: 1080 }); await goto();
    assert.equal(await page.locator('.node-choice').first().evaluate(item => getComputedStyle(item).transitionDuration), '0s');
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
}
