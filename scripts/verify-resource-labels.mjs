import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/about-source-polish/resource-labels');
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(5000);
page.on('pageerror', error => errors.push(error.message));
// A future visit makes the unchanged 30-day predicate select a real subset.
await page.clock.install({ time: new Date('2026-11-15T12:00:00+09:00') });
async function visit(route) { await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' })); }
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
const recent = () => page.getByRole('button', { name: '최근 수정 30일', exact: true });
const ids = () => page.locator('.library-guide').evaluateAll(rows => rows.map(row => row.dataset.guideId));
try {
  await check('renamed control applies date subset, preserves counts, clears and restores through history', async () => {
    await visit('/guides?sort=updated&view=grid');
    await recent().waitFor({ state: 'visible' });
    const all = await ids(); assert.equal(all.length, 19);
    await recent().click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get('recent') === '1');
    const filtered = await ids(); assert.ok(filtered.length > 0 && filtered.length < all.length);
    const dates = await page.locator('.library-guide time').evaluateAll(nodes => nodes.map(node => node.dateTime));
    assert.ok(dates.every(date => date >= '2026-10-16' && date <= '2026-11-15'));
    assert.equal(Number(await page.locator('#guide-results-count strong').innerText()), filtered.length);
    assert.match(await page.locator('.library-context').innerText(), /최근 수정 30일/);
    await page.evaluate(() => { history.pushState(history.state, '', '/guides?sort=updated&view=grid'); dispatchEvent(new PopStateEvent('popstate')); });
    await page.waitForFunction(() => document.querySelector('.library-recent')?.getAttribute('aria-pressed') === 'false');
    assert.deepEqual(await ids(), all);
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('.library-recent')?.getAttribute('aria-pressed') === 'true');
    assert.deepEqual(await ids(), filtered);
    await page.goForward();
    await page.waitForFunction(() => document.querySelector('.library-recent')?.getAttribute('aria-pressed') === 'false');
    await recent().click(); await recent().click();
    assert.deepEqual(await ids(), all);
    assert.equal(new URL(page.url()).searchParams.get('recent'), null);
    assert.equal(new URL(page.url()).searchParams.get('sort'), 'updated');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
  });
  await check('renamed empty recovery clears only recency and restores actual results', async () => {
    // A real older guide becomes recoverable when only the date condition is cleared.
    const catalog = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
    const older = catalog.find(guide => guide.updatedAt === '2026-10-08');
    await visit('/guides?' + new URLSearchParams({ q: older.title, recent: '1', sort: 'title', view: 'grid' }));
    assert.equal(await page.locator('.library-guide').count(), 0);
    const recovery = page.getByRole('button', { name: /^최근 수정 30일 조건 해제/ });
    const count = Number(await recovery.getAttribute('data-recover-count')); assert.ok(count > 0);
    await recovery.click();
    assert.equal(await page.locator('.library-guide').count(), count);
    assert.equal(new URL(page.url()).searchParams.get('recent'), null);
    assert.equal(new URL(page.url()).searchParams.get('q'), older.title);
    assert.equal(new URL(page.url()).searchParams.get('sort'), 'title');
    assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
    assert.equal(await page.locator('#guide-search').evaluate(el => el === document.activeElement), true);
  });
  await check('source navigation keeps destination and keyboard focus', async () => {
    await visit('/support');
    const link = page.getByRole('navigation', { name: '도움말 바로가기' }).getByRole('link', { name: '공식 자료·링크 확인', exact: true });
    assert.equal(await link.getAttribute('href'), '#resources-title');
    await link.focus(); await pressKey(page, 'Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'resources-title');
    assert.equal(new URL(page.url()).hash, '#resources-title');
    assert.equal(await page.locator('#resources-title').innerText(), '자료와 공개 링크');
  });
  await check('long labels reflow at mobile widths and 200 percent text', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const scale of [100, 200]) {
        for (const route of ['/guides?recent=1', '/support']) {
          await visit(route);
          if (scale === 200) await page.addStyleTag({ content: 'html{font-size:200% !important}' });
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${route}/${width}/${scale}`);
          const target = route.startsWith('/guides') ? recent() : page.getByRole('link', { name: '공식 자료·링크 확인', exact: true });
          assert.equal(await target.isVisible(), true);
          const bounds = await target.evaluate(el => ({ width: el.clientWidth, height: el.clientHeight, scrollWidth: el.scrollWidth, scrollHeight: el.scrollHeight, rect: el.getBoundingClientRect().toJSON() }));
          assert.ok(bounds.scrollWidth <= bounds.width + 1 && bounds.scrollHeight <= bounds.height + 1, `label unclipped ${route}/${width}/${scale}`);
          assert.ok(bounds.rect.x >= 0 && bounds.rect.right <= width + 1);
          await page.screenshot({ path: path.join(output, `${route.startsWith('/guides') ? 'guides' : 'support'}-${width}-text${scale}.png`) });
        }
      }
    }
    assert.deepEqual(errors, []);
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2) + '\n');
}
