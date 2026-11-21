import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Regression contract: opening/closing language selection must not resize or
// shift the page when a classic scrollbar is locked. Exercise real geometry,
// native dialogs/details and scrolling, without replacing application logic.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/language-layout-stability');
const supported = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || supported.join(',')).split(',');
const modes = (process.env.TEST_SCROLLBAR_MODES || 'native,classic').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
assert.ok(locales.length && locales.every(locale => supported.includes(locale)));
assert.ok(modes.length && modes.every(mode => ['native', 'classic'].includes(mode)));
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320));
const trigger = 'header [data-language-switcher] > summary';
const details = 'header [data-language-switcher]';
const dialog = 'dialog[data-language-dialog]';
const readKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const browser = await launchBrowser();
// Playwright's Chrome default hides scrollbars even when CSS gives them width.
// A separate fixture browser exercises actual classic-bar removal, while the
// untouched normal browser still covers the platform's overlay/hidden mode.
const classicBrowser = modes.includes('classic') ? await (process.env.TEST_BROWSER_ENGINE === 'webkit'
  ? webkit.launch({ headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] })
  : chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || 'chrome', headless: true,
    ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-features=OverlayScrollbar,FluentOverlayScrollbar'] })) : null;
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });

async function frames(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

async function geometry(page) {
  return page.evaluate(({ readKey, savedKey }) => {
    const lastStep = document.querySelector('[data-home-journey] ol > li:last-child > a');
    const elements = {
      brand: document.querySelector('.site-header .brand'),
      language: document.querySelector('header [data-language-switcher] > summary'),
      search: document.querySelector('.global-search-toggle'),
      menu: document.querySelector('#menu-toggle'),
      homeSearch: document.querySelector('.home-search'),
      journeyActions: document.querySelector('[data-home-journey]'),
      firstJourneyNumber: document.querySelector('[data-home-journey] [data-journey-step]'),
      finalJourneyLabel: lastStep,
    };
    const boxes = {};
    for (const [name, element] of Object.entries(elements)) {
      if (!element || getComputedStyle(element).display === 'none') continue;
      const box = element.getBoundingClientRect();
      if (!box.width && !box.height) continue;
      boxes[name] = { x: box.x, right: box.right, width: box.width };
    }
    return {
      boxes, viewport: innerWidth, clientWidth: document.documentElement.clientWidth,
      gutter: innerWidth - document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth, scrollY,
      bodyOverflow: document.body.style.overflow,
      state: { read: localStorage.getItem(readKey), saved: localStorage.getItem(savedKey) },
    };
  }, { readKey, savedKey });
}

function stable(before, after, label) {
  for (const [name, box] of Object.entries(before.boxes)) {
    assert.ok(after.boxes[name], `${label}: ${name} remains present`);
    for (const key of ['x', 'right', 'width']) {
      const delta = after.boxes[name][key] - box[key];
      assert.ok(Math.abs(delta) <= 0.5, `${label}: ${name}.${key} moved ${delta}px (${box[key]} → ${after.boxes[name][key]})`);
    }
  }
  assert.ok(after.documentWidth <= after.viewport + 1, `${label}: no horizontal overflow`);
  assert.deepEqual(after.state, before.state, `${label}: reading and saved guides are preserved`);
}

async function open(page, width, { nativePointer = false } = {}) {
  if (nativePointer) {
    // Locator.click() first scrolls a sticky target to satisfy the document's
    // scroll-padding. Use the visible target's real pointer coordinates when
    // asserting that the application's opening itself preserves scrollY.
    const box = await page.locator(trigger).boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= page.viewportSize().height);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    assert.equal(await page.evaluate(({ point, trigger }) => {
      const target = document.querySelector(trigger);
      const hit = document.elementFromPoint(point.x, point.y);
      return hit === target || target?.contains(hit);
    }, { point, trigger }), true, 'The visible language trigger receives the pointer');
    await page.mouse.click(point.x, point.y);
  } else await page.locator(trigger).click();
  const mobile = width <= 760;
  if (mobile) {
    await page.locator(`${dialog}[open]`).waitFor({ state: 'visible' });
    assert.equal(await page.locator(dialog).evaluate(element => element.matches(':modal')), true);
  } else {
    await page.waitForFunction(selector => document.querySelector(selector)?.open, details);
    assert.equal(await page.locator(`${dialog}[open]`).count(), 0);
  }
  await frames(page);
  const region = page.locator(mobile ? dialog : details);
  const links = region.locator('a[hreflang]');
  assert.equal(await links.count(), supported.length);
  assert.deepEqual(await links.evaluateAll(elements => elements.map(element => element.hreflang)), supported);
  for (const link of await links.all()) {
    assert.ok(await link.isVisible());
    const href = await link.getAttribute('href');
    assert.ok(href.startsWith('/') && !href.startsWith('//'));
    assert.equal(await link.getAttribute('lang'), await link.getAttribute('hreflang'));
    assert.ok((await link.boundingBox()).height >= 44);
  }
  return region;
}

async function closed(page, width) {
  await page.waitForFunction(({ width, dialog, details }) => width <= 760
    ? !document.querySelector(dialog)?.open
    : !document.querySelector(details)?.open, { width, dialog, details });
  await frames(page);
  assert.equal(await page.locator(trigger).evaluate(element => document.activeElement === element), true, 'Closing returns focus to the language trigger');
}

async function fixture(name, width, mode) {
  const context = await (mode === 'classic' ? classicBrowser : browser).newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light' });
  context.setDefaultTimeout(5000);
  context.setDefaultNavigationTimeout(5000);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ name, message: error.message }));
  return { context, page };
}

async function visit(page, locale, mode) {
  const route = locale === 'ko' ? '/' : `/${locale}`;
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  const nativeGutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  // Custom native scrollbar styling produces a real reserved classic gutter
  // in engines whose platform preference otherwise uses overlay scrollbars.
  if (mode === 'classic' && nativeGutter === 0) {
    await page.addStyleTag({ content: 'html::-webkit-scrollbar{width:15px;height:15px}' });
    await frames(page);
  }
  const actualGutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  if (mode === 'classic') assert.ok(actualGutter > 0, 'The classic-scrollbar fixture reserves measurable width');
  await page.evaluate(({ readKey, savedKey }) => {
    localStorage.setItem(readKey, '["01"]'); localStorage.setItem(savedKey, '["node-basics"]');
  }, { readKey, savedKey });
  return { nativeGutter, actualGutter };
}

async function capture(page, name, stage) {
  if (process.env.TEST_SCREENSHOTS === '0') return;
  await page.screenshot({ path: path.join(output, `${name.replaceAll(/[^a-z\d-]/gi, '-')}-${stage}.png`) });
}

const tests = [];
function register(name, run) { tests.push({ name, run }); }
for (const locale of locales) {
  const localeWidths = (process.env.TEST_WIDTHS || locale !== 'ko') ? widths : [...new Set([...widths, 320, 520, 760, 761])];
  for (const width of localeWidths) for (const mode of modes) {
    const name = `${locale} ${width} ${mode}: language opening keeps page geometry`;
    register(name, async () => {
      const { context, page } = await fixture(name, width, mode);
      try {
        const scrollbar = await visit(page, locale, mode);
        const before = await geometry(page);
        if (locale === 'ko' && [390, 520, 1440].includes(width)) await capture(page, name, 'before');
        const region = await open(page, width);
        const during = await geometry(page);
        measurements.push({ name, scrollbar, before, during });
        if (locale === 'ko' && [390, 520, 1440].includes(width)) await capture(page, name, 'open');
        stable(before, during, 'Open language selection');
        assert.equal(during.scrollY, before.scrollY, 'Opening does not move the document vertically');
        if (width <= 760) {
          await page.mouse.move(10, 100); await page.mouse.wheel(0, 400); await frames(page);
          assert.equal(await page.evaluate(() => scrollY), before.scrollY, 'The modal blocks background scrolling');
          await region.getByRole('button').first().click();
        } else await pressKey(page, 'Escape');
        await closed(page, width);
        const after = await geometry(page);
        measurements.at(-1).after = after;
        stable(before, after, 'Close language selection');
        assert.equal(after.bodyOverflow, before.bodyOverflow, 'Closing restores the existing overflow style');
        assert.equal(after.scrollY, before.scrollY, 'Closing restores the same vertical position');
        if (locale === 'ko' && [390, 520, 1440].includes(width)) await capture(page, name, 'after');
        await open(page, width);
        stable(before, await geometry(page), 'Repeated opening');
        await pressKey(page, 'Escape'); await closed(page, width);
        stable(before, await geometry(page), 'Repeated closing');
      } finally { try { await waitForDocumentRequests(page); } finally { await context.close(); } }
    });
  }
}

for (const mode of locales.includes('ko') ? modes : []) {
  const name = `ko 390 ${mode}: scrolled sheet closes cleanly across desktop resize`;
  register(name, async () => {
    const { context, page } = await fixture(name, 390, mode);
    try {
      await visit(page, 'ko', mode);
      await page.evaluate(() => scrollTo({ top: 230, behavior: 'instant' })); await frames(page);
      const before = await geometry(page);
      assert.ok(before.scrollY > 0);
      await open(page, 390, { nativePointer: true });
      const during = await geometry(page);
      measurements.push({ name, before, during });
      stable(before, during, 'Scrolled language selection');
      assert.equal(during.scrollY, before.scrollY);
      await pressKey(page, 'Escape'); await closed(page, 390);
      assert.equal((await geometry(page)).scrollY, before.scrollY);
      await open(page, 390, { nativePointer: true });
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(selector => !document.querySelector(selector)?.open, dialog);
      await frames(page);
      assert.equal(await page.evaluate(() => document.body.style.overflow), before.bodyOverflow);
      assert.equal(await page.locator(trigger).evaluate(element => document.activeElement === element), true);
      await open(page, 1440); await pressKey(page, 'Escape'); await closed(page, 1440);
      await page.setViewportSize({ width: 390, height: 900 }); await frames(page);
      assert.equal(await page.locator(`${dialog}[open]`).count(), 0, 'Returning to mobile does not reopen the sheet');
      stable(before, await geometry(page), 'Return to mobile');
    } finally { try { await waitForDocumentRequests(page); } finally { await context.close(); } }
  });
}

try {
  const selected = process.env.TEST_CASE ? tests.filter(test => test.name === process.env.TEST_CASE) : tests;
  assert.ok(selected.length, 'TEST_CASE must select an existing check');
  for (const test of selected) {
    try { await test.run(); results.push({ name: test.name, status: 'PASS' }); console.log(`PASS ${test.name}`); }
    catch (error) { results.push({ name: test.name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${test.name}: ${error.message}`); process.exitCode = 1; }
  }
  if (errors.length) { console.error(`FAIL browser runtime errors: ${errors.length}`); process.exitCode = 1; }
} finally {
  await browser.close();
  await classicBrowser?.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, modes, results, measurements, errors }, null, 2) + '\n');
}
