import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';
import { analyticsCopy } from '../src/i18n/analytics-copy.ts';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = process.env.TEST_REPORT_DIR || 'test-results/footer-disclosure/local-chrome';
const paragraphs = [
  '본 사이트는 ODYSSEY 관련 자료를 정리해 소개하며 프로젝트 운영사나 관련 회사를 대변하지 않습니다.',
  '소개된 사업 계획·수치·혜택은 제공 자료에 따른 참고 정보입니다. 실제 이행·지급·수익을 보장하지 않습니다.',
  '최신 이용 조건과 권리·의무는 해당 서비스의 공식 안내 및 계약을 확인하세요.',
  '프로젝트명·로고·원자료의 권리는 각 권리자에게 있습니다.',
  analyticsCopy.ko.footerNote,
];
const browser = await launchBrowser(), results = [], errors = [];
await fs.mkdir(output, { recursive: true });
try {
  for (const width of [1440, 768, 390, 320]) for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
    await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    try {
      await assertDocumentResponse(await navigateDocument(page, `${base}/nodes`, { waitUntil: 'networkidle' }));
      const footer = page.locator('.site-footer'), details = footer.locator('details');
      assert.equal(await details.count(), 1, 'footer notice must use one native disclosure');
      const summary = details.locator('summary'), brief = footer.getByText('참고용 정보이며 이행·지급·수익을 보장하지 않습니다', { exact: true });
      assert.equal(await summary.innerText(), '사이트 이용 안내');
      assert.equal(await details.evaluate(el => el.open), false);
      assert.equal(await brief.count(), 0, 'all guidance belongs inside the disclosure');
      assert.equal(await footer.locator('.footer-bottom p:visible').count(), 0);
      assert.equal(await footer.locator('[data-usage-privacy="summary"]').innerText(), analyticsCopy.ko.footerSummary);
      assert.equal(await summary.evaluate(el => getComputedStyle(el).fontSize), '12px');
      assert.deepEqual(await details.locator('p').allTextContents(), paragraphs);
      for (const text of await details.locator('p').all()) assert.equal(await text.isVisible(), false);
      await footer.scrollIntoViewIfNeeded();
      for (const logo of await footer.locator('img:visible').all()) await logo.evaluate(img => img.decode());
      const collapsed = await footer.locator('.footer-bottom').boundingBox();
      assert.ok(collapsed.height <= (width > 760 ? 80 : 120), `closed notice must stay compact: ${collapsed.height}px`);
      assert.ok((await summary.boundingBox()).height >= 44);
      const copyright = await footer.locator('.footer-bottom > span').boundingBox();
      const control = await summary.boundingBox();
      if (width > 760) {
        assert.ok(Math.abs(copyright.y + copyright.height / 2 - control.y - control.height / 2) <= 2, 'desktop copyright and disclosure share one baseline');
        assert.ok(Math.abs(control.x + control.width - collapsed.x - collapsed.width) <= 1, 'desktop control aligns with the right gutter');
        assert.ok(copyright.x + copyright.width + 16 <= control.x, 'copyright and control must not overlap');
      } else {
        assert.ok(control.y >= copyright.y + copyright.height - 1, 'mobile control follows copyright');
        assert.ok(Math.abs(control.x - copyright.x) <= 1, 'mobile content shares the left gutter');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await footer.screenshot({ path: `${output}/footer-${width}-${theme}-closed.png` });
      await summary.focus(); await pressKey(page, 'Space');
      assert.equal(await details.evaluate(el => el.open), true, 'Space opens native details');
      assert.ok(await summary.evaluate(el => document.activeElement === el));
      assert.notEqual(await summary.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
      for (const text of await details.locator('p').all()) {
        assert.ok(await text.isVisible());
        assert.equal(await text.evaluate(el => getComputedStyle(el).fontSize), '13px');
        const box = await text.boundingBox(), bottom = await footer.locator('.footer-bottom').boundingBox();
        assert.ok(Math.abs(box.x - bottom.x) <= 1 && Math.abs(box.width - bottom.width) <= 1, 'opened guidance uses the full footer width');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      const audit = await new AxeBuilder({ page }).include('.site-footer').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      assert.deepEqual(audit.violations.map(issue => ({ id: issue.id, targets: issue.nodes.map(node => node.target) })), []);
      await summary.click();
      assert.equal(await details.evaluate(el => el.open), false, 'click closes native details');
      await summary.click();
      assert.equal(await details.evaluate(el => el.open), true, 'click opens native details');
      await footer.screenshot({ path: `${output}/footer-${width}-${theme}-open.png` });
      await summary.click();
      assert.equal(await details.evaluate(el => el.open), false);
      assert.ok(!(await footer.textContent()).includes('비공식 정보 공유'));
      results.push({ width, theme, status: 'PASS' });
      console.log(`PASS ${width}/${theme}: single 12px disclosure label, aligned footer row, full-width 13px guidance, keyboard/click`);
    } finally { await context.close(); }
  }
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 320, height: 1000 }, javaScriptEnabled });
    try {
      const page = await context.newPage();
      await assertDocumentResponse(await navigateDocument(page, `${base}/`, { waitUntil: 'networkidle' }));
      const footer = page.locator('.site-footer'), details = footer.locator('details'), summary = details.locator('summary');
      assert.equal(await details.evaluate(el => el.open), false);
      await summary.click(); assert.equal(await details.evaluate(el => el.open), true);
      assert.deepEqual(await details.locator('p').allTextContents(), paragraphs);
      if (javaScriptEnabled) {
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        assert.equal(await summary.evaluate(el => getComputedStyle(el).fontSize), '24px');
        assert.equal(await details.locator('p').first().evaluate(el => getComputedStyle(el).fontSize), '26px');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      const portrait = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이', { exact: true });
      assert.equal(await portrait.count(), 1); await portrait.evaluate(img => img.decode());
      results.push({ name: javaScriptEnabled ? '200% text reflow and approved guide image' : 'native no-JavaScript disclosure and approved guide image', status: 'PASS' });
      console.log(`PASS ${javaScriptEnabled ? '200% text reflow' : 'no JavaScript'}: full notice and approved guide image remain available`);
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
}
