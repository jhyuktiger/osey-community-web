import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { selectTheme } from './native-theme-driver.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3017').replace(/\/$/, '');
const origin = new URL(base).origin;
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || allLocales.join(',')).split(',').map(value => value.trim()).filter(Boolean);
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
assert.ok(locales.length && locales.every(locale => allLocales.includes(locale)), 'Supported TEST_LOCALES required');
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320), 'TEST_WIDTHS requires CSS viewport widths of at least 320');
// Decode the local file URL: URL.pathname corrupts paths containing spaces or Korean.
const defaultOutput = fileURLToPath(new URL('../private-reports/project-navigation/', import.meta.url));
const output = path.resolve(process.env.TEST_REPORT_DIR || defaultOutput);
const desktopSelector = 'details[data-project-navigation="desktop"]';
const mobileSelector = 'details[data-project-navigation="mobile"]';
const childRoutes = ['/start', '/about', '/nodes', '/staking', '/guides/stockfi-overview'];
const primaryRoutes = ['/academy', '/academy/bitcoin', '/guides', '/game', '/support'];
const readKey = 'odyssey-osey-reading-progress-v1';
const bookmarkKey = 'odyssey-osey-saved-guides-v1';
const tests = [], results = [], errors = [], measurements = [], blockedRequests = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

const routeFor = (locale, route = '') => route === '/game' ? '/game' : `${locale === 'ko' ? '' : `/${locale}`}${route}` || '/';
const linkTo = (region, locale, route) => region.locator(`a[href="${routeFor(locale, route)}"]`);
const check = (name, run) => tests.push({ name, run });

async function withPage(name, viewport, run) {
  const context = await browser.newContext({ viewport, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(5000);
  context.setDefaultNavigationTimeout(10000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  // Exercise real same-origin documents/scripts/styles; never transmit API writes,
  // telemetry, third-party embeds, or video/audio while checking navigation.
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /(?:^|\/)api(?:\/|$)/.test(url.pathname) || request.resourceType() === 'media') {
      blockedRequests.push({ name, method: request.method(), url: request.url(), resource: request.resourceType() });
      await route.abort('blockedbyclient');
    } else await route.continue();
  });
  const page = await context.newPage();
  const fixtureErrors = [];
  page.on('pageerror', error => { const record = { name, url: page.url(), message: error.message }; errors.push(record); fixtureErrors.push(record); });
  let failure;
  try {
    await run(page);
    assert.deepEqual(fixtureErrors, [], 'No browser runtime errors');
  } catch (error) {
    failure = error;
    try { await capture(page, `failure-${name.replace(/[^a-z\d-]+/gi, '-').toLowerCase()}`); } catch {}
    throw error;
  } finally {
    try { await waitForDocumentRequests(page); }
    catch (error) {
      if (!failure) throw error;
      failure.stack += `\nRequest cleanup: ${error.stack || error}`;
    } finally { await context.close(); }
  }
}

async function visit(page, locale, route = '') {
  const destination = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, base + destination, { waitUntil: 'networkidle' }), destination);
  await page.locator('main h1').first().waitFor({ state: 'visible' });
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale, 'Document keeps its requested edition');
}

async function capture(page, name) {
  await page.screenshot({ path: path.join(output, `${name}.png`), animations: 'disabled' });
}

async function projectClosed(page) {
  await page.waitForFunction(selector => !document.querySelector(selector)?.open, desktopSelector);
}

async function openProject(page, key) {
  const details = page.locator(desktopSelector);
  assert.equal(await details.count(), 1, 'Desktop has one Project group instead of three separate primary links');
  assert.equal(await details.isVisible(), true, 'Project group is reachable in the desktop navigation');
  const summary = details.locator(':scope > summary');
  if (key) { await summary.focus(); await pressKey(page, key); }
  else await summary.click();
  await page.waitForFunction(selector => document.querySelector(selector)?.open, desktopSelector);
  return details;
}

async function mobileClosed(page) {
  await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false', 'Menu toggle reports its closed state');
}

async function openMobile(page) {
  await page.locator('#menu-toggle').click();
  const menu = page.locator('#mobile-navigation');
  await menu.waitFor({ state: 'visible' });
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
  const group = menu.locator(mobileSelector);
  assert.equal(await group.count(), 1, 'Mobile presents one named Project group');
  const summary = group.locator(':scope > summary');
  assert.equal(await summary.isVisible(), true);
  assert.ok((await summary.innerText()).trim(), 'Project summary has a visible label');
  assert.equal(await summary.getAttribute('aria-current'), null, 'The summary does not impersonate the current destination');
  assert.equal(await group.evaluate(element => element.open), false, 'Project starts collapsed even on its current child route');
  const locale = await page.locator('html').getAttribute('lang');
  assert.deepEqual(await group.locator('a').evaluateAll(elements => elements.map(element => new URL(element.href).pathname)), childRoutes.map(route => routeFor(locale, route)), 'All five original Project destinations remain nested');
  for (const route of childRoutes) assert.equal(await linkTo(group, locale, route).isVisible(), false, `${route} is folded before native expansion`);
  if (await group.getAttribute('data-project-active') === 'true') {
    const active = group.locator('a[aria-current="page"]');
    assert.equal(await active.count(), 1);
    assert.ok((await summary.innerText()).includes((await active.textContent()).trim()), 'The collapsed summary names the current child');
  }
  const utilities = menu.locator('details[data-mobile-utilities]');
  assert.equal(await utilities.count(), 1);
  assert.equal(await utilities.evaluate(element => element.open), false, 'Site utilities also start folded');
  assert.equal(await utilities.locator(`a[href="${routeFor(locale)}"]`).count(), 1, 'The original Home link stays in utilities');
  assert.equal(await utilities.locator('[data-menu-help-library]').count(), 1);
  assert.equal(await utilities.locator(`a[href="${routeFor(locale, '/dashboard')}"]`).count(), 1);
  assert.deepEqual(await menu.locator(':scope > a').evaluateAll(elements => elements.map(element => new URL(element.href).pathname)), primaryRoutes.map(route => routeFor(locale, route)), 'Five direct destinations accompany the single Project summary');
  await summary.click();
  assert.equal(await group.evaluate(element => element.open), true, 'The native summary opens Project');
  for (const route of childRoutes) assert.equal(await linkTo(group, locale, route).isVisible(), true, `${route} is reachable after native expansion`);
  return { menu, group };
}

async function closeMobileProject(page, group) {
  const summary = group.locator(':scope > summary');
  await summary.focus();
  await pressKey(page, 'Escape');
  assert.equal(await group.evaluate(element => element.open), false, 'Escape first folds the focused Project group');
  assert.equal(await summary.evaluate(element => element === document.activeElement), true);
  assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
  await pressKey(page, 'Escape');
  await mobileClosed(page);
  assert.equal(await page.locator('#menu-toggle').evaluate(element => element === document.activeElement), true);
}

async function fitHeader(page, label, expandedRegion) {
  const viewport = page.viewportSize();
  const layout = await page.evaluate(() => ({ width: innerWidth, documentWidth: document.documentElement.scrollWidth }));
  assert.ok(layout.documentWidth <= layout.width + 1, `No horizontal page overflow (${layout.documentWidth} / ${layout.width})`);
  const mobile = await page.locator('#menu-toggle').isVisible();
  const controls = [page.locator('.site-header .brand'), page.locator('header [data-language-switcher] > summary'), page.locator('.global-search-toggle')];
  if (mobile) controls.push(page.locator('#menu-toggle'));
  else controls.push(page.locator(`${desktopSelector} > summary`), page.locator('button[data-theme-toggle="header"]'));
  const boxes = [];
  for (const control of controls) {
    const box = await control.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44, 'Header actions have at least 44 CSS px targets');
    assert.ok(box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Header action fits the viewport');
    boxes.push(box);
  }
  for (let index = 0; index < boxes.length; index++) for (let other = index + 1; other < boxes.length; other++) {
    const a = boxes[index], b = boxes[other];
    assert.ok(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1, 'Header actions do not overlap');
  }
  if (expandedRegion) {
    const box = await expandedRegion.boundingBox();
    assert.ok(box && box.x >= -1 && box.x + box.width <= viewport.width + 1, 'Expanded navigation stays within the viewport');
    for (const route of childRoutes) {
      const link = linkTo(expandedRegion, await page.locator('html').getAttribute('lang'), route);
      const target = await link.boundingBox();
      assert.ok(target && target.height >= 44, 'Project links have a 44 CSS px target height');
      if (!mobile) assert.ok(target.height < 80, 'Project popup uses compact rows rather than the inherited 88px primary-link height');
      assert.ok(target.x >= -1 && target.x + target.width <= viewport.width + 1, 'Project link fits horizontally');
      const text = await link.evaluate(element => ({ width: element.clientWidth, scrollWidth: element.scrollWidth, whiteSpace: getComputedStyle(element).whiteSpace }));
      assert.ok(text.scrollWidth <= text.width + 1, 'Project link text is not clipped');
    }
  }
  const projectTargets = expandedRegion ? await expandedRegion.locator('a').evaluateAll(elements => elements.map(element => ({ href: element.getAttribute('href'), ...element.getBoundingClientRect().toJSON() }))) : [];
  measurements.push({ label, viewport, layout, headerTargets: boxes, projectTargets });
}

for (const locale of locales) {
  if (widths.some(width => width >= 1400)) {
    check(`${locale}: desktop Project groups navigation and supports keyboard dismissal`, () => withPage(`${locale}-desktop-keyboard`, { width: 1440, height: 900 }, async page => {
      await visit(page, locale);
      const details = page.locator(desktopSelector);
      assert.equal(await details.count(), 1, 'Desktop groups About, Nodes and Staking under one Project entry');
      const primary = await page.locator('.desktop-nav').evaluate(element => [...element.children].filter(child => child.matches('a, details')).map(child => child.tagName === 'A' ? new URL(child.href).pathname : 'Project'));
      assert.deepEqual(primary, ['Project', ...primaryRoutes.map(route => routeFor(locale, route))], 'The primary entries are Project, Academy, Bitcoin, Guides, Game and Support');
      assert.equal(await details.getAttribute('aria-current'), null, 'The non-navigating parent is not announced as a current page');
      assert.equal(await details.locator('summary').getAttribute('aria-current'), null);
      for (const key of ['Enter', 'Space']) {
        await openProject(page, key);
        await pressKey(page, 'Tab');
        assert.equal(await linkTo(details, locale, '/start').evaluate(element => element === document.activeElement), true, 'Tab reaches the beginner starting point first');
        await pressKey(page, 'Escape');
        await projectClosed(page);
        assert.equal(await details.locator('summary').evaluate(element => element === document.activeElement), true, 'Escape returns focus to Project');
      }
      await openProject(page);
      await page.locator('main h1').first().click({ position: { x: 1, y: 1 } });
      await projectClosed(page);
      await openProject(page, 'Enter');
      await linkTo(details, locale, childRoutes.at(-1)).focus();
      await pressKey(page, 'Tab');
      await projectClosed(page);
      assert.equal(await linkTo(page.locator('.desktop-nav'), locale, '/academy').evaluate(element => element === document.activeElement), true, 'Tab continues to the next primary entry when leaving Project');
    }));

    check(`${locale}: other header controls close Project and preserve language search theme and learning state`, () => withPage(`${locale}-desktop-controls`, { width: 1440, height: 900 }, async page => {
      await visit(page, locale);
      await page.evaluate(({ readKey, bookmarkKey }) => { localStorage.setItem(readKey, '["01","03"]'); localStorage.setItem(bookmarkKey, '["node-basics"]'); }, { readKey, bookmarkKey });
      const stored = await page.evaluate(({ readKey, bookmarkKey }) => [localStorage.getItem(readKey), localStorage.getItem(bookmarkKey)], { readKey, bookmarkKey });
      await openProject(page);
      await page.locator('header [data-language-switcher] > summary').click();
      await projectClosed(page);
      const language = page.locator('header [data-language-switcher]');
      assert.equal(await language.locator('a[hreflang]').count(), 7, 'All seven language editions remain available');
      await pressKey(page, 'Escape');
      await openProject(page);
      await page.locator('button[data-theme-toggle="header"]').click();
      await projectClosed(page);
      assert.equal(await page.locator('[role="menuitemradio"]').count(), 3, 'System, light and dark appearance remain available');
      await pressKey(page, 'Escape');
      await openProject(page);
      await page.locator('.global-search-toggle').click();
      await projectClosed(page);
      await page.locator('#global-search-dialog').waitFor({ state: 'visible' });
      await page.locator('#global-search-input').fill('OSEY');
      await page.locator('.global-search-result').first().waitFor({ state: 'visible' });
      assert.equal(await page.locator('#global-search-input').inputValue(), 'OSEY', 'Search retains the entered query');
      await pressKey(page, 'Escape');
      await page.locator('#global-search-dialog').waitFor({ state: 'hidden' });
      await selectTheme(page, 'dark');
      assert.deepEqual(await page.evaluate(({ readKey, bookmarkKey }) => [localStorage.getItem(readKey), localStorage.getItem(bookmarkKey)], { readKey, bookmarkKey }), stored, 'Header controls preserve reading and saved-guide state');
      assert.equal(await page.locator('.site-header .brand img[src="/brand/odyssey-white.png"]').isVisible(), true, 'Approved dark brand remains visible');
    }));

    check(`${locale}: Project child navigation marks only its current destination`, () => withPage(`${locale}-desktop-routes`, { width: 1440, height: 900 }, async page => {
      await visit(page, locale);
      await page.evaluate(({ readKey, bookmarkKey }) => { localStorage.setItem(readKey, '["01","03"]'); localStorage.setItem(bookmarkKey, '["node-basics"]'); }, { readKey, bookmarkKey });
      for (const route of childRoutes) {
        const details = await openProject(page);
        await linkTo(details, locale, route).click();
        await page.waitForURL(url => url.pathname === routeFor(locale, route));
        await projectClosed(page);
        const group = page.locator(desktopSelector);
        assert.equal(await group.getAttribute('data-project-active'), 'true', 'Project remains the active parent after child navigation');
        assert.equal(await linkTo(group, locale, route).getAttribute('aria-current'), 'page', 'Destination child is announced as current');
        assert.equal(await group.locator('a[aria-current="page"]').count(), 1, 'Only one Project child is current');
      }
      await linkTo(page.locator('.desktop-nav'), locale, '/academy/bitcoin').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/bitcoin'));
      assert.notEqual(await page.locator(desktopSelector).getAttribute('data-project-active'), 'true', 'Project does not remain active on Bitcoin learning');
      assert.equal(await linkTo(page.locator('.desktop-nav'), locale, '/academy/bitcoin').getAttribute('aria-current'), 'page');
      await linkTo(page.locator('main'), locale, '/academy/bitcoin/money-and-trust').first().click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/academy/bitcoin/money-and-trust'));
      const currentPrimary = page.locator('.desktop-nav a[aria-current="page"]');
      assert.equal(await currentPrimary.count(), 1, 'Nested Bitcoin lessons have only one current primary entry');
      assert.equal(await currentPrimary.getAttribute('href'), routeFor(locale, '/academy/bitcoin'), 'A nested Bitcoin lesson keeps Bitcoin current instead of Academy');
      assert.notEqual(await page.locator(desktopSelector).getAttribute('data-project-active'), 'true');
      assert.deepEqual(await page.evaluate(({ readKey, bookmarkKey }) => [localStorage.getItem(readKey), localStorage.getItem(bookmarkKey)], { readKey, bookmarkKey }), ['["01","03"]', '["node-basics"]'], 'Project navigation preserves manual reading and saved guides');
    }));

    check(`${locale}: canceled Project navigation preserves the unsent inquiry and open menu`, () => withPage(`${locale}-desktop-inquiry-guard`, { width: 1440, height: 900 }, async page => {
      await visit(page, locale, '/support#inquiry');
      const body = page.locator('#inquiry-template');
      await page.locator('#inquiry-topic:not(:disabled)').waitFor();
      await body.fill('Unsent navigation regression fixture');
      const details = await openProject(page);
      const destination = linkTo(details, locale, '/nodes');
      await destination.click();
      const guard = page.locator('#inquiry-leave-dialog');
      await guard.waitFor({ state: 'visible' });
      assert.equal(new URL(page.url()).pathname, routeFor(locale, '/support'), 'Opening the leave confirmation does not navigate');
      assert.notEqual(await details.getAttribute('open'), null, 'Project stays open while the inquiry confirmation owns focus');
      await page.locator('#inquiry-keep-writing').click();
      await guard.waitFor({ state: 'hidden' });
      assert.equal(await body.inputValue(), 'Unsent navigation regression fixture', 'Cancel retains the exact unsent body');
      assert.equal(await destination.isVisible(), true, 'Cancel returns to a visible Project destination');
      assert.equal(await destination.evaluate(element => element === document.activeElement), true, 'Cancel restores focus to the selected child');
      await destination.click();
      await guard.waitFor({ state: 'visible' });
      await page.locator('#inquiry-leave-page').click();
      await page.waitForURL(url => url.pathname === routeFor(locale, '/nodes'));
      await projectClosed(page);
      assert.equal(await linkTo(page.locator(desktopSelector), locale, '/nodes').getAttribute('aria-current'), 'page', 'Confirmed navigation selects Nodes');
    }));
  }

  if (widths.some(width => width < 1400)) {
    const width = widths.find(width => width < 1400);
    check(`${locale}: mobile Project keeps the inquiry guard above group and menu Escape`, () => withPage(`${locale}-mobile-inquiry-guard`, { width, height: 844 }, async page => {
      await visit(page, locale, '/support#inquiry');
      const body = page.locator('#inquiry-template');
      await page.locator('#inquiry-topic:not(:disabled)').waitFor();
      await body.fill('Unsent mobile Project regression fixture');
      const { menu, group } = await openMobile(page);
      const destination = linkTo(group, locale, '/nodes');
      await destination.focus();
      await pressKey(page, 'Enter');
      const guard = page.locator('#inquiry-leave-dialog');
      await guard.waitFor({ state: 'visible' });
      await pressKey(page, 'Escape');
      await guard.waitFor({ state: 'hidden' });
      assert.equal(await menu.isVisible(), true);
      assert.equal(await group.evaluate(element => element.open), true, 'Dismissing the inquiry guard leaves Project expanded');
      assert.equal(await destination.evaluate(element => element === document.activeElement), true);
      assert.equal(await body.inputValue(), 'Unsent mobile Project regression fixture');
      assert.equal(new URL(page.url()).pathname, routeFor(locale, '/support'));
      await closeMobileProject(page, group);
      assert.equal(await body.inputValue(), 'Unsent mobile Project regression fixture', 'All three Escape layers retain the unsent draft');
    }));
    check(`${locale}: mobile Project children navigate and same-page selection closes the menu`, () => withPage(`${locale}-mobile-navigation`, { width, height: 844 }, async page => {
      await visit(page, locale);
      let current = await openMobile(page);
      const flatChildren = await current.menu.locator(':scope > a').evaluateAll(elements => elements.map(element => new URL(element.href).pathname));
      assert.ok(childRoutes.every(route => !flatChildren.includes(routeFor(locale, route))), 'All Project destinations are nested under the native disclosure');
      const utilities = current.menu.locator('details[data-mobile-utilities]');
      assert.equal(await current.menu.locator('[data-menu-help-library]').isVisible(), false, 'Secondary site help starts folded');
      await utilities.locator(':scope > summary').click();
      assert.equal(await current.menu.locator('[data-menu-help-library]').isVisible(), true, 'Site help videos remain reachable after native expansion');
      await utilities.locator(':scope > summary').click();
      for (const route of childRoutes) {
        await linkTo(current.group, locale, route).click();
        await page.waitForURL(url => url.pathname === routeFor(locale, route));
        await mobileClosed(page);
        await page.waitForFunction(() => document.activeElement?.id === 'main-content');
        current = await openMobile(page);
        assert.equal(await current.group.getAttribute('data-project-active'), 'true', 'Mobile Project marks its active child group');
        assert.equal(await linkTo(current.group, locale, route).getAttribute('aria-current'), 'page');
        await linkTo(current.group, locale, route).click();
        await mobileClosed(page);
        await page.waitForFunction(() => document.activeElement?.id === 'main-content');
        if (route !== childRoutes.at(-1)) current = await openMobile(page);
      }
    }));
  }

  for (const width of widths) {
    check(`${locale}: ${width}px light and dark Project navigation fits`, () => withPage(`${locale}-${width}-layout`, { width, height: width < 1000 ? 844 : 900 }, async page => {
      await visit(page, locale, '/about');
      for (const mode of ['light', 'dark']) {
        await selectTheme(page, mode);
        const mobile = await page.locator('#menu-toggle').isVisible();
        const region = mobile ? (await openMobile(page)).group : await openProject(page);
        await fitHeader(page, `${locale}-${width}-${mode}`, region);
        await capture(page, `${locale}-${width}-${mode}-project-open`);
        if (mobile) await closeMobileProject(page, region);
        else { await pressKey(page, 'Escape'); await projectClosed(page); }
      }
    }));
  }

  if (widths.some(width => width >= 1400)) {
    check(`${locale}: 200 percent equivalent reflow keeps Project children usable`, () => withPage(`${locale}-200-percent-reflow`, { width: 1440, height: 900 }, async page => {
      // A 1440x900 window at 200% has 720x450 CSS px available. This verifies
      // responsive reflow only; it does not claim physical-device or browser zoom testing.
      await visit(page, locale, '/nodes');
      const desktop = await openProject(page);
      await linkTo(desktop, locale, '/nodes').focus();
      await page.setViewportSize({ width: 720, height: 450 });
      await projectClosed(page);
      await page.waitForFunction(() => document.activeElement?.id === 'menu-toggle');
      const { group } = await openMobile(page);
      await fitHeader(page, `${locale}-200-percent-equivalent-720x450`, group);
      const lastRoute = childRoutes.at(-1);
      const last = linkTo(group, locale, lastRoute);
      await last.scrollIntoViewIfNeeded();
      const box = await last.boundingBox();
      assert.ok(box && box.y >= 0 && box.y + box.height <= 451, 'Final Project child is reachable at 200% equivalent viewport');
      await capture(page, `${locale}-200-percent-equivalent-720x450`);
      await last.click();
      await page.waitForURL(url => url.pathname === routeFor(locale, lastRoute));
      await mobileClosed(page);
      const returned = await openMobile(page);
      await linkTo(returned.group, locale, lastRoute).focus();
      await page.setViewportSize({ width: 1440, height: 900 });
      await mobileClosed(page);
      await page.waitForFunction(selector => document.querySelector(`${selector} > summary`) === document.activeElement, desktopSelector);
      assert.equal(await desktop.isVisible(), true, 'Returning to desktop exposes the focused active Project parent');
    }));
  }
}

try {
  const selected = process.env.TEST_CASE ? tests.filter(test => test.name === process.env.TEST_CASE) : tests;
  assert.ok(selected.length, `Unknown TEST_CASE: ${process.env.TEST_CASE}`);
  for (const test of selected) {
    const started = Date.now();
    try { await test.run(); results.push({ name: test.name, status: 'PASS', ms: Date.now() - started }); console.log(`PASS ${test.name}`); }
    catch (error) { process.exitCode = 1; results.push({ name: test.name, status: 'FAIL', ms: Date.now() - started, message: error.stack || String(error) }); console.error(`FAIL ${test.name}: ${error.message}`); }
  }
  if (errors.length) {
    process.exitCode = 1;
    console.error(`FAIL browser runtime errors including cleanup: ${errors.length}`);
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: browser.browserType().name(), locales, widths, filter: process.env.TEST_CASE || null, zoomMethod: '1440x900 at 200% equivalent CSS viewport 720x450; responsive reflow only', results, errors, measurements, blockedRequests }, null, 2));
  console.log(`Project navigation report: ${output}`);
}
