import assert from 'node:assert/strict';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const guideCount = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')).length;
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/mobile-guide-filters');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const page = await context.newPage();
const errors = [];
const results = [];
let failures = 0;
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { failures++; results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function goto(route = '/guides') {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }));
}
const toggle = () => page.locator('summary#guide-filter-toggle');
const panel = () => page.locator('#guide-filter-panel');
const bookmark = id => page.locator(`[data-guide-bookmark="${id}"]`);
const savedKey = 'odyssey-osey-saved-guides-v1';

async function assertVisibleFocus(selector, label) {
  const focus = await page.evaluate(selector => {
    const active = document.activeElement;
    const bounds = active.getBoundingClientRect();
    const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
    return { matches: active.matches(selector), active: active.id || active.outerHTML.slice(0, 160), top: bounds.top, bottom: bounds.bottom, header, viewport: innerHeight };
  }, selector);
  assert.ok(focus.matches && focus.top >= focus.header && focus.bottom <= focus.viewport, `${label}: ${JSON.stringify(focus)}`);
}

try {
  await check('mobile filter disclosure starts collapsed and brings results before the long filter controls', async () => {
    for (const width of [320, 390, 768, 900]) {
      await page.setViewportSize({ width, height: 844 });
      await goto();
      assert.equal(await toggle().count(), 1, `${width}px needs one native filter disclosure summary`);
      assert.match(await toggle().getAttribute('aria-label'), /^필터,/);
      assert.equal(await toggle().getAttribute('aria-expanded'), 'false');
      assert.equal(await toggle().getAttribute('aria-controls'), 'guide-filter-panel');
      assert.equal(await panel().isVisible(), false);
      assert.equal(await page.getByRole('button', { name: '저장한 가이드만', exact: true }).isVisible(), false);
      assert.equal(await page.locator('.library-guide').count(), guideCount);
      const bounds = await toggle().boundingBox();
      assert.ok(bounds.height >= 44, `${width}px disclosure target needs at least 44px height`);
      const results = await page.locator('.library-results-area').boundingBox();
      assert.ok(results.y - (bounds.y + bounds.height) < 90, `${width}px results follow the collapsed disclosure`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}px must not overflow`);
    }
  });

  await check('keyboard opening reveals filters and result action collapses them with visible result focus', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goto('/guides?view=grid');
    await toggle().focus();
    await pressKey(page, 'Enter');
    await page.waitForFunction(() => document.querySelector('#guide-filter-toggle')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await toggle().getAttribute('aria-expanded'), 'true');
    assert.ok(await panel().isVisible());
    assert.ok(await page.getByRole('button', { name: '저장한 가이드만', exact: true }).isVisible());
    await panel().getByRole('combobox', { name: '학습 단계', exact: true }).selectOption('start');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('stage') === 'start');
    assert.equal(await toggle().getAttribute('aria-expanded'), 'true', 'choosing a filter keeps controls available');
    const resultCount = await page.locator('.library-guide').count();
    const seeResults = panel().getByRole('button', { name: `결과 ${resultCount}개 보기`, exact: true });
    assert.ok((await seeResults.boundingBox()).height >= 44);
    await seeResults.focus();
    await pressKey(page, 'Enter');
    await page.waitForFunction(() => document.querySelector('#guide-filter-toggle')?.getAttribute('aria-expanded') === 'false');
    assert.equal(await toggle().getAttribute('aria-expanded'), 'false');
    assert.equal(await panel().isVisible(), false);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'guide-results-count');
    const resultBounds = await page.locator('#guide-results-count').boundingBox();
    assert.ok(resultBounds.y >= 0 && resultBounds.y < 844, 'result count is scrolled into view');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
    await toggle().click();
    assert.equal(await panel().getByRole('combobox', { name: '학습 단계', exact: true }).inputValue(), 'start');
  });

  await check('filter count represents stage topic recent and saved without counting search or sorting', async () => {
    await goto('/guides?q=node&sort=title&view=grid');
    assert.match(await toggle().getAttribute('aria-label'), /0개 선택/);
    await goto('/guides?q=node&stage=start&topic=nodes&recent=1&saved=1&sort=title&view=grid');
    assert.match(await toggle().getAttribute('aria-label'), /4개 선택/);
    assert.equal(await panel().isVisible(), false);
    assert.ok(await page.locator('.library-context').isVisible(), 'selected conditions stay visible outside the collapsed controls');
    await toggle().click();
    await panel().locator('.library-reset').click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get('stage') === null);
    assert.match(await toggle().getAttribute('aria-label'), /0개 선택/);
    assert.ok(await page.locator('.library-guide').count() > 0);
    assert.ok(await page.locator('.library-guide').count() < guideCount, 'Filter reset retains the node search');
    assert.equal(await page.locator('#guide-search').inputValue(), 'node');
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    assert.ok(await page.locator('.library-reset').isDisabled());
    assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
  });

  await check('breakpoint changes keep desktop filters visible and recover focus before mobile controls hide', async () => {
    await page.setViewportSize({ width: 900, height: 844 });
    await goto();
    await toggle().focus();
    await page.setViewportSize({ width: 901, height: 844 });
    await page.waitForFunction(() => document.querySelector('#guide-filter-toggle')?.getAttribute('aria-expanded') === 'true');
    assert.equal(await toggle().isVisible(), false);
    assert.ok(await panel().isVisible());
    assert.ok(await page.evaluate(() => document.querySelector('#guide-filter-panel')?.contains(document.activeElement)));
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).display === 'none'), false);
    await page.getByRole('button', { name: '저장한 가이드만', exact: true }).focus();
    await page.setViewportSize({ width: 900, height: 844 });
    await page.waitForFunction(() => document.activeElement?.id === 'guide-filter-toggle');
    assert.equal(await toggle().getAttribute('aria-expanded'), 'false');
    assert.equal(await panel().isVisible(), false);
    await page.setViewportSize({ width: 1440, height: 1080 });
    assert.ok(await panel().isVisible());
    assert.equal(await toggle().isVisible(), false);
    assert.equal(await panel().getByRole('button', { name: /^결과 \d+개 보기$/ }).isVisible(), false);
  });

  await check('saved bookmark removal continues through neighboring rows across locales', async () => {
    const ids = ['project-overview', 'node-basics', 'rewards-and-withdrawals', 'reading-sources'];
    for (const [locale, width, view] of [['', 320, 'list'], ['en', 1440, 'grid'], ['zh-CN', 390, 'grid'], ['ja', 390, 'list'], ['es', 320, 'grid'], ['id', 1440, 'list'], ['vi', 390, 'list']]) {
      await page.setViewportSize({ width, height: 844 });
      const route = `${locale ? `/${locale}` : ''}/guides`;
      await goto(route);
      await page.evaluate(({ savedKey, ids }) => localStorage.setItem(savedKey, JSON.stringify(ids)), { savedKey, ids });
      await goto(`${route}?saved=1&view=${view}&sort=title`);
      const order = await page.locator('.library-guide').evaluateAll(rows => rows.map(row => row.dataset.guideId));
      assert.equal(order.length, 4, locale);
      await bookmark(order[2]).focus();
      await pressKey(page, 'Enter');
      await bookmark(order[2]).waitFor({ state: 'detached' });
      await assertVisibleFocus(`[data-guide-bookmark="${order[3]}"]`, `${locale || 'ko'} ${width}px next saved result`);
      await pressKey(page, 'Enter');
      await bookmark(order[3]).waitFor({ state: 'detached' });
      await assertVisibleFocus(`[data-guide-bookmark="${order[1]}"]`, `${locale || 'ko'} ${width}px previous saved result`);
      assert.deepEqual(await page.locator('.library-guide').evaluateAll(rows => rows.map(row => row.dataset.guideId)), order.slice(0, 2));
      assert.deepEqual([...new URL(page.url()).searchParams].sort(), [['saved', '1'], ['sort', 'title'], ...(view === 'grid' ? [['view', 'grid']] : [])]);
    }
  });

  await check('removing the last saved bookmark focuses the visible recovery on collapsed mobile', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await goto();
    await page.evaluate(key => localStorage.setItem(key, '["node-basics"]'), savedKey);
    await goto('/guides?q=node&saved=1&sort=title&view=grid');
    assert.equal(await panel().isVisible(), false);
    assert.equal(await page.locator('.library-guide').count(), 1);
    await bookmark('node-basics').focus();
    await pressKey(page, 'Enter');
    await bookmark('node-basics').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.library-guide').count(), 0);
    await assertVisibleFocus('[data-recover-filter="saved"]', 'last saved result recovery');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '[]');
    assert.deepEqual([...new URL(page.url()).searchParams].sort(), [['q', 'node'], ['saved', '1'], ['sort', 'title'], ['view', 'grid']]);
    await pressKey(page, 'Enter');
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('saved'));
    assert.deepEqual([...new URL(page.url()).searchParams].sort(), [['q', 'node'], ['sort', 'title'], ['view', 'grid']]);
  });

  await check('ordinary bookmark removal leaves keyboard focus on the same row', async () => {
    await goto();
    await page.evaluate(key => localStorage.setItem(key, '["node-basics"]'), savedKey);
    await goto('/guides?q=node');
    const control = bookmark('node-basics');
    assert.equal(await control.getAttribute('aria-pressed'), 'true');
    await control.focus();
    await pressKey(page, 'Enter');
    assert.equal(await control.getAttribute('aria-pressed'), 'false');
    assert.equal(await control.evaluate(button => button === document.activeElement), true);
  });

  await check('without JavaScript mobile filters remain accessible in the server rendered page', async () => {
    const fallbackContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const fallback = await fallbackContext.newPage();
      await assertDocumentResponse(await navigateDocument(fallback, `${base}/guides`, { waitUntil: 'networkidle' }));
      const summary = fallback.locator('summary#guide-filter-toggle');
      const body = fallback.locator('#guide-filter-panel');
      assert.equal(await summary.isVisible(), true, 'native disclosure is discoverable without JavaScript');
      assert.equal(await summary.evaluate(element => element.closest('details')?.open), false, 'server-rendered mobile disclosure starts closed');
      assert.equal(await body.isVisible(), false);
      assert.equal(await fallback.locator('.library-guide').count(), guideCount, 'closed filters do not hide readable guides');
      await summary.focus();
      await pressKey(fallback, 'Enter');
      assert.equal(await summary.evaluate(element => element.closest('details')?.open), true, 'keyboard opens the native disclosure without JavaScript');
      assert.ok(await body.isVisible());
      assert.ok(await fallback.getByRole('button', { name: '저장한 가이드만', exact: true }).isVisible());
      assert.ok(await fallback.getByRole('group', { name: '학습 단계', exact: true }).isVisible());
      assert.ok(await fallback.locator('#guide-stage').isDisabled(), 'unwired filtering remains unavailable');
      await pressKey(fallback, 'Enter');
      assert.equal(await summary.evaluate(element => element.closest('details')?.open), false);
      await fallback.setViewportSize({ width: 1440, height: 1080 });
      assert.equal(await summary.isVisible(), false, 'desktop presents the full sidebar');
      assert.ok(await body.isVisible(), 'closed mobile disclosure does not hide the no-JS desktop sidebar');
      assert.ok(await fallback.getByRole('group', { name: '학습 단계', exact: true }).isVisible());
    } finally { await fallbackContext.close(); }
  });

  await check('mobile and desktop disclosures stay accessible in light and dark themes', async () => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const theme of ['light', 'dark']) {
        await goto('/guides?stage=start&topic=nodes');
        await page.evaluate(theme => {
          localStorage.setItem('odyssey-concept-theme', theme);
          document.documentElement.dataset.theme = theme;
        }, theme);
        await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}/${theme}`);
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(audit.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), [], `${width}/${theme}`);
        await page.screenshot({ path: path.join(output, `guide-filters-${theme}-${width}.png`), fullPage: true });
        if (width === 390) {
          const durations = await toggle().evaluate(item => getComputedStyle(item).transitionDuration.split(',').map(value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000)));
          assert.ok(durations.every(duration => duration <= 1), 'reduced motion makes the disclosure state immediate');
          await toggle().click();
          const expandedAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          assert.deepEqual(expandedAudit.violations.map(item => ({ id: item.id, targets: item.nodes.map(node => node.target) })), [], `${width}/${theme}/expanded`);
          await page.screenshot({ path: path.join(output, `guide-filters-${theme}-${width}-expanded.png`), fullPage: true });
        }
      }
    }
  });

  await check('filter disclosure has no runtime errors', async () => { assert.deepEqual(errors, []); });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
  if (failures) process.exitCode = 1;
}
