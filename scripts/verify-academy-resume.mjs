import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/academy-resume');
const visitKey = 'odyssey-osey-academy-resume-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const allIds = ['01', '02', '03', '04', '05', '06', '07', '08'];
const errors = [], results = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(page, route = '/academy') {
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function fixture() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
  context.setDefaultTimeout(10_000);
  await context.addInitScript(({ visitKey, readKey }) => {
    const state = { hold: false, pending: [], observed: [] };
    window.__academyResumeRegression = state;
    window.addEventListener('storage', event => {
      if (event.key !== visitKey && event.key !== readKey && event.key !== null) return;
      state.observed.push({ key: event.key, newValue: event.newValue });
      if (!state.hold) return;
      state.pending.push({ key: event.key, oldValue: event.oldValue, newValue: event.newValue, url: event.url, storageArea: event.storageArea });
      event.stopImmediatePropagation();
    }, { capture: true });
  }, { visitKey, readKey });
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const page = await context.newPage();
  await goto(page);
  return { context, page };
}
async function seed(page, last, read = []) {
  await page.evaluate(({ visitKey, readKey, last, read }) => {
    localStorage.clear();
    if (last !== null) localStorage.setItem(visitKey, last);
    localStorage.setItem(readKey, JSON.stringify(read));
  }, { visitKey, readKey, last, read });
  // These reloads verify persisted state, rather than interrupt background fetches.
  await waitForDocumentRequests(page);
  await page.reload({ waitUntil: 'networkidle' });
}
async function primary(page, label, href) {
  const link = page.locator('.academy-hero').getByRole('link', { name: label, exact: true });
  await link.waitFor({ state: 'visible' });
  assert.equal(await link.getAttribute('href'), href);
}
async function back(page) { await page.locator('.back-link').click(); await page.waitForURL(`${base}/academy`); }
async function settle(page) {
  await page.bringToFront();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function finishTransitions(page) {
  await settle(page);
  await page.evaluate(async () => { await Promise.all(document.getAnimations().map(animation => animation.finished)); });
}
async function count(page, expected) {
  await page.waitForFunction(expected => document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow') === String(expected), expected);
}
async function external(target, source, raw) {
  const previous = await target.evaluate(() => window.__academyResumeRegression.observed.length);
  await source.evaluate(({ visitKey, raw }) => raw === null ? localStorage.clear() : localStorage.setItem(visitKey, raw), { visitKey, raw });
  await target.waitForFunction(previous => window.__academyResumeRegression.observed.length > previous, previous);
  await settle(target);
}

try {
  await check('Persisted unread visit resumes the story with its title and curriculum alternative', async () => {
    const { context, page } = await fixture();
    try {
      await seed(page, '04', ['01', '02']);
      await primary(page, '이어서 읽기 · 04', '/academy/04#lesson-summary');
      assert.ok(await page.locator('.academy-resume-title').getByText('ODS 스테이킹, 어떻게 작동할까요?', { exact: true }).isVisible());
      await primary(page, '순서대로 읽기 · 03', '/academy/03#lesson-summary');
      await count(page, 2);
      await page.locator('#academy-search').fill('일치하지않는학습내용');
      await page.getByRole('button', { name: '사업 구상', exact: true }).click();
      assert.equal(await page.locator('.lesson-list article').count(), 0);
      await primary(page, '이어서 읽기 · 04', '/academy/04#lesson-summary');
      await count(page, 2);
      await waitForDocumentRequests(page);
      await page.reload({ waitUntil: 'networkidle' });
      await primary(page, '이어서 읽기 · 04', '/academy/04#lesson-summary');
    } finally { await context.close(); }
  });

  await check('Lesson route visits persist only the ID and never create manual read marks', async () => {
    const { context, page } = await fixture();
    try {
      await page.locator('.lesson-list [data-lesson-id="06"] > a').click();
      await page.waitForURL(url => url.pathname === '/academy/06' && url.hash === '#lesson-summary');
      await page.waitForFunction(visitKey => localStorage.getItem(visitKey) === '06', visitKey);
      assert.equal(await page.evaluate(readKey => localStorage.getItem(readKey), readKey), null);
      await back(page);
      await primary(page, '이어서 읽기 · 06', '/academy/06#lesson-summary');
      await count(page, 0);
      await waitForDocumentRequests(page);
      await page.reload({ waitUntil: 'networkidle' });
      await primary(page, '이어서 읽기 · 06', '/academy/06#lesson-summary');
      await goto(page, '/academy/03');
      await page.locator('.lesson-pagination a').last().click();
      await page.waitForURL(url => url.pathname === '/academy/04' && url.hash === '#lesson-summary');
      await page.waitForFunction(visitKey => localStorage.getItem(visitKey) === '04', visitKey);
      await page.locator('.lesson-pagination a').first().click();
      await page.waitForURL(url => url.pathname === '/academy/03' && url.hash === '#lesson-summary');
      await page.waitForFunction(visitKey => localStorage.getItem(visitKey) === '03', visitKey);
      const response = await navigateDocument(page, `${base}/academy/09`, { waitUntil: 'networkidle' });
      assert.equal(response.status(), 404);
      assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), '03');
    } finally { await context.close(); }
  });

  await check('Manual reading check chooses next unread and undo restores the visited story', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page, '/academy/03');
      await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await back(page);
      await primary(page, '다음 이야기 읽기 · 01', '/academy/01#lesson-summary');
      await count(page, 1);
      await page.locator('.lesson-list [data-lesson-id="03"] > a').click();
      await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
      await back(page);
      await primary(page, '이어서 읽기 · 03', '/academy/03#lesson-summary');
      await primary(page, '순서대로 읽기 · 01', '/academy/01#lesson-summary');
      await count(page, 0);
    } finally { await context.close(); }
  });

  await check('Legacy records and all-eight-read state remain truthful and unchanged in storage', async () => {
    const { context, page } = await fixture();
    try {
      await seed(page, null, ['01', '02', '02', 'unknown']);
      await primary(page, '다음 이야기 읽기 · 03', '/academy/03#lesson-summary');
      await count(page, 2);
      assert.equal(await page.evaluate(readKey => localStorage.getItem(readKey), readKey), '["01","02","02","unknown"]');
      await seed(page, '08', allIds);
      await page.locator('.academy-resume').getByText('8편 읽음', { exact: true }).waitFor();
      await primary(page, '참여 전 확인 목록 읽기', '/start#participation-checklist');
      await primary(page, '첫 이야기 다시 읽기', '/academy/01#lesson-summary');
      await count(page, 8);
      assert.ok(await page.getByText('학습 체크는 이 기기에만 저장됩니다. 영상 시청 인증과는 별개입니다.', { exact: true }).isVisible());
      assert.ok(await page.locator('.academy-note').getByText('학습 요약 8편 · 영상 5편 공개', { exact: true }).isVisible());
    } finally { await context.close(); }
  });

  await check('Invalid or stale visit IDs are ignored without rewriting existing records', async () => {
    const { context, page } = await fixture();
    try {
      for (const raw of ['00', '09', '1', '01 ', '"03"', '{"id":"03"}', '["03"]', 'undefined', '']) {
        await seed(page, raw);
        await primary(page, '첫 번째 이야기 읽기', '/academy/01#lesson-summary');
        assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), raw);
        await count(page, 0);
      }
    } finally { await context.close(); }
  });

  await check('Blocked visit writes retain the in-memory story through same-tab navigation', async () => {
    const { context, page } = await fixture();
    try {
      await seed(page, '02', ['01']);
      await page.evaluate(visitKey => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === visitKey) throw new DOMException('Visit write blocked', 'QuotaExceededError');
          return setItem.call(this, key, value);
        };
      }, visitKey);
      await page.locator('.lesson-list [data-lesson-id="06"] > a').click();
      await page.waitForURL(url => url.pathname === '/academy/06' && url.hash === '#lesson-summary');
      await back(page);
      await primary(page, '이어서 읽기 · 06', '/academy/06#lesson-summary');
      assert.equal(await page.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), '02');
      await count(page, 1);
      await page.locator('.lesson-list [data-lesson-id="06"] > a').click();
      await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await back(page);
      await primary(page, '다음 이야기 읽기 · 02', '/academy/02#lesson-summary');
      await count(page, 2);
    } finally { await context.close(); }
  });

  await check('Blocked localStorage access preserves in-memory visits without runtime errors', async () => {
    const { context, page } = await fixture();
    try {
      await page.evaluate(() => {
        Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked', 'SecurityError'); } });
      });
      await page.locator('.lesson-list [data-lesson-id="04"] > a').click();
      await page.waitForURL(url => url.pathname === '/academy/04' && url.hash === '#lesson-summary');
      await back(page);
      await primary(page, '이어서 읽기 · 04', '/academy/04#lesson-summary');
      await page.locator('.lesson-list [data-lesson-id="07"] > a').click();
      await page.waitForURL(url => url.pathname === '/academy/07' && url.hash === '#lesson-summary');
      await back(page);
      await primary(page, '이어서 읽기 · 07', '/academy/07#lesson-summary');
      await count(page, 0);
    } finally { await context.close(); }
  });

  await check('Cross-tab changes refresh both histories and clear resets without a new visit', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source, '/academy/03');
      await primary(target, '이어서 읽기 · 03', '/academy/03#lesson-summary');
      await source.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await primary(target, '다음 이야기 읽기 · 01', '/academy/01#lesson-summary');
      await count(target, 1);
      await source.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
      await primary(target, '이어서 읽기 · 03', '/academy/03#lesson-summary');
      await external(target, source, '09');
      await primary(target, '첫 번째 이야기 읽기', '/academy/01#lesson-summary');
      await external(target, source, '05');
      await primary(target, '이어서 읽기 · 05', '/academy/05#lesson-summary');
      await external(target, source, null);
      await primary(target, '첫 번째 이야기 읽기', '/academy/01#lesson-summary');
      await count(target, 0);
      assert.equal(await source.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), null, 'an open lesson must not rerecord after clear');
    } finally { await context.close(); }
  });

  await check('A delayed external visit event cannot overwrite a newer visit in this tab', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source);
      await target.evaluate(() => { window.__academyResumeRegression.hold = true; });
      await external(target, source, '05');
      await target.locator('.lesson-list [data-lesson-id="07"] > a').click();
      await target.waitForURL(url => url.pathname === '/academy/07' && url.hash === '#lesson-summary');
      await target.waitForFunction(visitKey => localStorage.getItem(visitKey) === '07', visitKey);
      await target.evaluate(() => {
        const state = window.__academyResumeRegression;
        state.hold = false;
        for (const event of state.pending.splice(0)) window.dispatchEvent(new StorageEvent('storage', event));
      });
      await back(target);
      await primary(target, '이어서 읽기 · 07', '/academy/07#lesson-summary');
      assert.equal(await target.evaluate(visitKey => localStorage.getItem(visitKey), visitKey), '07');
    } finally { await context.close(); }
  });

  await check('Blocked visit reads preserve the current story through external events', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await seed(target, '04');
      await goto(source);
      await target.evaluate(visitKey => {
        const getItem = Storage.prototype.getItem;
        Storage.prototype.getItem = function (key) {
          if (key === visitKey) throw new DOMException('Visit read blocked', 'SecurityError');
          return getItem.call(this, key);
        };
      }, visitKey);
      await external(target, source, '05');
      await primary(target, '이어서 읽기 · 04', '/academy/04#lesson-summary');
      await external(target, source, null);
      await primary(target, '이어서 읽기 · 04', '/academy/04#lesson-summary');
    } finally { await context.close(); }
  });

  await check('Mobile and desktop resume retain the existing hero design in both themes', async () => {
    const { context, page } = await fixture();
    try {
      await seed(page, '04', ['01', '02']);
      for (const [width, theme] of [[320, 'light'], [390, 'light'], [1440, 'light'], [390, 'dark'], [1440, 'dark']]) {
        await page.setViewportSize({ width, height: width < 768 ? 844 : 1080 });
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        await primary(page, '이어서 읽기 · 04', '/academy/04#lesson-summary');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const heroLinks = await page.locator('.academy-resume a').evaluateAll(elements => elements.map(element => { const { width, height } = element.getBoundingClientRect(); return { width, height }; }));
        assert.ok(heroLinks.every(rect => rect.width >= 44 && rect.height >= 44));
        assert.equal(await page.locator('.academy-brand-visual img').getAttribute('src').then(src => src.includes('osey-academy-guide-seal-v2')), true);
        const main = page.locator('.academy-resume').getByRole('link', { name: '이어서 읽기 · 04', exact: true });
        await main.focus();
        assert.notEqual(await main.evaluate(element => getComputedStyle(element).outlineStyle), 'none');
        await finishTransitions(page);
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        await fs.writeFile(`${output}/academy-${width}-${theme}-accessibility.json`, JSON.stringify(result.violations, null, 2));
        assert.deepEqual(result.violations.map(({ id, impact }) => ({ id, impact })), []);
        await page.locator('.academy-hero').screenshot({ path: `${output}/academy-${width}-${theme}.png` });
      }
      await seed(page, '08', allIds);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator('.academy-hero').screenshot({ path: `${output}/academy-complete-390.png` });
    } finally { await context.close(); }
  });

  await check('Server-rendered first-story link remains usable without JavaScript', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const page = await context.newPage();
      await goto(page);
      await primary(page, '첫 번째 이야기 읽기', '/academy/01#lesson-summary');
      await page.locator('.academy-hero').getByRole('link', { name: '첫 번째 이야기 읽기', exact: true }).click();
      await page.waitForURL(url => url.pathname === '/academy/01' && url.hash === '#lesson-summary');
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, [], 'resume scenarios must not produce runtime or hydration errors');
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, results, errors }, null, 2));
} finally { await browser.close(); }
