import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || process.env.TEST_SCREENSHOT_DIR || 'test-results/language-access/summary-entry');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const labels = {
  ko: '학습 요약 바로 읽기',
  en: 'Read the translated summary',
  'zh-CN': '阅读翻译后的学习摘要',
  ja: '翻訳された学習要約を読む',
  es: 'Leer el resumen traducido',
  id: 'Baca ringkasan terjemahan',
};
const stateKeys = ['odyssey-osey-reading-progress-v1', 'odyssey-osey-saved-guides-v1', 'odyssey-osey-academy-resume-v1'];
const browser = await launchBrowser();
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

async function fixture(width, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', ...options,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: stateKeys[0], value: '["02"]' },
      { name: stateKeys[1], value: '["node-basics"]' },
      { name: stateKeys[2], value: '04' },
    ] }] },
  });
  context.setDefaultTimeout(5000);
  // Only isolate the existing third-party video transport. Documents, scripts,
  // fonts, images and the shared 5s request-settling deadline stay real.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page };
}

async function go(page, locale, id = '01') {
  const route = `${locale === 'ko' ? '' : '/' + locale}/academy/${id}`;
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await waitForDocumentRequests(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function storedState(page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), stateKeys);
}

async function verifyJump(page, locale, width, { keyboard = true, screenshot = true } = {}) {
  const link = page.getByRole('link', { name: labels[locale], exact: true });
  assert.equal(await link.count(), 1, 'Published video exposes one native summary shortcut');
  assert.equal(await link.getAttribute('href'), '#lesson-summary');
  const summary = page.locator('article#lesson-summary');
  assert.equal(await summary.getAttribute('tabindex'), '-1', 'The summary is a native hash-focus destination');
  const iframe = page.locator('.youtube-player iframe');
  assert.equal(await iframe.count(), 1, 'The published video is embedded without another consent or launch action');
  assert.equal(await iframe.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I');
  assert.equal(await page.locator('a[href="https://www.youtube.com/watch?v=lgdE_U85d4I"]').count(), 1, 'The external player action remains available');
  assert.equal(await page.locator('[data-media-kind="video"][data-media-language="ko"]').count(), 1, 'Verified video language is visible in every edition');
  const before = await page.evaluate(label => {
    const link = [...document.querySelectorAll('a')].find(element => element.textContent.trim() === label);
    const frame = document.querySelector('.youtube-player iframe');
    const a = link.getBoundingClientRect(), b = frame.getBoundingClientRect();
    return { link: a.toJSON(), frame: b.toJSON(), viewport: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
  }, labels[locale]);
  measurements.push({ locale, width, stage: 'entry', ...before });
  assert.ok(before.link.height >= 44, 'Summary shortcut has a comfortable touch target');
  assert.ok(before.link.bottom <= before.frame.top, 'The shortcut is visible before the tall portrait player');
  assert.ok(before.link.top >= 0 && before.link.bottom <= before.viewport, 'The shortcut appears in the initial viewport');
  assert.ok(before.link.x >= 0 && before.link.right <= width && !before.overflow, 'Summary link fits the edition without clipping');
  assert.ok(Math.abs(before.frame.height / before.frame.width - 16 / 9) < 0.02, 'The original portrait aspect ratio is retained');
  const state = await storedState(page);
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false');
  if (screenshot) await page.screenshot({ path: path.join(output, `${locale}-${width}-entry.png`) });
  if (keyboard) {
    await pressKey(page, 'Tab');
    await link.focus();
    await pressKey(page, 'Enter');
  } else await link.click();
  await page.waitForURL(url => url.hash === '#lesson-summary');
  await page.waitForFunction(() => document.activeElement?.id === 'lesson-summary');
  await page.waitForFunction(() => {
    const target = document.querySelector('#lesson-summary').getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    return target.top >= header.bottom + 8 && target.top < header.bottom + 200;
  });
  const target = await summary.evaluate(element => {
    const style = getComputedStyle(element);
    return { top: element.getBoundingClientRect().top, outlineWidth: parseFloat(style.outlineWidth), outlineStyle: style.outlineStyle, focusVisible: element.matches(':focus-visible') };
  });
  measurements.push({ locale, width, stage: 'summary', ...target });
  if (keyboard) {
    assert.equal(target.focusVisible, true, 'Keyboard navigation retains a visible focus destination');
    assert.ok(target.outlineWidth >= 2 && target.outlineStyle !== 'none', 'The summary has a comfortable keyboard focus outline');
  }
  assert.deepEqual(await storedState(page), state, 'Jumping never changes reading, bookmarks or the lesson visit state');
  assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'false', 'Jumping does not mark the lesson read');
  if (screenshot) await page.screenshot({ path: path.join(output, `${locale}-${width}-summary.png`) });
}

try {
  for (const locale of locales) {
    for (const width of [390, 1440]) await check(`${locale} ${width}: native summary entry precedes the player and preserves learning state`, async () => {
      const { context, page } = await fixture(width);
      try { await go(page, locale); await verifyJump(page, locale, width); }
      finally { await waitForDocumentRequests(page); await context.close(); }
    });
    await check(`${locale} 390: summary entry works without JavaScript`, async () => {
      const { context, page } = await fixture(390, { javaScriptEnabled: false });
      try { await go(page, locale); await verifyJump(page, locale, 390, { screenshot: false }); }
      finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  await check('en 1440: normal motion and dark theme retain native summary navigation', async () => {
    const { context, page } = await fixture(1440, { reducedMotion: 'no-preference', colorScheme: 'dark' });
    try {
      await go(page, 'en');
      await page.evaluate(() => document.documentElement.dataset.theme = 'dark');
      await verifyJump(page, 'en', 1440, { keyboard: false, screenshot: false });
    } finally { await waitForDocumentRequests(page); await context.close(); }
  });
  await check('unpublished lesson keeps the directly available summary without a redundant video shortcut', async () => {
    const { context, page } = await fixture(390);
    try {
      await go(page, 'ko', '02');
      assert.equal(await page.locator('.youtube-player iframe').count(), 0);
      assert.equal(await page.locator('a[href="#lesson-summary"]').count(), 0);
      assert.equal(await page.locator('article#lesson-summary').count(), 1);
    } finally { await waitForDocumentRequests(page); await context.close(); }
  });
  await check('summary entry generates no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', results, measurements, errors }, null, 2));
}
