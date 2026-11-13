import { selectTheme } from './native-theme-driver.mjs';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/community-enhancements');
const key = 'odyssey-osey-reading-progress-v1';
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const errors = [];
const results = [];
await fs.mkdir(output, { recursive: true });
function watch(page) { page.on('pageerror', error => errors.push(error.message)); return page; }
const page = watch(await context.newPage());
async function check(name, run) { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(target, route) { const response = await navigateDocument(target, `${base}${route}`, { waitUntil: 'networkidle' }); await assertDocumentResponse(response, route); }
async function openSearch() { await page.getByRole('button', { name: '통합 검색 열기', exact: true }).click(); await page.locator('#global-search-input').waitFor(); }
async function count(target, value) { await target.waitForFunction(value => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === String(value), value); }
async function list(target) { await target.locator('.back-link').click(); await target.waitForURL(`${base}/academy`); }
async function aligned(group, selected) {
  await page.waitForFunction(({ group, selected }) => {
    const highlight = document.querySelector(`${group} .selection-highlight`);
    const item = document.querySelector(`${group} ${selected}`);
    if (!highlight || !item) return false;
    const a = highlight.getBoundingClientRect(), b = item.getBoundingClientRect();
    return ['left', 'top', 'width', 'height'].every(key => Math.abs(a[key] - b[key]) < 1);
  }, { group, selected });
}
async function audit(name) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  // axe aggregates results in a temporary tab; restore the active page for native dialog keys.
  await page.bringToFront();
  await fs.writeFile(`${output}/${name}-accessibility.json`, JSON.stringify(result.violations, null, 2));
  assert.deepEqual(result.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.map(node => node.target) })), [], name);
}
try {
  await check('Global search supports shortcuts, focus trap, Escape, aliases and keyboard navigation', async () => {
    await goto(page, '/');
    await page.getByRole('button', { name: '통합 검색 열기', exact: true }).focus();
    await pressKey(page, 'Control+k');
    await page.waitForFunction(() => document.activeElement?.id === 'global-search-input');
    assert.equal(await page.getByRole('option').count(), 7);
    for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await pressKey(page, key);
      assert.ok(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)));
    }
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '통합 검색 열기');
    await pressKey(page, 'Meta+k');
    await page.locator('#global-search-input').fill('node');
    for (const kind of ['페이지', '가이드', 'Academy', 'FAQ']) assert.ok(await page.locator('.global-search-kind').filter({ hasText: new RegExp(`^${kind}$`) }).count() > 0, kind);
    const english = await page.getByRole('option').evaluateAll(items => items.map(item => item.id));
    await page.locator('#global-search-input').fill('노드');
    assert.deepEqual(await page.getByRole('option').evaluateAll(items => items.map(item => item.id)), english);
    await page.locator('#global-search-input').fill('no-match-zzzz');
    assert.equal(await page.getByRole('option').count(), 0);
    assert.ok(await page.getByText('일치하는 내용을 찾지 못했어요.', { exact: true }).isVisible());
    await page.getByRole('button', { name: '통합 검색어 지우기', exact: true }).click();
    assert.equal(await page.getByRole('option').count(), 7);
    await page.locator('#global-search-input').fill('노드 알아보기');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), 'search-result-page-nodes');
    await pressKey(page, 'Enter'); await page.waitForURL(`${base}/nodes`);
    assert.equal(await page.locator('dialog').getAttribute('open'), null);
    await openSearch();
    await page.locator('#global-search-input').fill('node');
    const ids = await page.getByRole('option').evaluateAll(items => items.map(item => item.id));
    await page.locator('#global-search-input').evaluate(input => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', isComposing: true, bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true }));
    });
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), ids[0]);
    assert.equal(new URL(page.url()).pathname, '/nodes');
    await pressKey(page, 'ArrowDown');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), ids[1]);
    await pressKey(page, 'ArrowUp');
    assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'), ids[0]);
    await pressKey(page, 'Escape');
  });
  await check('FAQ results reveal the answer and restore keyboard focus across routes and active filters', async () => {
    const question = '오디세이와 OneAI는 어떤 관계인가요?';
    await goto(page, '/'); await openSearch();
    await page.locator('#global-search-input').fill(question);
    await pressKey(page, 'Enter'); await page.waitForURL(`${base}/support#faq-1`);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
    assert.equal(await page.locator('#faq-1').evaluate(item => item.open), true);
    await page.locator('#faq-search').fill('no-match-zzzz');
    assert.equal(await page.locator('.faq-item').count(), 0);
    await openSearch(); await page.locator('#global-search-input').fill(question);
    await pressKey(page, 'Enter');
    await page.waitForFunction(() => document.activeElement === document.querySelector('#faq-1 summary'));
    assert.equal(await page.locator('#faq-search').inputValue(), '');
    assert.equal(await page.locator('.faq-item').count(), 20);
    assert.equal(await page.locator('#faq-1').evaluate(item => item.open), true);
    await pressKey(page, 'Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('href')), '/guides/project-overview');
  });
  await check('Academy restores existing records, undo, Next navigation, filters and actual cross-tab changes', async () => {
    await goto(page, '/academy');
    await page.evaluate(({ key }) => localStorage.setItem(key, '["08","03","unknown","01","01",4]'), { key });
    await page.reload({ waitUntil: 'networkidle' }); await count(page, 3);
    assert.equal(await page.locator('.lesson-read-badge').count(), 3);
    await page.locator('.lesson-list article > a').first().click();
    await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    await list(page); await count(page, 2);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), '["03","08"]');
    const second = watch(await context.newPage());
    await goto(second, '/academy/02');
    await second.getByRole('button', { name: '읽음으로 표시', exact: true }).click(); await count(page, 3);
    await second.getByRole('button', { name: '읽음 표시 취소', exact: true }).click(); await count(page, 2);
    await second.evaluate(() => localStorage.clear()); await count(page, 0);
    await second.evaluate(({ key }) => localStorage.setItem(key, '{broken'), { key }); await count(page, 0);
    await second.evaluate(({ key }) => localStorage.setItem(key, '["01","02","05"]'), { key }); await count(page, 3);
    await second.close();
    await page.getByRole('button', { name: '사업 구상', exact: true }).click(); await count(page, 3);
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.locator('#academy-search').fill('no-match-zzzz');
    await page.getByRole('button', { name: '검색 초기화', exact: true }).click();
    assert.equal(await page.locator('.lesson-list article').count(), 8); await count(page, 3);
  });
  await check('Quota failures and blocked storage keep reading checks in memory without errors', async () => {
    for (const mode of ['quota', 'blocked']) {
      const fallback = await browser.newContext();
      await fallback.addInitScript(({ key, mode }) => {
        if (mode === 'blocked') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else {
          localStorage.setItem(key, '["02"]');
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) { if (name === key) throw new DOMException('quota', 'QuotaExceededError'); return original.call(this, name, value); };
        }
      }, { key, mode });
      const target = watch(await fallback.newPage());
      await goto(target, '/academy/01'); await target.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      assert.ok(await target.getByText('저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.', { exact: true }).isVisible());
      await list(target); await count(target, mode === 'quota' ? 2 : 1);
      await target.locator('.lesson-list article > a').first().click();
      await target.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
      await list(target); await count(target, mode === 'quota' ? 1 : 0);
      await fallback.close();
    }
  });
  await check('Selected backgrounds follow keyboard, browser back, wrapped rows and resized layouts', async () => {
    for (const width of [320, 390, 768, 1190, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await goto(page, '/academy');
      await page.getByRole('button', { name: 'ODS·참여', exact: true }).click();
      await aligned('.filter-pills', '[aria-pressed="true"]');
      await goto(page, '/staking?period=540');
      await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '540');
      await aligned('.staking-periods', '.selected');
      await page.getByRole('radio', { checked: true }).focus();
      await pressKey(page, 'ArrowRight');
      assert.equal(await page.getByRole('radio', { checked: true }).inputValue(), '720');
      await aligned('.staking-periods', '.selected');
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('input[name="staking-period"]:checked')?.value === '540');
      await aligned('.staking-periods', '.selected');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `staking ${width}`);
      await goto(page, '/'); await openSearch(); await page.locator('#global-search-input').fill('node');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1 || document.querySelector('dialog').scrollWidth > document.querySelector('dialog').clientWidth + 1), false, `search ${width}`);
      await pressKey(page, 'Escape');
    }
    await goto(page, '/academy');
    await page.getByRole('button', { name: '사업 구상', exact: true }).click();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await aligned('.filter-pills', '[aria-pressed="true"]');
    }
  });
  await check('Reduced motion disables movement and light/dark search, Academy and staking pass WCAG audits', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await goto(page, '/academy');
    assert.equal(await page.locator('.selection-highlight').evaluate(item => getComputedStyle(item).transitionDuration), '0s');
    assert.equal(await page.locator('.academy-reading-track > span').evaluate(item => getComputedStyle(item).transitionDuration), '0s');
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await selectTheme(page, 'dark');
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 1080 });
        await goto(page, '/academy'); await audit(`academy-${theme}-${width}`);
        await goto(page, '/staking'); await audit(`staking-${theme}-${width}`);
        await openSearch(); await page.locator('#global-search-input').fill('node'); await audit(`search-${theme}-${width}`);
        await pressKey(page, 'Escape');
      }
    }
    await selectTheme(page, 'light');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await goto(page, '/academy');
    assert.match(await page.locator('.selection-highlight').evaluate(item => getComputedStyle(item).transitionDuration), /0\.18s/);
  });
  await check('Desktop/mobile screenshots preserve the approved portrait and mobile start/search order', async () => {
    for (const [device, width, height] of [['desktop', 1440, 1080], ['mobile', 390, 1120]]) {
      await page.setViewportSize({ width, height }); await goto(page, '/');
      const photo = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이');
      assert.equal(await photo.count(), 1);
      assert.equal(await photo.evaluate(image => getComputedStyle(image).objectFit), 'contain');
      await photo.evaluate(image => image.decode());
      if (device === 'mobile') assert.ok((await page.locator('.home-search').boundingBox()).y < (await photo.boundingBox()).y);
      await page.screenshot({ path: `${output}/home-${device}.png`, fullPage: true });
      await page.screenshot({ path: `${output}/home-${device}-preview.png` });
      await openSearch(); await page.locator('#global-search-input').fill('node');
      await page.screenshot({ path: `${output}/search-${device}.png` });
      await pressKey(page, 'Escape'); await goto(page, '/academy'); await count(page, 3);
      await page.locator('.academy-curriculum').screenshot({ path: `${output}/academy-progress-${device}.png` });
      await page.screenshot({ path: `${output}/academy-${device}.png`, fullPage: true });
      await page.locator('.academy-curriculum').evaluate(section => window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - 120, behavior: 'instant' }));
      await page.screenshot({ path: `${output}/academy-${device}-preview.png` });
      await goto(page, '/staking?period=540'); await aligned('.staking-periods', '.selected');
      await page.locator('.staking-selection').screenshot({ path: `${output}/staking-selection-${device}.png` });
    }
    assert.deepEqual(errors, []);
  });
} catch (error) {
  console.error(error);
  results.push({ name: 'failure', status: 'FAIL', message: error.message }); process.exitCode = 1;
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
}
