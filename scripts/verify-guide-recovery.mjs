import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const guideCount = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')).length;
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/guide-recovery');
const browser = await launchBrowser();
const results = [], errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(5000);
await fs.mkdir(output, { recursive: true });
async function goto(route) { await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' })); }
async function settled() { await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {})))); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
try {
  await check('empty results offer actual single-filter recovery and preserve the other URL conditions', async () => {
    await goto('/guides?q=node&stage=understand&topic=nodes&view=grid&sort=title');
    // These two criteria have no intersection in the approved guide catalog.
    assert.equal(await page.locator('.library-guide').count(), 0);
    assert.ok(await page.locator('[data-recover-filter]').count() > 0, 'empty results need actual filter recovery controls');
    const suggestions = await page.locator('[data-recover-filter]').evaluateAll(items => items.map(item => ({ filter: item.dataset.recoverFilter, count: Number(item.dataset.recoverCount) })));
    assert.ok(suggestions.length <= 2);
    const first = suggestions[0];
    await page.locator(`[data-recover-filter="${first.filter}"]`).click();
    assert.equal(await page.locator('.library-guide').count(), first.count);
    assert.equal(new URL(page.url()).searchParams.get('q'), 'node');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
    assert.equal(new URL(page.url()).searchParams.get('sort'), 'title');
    assert.equal(new URL(page.url()).searchParams.get(first.filter), null);
    assert.equal(await page.locator('#guide-search').evaluate(item => item === document.activeElement), true);
    assert.equal(await page.locator('.library-recovery').count(), 0);
  });
  await check('unmatched query does not invent recovery counts and reset restores the approved catalog', async () => {
    await goto('/guides?q=no-match-zzzz&stage=start&topic=nodes&recent=1');
    assert.equal(await page.locator('[data-recover-filter]').count(), 0);
    await page.getByRole('button', { name: '전체 자료 보기', exact: true }).click();
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    assert.equal(new URL(page.url()).search, '');
  });
  await check('saved filter can recover an empty local collection without losing a typed query', async () => {
    await page.evaluate(() => localStorage.removeItem('odyssey-osey-saved-guides-v1'));
    await goto('/guides?saved=1&q=node&view=grid');
    assert.equal(await page.locator('.library-guide').count(), 0);
    const recovery = page.locator('[data-recover-filter="saved"]');
    const count = Number(await recovery.getAttribute('data-recover-count'));
    assert.ok(count > 0);
    await recovery.click();
    assert.equal(await page.locator('.library-guide').count(), count);
    assert.equal(new URL(page.url()).searchParams.get('q'), 'node');
    assert.equal(new URL(page.url()).searchParams.get('saved'), null);
  });
  await check('saved library supports navigation, filtering and safe keyboard focus when last item is removed', async () => {
    await goto('/guides/node-basics');
    await page.locator('[data-guide-bookmark="node-basics"]').click();
    await goto('/guides?saved=1&view=grid');
    assert.equal(await page.locator('.library-guide').count(), 1);
    const toggle = page.getByRole('button', { name: '저장한 가이드만', exact: true });
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
    const bookmark = page.locator('[data-guide-bookmark="node-basics"]');
    await bookmark.focus(); await pressKey(page, 'Enter');
    assert.equal(await page.locator('.library-guide').count(), 0);
    const recovery = page.locator('[data-recover-filter="saved"]');
    assert.equal(await recovery.evaluate(item => item === document.activeElement), true);
    assert.ok(await page.getByText('아직 저장한 자료가 없어요.', { exact: true }).isVisible());
    assert.equal(new URL(page.url()).searchParams.get('saved'), '1');
    await pressKey(page, 'Enter');
    assert.equal(await page.locator('.library-guide').count(), guideCount);
  });
  await check('URL saved state is validated and browser history restores filters', async () => {
    await goto('/guides?saved=false&stage=unknown&topic=unknown');
    assert.equal(await page.locator('.library-guide').count(), guideCount);
    assert.equal(await page.getByRole('button', { name: '저장한 가이드만', exact: true }).getAttribute('aria-pressed'), 'false');
    await page.evaluate(() => { history.pushState(history.state, '', '/guides?saved=1&q=node'); dispatchEvent(new PopStateEvent('popstate')); });
    await page.waitForFunction(() => document.querySelector('.library-saved')?.getAttribute('aria-pressed') === 'true');
    assert.equal(await page.locator('.library-guide').count(), 0);
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('.library-saved')?.getAttribute('aria-pressed') === 'false');
    assert.equal(await page.locator('.library-guide').count(), guideCount);
  });
  await check('mobile and dark layouts stay accessible with meaningful recovery and bookmarked rows', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      for (const theme of ['light', 'dark']) {
        await goto('/guides?q=node&stage=understand&topic=nodes');
        await page.evaluate(theme => { localStorage.setItem('odyssey-concept-theme', theme); document.documentElement.dataset.theme = theme; }, theme);
        await settled();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}/${theme}`);
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        assert.deepEqual(audit.violations.map(item => ({ id: item.id, targets: item.nodes.map(n => n.target) })), [], `${width}/${theme}`);
        await page.bringToFront();
        if ((width === 390 || width === 1440) && theme === 'light') await page.screenshot({ path: path.join(output, `guide-recovery-${width}.png`), fullPage: true });
      }
      await goto('/guides?view=grid');
      assert.equal(await page.locator('[data-guide-bookmark]').count(), guideCount);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
  });
  await check('reduced motion suppresses recovery and result entrance animations', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await goto('/guides?q=node&stage=understand&topic=nodes');
    assert.equal(await page.locator('.library-recovery').evaluate(item => getComputedStyle(item).animationName), 'none');
    await page.locator('[data-recover-filter]').first().click();
    assert.equal(await page.locator('.library-results').evaluate(item => getComputedStyle(item).animationName), 'none');
    assert.deepEqual(errors, []);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
}
