import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// Keep the normal 5-second browser/request contract. TEST_CASE selects one exact
// registered case; it changes scope only, never an assertion or timeout.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3002').replace(/\/$/, '');
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || allLocales.join(',')).split(',').map(value => value.trim()).filter(Boolean);
assert.ok(locales.length && locales.every(locale => allLocales.includes(locale)), 'TEST_LOCALES must contain supported editions');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/language-access/browser');
const preferenceKey = 'odyssey-osey-language-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const bookmarkKey = 'odyssey-osey-saved-guides-v1';
const languageSummary = 'header [data-language-switcher] > summary';
const languageDetails = 'header [data-language-switcher]';
const languageDialog = 'dialog[data-language-dialog]';
const tests = [], results = [], errors = [], measurements = [], requestDiagnostics = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

const routeFor = (locale, route = '') => `${locale === 'ko' ? '' : `/${locale}`}${route}` || '/';
const nextLocale = locale => allLocales[(allLocales.indexOf(locale) + 1) % allLocales.length];
function check(name, run) { tests.push({ name, run }); }
function trace(label, page) { if (process.env.TEST_TRACE === '1') console.log(`TRACE ${label}: ${page.url()}`); }

async function fixture(name, viewport, options = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: 'light', ...options });
  context.setDefaultTimeout(5000);
  context.setDefaultNavigationTimeout(5000);
  // These routes contain no published player. Keep all transport native: even
  // an unused context.route would globally enable request interception during
  // the clean-root prepaint redirect under test.
  const page = await context.newPage();
  const pending = new Map();
  page.on('request', request => pending.set(request, { url: request.url(), method: request.method(), resource: request.resourceType(), started: Date.now() }));
  page.on('response', response => { const record = pending.get(response.request()); if (record) record.status = response.status(); });
  page.on('requestfinished', request => pending.delete(request));
  page.on('requestfailed', request => pending.delete(request));
  page.on('pageerror', error => errors.push({ name, url: page.url(), message: error.message, stack: error.stack }));
  return { context, page, pending };
}

async function withPage(name, viewport, run, options) {
  const current = await fixture(name, viewport, options);
  const errorStart = errors.length;
  let failure;
  try {
    await run(current.page, current.context);
    assert.deepEqual(errors.slice(errorStart), [], 'No browser runtime errors');
  } catch (error) {
    failure = error;
    const filename = `failure-${name.replace(/[^a-z\d-]+/gi, '-').toLowerCase()}.png`;
    try { await screenshot(current.page, filename); }
    catch (captureError) { console.error(`Failure screenshot unavailable: ${captureError.message}`); }
    throw error;
  } finally {
    try { trace(`${name}: cleanup requests`, current.page); await waitForDocumentRequests(current.page); }
    catch (error) {
      const record = { name, url: current.page.url(), pending: [...current.pending.values()].map(request => ({ ...request, ageMs: Date.now() - request.started })) };
      requestDiagnostics.push(record);
      if (process.env.TEST_TRACE === '1') console.error(`TRACE cleanup pending: ${JSON.stringify(record)}`);
      if (!failure) throw new Error(`Fixture cleanup readiness: ${error.message}`, { cause: error });
      failure.stack += `\nFixture cleanup readiness: ${error.stack || error}`;
    }
    finally { await current.context.close(); }
  }
}

async function visit(page, route, locale) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  if (locale) assert.equal(await page.locator('html').getAttribute('lang'), locale, 'Requested document edition');
}

async function noOverflow(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, `No horizontal page overflow (${overflow}px)`);
}

async function visibleHeader(page, label) {
  const summary = page.locator(languageSummary);
  assert.equal(await summary.count(), 1, 'One independent language entry in the header');
  assert.equal(await summary.isVisible(), true, 'Language control remains visible');
  assert.ok((await summary.getAttribute('aria-label'))?.trim(), 'Language control has an accessible name');
  assert.equal(await summary.locator('svg.lucide-globe-2').count(), 1, 'Language entry retains its globe icon');
  const controls = [summary, page.locator('.global-search-toggle')];
  if (await page.locator('#menu-toggle').isVisible()) controls.push(page.locator('#menu-toggle'));
  const boxes = [];
  for (const control of controls) {
    const box = await control.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44, 'Header entry has a 44px target');
    assert.ok(box.x >= -1 && box.x + box.width <= page.viewportSize().width + 1, `Header target fits the viewport: ${JSON.stringify(box)}`);
    boxes.push(box);
  }
  const brand = await page.locator('.site-header .brand').boundingBox();
  assert.ok(brand, 'Brand remains visible');
  for (let index = 0; index < boxes.length; index++) {
    assert.ok(brand.x + brand.width <= boxes[index].x + 1, 'Language/search/menu do not overlap the brand');
    for (let other = index + 1; other < boxes.length; other++) {
      assert.ok(boxes[index].x + boxes[index].width <= boxes[other].x + 1, 'Header target boxes do not overlap');
    }
  }
  await noOverflow(page);
  measurements.push({ label, viewport: page.viewportSize(), headerTargets: boxes, brand });
}

async function openLanguages(page, mobile = page.viewportSize().width <= 760) {
  await page.locator(languageSummary).click();
  if (mobile) {
    const dialog = page.locator(languageDialog);
    await dialog.waitFor({ state: 'visible' });
    assert.equal(await dialog.evaluate(element => element instanceof HTMLDialogElement && element.open && element.matches(':modal')), true, 'Mobile languages use native showModal');
    assert.equal(await dialog.getAttribute('aria-modal'), 'true');
    const labelled = await dialog.evaluate(element => {
      const direct = element.getAttribute('aria-label');
      const ids = element.getAttribute('aria-labelledby')?.split(/\s+/) || [];
      return Boolean(direct?.trim() || ids.length && ids.every(id => document.getElementById(id)?.textContent?.trim()));
    });
    assert.equal(labelled, true, 'Modal has an accessible label');
    assert.equal(await page.getByRole('dialog').filter({ visible: true }).count(), 1, 'One accessible modal');
    assert.equal(await dialog.getByRole('button').first().isVisible(), true, 'Close button remains visible');
    assert.ok((await dialog.getByRole('button').first().getAttribute('aria-label'))?.trim() || (await dialog.getByRole('button').first().innerText()).trim(), 'Close button has an accessible name');
    await assertLanguageLinks(dialog, true);
    return dialog;
  }
  const details = page.locator(languageDetails);
  await page.waitForFunction(selector => document.querySelector(selector)?.open === true, languageDetails);
  assert.equal(await page.locator(`${languageDialog}[open]`).count(), 0, 'Desktop entry keeps its native details popover');
  await assertLanguageLinks(details, false);
  return details;
}

async function assertLanguageLinks(region, mobile) {
  const links = region.locator('a[hreflang]');
  assert.equal(await links.count(), allLocales.length, 'All seven native language links exist');
  assert.deepEqual(await links.evaluateAll(elements => elements.map(element => element.hreflang)), allLocales);
  for (const link of await links.all()) {
    assert.equal(await link.isVisible(), true, 'Native language link is visible');
    assert.ok((await link.innerText()).trim(), 'Native language label is present');
    assert.equal(await link.getAttribute('lang'), await link.getAttribute('hreflang'), 'Language label declares its own language');
    const href = await link.getAttribute('href');
    assert.ok(href?.startsWith('/') && !href.startsWith('//'), 'Language choice is a native same-site link');
    if (mobile) assert.ok((await link.boundingBox())?.height >= 48, 'Bottom sheet rows have 48px targets');
  }
}

async function modalClosed(page) {
  await page.waitForFunction(selector => !document.querySelector(selector)?.open, languageDialog);
  assert.equal(await page.locator(languageDialog).isVisible(), false, 'Modal is closed');
  assert.equal(await page.locator(languageSummary).evaluate(element => document.activeElement === element), true, 'Focus returns to the visible language control');
}

async function screenshot(page, filename) {
  await page.screenshot({ path: path.join(output, filename), animations: 'disabled' });
}

for (const locale of locales) {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1280, height: 900 }, { width: 1440, height: 900 }]) {
    const name = `${locale}: header language access at ${viewport.width}x${viewport.height}`;
    check(name, () => withPage(name, viewport, async page => {
      await visit(page, routeFor(locale), locale);
      await visibleHeader(page, name);
      await screenshot(page, `${locale}-closed-${viewport.width}.png`);
      const mobile = viewport.width <= 760;
      const region = await openLanguages(page, mobile);
      await noOverflow(page);
      await screenshot(page, `${locale}-open-${viewport.width}.png`);
      if (mobile) {
        await region.getByRole('button').first().click();
        await modalClosed(page);
      } else {
        await pressKey(page, 'Escape');
        assert.equal(await page.locator(languageDetails).getAttribute('open'), null, 'Escape closes the desktop popover');
        assert.equal(await page.locator(languageSummary).evaluate(element => document.activeElement === element), true);
        await openLanguages(page, false);
        await page.locator('main h1').first().click();
        assert.equal(await page.locator(languageDetails).getAttribute('open'), null, 'Outside interaction closes the desktop popover');
      }
      if (mobile) {
        assert.equal(await page.locator('[data-theme-toggle="header"]').isVisible(), false, 'Narrow header makes room for the globe');
        await page.locator('#menu-toggle').click();
        const theme = page.locator('#mobile-navigation [data-theme-toggle="menu"]');
        assert.equal(await theme.isVisible(), true, 'Theme remains reachable in the mobile menu');
        await selectTheme(page, 'dark');
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
        assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-concept-theme')), 'dark');
      } else {
        const theme = page.locator('[data-theme-toggle="header"]');
        assert.equal(await theme.isVisible(), true, 'Desktop retains its header theme control');
        await selectTheme(page, 'dark');
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
      }
    }));
  }

  const interactionName = `${locale}: mobile modal keyboard dismissal focus and background scroll`;
  check(interactionName, () => withPage(interactionName, { width: 320, height: 568 }, async page => {
    await visit(page, routeFor(locale), locale);
    const dialog = await openLanguages(page);
    for (let index = 0; index < 16; index++) {
      await pressKey(page, index < 8 ? 'Tab' : 'Shift+Tab');
      const focus = await dialog.evaluate(element => ({ contained: element.contains(document.activeElement), active: document.activeElement?.outerHTML.slice(0, 250) }));
      assert.equal(focus.contained, true, `Sequential keyboard focus remains in the modal (step ${index + 1}, ${index < 8 ? 'Tab' : 'Shift+Tab'}; active ${focus.active})`);
    }
    const before = await page.evaluate(() => scrollY);
    await page.mouse.move(10, 10);
    await page.mouse.wheel(0, 600);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(() => scrollY), before, 'Backdrop scrolling cannot move the background document');
    await pressKey(page, 'Escape');
    await modalClosed(page);
    await openLanguages(page);
    const box = await dialog.boundingBox();
    assert.ok(box && box.y > 10, 'Backdrop point is outside the bottom sheet');
    await page.mouse.click(10, 10);
    await modalClosed(page);
    await openLanguages(page);
    await dialog.getByRole('button').first().click();
    await modalClosed(page);
  }));

  const landscapeName = `${locale}: short landscape sheet reaches its final language`;
  check(landscapeName, () => withPage(landscapeName, { width: 568, height: 320 }, async page => {
    await visit(page, routeFor(locale), locale);
    const dialog = await openLanguages(page);
    const backgroundPosition = await page.evaluate(() => scrollY);
    const last = dialog.locator('a[hreflang]').last();
    await last.scrollIntoViewIfNeeded();
    const box = await last.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 321, 'Last language is fully reachable inside the short viewport');
    await last.focus();
    assert.equal(await last.evaluate(element => element === document.activeElement), true);
    assert.equal(await page.evaluate(() => scrollY), backgroundPosition, 'Reaching the final row scrolls the sheet, not the background');
    await noOverflow(page);
    await screenshot(page, `${locale}-open-568x320-last-language.png`);
    await pressKey(page, 'Escape');
    await modalClosed(page);
  }));

  const resizeName = `${locale}: open mobile sheet closes when resized to desktop`;
  check(resizeName, () => withPage(resizeName, { width: 390, height: 844 }, async page => {
    await visit(page, routeFor(locale), locale);
    const dialog = await openLanguages(page);
    await dialog.locator('a[hreflang]').last().focus();
    await page.setViewportSize({ width: 1440, height: 900 });
    await modalClosed(page);
    await visibleHeader(page, resizeName);
    await openLanguages(page, false);
    await pressKey(page, 'Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator(`${languageDialog}[open]`).count(), 0, 'Returning to mobile does not reopen a stale modal');
    await noOverflow(page);
  }));

  const routeName = `${locale}: explicit language choice preserves live route and manual learning state`;
  check(routeName, () => withPage(routeName, { width: 390, height: 844 }, async page => {
    await visit(page, routeFor(locale, '/academy/03'), locale);
    trace(`${locale}: initial lesson ready`, page);
    const read = page.locator('.reading-progress button[aria-pressed]').first();
    assert.equal(await read.getAttribute('aria-pressed'), 'false');
    await read.click();
    trace(`${locale}: manual reading choice`, page);
    assert.equal(await read.getAttribute('aria-pressed'), 'true');
    await visit(page, routeFor(locale, '/guides/node-basics'), locale);
    await page.locator('[data-guide-bookmark="node-basics"]').first().click();
    trace(`${locale}: manual bookmark choice`, page);
    const stored = await page.evaluate(({ readKey, bookmarkKey }) => ({ read: localStorage.getItem(readKey), bookmarks: localStorage.getItem(bookmarkKey) }), { readKey, bookmarkKey });
    assert.ok(JSON.parse(stored.read).includes('03'), 'Reading choice was made with the real control');
    assert.ok(JSON.parse(stored.bookmarks).includes('node-basics'), 'Bookmark was made with the real control');
    await visit(page, routeFor(locale, '/academy/03?marker=initial'), locale);
    trace(`${locale}: return lesson ready`, page);
    const from = `${routeFor(locale, '/academy')}?q=node&level=intro`;
    await page.evaluate(from => {
      const latest = new URL(location.href);
      latest.searchParams.set('marker', 'live');
      latest.searchParams.set('from', from);
      latest.searchParams.set('category', 'previous-language-category');
      latest.hash = 'language-access';
      history.replaceState(history.state, '', latest);
    }, from);
    const target = nextLocale(locale);
    const region = await openLanguages(page);
    trace(`${locale}: live language links opened`, page);
    await region.locator(`a[hreflang="${target}"]`).click();
    await page.waitForURL(url => url.pathname === routeFor(target, '/academy/03') && url.searchParams.get('marker') === 'live' && url.hash === '#language-access');
    trace(`${locale}: language destination ready`, page);
    const arrived = new URL(page.url());
    assert.equal(arrived.searchParams.get('from'), `${routeFor(target, '/academy')}?q=node&level=intro`, 'Safe nested Academy return route follows the selected edition');
    assert.equal(arrived.searchParams.has('category'), false, 'Localized category labels are not carried across editions');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), preferenceKey), target, 'Explicit link choice saves the preference');
    assert.deepEqual(await page.evaluate(({ readKey, bookmarkKey }) => ({ read: localStorage.getItem(readKey), bookmarks: localStorage.getItem(bookmarkKey) }), { readKey, bookmarkKey }), stored, 'Language choice preserves manual learning and bookmarks');
    await visit(page, '/');
    trace(`${locale}: clean root visit ready`, page);
    await page.waitForURL(url => url.pathname === routeFor(target));
    assert.equal(await page.locator('html').getAttribute('lang'), target, 'A clean root entry resumes the chosen edition');
    trace(`${locale}: all state assertions passed`, page);
  }));

  const explicitName = `${locale}: stored preference does not override explicit localized Korean query or hash addresses`;
  check(explicitName, () => withPage(explicitName, { width: 390, height: 844 }, async page => {
    await visit(page, routeFor(locale), locale);
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: preferenceKey, value: nextLocale(locale) });
    for (const [route, expectedLocale] of [
      ...(locale === 'ko' ? [] : [[routeFor(locale), locale]]),
      [routeFor(locale, '/academy/03'), locale],
      ['/academy/03', 'ko'],
      ['/?shared=language-access', 'ko'],
      ['/#language-access', 'ko'],
    ]) {
      await visit(page, route, expectedLocale);
      const requested = new URL(base + route), arrived = new URL(page.url());
      assert.equal(arrived.pathname, requested.pathname);
      assert.equal(arrived.search, requested.search);
      assert.equal(arrived.hash, requested.hash);
    }
  }));

  const noScriptName = `${locale}: native header language links work without JavaScript`;
  check(noScriptName, () => withPage(noScriptName, { width: 320, height: 568 }, async page => {
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
      await visit(page, routeFor(locale, '/academy'), locale);
      await visibleHeader(page, `${noScriptName} ${width}`);
      await page.locator(languageSummary).click();
      const details = page.locator(languageDetails);
      assert.equal(await details.getAttribute('open'), '', 'Native details opens without hydration');
      await assertLanguageLinks(details, false);
      await details.locator(`a[hreflang="${nextLocale(locale)}"]`).click();
      await page.waitForURL(url => url.pathname === routeFor(nextLocale(locale), '/academy'));
      assert.equal(await page.locator('html').getAttribute('lang'), nextLocale(locale));
    }
  }, { javaScriptEnabled: false }));
}

for (const locale of locales.filter(value => value === 'ko' || value === 'en')) {
  const name = `${locale}: theme focus follows its control across the 760px breakpoint`;
  check(name, () => withPage(name, { width: 320, height: 568 }, async page => {
    await visit(page, routeFor(locale), locale);
    // Do not insert a frame delay: WebKit may coalesce the media changes during
    // this 320 → 800 → 740 transition while the focused control changes place.
    await page.setViewportSize({ width: 800, height: 844 });
    const headerTheme = page.locator('[data-theme-toggle="header"]');
    await headerTheme.focus();
    assert.equal(await headerTheme.evaluate(element => document.activeElement === element), true);
    await page.setViewportSize({ width: 740, height: 844 });
    await page.waitForFunction(() => document.activeElement?.id === 'menu-toggle');
    assert.equal(await headerTheme.isVisible(), false, 'Header theme is hidden after entering the narrow layout');
    await page.locator('#menu-toggle').click();
    const menuTheme = page.locator('#mobile-navigation input[data-theme-value="system"]');
    await menuTheme.focus();
    assert.equal(await menuTheme.evaluate(element => document.activeElement === element), true);
    await page.setViewportSize({ width: 800, height: 844 });
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-theme-toggle') === 'header');
    assert.equal(await headerTheme.isVisible(), true, 'Focus follows the theme control back into the header');
    assert.equal(await menuTheme.isVisible(), false, 'The hidden menu theme does not retain focus');
    await noOverflow(page);
  }));
}

check('preferences: a fresh clean root keeps the Korean edition', () => withPage('preferences: a fresh clean root keeps the Korean edition', { width: 390, height: 844 }, async page => {
  await visit(page, '/', 'ko');
  assert.equal(new URL(page.url()).pathname, '/');
  assert.equal(await page.evaluate(key => localStorage.getItem(key), preferenceKey), null, 'An inferred default is not stored as an explicit choice');
}));

check('preferences: invalid saved values are harmless', () => withPage('preferences: invalid saved values are harmless', { width: 390, height: 844 }, async page => {
  await visit(page, '/academy', 'ko');
  for (const value of ['fr', '/en', 'EN', '"en"', '//example.test']) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: preferenceKey, value });
    await visit(page, '/', 'ko');
    assert.equal(new URL(page.url()).pathname, '/');
  }
}));

check('preferences: Back restores the explicit Korean root after a choice is saved', () => withPage('preferences: Back restores the explicit Korean root after a choice is saved', { width: 390, height: 844 }, async page => {
  await visit(page, '/', 'ko');
  await page.evaluate(key => localStorage.setItem(key, 'en'), preferenceKey);
  await visit(page, '/en/academy', 'en');
  await waitForDocumentRequests(page);
  const response = await page.goBack({ waitUntil: 'networkidle' });
  if (response) await assertDocumentResponse(response, 'Back to Korean root');
  await page.waitForURL(base + '/');
  assert.equal(await page.locator('html').getAttribute('lang'), 'ko', 'Back navigation preserves the requested history entry');
  await waitForDocumentRequests(page);
  await page.goForward({ waitUntil: 'networkidle' });
  await page.waitForURL(base + '/en/academy');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
}));

check('preferences: unavailable storage still allows native language navigation', () => withPage('preferences: unavailable storage still allows native language navigation', { width: 320, height: 568 }, async (page, context) => {
  await context.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked', 'SecurityError'); } });
  });
  await visit(page, '/', 'ko');
  const region = await openLanguages(page);
  await region.locator('a[hreflang="en"]').click();
  await page.waitForURL(url => url.pathname === '/en');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
}));

try {
  const selected = process.env.TEST_CASE ? tests.filter(test => test.name === process.env.TEST_CASE) : tests;
  assert.ok(selected.length, `Unknown TEST_CASE: ${process.env.TEST_CASE}`);
  for (const test of selected) {
    const started = Date.now();
    try {
      await test.run();
      results.push({ name: test.name, status: 'PASS', ms: Date.now() - started });
      console.log(`PASS ${test.name}`);
    } catch (error) {
      results.push({ name: test.name, status: 'FAIL', ms: Date.now() - started, message: error.stack || String(error) });
      process.exitCode = 1;
      console.error(`FAIL ${test.name}: ${error.message}`);
    }
  }
  if (errors.length) {
    process.exitCode = 1;
    results.push({ name: 'No browser runtime errors including fixture cleanup', status: 'FAIL', errors });
    console.error(`FAIL No browser runtime errors including fixture cleanup: ${errors.length} error(s)`);
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: browser.browserType().name(), locales, filter: process.env.TEST_CASE || null, results, measurements, errors, requestDiagnostics }, null, 2));
}
