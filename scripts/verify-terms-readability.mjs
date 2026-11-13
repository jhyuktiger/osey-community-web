import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/terms-readability');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const results = [], measurements = [], errors = [];
async function fixture(width = 390, theme = 'light') {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(5000);
  await context.addInitScript(theme => {
    localStorage.clear();
    localStorage.setItem('odyssey-concept-theme', theme);
    localStorage.setItem('odyssey-osey-reading-progress-v1', JSON.stringify(['01']));
  }, theme);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}
async function visit(page, route) { await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' })); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function noOverflow(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page must fit viewport');
}
async function measureText(page, selector, min, width, theme) {
  const values = await page.locator(selector).evaluateAll(nodes => nodes.filter(node => node.getClientRects().length && node.textContent.trim()).map(node => {
    const style = getComputedStyle(node), rect = node.getBoundingClientRect();
    return { text: node.textContent.trim(), font: parseFloat(style.fontSize), line: parseFloat(style.lineHeight), left: rect.left, right: rect.right };
  }));
  assert.ok(values.length, `functional text exists: ${selector}`);
  measurements.push({ width, theme, selector, values });
  for (const value of values) {
    assert.ok(value.font >= min, `${selector} font ${value.font}px should be >= ${min}px`);
    assert.ok(value.left >= -1 && value.right <= width + 1, `${selector} text bounds fit viewport`);
    assert.ok(value.line >= value.font * 1.4, `${selector} has readable line height`);
  }
}
try {
  await check('M definition is visible before every period choice and connected to the radio group', async () => {
    for (const width of [320, 390, 1440]) {
      const { context, page } = await fixture(width);
      try {
        await visit(page, '/staking');
        const group = page.getByRole('group', { name: '안내를 확인할 스테이킹 기간 선택' });
        const ids = (await group.getAttribute('aria-describedby') || '').split(/\s+/);
        const linked = [];
        for (const id of ids) {
          if (!id) continue;
          const note = page.locator(`[id="${id}"]`);
          if (await note.count()) linked.push({ text: await note.innerText(), rect: await note.boundingBox() });
        }
        const first = await page.locator('.staking-period').first().boundingBox();
        assert.ok(linked.some(note => /M.*기준 비율/.test(note.text) && /표기된 숫자를 곱합니다/.test(note.text) && note.rect.y + note.rect.height <= first.y), 'plain M and multiplier definition must be described before choosing a period');
        assert.equal(await group.getByRole('radio').count(), 4);
        await noOverflow(page);
        await page.locator('.staking-selection').screenshot({ path: `${output}/staking-${width}.png` });
      } finally { await context.close(); }
    }
  });

  await check('current period multipliers, history and financial limitations are clear', async () => {
    const { context, page } = await fixture();
    try {
      await visit(page, '/staking');
      const periods = [['자유형', 'M', '0'], ['360일', '2.5M', '360'], ['540일', '2.7M', '540'], ['720일', '3M', '720']];
      for (const [label, multiplier, days] of periods) {
        const choice = page.locator('.staking-period').filter({ hasText: label });
        assert.equal(await choice.locator('strong').innerText(), multiplier);
        const rect = await choice.boundingBox();
        assert.ok(rect.height >= 44 && rect.width >= 44);
        await choice.click();
        await page.waitForURL(url => (url.searchParams.get('period') || '0') === days);
        assert.equal(await page.locator('.staking-selected-value strong').innerText(), multiplier);
      }
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '540');
      assert.match(await page.locator('.participation-explainer').innerText(), /현재 적용 M과 정산 방식은 공식 운영 안내에서 확인하세요/);
      assert.match(await page.locator('.source-note').first().innerText(), /30일·90일·180일 옵션은 신규 선택에서 제외됐습니다/);
      assert.match(await page.locator('.staking-selected-copy').innerText(), /배수만으로 실제 지급 수량이나 현금 수익을 계산할 수 없습니다/);
      assert.match(await page.locator('#staking-period-help').innerText(), /예치 신청이나 예상 수익 계산을 진행하지 않습니다/);
      assert.equal(await page.getByRole('link', { name: '공식 사이트·자료 확인', exact: true }).getAttribute('href'), '/support#official-links');
      assert.match(await page.locator('.participation-next').innerText(), /지갑 연결이나 예치·출금을 진행하지 않습니다/);
    } finally { await context.close(); }
  });

  await check('Academy staking lesson presents the new model and labels the earlier video', async () => {
    const { context, page } = await fixture();
    try {
      await visit(page, '/academy/04');
      const content = await page.locator('.lesson-body .reading').innerText();
      assert.match(content, /자유형 M · 360일 2\.5M · 540일 2\.7M · 720일 3M/);
      assert.match(content, /30일·90일·180일은 새 옵션에서 빠졌습니다/);
      assert.doesNotMatch(content, /유동형/);
      assert.match(content, /시행일과 기존 예치에 적용되는 기준/);
      assert.match(await page.locator('#video-04 [data-video-notice]').innerText(), /이전 ODS 스테이킹 모델/);
    } finally { await context.close(); }
  });

  await check('functional mobile status, category and source text stay readable in both themes without overflow', async () => {
    for (const width of [320, 390]) for (const theme of ['light', 'dark']) {
      const { context, page } = await fixture(width, theme);
      try {
        await visit(page, '/');
        await measureText(page, '.feature-status', 13, width, theme);
        const status = await page.locator('.feature-status').boundingBox();
        const portrait = await page.locator('.feature-image').boundingBox();
        assert.ok(status.y + status.height <= portrait.y + 1, 'mobile reading status precedes the approved portrait');
        await noOverflow(page);
        await visit(page, '/academy');
        await measureText(page, '.academy-curriculum .academy-reading-note', 13, width, theme);
        await measureText(page, '.lesson-list .lesson-read-badge', 13, width, theme);
        await measureText(page, '.lesson-list .lesson-availability > span:not(.text-link)', 13, width, theme);
        await measureText(page, '.lesson-list .lesson-availability .text-link', 14, width, theme);
        await noOverflow(page);
        await visit(page, '/support');
        await measureText(page, '.faq-item summary small', 13, width, theme);
        await measureText(page, '.support-resources .support-source-status', 14, width, theme);
        await measureText(page, '.support-source-status', 14, width, theme);
        await noOverflow(page);
        const a11y = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        assert.deepEqual(a11y.violations, [], `${theme} support contrast`);
        await page.locator('.faq-section').screenshot({ path: `${output}/faq-${width}-${theme}.png` });
        await page.locator('.support-resources').evaluate(section => {
          const header = document.querySelector('.site-header').getBoundingClientRect();
          window.scrollTo({ top: Math.max(0, section.getBoundingClientRect().top + scrollY - header.height - 16), behavior: 'instant' });
        });
        await page.screenshot({ path: `${output}/sources-${width}-${theme}.png` });
      } finally { await context.close(); }
    }
  });

  await check('actual copy success and fallback feedback have readable mobile text and accessible controls', async () => {
    for (const fallback of [false, true]) {
      const { context, page } = await fixture(320, 'dark');
      try {
        if (!fallback && browser.browserType().name() === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        if (fallback) await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new DOMException('Blocked', 'NotAllowedError')) } }));
        await visit(page, '/support');
        await page.locator('#inquiry-template').fill('노드 참여 전 확인할 조건을 알고 싶습니다.');
        await page.getByRole('button', { name: '문의 문구 복사', exact: true }).click();
        await page.waitForFunction(expected => document.querySelector('.copy-feedback-button').dataset.copyStatus === expected, fallback ? 'error' : 'success');
        const message = await page.locator('.inquiry-copy-status').innerText();
        assert.match(message, fallback ? /직접 선택|선택해|복사하지 못|수동/ : /복사했습니다|복사했어요|복사 완료/);
        await measureText(page, '.inquiry-copy-status', 14, 320, 'dark');
        await noOverflow(page);
        await page.locator('.inquiry-template').screenshot({ path: `${output}/copy-${fallback ? 'fallback' : 'success'}-320-dark.png` });
      } finally { await context.close(); }
    }
  });

  await check('desktop typography and the approved portrait remain in place', async () => {
    const { context, page } = await fixture(1440);
    try {
      await visit(page, '/');
      assert.equal(await page.locator('.feature-status').evaluate(node => parseFloat(getComputedStyle(node).fontSize)), 11);
      assert.equal(await page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이').count(), 1);
      await noOverflow(page);
      await visit(page, '/support');
      await noOverflow(page);
      assert.equal(await page.locator('.faq-item summary small').first().evaluate(node => parseFloat(getComputedStyle(node).fontSize)), 10.72);
      await page.screenshot({ path: `${output}/support-1440.png`, fullPage: true });
    } finally { await context.close(); }
  });
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ results, measurements, runtimeErrors: errors }, null, 2));
}
if (errors.length || results.some(result => result.status === 'FAIL')) process.exitCode = 1;
