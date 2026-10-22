import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/home-recent-learning');
const visitKey = 'odyssey-osey-academy-resume-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const allIds = ['01', '02', '03', '04', '05', '06', '07', '08'];
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, ...options });
  context.setDefaultTimeout(6000);
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  return { context, page: await context.newPage() };
}
async function goto(page, route = '/') {
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function seed(page, last, read = []) {
  await page.evaluate(({ visitKey, readKey, last, read }) => {
    localStorage.clear();
    if (last !== null) localStorage.setItem(visitKey, last);
    if (read.length) localStorage.setItem(readKey, JSON.stringify(read));
  }, { visitKey, readKey, last, read });
  await page.reload({ waitUntil: 'networkidle' });
}
function recent(page) { return page.getByRole('link', { name: /^최근 학습 열기/ }); }
async function expectRecent(page, id) {
  await page.waitForFunction(id => document.querySelector('.home-recent-learning')?.getAttribute('href') === `/academy/${id}#lesson-summary`, id);
  assert.equal(await recent(page).getAttribute('href'), `/academy/${id}#lesson-summary`);
  assert.match(await recent(page).innerText(), new RegExp(`최근 학습 열기 · ${id}`));
  assert.equal(await page.locator('.hero-feature').getAttribute('href'), '/academy/01');
}
async function goHome(page) {
  await page.locator('header a.brand[href="/"]').click();
  await page.waitForURL(url => url.pathname === '/');
}
async function finishTransitions(page) {
  await page.bringToFront();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.evaluate(async () => { await Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => {}))); });
}

try {
  await check('first visitors and read-only legacy records keep the original home without a recent shortcut', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page);
      assert.equal(await recent(page).count(), 0);
      assert.equal(await page.locator('.hero-feature').getAttribute('href'), '/academy/01');
      assert.equal(await page.locator('.hero-feature img').getAttribute('alt'), '한 손을 펼쳐 학습을 안내하는 오세이');
      assert.ok(await page.locator('.hero-actions a[href="/start"]').isVisible());
      assert.ok(await page.locator('#home-search').isVisible());
      assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), null);
      await seed(page, null, ['01', '02']);
      assert.equal(await recent(page).count(), 0);
      assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), null);
    } finally { await context.close(); }
  });

  await check('persisted recent visit opens that exact story even when it is already read', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page); await seed(page, '04', allIds);
      await expectRecent(page, '04');
      assert.match(await recent(page).innerText(), /ODS 스테이킹, 어떻게 작동할까요?/);
      assert.equal(await page.evaluate(readKey => localStorage.getItem(readKey), readKey), JSON.stringify(allIds));
      assert.equal(await recent(page).getAttribute('href'), '/academy/04#lesson-summary', 'recent must not substitute the first unread story');
      await recent(page).click();
      await page.waitForURL(url => url.pathname === '/academy/04' && url.hash === '#lesson-summary');
      assert.equal(await page.locator('h1').innerText(), 'ODS 스테이킹, 어떻게 작동할까요?');
      await goHome(page); await expectRecent(page, '04');
    } finally { await context.close(); }
  });

  await check('invalid stored visit IDs stay hidden and are never rewritten', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page);
      for (const raw of ['00', '09', '1', '01 ', '"04"', '{"id":"04"}', '/academy/04', 'https://example.com', '<script>', '']) {
        await seed(page, raw);
        assert.equal(await recent(page).count(), 0, raw);
        assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), raw);
      }
    } finally { await context.close(); }
  });

  await check('cross-tab visits and clearing update the shortcut without reloading home', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page);
      const source = await context.newPage();
      await goto(source, '/academy/06');
      await expectRecent(page, '06');
      await goto(source, '/academy/02');
      await expectRecent(page, '02');
      await source.evaluate(() => localStorage.clear());
      await page.waitForFunction(() => !document.querySelector('.home-recent-learning'));
      assert.equal(await recent(page).count(), 0);
    } finally { await context.close(); }
  });

  await check('denied storage retains a visited story in this tab without inventing a first-visit shortcut', async () => {
    const { context, page } = await fixture();
    try {
      await context.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked', 'SecurityError'); } });
      });
      await goto(page);
      assert.equal(await recent(page).count(), 0);
      await page.locator('.hero-feature').click();
      await page.waitForURL(url => url.pathname === '/academy/01');
      await page.locator('.lesson-pagination a').last().click();
      await page.waitForURL(url => url.pathname === '/academy/02' && url.hash === '#lesson-summary');
      await goHome(page); await expectRecent(page, '02');
    } finally { await context.close(); }
    const blockedWrite = await fixture();
    try {
      await goto(blockedWrite.page); await seed(blockedWrite.page, '04');
      await expectRecent(blockedWrite.page, '04');
      await blockedWrite.page.evaluate(visitKey => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === visitKey) throw new DOMException('Write blocked', 'QuotaExceededError');
          return set.call(this, key, value);
        };
      }, visitKey);
      await blockedWrite.page.locator('.hero-feature').click();
      await blockedWrite.page.waitForURL(url => url.pathname === '/academy/01');
      await goHome(blockedWrite.page); await expectRecent(blockedWrite.page, '01');
      assert.equal(await blockedWrite.page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), '04');
    } finally { await blockedWrite.context.close(); }
  });

  await check('mobile and desktop preserve hero controls and portrait with accessible compact recent links', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page); await seed(page, '04'); await expectRecent(page, '04');
      for (const theme of ['light', 'dark']) {
        for (const width of [320, 390, 1440]) {
          await page.setViewportSize({ width, height: 1080 });
          await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
          await finishTransitions(page);
          const layout = await page.evaluate(() => {
            const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
            return { viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth, start: rect('.hero-actions'), search: rect('.home-search'), journey: rect('nav[aria-label="처음 이용하는 순서"]'), recent: rect('.home-recent-learning'), portraitCount: document.querySelectorAll('img[alt="한 손을 펼쳐 학습을 안내하는 오세이"]').length };
          });
          assert.ok(layout.scrollWidth <= layout.viewport + 1, JSON.stringify(layout));
          assert.ok(layout.start.bottom <= layout.search.top + 1, 'start controls precede search');
          assert.ok(layout.search.bottom <= layout.journey.top + 1, 'journey follows search');
          assert.ok(layout.journey.bottom <= layout.recent.top + 1, 'recent follows existing controls');
          assert.ok(layout.recent.height >= 44 && layout.recent.width >= 44, `44px target ${theme}/${width}`);
          assert.ok(layout.recent.height <= 74, `compact link ${theme}/${width}`);
          assert.equal(layout.portraitCount, 1);
          const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          if (audit.violations.length) await fs.writeFile(`${output}/axe-violations-${theme}-${width}.json`, JSON.stringify(audit.violations, null, 2));
          assert.deepEqual(audit.violations.map(item => item.id), []);
          await page.screenshot({ path: `${output}/home-recent-${theme}-${width}.png` });
        }
      }
      await recent(page).focus();
      assert.equal(await recent(page).evaluate(link => link === document.activeElement), true);
      await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname === '/academy/04' && url.hash === '#lesson-summary');
    } finally { await context.close(); }
  });

  await check('without JavaScript home retains its original controls and no unverified recent shortcut', async () => {
    const origin = new URL(base).origin;
    const { context, page } = await fixture({ javaScriptEnabled: false, storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: visitKey, value: '04' }] }] } });
    try {
      await goto(page);
      assert.equal(await recent(page).count(), 0);
      assert.equal(await page.locator('.hero-feature').getAttribute('href'), '/academy/01');
      assert.ok(await page.locator('#home-search').isVisible());
      await page.locator('.hero-actions a[href="/start"]').click();
      await page.waitForURL(url => url.pathname === '/start');
    } finally { await context.close(); }
  });
  await check('runtime errors remain absent across recent-learning flows', async () => { assert.deepEqual(errors, []); });
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
}
