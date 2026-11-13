import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { LOCALES, localePath } from '../src/i18n/locales.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const origin = new URL(base).origin;
const locales = (process.env.TEST_LOCALES || LOCALES.join(',')).split(',');
assert.ok(locales.length && locales.every(locale => LOCALES.includes(locale)), 'supported test locales');
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'))])));
const text = (locale, source) => locale === 'ko' ? source : dictionaries[locale][source] || source;
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/reading-surface-polish/staking-compact');
const browser = await launchBrowser();
const results = [], measurements = [], errors = [], blocked = [], consoleErrors = [], requestFailures = [];
const blockedRequests = new WeakSet();
const periods = [
  { days: 0, label: '자유형', multiplier: 'M', description: '자유형의 기준 비율 M을 사용합니다. 해제와 출금 방식은 운영 조건을 확인하세요.' },
  { days: 360, label: '360일', multiplier: '2.5M', description: '360일 기간형입니다. 적용 M과 만기 처리 방식은 공식 운영 안내에서 확인하세요.' },
  { days: 540, label: '540일', multiplier: '2.7M', description: '540일 기간형입니다. 원금 해제와 중도 해지 조건은 공식 확인이 필요합니다.' },
  { days: 720, label: '720일', multiplier: '3M', description: '720일 기간형입니다. 원금 해제와 중도 해지 조건은 공식 확인이 필요합니다.' },
];
const caution = '배수만으로 실제 지급 수량이나 현금 수익을 계산할 수 없습니다.';
await fs.mkdir(output, { recursive: true });

async function fixture(width, theme = 'light') {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  await context.addInitScript(theme => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    localStorage.setItem('odyssey-concept-theme', theme);
  }, theme);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || request.resourceType() === 'media' || /\/api(?:\/|$)|\/cdn-cgi\/rum|cloudflareinsights|google-analytics|googletagmanager/.test(url.pathname + url.hostname)) {
      blocked.push({ url: url.href, method: request.method(), type: request.resourceType() });
      blockedRequests.add(request);
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  const page = await context.newPage(); page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push({ url: page.url(), message: message.text() }); });
  page.on('requestfailed', request => requestFailures.push({ url: request.url(), message: request.failure()?.errorText, blocked: blockedRequests.has(request) }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push(`HTTP ${response.status()} ${response.url()}`); });
  return { context, page };
}

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function selected(page, period, locale = 'ko') {
  await page.waitForFunction(days => document.querySelector('input[name="staking-period"]:checked')?.value === String(days), period.days);
  assert.equal(await page.locator('.staking-selected-value > span').innerText(), `${text(locale, '선택한 기간 ·')} ${text(locale, period.label)}`);
  assert.equal((await page.locator('.staking-selected-value strong').innerText()).replace(/\s/gu, ''), period.multiplier);
  assert.equal(await page.locator('.staking-selected-copy h3').innerText(), `${text(locale, period.label)} ${text(locale, '조건을 읽는 방법')}`);
  assert.deepEqual(await page.locator('.staking-selected-copy p').allInnerTexts(), [text(locale, period.description), text(locale, caution)]);
  assert.equal(await page.locator('[data-selection-inquiry="staking"]').getAttribute('href'), `${localePath('/support', locale)}?inquiry=staking-${period.days}#inquiry`, 'contextual inquiry keeps the selected period and language');
}
async function explanationOrder(page) {
  const order = await page.locator('.staking-selection').evaluate(section => {
    const detail = section.querySelector('.staking-selected-detail');
    const inquiry = section.querySelector('[data-selection-inquiry="staking"]');
    const conditions = section.querySelector('[data-staking-key-conditions]');
    const before = (a, b) => Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
    return {
      detailBeforeInquiry: before(detail, inquiry),
      inquiryBeforeConditions: before(inquiry, conditions),
      visualOrder: Boolean(detail && inquiry && conditions && detail.getBoundingClientRect().bottom <= inquiry.getBoundingClientRect().top + 1 && inquiry.getBoundingClientRect().bottom <= conditions.getBoundingClientRect().top + 1),
    };
  });
  measurements.push({ name: 'selected explanation, contextual inquiry, common conditions order', ...order });
  assert.equal(order.detailBeforeInquiry, true, 'selected explanation must precede its inquiry in native document order');
  assert.equal(order.inquiryBeforeConditions, true, 'selected explanation and its inquiry must precede common release conditions in native document order');
  assert.equal(order.visualOrder, true, 'selected explanation and inquiry must also appear above common release conditions');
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
  const boxes = await page.locator('.staking-selected-detail, [data-selection-inquiry="staking"], [data-staking-key-conditions], [data-staking-key-conditions] a').evaluateAll(nodes => nodes.map(element => {
    const r = element.getBoundingClientRect();
    return { left: r.left, right: r.right, width: innerWidth };
  }));
  assert.ok(boxes.every(r => r.left >= -1 && r.right <= r.width + 1), 'explanation, inquiry and common conditions fit the viewport');
}
async function commonConditions(page, locale) {
  const conditions = page.locator('[data-staking-key-conditions]');
  assert.equal(await conditions.locator('h3').innerText(), text(locale, '해제·출금 조건 확인'));
  assert.deepEqual(await conditions.locator('dt').allInnerTexts(), ['원금 해제', '중도 해지'].map(value => text(locale, value)));
  assert.deepEqual(await conditions.locator('dd').allInnerTexts(), ['기간에 따라 원금이 언제 해제되고 출금 가능한지 공식 운영 안내에서 확인하세요.', '본사 Q&A의 360일 예시에서는 만기 전 전체 스테이킹을 끝낼 수 없다고 안내합니다.'].map(value => text(locale, value)));
  assert.ok((await conditions.innerText()).includes(text(locale, '2026년 10월 본사 Q&A의 360일 예시는 당시 조건을 설명합니다. 현재 예치 건의 해제·출금 조건은 공식 확인이 필요합니다.')));
  assert.equal(await conditions.locator(`a[href="${localePath('/guides/staking-howto', locale)}"]`).count(), 1, 'release guide remains in the current language');
  assert.equal(await conditions.locator('a[href*="headquarters-qa"]').count(), 0, 'the private Q&A PDF has no public link');
  assert.equal(await conditions.locator('[data-private-pdf]').count(), 1, 'the private Q&A retains its source citation');
  assert.match(await conditions.locator('[data-private-pdf]').evaluate(note => note.previousElementSibling.textContent), /12–13/);
}

try {
  const matrix = locales.flatMap(locale => [390, 1440].map(width => ({ locale, width, theme: 'light' })));
  if (locales.includes('ko')) matrix.push({ locale: 'ko', width: 320, theme: 'light' }, { locale: 'ko', width: 390, theme: 'dark' }, { locale: 'ko', width: 1440, theme: 'dark' });
  for (const { locale, width, theme } of matrix) {
    await check(`${locale} ${width}px ${theme}: compact selected result shows four current periods and cautions`, async () => {
      const { context, page } = await fixture(width, theme);
      try {
        await assertDocumentResponse(await navigateDocument(page, `${base}${localePath('/staking', locale)}`, { waitUntil: 'load' }), '/staking');
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
        await selected(page, periods[0], locale);
        await explanationOrder(page);
        await commonConditions(page, locale);
        const details = page.locator('.staking-selected-detail');
        assert.equal(await details.getAttribute('aria-live'), 'polite');
        assert.equal(await details.getAttribute('aria-atomic'), 'true');
        assert.equal(await page.locator('.staking-selection button').count(), 0, 'the explanation panel offers no transaction buttons');
        assert.equal(await page.locator('[data-selection-inquiry="staking"]').count(), 1);
        assert.deepEqual(await page.locator('input[name="staking-period"]').evaluateAll(inputs => inputs.map(input => Number(input.value))), periods.map(period => period.days));
        assert.ok((await page.locator('[data-help-video-kind="staking-period"]').first().innerText()).includes(text(locale, '스테이킹 기간 비교 방법 · 이전 화면')));
        for (const period of periods) {
          await page.locator(`.staking-period:has(input[value="${period.days}"])`).click();
          await selected(page, period, locale);
          const queryPeriod = new URL(page.url()).searchParams.get('period');
          if (period.days === 0) assert.ok(queryPeriod === null || queryPeriod === '0', 'the initially selected free period needs no URL mutation');
          else assert.equal(queryPeriod, String(period.days));
        }
        await page.locator('.staking-selected-detail').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${output}/staking-${locale}-${width}-${theme}.png` });
        await geometry(page, `${locale} ${width}px ${theme}`);
        await commonConditions(page, locale);
        assert.ok((await page.locator('main').innerText()).includes(text(locale, '자료의 스왑 수수료와 스테이킹 해제·출금 비용은 별도 항목입니다. 현재 출금 비용과 절차는 최신 운영 정책에서 확인해야 합니다.')));
        if (locale === 'ko') assert.ok((await page.locator('main').innerText()).includes('이 사이트에서는 지갑 연결이나 예치·출금을 진행하지 않습니다'));
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  if (locales.includes('ko')) await check('period direct URLs, invalid input, history and keyboard preserve selection without automatic scrolling', async () => {
    const { context, page } = await fixture(390);
    try {
      for (const query of ['period=360', 'period=540', 'period=720', 'period=invalid', 'period=-1', 'period=60', 'period=180']) {
        await assertDocumentResponse(await navigateDocument(page, `${base}/staking?${query}`, { waitUntil: 'load' }), `/staking?${query}`);
        await selected(page, periods.find(period => `period=${period.days}` === query) ?? periods[0]);
        assert.equal(await page.locator('[data-staking-retired-period]').count(), Number(query === 'period=180'));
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
  assert.ok(results.length, 'at least one verification case ran');
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, locales, engine: browser.browserType().name(), results, measurements, errors, consoleErrors, requestFailures, blocked, limitations: ['Native browser viewport emulation; no physical-device or first-time-human claim.', 'Read-only navigation and period choices; no inquiry submission, media playback or operational-policy verification.'] }, null, 2));
  await browser.close();
}
