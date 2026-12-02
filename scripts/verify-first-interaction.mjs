import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

// No application-readiness, font, load, or request-quiet wait precedes the first
// click. The held-script variant also opens native Project before hydration.
// A server-rendered unavailable enhancement is allowed: Playwright waits for its
// first actionable state while the script gate is released, then sends one real click.
// Held-script search first checks its usable native fallback, then releases JS
// before waiting for the enhanced button. Native navigation itself is covered
// by verify-global-search-loading.mjs with JavaScript disabled.
// Example: TEST_BROWSER_ENGINE=webkit TEST_BASE_URL=http://127.0.0.1:3017
// TEST_LOCALES=ko,en,zh-CN,ja,es,id,vi node scripts/verify-first-interaction.mjs
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3017').replace(/\/$/, '');
const origin = new URL(base).origin;
const supported = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || 'ko,en').split(',').map(value => value.trim()).filter(Boolean);
const modes = (process.env.TEST_INTERACTION_MODES || 'natural,held-scripts').split(',');
assert.ok(locales.length && locales.every(locale => supported.includes(locale)), 'Supported TEST_LOCALES required');
assert.ok(modes.length && modes.every(mode => ['natural', 'held-scripts'].includes(mode)), 'TEST_INTERACTION_MODES must be natural and/or held-scripts');
const output = path.resolve(process.env.TEST_REPORT_DIR || fileURLToPath(new URL('../test-results/findability-fixes-2026-11-03/first-interaction/', import.meta.url)));
const desktopSelector = 'details[data-project-navigation="desktop"]';
const scenarios = [
  { kind: 'menu', width: 390, route: '/about', selector: '#menu-toggle' },
  { kind: 'search', width: 390, route: '/', selector: '.global-search-toggle' },
  { kind: 'search', width: 1440, route: '/', selector: '.global-search-toggle' },
  { kind: 'project', width: 1440, route: '/about', selector: `${desktopSelector} > summary` },
];
const records = [], errors = [], blockedRequests = [];
const browser = await launchBrowser();
const observedAt = new Date().toISOString();
await fs.mkdir(output, { recursive: true });
const routeFor = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route === '/' && locale !== 'ko' ? '' : route}`;

function instrumentPage() {
  Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  window.__firstInteractionTrace = [];
  const record = (type, detail = {}) => window.__firstInteractionTrace.push({ t: performance.now(), type, ...detail });
  const identify = element => element?.closest?.('#menu-toggle') ? 'menu'
    : element?.closest?.('.global-search-toggle') ? 'search'
      : element?.closest?.('[data-project-navigation="desktop"] > summary') ? 'project' : null;
  document.addEventListener('click', event => {
    const kind = identify(event.target);
    if (kind) record('control-click', { kind, trusted: event.isTrusted, readyState: document.readyState });
  }, true);
  for (const method of ['showModal', 'close']) {
    const native = HTMLDialogElement.prototype[method];
    HTMLDialogElement.prototype[method] = function (...args) {
      if (this.id === 'global-search-dialog') record(`dialog-${method}`, { wasOpen: this.open, stack: new Error().stack });
      return native.apply(this, args);
    };
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLDetailsElement.prototype, 'open');
  Object.defineProperty(HTMLDetailsElement.prototype, 'open', {
    ...descriptor,
    set(value) {
      if (this.dataset.projectNavigation === 'desktop') record('project-open-set', { value, wasOpen: descriptor.get.call(this), stack: new Error().stack });
      return descriptor.set.call(this, value);
    },
  });
  new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && (mutation.target.id === 'menu-toggle' || mutation.target.id === 'global-search-dialog' || mutation.target.matches?.('.global-search-toggle, [data-project-navigation="desktop"]'))) {
        record('attribute', { target: mutation.target.id || mutation.target.className, name: mutation.attributeName, value: mutation.target.getAttribute(mutation.attributeName) });
      }
      if (mutation.type === 'childList') for (const [action, nodes] of [['added', mutation.addedNodes], ['removed', mutation.removedNodes]]) for (const node of nodes) {
        if (node.nodeType === 1 && (node.id === 'mobile-navigation' || node.querySelector?.('#mobile-navigation'))) record(`mobile-${action}`);
      }
    }
  }).observe(document, { subtree: true, attributes: true, childList: true, attributeFilter: ['open', 'disabled', 'inert', 'aria-expanded'] });
}

async function state(page) {
  return page.evaluate(selector => {
    const project = document.querySelector(selector), dialog = document.querySelector('#global-search-dialog');
    return {
      menuExpanded: document.querySelector('#menu-toggle')?.getAttribute('aria-expanded'),
      menuPresent: Boolean(document.querySelector('#mobile-navigation')),
      searchOpen: dialog?.open,
      searchModal: Boolean(dialog?.matches(':modal')),
      searchExpanded: document.querySelector('.global-search-toggle')?.getAttribute('aria-expanded'),
      projectOpen: project?.open,
      focusedId: document.activeElement?.id,
    };
  }, desktopSelector);
}

async function assertOpen(page, scenario) {
  const current = await state(page);
  if (scenario.kind === 'menu') {
    assert.equal(current.menuExpanded, 'true', 'The first enabled menu click reports expanded');
    assert.equal(current.menuPresent, true, 'The first enabled menu click leaves the menu mounted');
    assert.equal(await page.locator('#mobile-navigation').isVisible(), true, 'Mobile menu is visible');
  } else if (scenario.kind === 'search') {
    assert.equal(current.searchOpen, true, 'The first enabled search click leaves dialog.open true');
    assert.equal(current.searchModal, true, 'Search is a native modal, not merely CSS-visible');
    assert.equal(current.searchExpanded, 'true', 'Search toggle reports expanded');
    assert.equal(current.focusedId, 'global-search-input', 'Search input receives initial focus');
  } else {
    assert.equal(current.projectOpen, true, 'Native Project remains open across initial hydration');
    assert.equal(await page.locator(`${desktopSelector} a`).first().isVisible(), true, 'Project destination is visible');
  }
  return current;
}

async function assertClosed(page, kind) {
  await page.waitForFunction(kind => kind === 'menu'
    ? !document.querySelector('#mobile-navigation') && document.querySelector('#menu-toggle')?.getAttribute('aria-expanded') === 'false'
    : kind === 'search'
      ? !document.querySelector('#global-search-dialog')?.open && document.querySelector('.global-search-toggle')?.getAttribute('aria-expanded') === 'false'
      : !document.querySelector('[data-project-navigation="desktop"]')?.open, kind);
}

async function verifyReadyBehavior(page, scenario) {
  const control = page.locator(scenario.selector);
  await pressKey(page, 'Escape');
  await assertClosed(page, scenario.kind);
  assert.equal(await control.evaluate(element => element === document.activeElement), true, 'Escape returns focus to the opening control');
  if (scenario.kind === 'search') {
    const shortcut = process.platform === 'darwin' ? 'Meta+k' : 'Control+k';
    await page.keyboard.press(shortcut);
    await page.locator('#global-search-dialog').waitFor({ state: 'visible' });
    const input = page.locator('#global-search-input');
    await input.fill('OSEY');
    await page.locator('.global-search-result').first().waitFor({ state: 'visible' });
    const before = await input.getAttribute('aria-activedescendant');
    await pressKey(page, 'ArrowDown');
    await page.waitForFunction(before => document.querySelector('#global-search-input')?.getAttribute('aria-activedescendant') !== before, before);
    await pressKey(page, 'Escape');
    await assertClosed(page, 'search');
    assert.equal(await control.evaluate(element => element === document.activeElement), true, 'Keyboard search dismissal restores the opener');
    await control.click();
    await page.locator('#global-search-dialog').waitFor({ state: 'visible' });
    await page.locator('.global-search-heading > button').click();
    await assertClosed(page, 'search');
  } else {
    await control.focus();
    await pressKey(page, 'Enter');
    if (scenario.kind === 'menu') {
      await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
      await control.click();
      await assertClosed(page, 'menu');
      await control.focus();
      await pressKey(page, 'Space');
      await page.locator('#mobile-navigation').waitFor({ state: 'visible' });
    } else {
      await page.waitForFunction(selector => document.querySelector(selector)?.open, desktopSelector);
      await pressKey(page, 'Tab');
      assert.equal(await page.locator(`${desktopSelector} a`).first().evaluate(element => element === document.activeElement), true, 'Tab enters the first Project destination');
      await pressKey(page, 'Escape');
      await assertClosed(page, 'project');
      await control.focus();
      await pressKey(page, 'Space');
      await page.waitForFunction(selector => document.querySelector(selector)?.open, desktopSelector);
      // The heading's center may lie under the desktop popup. Its leading edge
      // remains outside the header, so use a real unobscured pointer target.
      await page.locator('main h1').first().click({ position: { x: 1, y: 1 } });
      await assertClosed(page, 'project');
      return;
    }
    await pressKey(page, 'Escape');
    await assertClosed(page, scenario.kind);
  }
}

async function runCase(locale, mode, scenario) {
  const name = `${locale}-${mode}-${scenario.kind}-${scenario.width}`;
  const record = { name, locale, mode, kind: scenario.kind, width: scenario.width, status: 'FAIL', errors: [], heldScripts: [] };
  records.push(record);
  const context = await browser.newContext({ viewport: { width: scenario.width, height: 900 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(10000);
  context.setDefaultNavigationTimeout(15000);
  await context.addInitScript(instrumentPage);
  let releaseScripts;
  const scriptGate = new Promise(resolve => { releaseScripts = resolve; });
  const routeFailures = [];
  await context.route('**/*', async route => {
    try {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /(?:^|\/)api(?:\/|$)/.test(url.pathname) || url.pathname.startsWith('/cdn-cgi/') || request.resourceType() === 'media') {
        blockedRequests.push({ name, method: request.method(), url: request.url(), resource: request.resourceType() });
        await route.abort('blockedbyclient');
      } else {
        if (mode === 'held-scripts' && request.resourceType() === 'script' && url.pathname.startsWith('/_next/')) {
          record.heldScripts.push(url.pathname);
          await scriptGate;
        }
        await route.continue();
      }
    } catch (error) { routeFailures.push(error.stack || String(error)); }
  });
  const page = await context.newPage();
  page.on('pageerror', error => {
    const entry = { name, url: page.url(), message: error.message, stack: error.stack };
    errors.push(entry);
    record.errors.push(entry);
  });
  let failure;
  const started = Date.now();
  try {
    const destination = routeFor(locale, scenario.route);
    await assertDocumentResponse(await navigateDocument(page, base + destination, { waitUntil: 'commit' }), destination);
    const heldSearch = mode === 'held-scripts' && scenario.kind === 'search';
    if (heldSearch) {
      const fallback = page.locator('a.global-search-fallback');
      await fallback.waitFor({ state: 'visible' });
      record.nativeFallback = { href: await fallback.getAttribute('href'), visible: true };
      assert.equal(record.nativeFallback.href, routeFor(locale, '/search'), 'Search has a native current-language destination before enhancement');
      assert.equal(await page.locator(scenario.selector).evaluate(element => element.hidden), true, 'The unavailable enhancement is hidden before hydration');
      await page.evaluate(() => window.__firstInteractionTrace.push({ t: performance.now(), type: 'scripts-released' }));
      releaseScripts();
    }
    const control = page.locator(scenario.selector);
    await control.waitFor({ state: 'visible' });
    record.before = await control.evaluate(element => ({ t: performance.now(), readyState: document.readyState, disabled: element.matches(':disabled'), inert: Boolean(element.closest('[inert]')), box: element.getBoundingClientRect().toJSON() }));
    const waitsForReadiness = record.before.disabled || record.before.inert;
    await page.evaluate(() => window.__firstInteractionTrace.push({ t: performance.now(), type: 'first-click-requested' }));
    // Start native trusted input before releasing scripts. Disabled/inert controls
    // are intentionally allowed to become actionable as hydration completes.
    const clicked = control.click();
    if (mode === 'held-scripts' && !heldSearch && !waitsForReadiness) {
      await clicked;
      record.beforeScriptRelease = await state(page);
      if (scenario.kind === 'project') assert.equal(record.beforeScriptRelease.projectOpen, true, 'Native Project opens before any application script is released');
    }
    if (!heldSearch) {
      await page.evaluate(() => window.__firstInteractionTrace.push({ t: performance.now(), type: 'scripts-released' }));
      releaseScripts();
    }
    await clicked;
    if (mode === 'held-scripts') assert.ok(record.heldScripts.length, 'The delayed-hydration fixture must actually hold application scripts');
    // Only the post-click observation settles requests. No second click can rescue
    // a dropped first click, and initial effect closures are observed in the trace.
    await page.waitForLoadState('load');
    await waitForDocumentRequests(page);
    record.afterHydration = await state(page);
    await assertOpen(page, scenario);
    const trace = await page.evaluate(() => window.__firstInteractionTrace);
    const first = trace.find(entry => entry.type === 'control-click' && entry.kind === scenario.kind);
    assert.ok(first?.trusted, 'The first action must produce trusted browser input');
    assert.equal(trace.filter(entry => entry.type === 'control-click' && entry.kind === scenario.kind).length, 1, 'Only one opening click occurred before the assertion');
    if (scenario.kind === 'project') assert.equal(trace.some(entry => entry.type === 'project-open-set' && entry.wasOpen && entry.value === false && entry.t >= first.t), false, 'No initial effect may close a natively opened Project menu');
    await page.screenshot({ path: path.join(output, `${name}-first-open.png`), animations: 'disabled' });
    await verifyReadyBehavior(page, scenario);
    assert.deepEqual(record.errors, [], 'No browser runtime errors');
    assert.deepEqual(routeFailures, [], 'No request interception errors');
    record.status = 'PASS';
  } catch (error) {
    failure = error;
    record.message = error.stack || String(error);
    process.exitCode = 1;
    console.error(`FAIL ${name}: ${error.message}`);
    try { await page.screenshot({ path: path.join(output, `${name}-failure.png`), animations: 'disabled', timeout: 5000 }); }
    catch (captureError) { record.captureError = captureError.stack || String(captureError); }
  } finally {
    releaseScripts();
    try { await waitForDocumentRequests(page); }
    catch (error) {
      record.cleanupError = error.stack || String(error);
      process.exitCode = 1;
      record.status = 'FAIL';
      if (!failure) console.error(`FAIL ${name} cleanup: ${error.message}`);
    }
    try { record.trace = await page.evaluate(() => window.__firstInteractionTrace); }
    catch (error) { record.traceError = error.stack || String(error); record.status = 'FAIL'; process.exitCode = 1; }
    if (record.errors.length || routeFailures.length) { record.status = 'FAIL'; process.exitCode = 1; }
    record.routeFailures = routeFailures;
    record.ms = Date.now() - started;
    await context.close();
    await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: browser.browserType().name(), browserVersion: browser.version(), observedAt, locales, modes, records, errors, blockedRequests }, null, 2));
    if (record.status === 'PASS') console.log(`PASS ${name}`);
  }
}

try {
  for (const locale of locales) for (const mode of modes) for (const scenario of scenarios) {
    const name = `${locale}-${mode}-${scenario.kind}-${scenario.width}`;
    if (!process.env.TEST_CASE || process.env.TEST_CASE === name) await runCase(locale, mode, scenario);
  }
  assert.ok(records.length, `Unknown TEST_CASE: ${process.env.TEST_CASE}`);
} finally {
  await browser.close();
  console.log(`First interaction report: ${output}`);
}
