import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/system-theme');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const key = 'odyssey-concept-theme';
assertLocalThemeFixture(base);
const browser = await launchBrowser();
const results = [], runtimeErrors = [];
await fs.mkdir(output, { recursive: true });

async function fixture(locale, width, options = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: options.scheme || 'dark', reducedMotion: 'reduce' });
  context.setDefaultTimeout(5000);
  await protectThemeFixture(context);
  await context.addInitScript(({ key, saved, blockRead, blockWrite }) => {
    if (!sessionStorage.getItem('system-theme-fixture-seeded')) {
      localStorage.removeItem(key);
      localStorage.removeItem('odyssey-osey-language-v1');
      if (saved !== undefined) localStorage.setItem(key, saved);
      sessionStorage.setItem('system-theme-fixture-seeded', '1');
    }
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    if (blockRead) Storage.prototype.getItem = function (name) {
      if (name === key) throw new DOMException('Storage blocked', 'SecurityError');
      return get.call(this, name);
    };
    if (blockWrite) Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Storage full', 'QuotaExceededError');
      return set.call(this, name, value);
    };
    window.__themeAtFirstPaint = null;
    if (PerformanceObserver.supportedEntryTypes?.includes('paint')) new PerformanceObserver(list => {
      if (list.getEntries().some(entry => entry.name === 'first-contentful-paint')) window.__themeAtFirstPaint = document.documentElement.dataset.theme;
    }).observe({ type: 'paint', buffered: true });
  }, { key, saved: options.saved, blockRead: options.blockRead, blockWrite: options.blockWrite });
  // Inline head scripts still execute, while application hydration cannot run.
  if (options.beforeHydration) await context.route('**/_next/**/*.js*', route => route.abort());
  const page = await context.newPage();
  page.on('pageerror', error => runtimeErrors.push({ locale, width, options, message: error.message }));
  const route = locale === 'ko' ? '/' : `/${locale}`;
  try {
    await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
  } catch (error) {
    await context.close();
    throw error;
  }
  return { context, page };
}

async function assertTheme(page, expected, labels, controls = true, expectedMode = 'system') {
  await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, expected);
  const observed = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    scheme: getComputedStyle(document.documentElement).colorScheme,
    overflow: document.documentElement.scrollWidth - innerWidth,
    logo: [...document.querySelectorAll('.site-header .brand img')].filter(image => getComputedStyle(image).display !== 'none').map(image => {
      const url = new URL(image.currentSrc || image.src);
      return url.pathname === '/_next/image' ? new URL(url.searchParams.get('url'), location.origin).pathname : url.pathname;
    }),
  }));
  assert.equal(observed.theme, expected);
  assert.equal(observed.scheme, expected);
  assert.ok(observed.overflow <= 1, `Unexpected horizontal overflow: ${observed.overflow}px`);
  assert.deepEqual(observed.logo, [expected === 'dark' ? '/brand/odyssey-white.png' : '/brand/odyssey.png']);
  if (!controls) return;
  const header = page.locator('button[data-theme-toggle="header"]');
  await page.waitForFunction(mode => document.querySelector('button[data-theme-toggle="header"]')?.dataset.themeMode === mode, expectedMode);
  assert.ok((await header.getAttribute('aria-label')).includes(labels.name));
  assert.equal(await header.getAttribute('data-theme-mode'), expectedMode);
  if (await header.isVisible()) {
    await header.click();
    const choices = page.locator('[data-theme-picker="header"] [role="menuitemradio"]');
    assert.deepEqual(await choices.evaluateAll(options => options.map(option => [option.dataset.themeValue, option.textContent.trim()])), [['system', labels.system], ['light', labels.light], ['dark', labels.dark]]);
    assert.equal(await choices.locator('..').locator('[aria-checked="true"]').getAttribute('data-theme-value'), expectedMode);
    await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio');
    await pressKey(page, 'Escape');
    return;
  }
  if (!(await page.locator('#mobile-navigation').isVisible())) await page.locator('#menu-toggle').click();
  const menu = page.locator('fieldset[data-theme-toggle="menu"]');
  assert.equal(await menu.isVisible(), true);
  assert.equal(await menu.getAttribute('data-theme-mode'), expectedMode);
  assert.deepEqual(await menu.locator('input[type="radio"]').evaluateAll(options => options.map(option => option.dataset.themeValue)), ['system','light','dark']);
  assert.equal(await menu.locator('input:checked').getAttribute('data-theme-value'), expectedMode);
}

async function check(name, run) {
  try {
    await run();
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', error: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

try {
  for (const locale of locales) {
    const dictionary = locale === 'ko' ? {} : JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const labels = Object.fromEntries([['name', '화면 모드'], ['system', '기기 설정'], ['light', '라이트'], ['dark', '다크']].map(([name, key]) => [name, dictionary[key] || key]));
    for (const width of widths) await check(`${locale} ${width}px: system changes, manual choice and reload`, async () => {
      const { context, page } = await fixture(locale, width);
      try {
        await assertTheme(page, 'dark', labels);
        assert.equal(await page.evaluate(key => localStorage.getItem(key), key), null, 'Automatic mode must not save a manual override');
        await page.emulateMedia({ colorScheme: 'light' });
        await assertTheme(page, 'light', labels);
        await page.emulateMedia({ colorScheme: 'dark' });
        await assertTheme(page, 'dark', labels);
        await selectTheme(page, 'light');
        await assertTheme(page, 'light', labels, true, 'light');
        assert.equal(await page.evaluate(key => localStorage.getItem(key), key), 'light');
        await page.emulateMedia({ colorScheme: 'light' });
        await assertTheme(page, 'light', labels, true, 'light');
        await page.emulateMedia({ colorScheme: 'dark' });
        await assertTheme(page, 'light', labels, true, 'light');
        await waitForDocumentRequests(page);
        await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), 'manual light reload');
        await assertTheme(page, 'light', labels, true, 'light');
        await selectTheme(page, 'system');
        await assertTheme(page, 'dark', labels, true, 'system');
        assert.equal(await page.evaluate(key => localStorage.getItem(key), key), 'system');
        await page.emulateMedia({ colorScheme: 'light' });
        await assertTheme(page, 'light', labels, true, 'system');
        await waitForDocumentRequests(page);
        await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), 'explicit system reload');
        await assertTheme(page, 'light', labels, true, 'system');
      } finally { await context.close(); }
    });

    for (const scenario of [
      { name: 'saved dark overrides light OS', scheme: 'light', saved: 'dark', initial: 'dark', changed: 'dark' },
      { name: 'invalid saved preference follows OS', saved: 'Dark', initial: 'dark', changed: 'light' },
      { name: 'blocked reads and writes still honor the page manual choice', blockRead: true, blockWrite: true, initial: 'dark', changed: 'light' },
      { name: 'failed writes retain manual choice when reads remain available', blockWrite: true, initial: 'dark', changed: 'light' },
    ]) await check(`${locale} 390px: ${scenario.name}`, async () => {
      const { context, page } = await fixture(locale, 390, scenario);
      try {
        await assertTheme(page, scenario.initial, labels, true, scenario.saved === 'dark' ? 'dark' : 'system');
        await page.emulateMedia({ colorScheme: 'light' });
        await assertTheme(page, scenario.changed, labels, true, scenario.saved === 'dark' ? 'dark' : 'system');
        if (scenario.blockWrite) {
          await page.emulateMedia({ colorScheme: 'dark' });
          await assertTheme(page, 'dark', labels);
          await selectTheme(page, 'light');
          await assertTheme(page, 'light', labels, true, 'light');
          await page.emulateMedia({ colorScheme: 'light' });
          await page.emulateMedia({ colorScheme: 'dark' });
          await assertTheme(page, 'light', labels, true, 'light');
        }
      } finally { await context.close(); }
    });

    for (const scenario of [
      { name: 'system dark before hydration', expected: 'dark' },
      { name: 'saved light before hydration', saved: 'light', expected: 'light' },
      { name: 'blocked storage before hydration', blockRead: true, expected: 'dark' },
    ]) await check(`${locale} 390px: ${scenario.name}`, async () => {
      const { context, page } = await fixture(locale, 390, { ...scenario, beforeHydration: true });
      try {
        await assertTheme(page, scenario.expected, labels, false);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const painted = await page.evaluate(() => window.__themeAtFirstPaint);
        if (painted !== null) assert.equal(painted, scenario.expected, 'The first contentful paint must use the resolved preference');
        if (scenario.name === 'system dark before hydration') await page.screenshot({ path: path.join(output, `${locale}-prepaint-dark.png`) });
      } finally { await context.close(); }
    });
  }
  await check('No runtime or hydration errors in system-theme scenarios', async () => assert.deepEqual(runtimeErrors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'system-theme-results.json'), JSON.stringify({ results, runtimeErrors, limitation: 'JavaScript-disabled documents retain the existing light fallback; the inline bootstrap handles normal loads and delayed hydration.' }, null, 2));
}
if (results.some(result => result.status !== 'PASS')) process.exitCode = 1;
