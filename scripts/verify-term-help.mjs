import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/writing-navigation-terms/terms');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const results = [], errors = [];
async function fixture(width = 390, theme = 'light', javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled });
  context.setDefaultTimeout(5000);
  if (javaScriptEnabled) await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}
async function visit(page, route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
  if (route === '/nodes') {
    const reference = page.locator('#node-reference-details');
    assert.equal(await reference.evaluate(element => element.open), false, 'supporting reference starts folded');
    await page.locator('#node-reference-summary').click();
    assert.equal(await reference.evaluate(element => element.open), true, 'reference opens before using its vocabulary help');
  }
  if (route === '/about') {
    const reference = page.locator('details[data-content-disclosure]').filter({ has: page.locator('[data-term-help-group] button[id$="-api"]') });
    assert.equal(await reference.count(), 1, 'API help belongs to one supporting disclosure');
    assert.equal(await reference.evaluate(element => element.open), false, 'OneAI reference starts folded');
    await reference.locator(':scope > summary').click();
    assert.equal(await reference.evaluate(element => element.open), true, 'OneAI reference opens before using its vocabulary help');
  }
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
const trigger = (page, term) => page.getByRole('button', { name: `${term} 뜻 보기`, exact: true });
async function definition(page, button) {
  const id = await button.getAttribute('aria-controls');
  assert.ok(id, 'help control connects to a definition');
  return page.locator(`[id="${id}"]`);
}
async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page fits viewport');
  const bounds = await page.locator('[data-term-help-group] button:visible, [data-term-definition]:visible').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect(), style = getComputedStyle(node);
    return { left: rect.left, right: rect.right, width: rect.width, height: rect.height, button: node.tagName === 'BUTTON', font: parseFloat(style.fontSize) };
  }));
  for (const rect of bounds) {
    assert.ok(rect.left >= -1 && rect.right <= await page.evaluate(() => innerWidth) + 1, 'help fits viewport edges');
    if (rect.button) assert.ok(rect.width >= 44 && rect.height >= 44, 'help controls have 44px targets');
    assert.ok(rect.font >= 14, 'help text is readable');
  }
}
try {
  await check('all six terms have named connected help with honest source boundaries', async () => {
    const { context, page } = await fixture();
    try {
      for (const [route, terms] of [['/about', ['EVM', 'DApp', 'API']], ['/nodes', ['U', '혜택과 권리', 'DAO']]]) {
        await visit(page, route);
        for (const term of terms) {
          const button = trigger(page, term);
          assert.equal(await button.count(), 1, `${term}: one visible help control at its first reference`);
          assert.equal(await button.getAttribute('aria-expanded'), 'false');
          await button.click();
          assert.equal(await button.getAttribute('aria-expanded'), 'true');
          const panel = await definition(page, button);
          assert.equal(await panel.isVisible(), true);
          const text = await panel.innerText();
          assert.match(text, new RegExp(term));
          assert.ok(text.length < 220, 'definition stays short');
          if (term === 'EVM') assert.match(text, /이더리움.*스마트 계약.*실행/s);
          if (term === 'DApp') {
            assert.match(text, /블록체인.*앱/s);
            assert.match(text, /화면을 둘러보는 것.*지갑에서 거래를 승인하는 것.*별개/s);
          }
          if (term === 'API') assert.match(text, /프로그램.*기능.*데이터/s);
          if (term === 'U') { assert.match(text, /원문.*표시 단위/s); assert.match(text, /별도 확인/); assert.doesNotMatch(text, /USD|USDT|달러/); }
          if (term === 'DAO') assert.match(text, /현재 투표권.*보장하지/s);
          if (term === '혜택과 권리') assert.match(text, /실제 적용 조건.*지급 여부.*별도 확인/s);
        }
        assert.equal(await page.locator('a [data-term-help-group], label [data-term-help-group], summary [data-term-help-group]').count(), 0, 'help never nests in another interactive choice');
      }
      const source = await page.locator('.source-note').first().innerText();
      assert.match(source, /현재 판매 조건이나 지급 완료를 뜻하지 않습니다/);
      assert.match(await page.locator('.participation-unit-note').innerText(), /실제 결제 자산과 환산 기준은 별도 확인/);
      assert.equal(await page.locator('.node-amount').first().innerText(), '1,000 U');
      await visit(page, '/about');
      assert.match(await page.locator('.about-ecosystem').innerText(), /정확한 DApp 순서와 현재 제공 범위는 별도 확인/);
    } finally { await context.close(); }
  });

  await check('one help per group supports keyboard close, focus return and outside activation', async () => {
    const { context, page } = await fixture();
    try {
      await visit(page, '/nodes');
      const u = trigger(page, 'U'), dao = trigger(page, 'DAO');
      await u.focus(); await pressKey(page, 'Enter');
      assert.equal(await u.getAttribute('aria-expanded'), 'true');
      await dao.click();
      assert.equal(await u.getAttribute('aria-expanded'), 'false');
      assert.equal(await dao.getAttribute('aria-expanded'), 'true');
      await dao.focus();
      await pressKey(page, 'Tab');
      const close = page.getByRole('button', { name: 'DAO 설명 닫기', exact: true });
      assert.equal(await close.evaluate(node => node === document.activeElement), true, 'Tab enters close control without a focus trap');
      await pressKey(page, 'Escape');
      assert.equal(await dao.getAttribute('aria-expanded'), 'false');
      assert.equal(await dao.evaluate(node => node === document.activeElement), true, 'Escape from help returns to trigger');
      await dao.click(); await close.click();
      assert.equal(await dao.evaluate(node => node === document.activeElement), true, 'close returns to trigger');
      const outside = page.getByRole('button', { name: '전체 비교', exact: true });
      // Measure this browser's native pointer focus before testing dismissal.
      // macOS WebKit focuses the nearest focusable ancestor rather than the button.
      await outside.focus();
      await outside.click();
      const nativePointerFocus = await page.evaluateHandle(() => document.activeElement);
      await u.click();
      await outside.click();
      assert.equal(await u.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.evaluate(expected => document.activeElement === expected, nativePointerFocus), true, 'outside click preserves the browser native focus destination');
      await nativePointerFocus.dispose();
      await u.click(); await outside.focus();
      assert.equal(await u.getAttribute('aria-expanded'), 'false', 'keyboard focus leaving help closes it');
      assert.equal(await outside.evaluate(node => node === document.activeElement), true);
    } finally { await context.close(); }
  });

  await check('native fallback exposes truthful definitions with JavaScript disabled', async () => {
    const { context, page } = await fixture(320, 'light', false);
    try {
      for (const [route, terms] of [['/about', ['EVM', 'DApp', 'API']], ['/nodes', ['U', '혜택과 권리', 'DAO']]]) {
        await visit(page, route);
        assert.equal(await page.locator('[data-term-help-group] button:visible').count(), 0, 'no inert help buttons');
        const fallbacks = page.locator('[data-term-help-group] details');
        assert.ok(await fallbacks.count() > 0, 'native disclosure is available');
        for (const fallback of await fallbacks.all()) {
          await fallback.locator('summary').click();
          assert.equal(await fallback.getAttribute('open'), '');
        }
        for (const term of terms) {
          const entry = page.locator('[data-term-help-group] dt').filter({ hasText: new RegExp(`^${term}$`) });
          assert.equal(await entry.isVisible(), true, `${term} readable without JavaScript`);
          assert.ok((await entry.locator('..').innerText()).length > term.length + 15);
        }
        await fits(page);
      }
      await page.screenshot({ path: `${output}/nodes-no-js-320.png`, fullPage: true });
    } finally { await context.close(); }
  });

  await check('help stays readable at desktop and mobile widths in both themes', async () => {
    for (const width of [1440, 390, 320]) for (const theme of ['light', 'dark']) {
      const { context, page } = await fixture(width, theme);
      try {
        for (const route of ['/about', '/nodes']) {
          await visit(page, route);
          await trigger(page, route === '/about' ? 'EVM' : 'DAO').click();
          await fits(page);
          const a11y = await new AxeBuilder({ page }).include('[data-term-help-group]').withRules(['color-contrast', 'button-name', 'aria-valid-attr-value']).analyze();
          assert.deepEqual(a11y.violations, [], `${route} ${width} ${theme} help accessibility`);
          await page.locator('[data-term-help-group]').first().scrollIntoViewIfNeeded();
          await page.screenshot({ path: `${output}/${route.slice(1)}-${width}-${theme}.png` });
        }
      } finally { await context.close(); }
    }
  });

  await check('help fits 200 percent zoom and disables reveal motion when requested', async () => {
    const { context, page } = await fixture(640);
    try {
      await visit(page, '/nodes');
      await page.addStyleTag({ content: 'body { zoom: 2; }' });
      const dao = trigger(page, 'DAO');
      await dao.click(); await fits(page);
      const panel = await definition(page, dao);
      assert.equal(await panel.evaluate(node => getComputedStyle(node).animationName), 'none');
      await page.screenshot({ path: `${output}/nodes-zoom-200.png` });
    } finally { await context.close(); }
  });
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ results, runtimeErrors: errors }, null, 2));
}
if (errors.length || results.some(result => result.status === 'FAIL')) process.exitCode = 1;
