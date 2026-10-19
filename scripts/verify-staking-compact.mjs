import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/reading-surface-polish/staking-compact');
const browser = await launchBrowser();
const results = [], measurements = [], errors = [];
const periods = [
  { days: 0, label: '자유형', multiplier: '1.0', description: '자유형의 기준 비율 M을 사용합니다. 해제와 출금 방식은 운영 조건을 확인하세요.' },
  { days: 30, label: '30일', multiplier: '1.3', description: '자료에 제시된 30일 기간형입니다. 적용 기준과 예치 시작일·종료일을 함께 확인하세요.' },
  { days: 90, label: '90일', multiplier: '1.6', description: '자료에 제시된 90일 기간형입니다. 기간 중 해제 가능 여부와 만기 처리를 확인하세요.' },
  { days: 180, label: '180일', multiplier: '2.0', description: '자료에 제시된 180일 기간형입니다. 적용 자산과 자동 복리, 만기 조건을 확인하세요.' },
  { days: 360, label: '360일', multiplier: '2.5', description: '자료에 제시된 360일 기간형입니다. 장기 예치 조건과 VIP 실적 인정 기준은 별도로 확인하세요.' },
];
const caution = '배수는 당시 적용되는 M을 기준으로 합니다. 비율이 높게 표기되어 있어도 실제 지급 수량이나 현금 수익이 보장되는 것은 아닙니다.';
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function selected(page, period) {
  await page.waitForFunction(days => document.querySelector('input[name="staking-period"]:checked')?.value === String(days), period.days);
  assert.equal(await page.locator('.staking-selected-value > span').innerText(), `선택한 기간 · ${period.label}`);
  assert.equal((await page.locator('.staking-selected-value strong').innerText()).replace(/\s/gu, ''), `${period.multiplier}M`);
  assert.equal(await page.locator('.staking-selected-copy h3').innerText(), `${period.label} 조건을 읽는 방법`);
  assert.deepEqual(await page.locator('.staking-selected-copy p').allInnerTexts(), [period.description, caution]);
}
async function geometry(page, name) {
  const metric = await page.locator('.staking-selected-detail').evaluate(element => {
    const value = element.querySelector('.staking-selected-value');
    const heading = element.querySelector('h3');
    const detailRect = element.getBoundingClientRect(), valueRect = value.getBoundingClientRect(), headingRect = heading.getBoundingClientRect();
    return {
      valueHeight: valueRect.height,
      multiplierFontSize: Number.parseFloat(getComputedStyle(value.querySelector('strong')).fontSize),
      conditionOffset: headingRect.top - detailRect.top,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  measurements.push({ name, ...metric });
  assert.ok(metric.valueHeight <= 80, `selected summary should leave room for conditions; observed ${metric.valueHeight}px`);
  assert.ok(metric.multiplierFontSize <= 28, `repeated multiplier must remain compact; observed ${metric.multiplierFontSize}px`);
  assert.ok(metric.conditionOffset <= 120, `conditions should follow the summary closely; observed ${metric.conditionOffset}px`);
  assert.ok(metric.overflow <= 1, `page must fit the viewport; overflow ${metric.overflow}px`);
}

try {
  for (const { width, theme } of [{ width: 320, theme: 'light' }, { width: 390, theme: 'light' }, { width: 1440, theme: 'light' }, { width: 390, theme: 'dark' }]) {
    await check(`${width}px ${theme}: compact selected result preserves all five periods and cautions`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
      await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
      const page = await context.newPage(); page.setDefaultTimeout(5000);
      page.on('pageerror', error => errors.push(error.message));
      try {
        await assertDocumentResponse(await navigateDocument(page, `${base}/staking`, { waitUntil: 'load' }), '/staking');
        await selected(page, periods[0]);
        const details = page.locator('.staking-selected-detail');
        assert.equal(await details.getAttribute('aria-live'), 'polite');
        assert.equal(await details.getAttribute('aria-atomic'), 'true');
        assert.equal(await page.locator('.staking-selection button, .staking-selection a').count(), 0, 'selecting a period offers no transaction action');
        for (const period of periods) {
          await page.locator(`.staking-period:has(input[value="${period.days}"])`).click();
          await selected(page, period);
          const queryPeriod = new URL(page.url()).searchParams.get('period');
          if (period.days === 0) assert.ok(queryPeriod === null || queryPeriod === '0', 'the initially selected free period needs no URL mutation');
          else assert.equal(queryPeriod, String(period.days));
        }
        await page.locator('.staking-selected-detail').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${output}/staking-${width}-${theme}.png` });
        await geometry(page, `${width}px ${theme}`);
        assert.ok((await page.locator('main').innerText()).includes('자료의 스왑 수수료와 스테이킹 해제·출금 비용은 별도 항목입니다. 현재 출금 비용과 절차는 최신 운영 정책에서 확인해야 합니다.'));
        assert.ok((await page.locator('main').innerText()).includes('이 사이트에서는 지갑 연결이나 예치·출금을 진행하지 않습니다'));
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  await check('period direct URLs, invalid input, history and keyboard preserve selection without automatic scrolling', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    try {
      for (const query of ['period=360', 'period=invalid', 'period=-1', 'period=60']) {
        await assertDocumentResponse(await navigateDocument(page, `${base}/staking?${query}`, { waitUntil: 'load' }), `/staking?${query}`);
        await selected(page, query === 'period=360' ? periods[4] : periods[0]);
      }
      const first = page.locator('input[name="staking-period"][value="0"]');
      await page.locator('.staking-periods').scrollIntoViewIfNeeded();
      await first.focus();
      const before = await page.evaluate(() => scrollY);
      await pressKey(page, 'ArrowRight'); await selected(page, periods[1]);
      const after = await page.evaluate(() => scrollY);
      assert.ok(Math.abs(after - before) <= 1, `selection should not automatically scroll the document: ${before} → ${after}`);
      await pressKey(page, 'ArrowRight'); await selected(page, periods[2]);
      await page.goBack(); await selected(page, periods[1]);
      await page.goForward(); await selected(page, periods[2]);
      await waitForDocumentRequests(page);
      await assertDocumentResponse(await page.reload({ waitUntil: 'load' }), 'restored period reload');
      await selected(page, periods[2]);
      await geometry(page, 'history restored 390px');
    } finally { await waitForDocumentRequests(page); await context.close(); }
  });
  await check('no staking browser runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, measurements, errors }, null, 2));
  await browser.close();
}
