import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { learningPathLabels } from '../src/i18n/learning-path-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture } from './theme-qa-safety.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7599').replace(/\/$/u, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = process.env.TEST_REPORT_DIR || `test-results/jakub-first-three-2026-11-08/mobile-next/${engine}`;
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id,vi').split(',');
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const readKey = 'odyssey-osey-reading-progress-v1';
const results = [], measurements = [], errors = [], privacy = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try {
    await run();
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    process.exitCode = 1;
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.stack}`);
  }
}

async function fixture(width, theme = 'light', motion = 'reduce', blockedStorage = false) {
  const context = await browser.newContext({
    viewport: { width, height: width === 320 ? 740 : width === 390 ? 844 : 900 },
    colorScheme: theme, reducedMotion: motion, serviceWorkers: 'block', acceptDownloads: false,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
  });
  await context.addInitScript(({ theme, blockedStorage, origin }) => {
    // Playwright also injects into blocked media frames and their opaque
    // documents. Only the top-level preview owns the state exercised here.
    if (window !== window.top || location.origin !== origin) return;
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    localStorage.setItem('odyssey-concept-theme', theme);
    if (blockedStorage) Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('QA blocked storage', 'SecurityError'); } });
  }, { theme, blockedStorage, origin });
  const requests = [], blocked = [], consoleMessages = [], requestFailures = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /^\/api(?:\/|$)|\/cdn-cgi\/rum/u.test(url.pathname)) {
      blocked.push({ url: url.href, method: request.method() });
      return route.abort('blockedbyclient');
    }
    const headers = await request.allHeaders();
    requests.push({ url: url.href, dnt: headers.dnt, gpc: headers['sec-gpc'] });
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', message => consoleMessages.push({ type: message.type(), text: message.text() }));
  page.on('requestfailed', request => requestFailures.push({ url: request.url(), message: request.failure()?.errorText }));
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message, stack: error.stack }));
  page.on('response', response => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return {
    context, page,
    async close() {
      try {
        await waitForDocumentRequests(page);
        privacy.push({ width, theme, motion, blockedStorage, outgoingRequests: requests.length, blocked, consoleMessages, requestFailures });
        assert.ok(requests.length > 0);
        assert.deepEqual(requests.filter(request => request.dnt !== '1' || request.gpc !== '1'), []);
      } finally { await context.close(); }
    },
  };
}

async function go(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
  await page.evaluate(() => document.fonts.ready);
}

async function fits(page, action) {
  const box = await action.boundingBox();
  const geometry = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, contentWidth: document.documentElement.scrollWidth }));
  assert.ok(geometry.contentWidth <= geometry.width + 1, 'The page fits its viewport');
  assert.ok(box.height >= 43.9 && box.x >= -1 && box.x + box.width <= geometry.width + 1, 'The next action has a 44px target within the page');
  assert.ok(box.y >= 0 && box.y + box.height <= geometry.height + 1, 'The next action is visible immediately after the centered read check');
  return box;
}

async function mark(page, locale, width, id, theme, motion) {
  // A client-side URL can commit before the new lesson finishes rendering.
  // Measure this lesson's hydrated view, then its completed native scroll.
  await page.locator(`[data-self-check="${id}"][data-enhanced="true"]`).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await waitForDocumentRequests(page);
  const toggle = page.locator('.reading-progress > button');
  await toggle.waitFor();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('[data-learning-path-completion]').count(), 0);
  await toggle.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForFunction(() => {
    const rectangle = document.querySelector('.reading-progress > button')?.getBoundingClientRect();
    return rectangle && rectangle.top >= 0 && rectangle.bottom <= innerHeight;
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const before = await page.evaluate(() => ({ url: location.href, scroll: scrollY }));
  const toggleBox = await toggle.boundingBox();
  await toggle.click();
  const action = page.locator('.reading-progress [data-learning-path-completion]');
  await action.waitFor();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  const after = await page.evaluate(() => ({ url: location.href, scroll: scrollY }));
  assert.equal(after.url, before.url, 'A manual read check does not navigate');
  assert.ok(Math.abs(after.scroll - before.scroll) < 1, `A manual read check does not force scrolling: ${JSON.stringify({ id, width, before, after, toggleBox })}`);
  const actionBox = await fits(page, action);
  assert.ok(actionBox.y - (toggleBox.y + toggleBox.height) <= 80, 'The next action stays beside the read completion');
  if (motion === 'reduce') assert.equal(await action.evaluate(element => getComputedStyle(element.closest('.lesson-next-step')).animationName), 'none');
  assert.equal(await action.evaluate(element => getComputedStyle(element).position), 'static');
  await toggle.focus();
  await pressKey(page, 'Tab');
  assert.equal(await action.evaluate(element => document.activeElement === element), true, 'Next Tab reaches the immediate next action');
  assert.ok(await action.evaluate(element => parseFloat(getComputedStyle(element).outlineWidth) > 0), 'The action has a visible keyboard focus indicator');
  measurements.push({ locale, width, id, theme, motion, before, after, toggleBox, actionBox, label: await action.innerText() });
  if ((locale === 'ko' && [390, 1440].includes(width)) || (['es', 'vi'].includes(locale) && width === 320)) {
    await page.screenshot({ path: `${output}/${locale}-${width}-${theme}-${motion}-${id}.png` });
  }
  return action;
}

try {
  const matrix = locales.flatMap(locale => widths.map(width => ({ locale, width, theme: 'light', motion: 'reduce' })));
  if (!process.env.TEST_LOCALES && !process.env.TEST_WIDTHS) matrix.push(
    { locale: 'ko', width: 320, theme: 'dark', motion: 'reduce' },
    { locale: 'en', width: 1440, theme: 'dark', motion: 'reduce' },
    { locale: 'ko', width: 390, theme: 'light', motion: 'no-preference' },
  );
  for (const { locale, width, theme, motion } of matrix) await check(`${locale}@${width}-${theme}-${motion}: contextual manual completion`, async () => {
    const fixtureState = await fixture(width, theme, motion), { page } = fixtureState;
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    try {
      await go(page, `${prefix}/academy/01?learning=overview#lesson-summary`);
      for (const [index, id] of ['01', '02', '05'].entries()) {
        const action = await mark(page, locale, width, id, theme, motion);
        assert.equal(await action.getAttribute('data-learning-path-completion'), 'overview');
        const href = prefix + (id === '01' ? '/academy/02?learning=overview#lesson-summary' : id === '02' ? '/academy/05?learning=overview#lesson-summary' : '/start#participation-checklist');
        assert.equal(await action.getAttribute('href'), href);
        assert.deepEqual(JSON.parse(await page.evaluate(key => localStorage.getItem(key), readKey)), ['01', '02', '05'].slice(0, index + 1));
        assert.equal(await page.locator('[data-learning-path="overview"]').count(), 1, 'The full footer remains present');
        if (id === '05') {
          assert.equal(await action.innerText(), learningPathLabels[locale].overview.finish);
          assert.equal(await page.locator('[data-learning-path-previous]').getAttribute('href'), `${prefix}/academy/02?learning=overview#lesson-summary`);
          assert.equal(await page.locator('[data-learning-path-more]').getAttribute('href'), `${prefix}/academy#curriculum-title`);
          assert.equal(await page.locator('[data-learning-path-finish]').getAttribute('href'), `${prefix}/start#participation-checklist`);
        } else assert.ok((await page.locator('.lesson-next-step').innerText()).includes(learningPathLabels[locale].overview.next));
        await action.click();
        await page.waitForURL(base + href);
        if (id === '05') assert.ok(await page.locator('#participation-checklist').isVisible());
      }
      await go(page, `${prefix}/academy/05?learning=nodes#lesson-summary`);
      const nodes = page.locator('.reading-progress [data-learning-path-completion="nodes"]');
      await nodes.waitFor();
      assert.equal(await nodes.getAttribute('href'), `${prefix}/guides/node-basics?learning=nodes`);
      await nodes.click();
      await page.waitForURL(base + `${prefix}/guides/node-basics?learning=nodes`);
      assert.equal(await page.locator('[data-learning-path-next]').getAttribute('href'), `${prefix}/guides/node-conditions?learning=nodes`);
      await go(page, `${prefix}/academy/01?learning=overview#lesson-summary`);
      await page.locator('.reading-progress > button').click();
      assert.equal(await page.locator('[data-learning-path-completion]').count(), 0, 'Unmarking removes the contextual action');
      assert.deepEqual(JSON.parse(await page.evaluate(key => localStorage.getItem(key), readKey)), ['02', '05']);
    } catch (error) {
      console.error(`CASE BODY FAILURE ${locale}@${width}-${theme}-${motion}: ${error.stack}`);
      throw error;
    } finally { await fixtureState.close(); }
  });
  await check('ko@390: blocked storage keeps the manual action and truthful temporary-state note', async () => {
    const fixtureState = await fixture(390, 'light', 'reduce', true), { page } = fixtureState;
    try {
      await go(page, '/academy/01?learning=overview#lesson-summary');
      const action = await mark(page, 'ko', 390, '01', 'light', 'reduce');
      assert.equal(await action.getAttribute('href'), '/academy/02?learning=overview#lesson-summary');
      assert.ok((await page.locator('.reading-progress').innerText()).includes('저장 공간을 사용할 수 없어 현재 화면에서만 체크가 유지됩니다.'));
      await page.locator('.reading-progress > button').click();
      assert.equal(await page.locator('[data-learning-path-completion]').count(), 0);
    } finally { await fixtureState.close(); }
  });
  assert.ok(results.length > 0, 'At least one test case must run');
  assert.deepEqual(errors, [], 'No runtime or first-party HTTP errors');
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine, results, measurements, errors, privacy, limits: ['Native browser viewport emulation; not a real-device or human-comprehension study.', 'Only loopback GET/HEAD requests allowed; media, telemetry, service workers and external requests blocked.'] }, null, 2));
}
