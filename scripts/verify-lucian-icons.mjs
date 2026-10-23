import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const baseline = process.env.TEST_BASELINE === '1';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/lucian-icons/${baseline ? 'before' : local ? 'local' : 'public'}-${engine}`);
const widths = (process.env.TEST_WIDTHS || '320,390,430,1440').split(',').map(Number);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const savedKey = 'odyssey-osey-saved-guides-v1';
const themeKey = 'odyssey-concept-theme';
const readingKey = 'odyssey-osey-reading-progress-v1';
const results = [], errors = [], transportFailures = [], privacyRequests = [], blockedOptionalScripts = [], remoteScripts = [], routeObservations = [], requestHeaders = [], screenshots = [], measurements = [];
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translate = (locale, value) => locale === 'ko' ? value : dictionaries[locale]?.[value] || value;
const routeFor = (locale, route = '/') => `${locale === 'ko' ? '' : '/' + locale}${locale !== 'ko' && route === '/' ? '' : route}`;
const icon = (control, name) => control.locator(`[data-lucian-icon="${name}"]`);
const bookmark = page => page.locator('[data-guide-bookmark="wallet-check"]').first();
const recipient = page => page.locator('[data-recipient-copy]');
const composer = page => page.locator('#inquiry button[data-copy-status]:not([data-recipient-copy])');
const share = page => page.locator('.share-control').first();
const selected = name => !process.env.TEST_CASE || process.env.TEST_CASE.split('|').some(filter => name.includes(filter)) || /^(privacy:|transport:)/u.test(name);
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, options, run) {
  if (!selected(name)) return;
  if (options.localOnly && !local) { results.push({ name, status: 'SKIP', reason: 'Browser API/storage boundary fixtures run only on a local origin.' }); return; }
  let fixture;
  try {
    fixture = await createFixture(options);
    const detail = await run(fixture);
    results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1;
    if (fixture) await capture(fixture.page, `failure-${results.length}`).catch(() => {});
  } finally { if (fixture) await close(fixture); }
}
async function createFixture({ width = 390, theme = 'light', motion = 'reduce', mobile = false, clipboard = false, native = false, blockedStorage = false, moduleMode = 'normal', javaScriptEnabled = true, preference = theme } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, colorScheme: theme, reducedMotion: motion, isMobile: mobile, hasTouch: mobile, javaScriptEnabled, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  context.setDefaultTimeout(6000);
  const fixture = { context, page: null, outgoing: [], holds: [], moduleRequests: [], blocked: [], moduleMode, release: null, intercepted: new WeakMap() };
  let release, moduleObserved;
  fixture.firstModule = new Promise(resolve => { moduleObserved = resolve; });
  const gate = new Promise(resolve => { release = resolve; }); fixture.release = release;
  await context.addInitScript(({ origin, preference, themeKey, clipboard, native, blockedStorage }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin && preference !== null) localStorage.setItem(themeKey, preference);
    if (blockedStorage) Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked by local acceptance fixture', 'SecurityError'); } });
    const calls = window.__lucianAnimationCalls = [];
    const nativeAnimate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const host = this.getRootNode()?.host;
      if (host?.localName?.startsWith('lucian-')) calls.push({ icon: host.localName, state: host.getAttribute('state') });
      return nativeAnimate.apply(this, args);
    };
    const shifts = window.__lucianShifts = [];
    try { new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) shifts.push({ value: entry.value, sources: entry.sources?.map(source => source.node?.closest?.('[data-lucian-icon]')?.dataset.lucianIcon || null) }); }).observe({ type: 'layout-shift', buffered: true }); } catch { /* LayoutShift is not implemented in WebKit; geometry is checked in both engines. */ }
    if (clipboard) {
      const state = window.__lucianBoundary = { writes: [], pending: [], shares: [], sharePending: null };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: value => {
        state.writes.push(value);
        return new Promise((resolve, reject) => state.pending.push({ resolve, reject: () => reject(new DOMException('Clipboard permission denied by fixture', 'NotAllowedError')) }));
      } } });
      Object.defineProperty(navigator, 'share', { configurable: true, value: native ? data => {
        state.shares.push({ ...data, activation: navigator.userActivation?.isActive });
        return new Promise((resolve, reject) => { state.sharePending = { resolve, reject: name => reject(new DOMException(name, name)) }; });
      } : undefined });
    }
  }, { origin, preference, themeKey, clipboard, native, blockedStorage });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    const observation = { url: url.href, headers: await request.allHeaders(), action: 'continue' };
    if (url.origin === origin) { fixture.intercepted.set(request, observation); routeObservations.push(observation); }
    if (request.resourceType() === 'script' && url.hostname === 'static.cloudflareinsights.com') { blockedOptionalScripts.push(url.href); return route.abort(); }
    if (/\/api\/(?:usage|presence)(?:\/|$)|\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname) || /(^|\.)cloudflareinsights\.com$/u.test(url.hostname)) { privacyRequests.push(url.href); return route.abort(); }
    if (url.origin !== origin) {
      if (request.resourceType() === 'script') remoteScripts.push(url.href);
      if (request.isNavigationRequest() && /(^|\.)(?:youtube(?:-nocookie)?\.com)$/u.test(url.hostname)) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><title>YouTube transport isolated for icon QA</title><body>Video transport isolated</body></html>' });
      return route.abort();
    }
    if (moduleMode !== 'normal' && request.resourceType() === 'script') {
      const response = await route.fetch({ headers: observation.headers });
      const body = await response.text();
      // Definition object belongs to a vendored optional icon module, never the
      // app/bootstrap chunk. Match content so production hashed names are safe.
      const optionalIcon = /["']?id["']?\s*:\s*["'](?:sun|moon|bookmark|copy|menu|book)["']/u.test(body) && /["']?version["']?\s*:\s*["']2\.0\.13["']/u.test(body) && /["']?svg["']?\s*:/u.test(body);
      if (optionalIcon) {
        fixture.moduleRequests.push(url.href); moduleObserved();
        if (moduleMode === 'block') { fixture.blocked.push(url.href); observation.action = 'abort-optional-module'; return route.abort(); }
        fixture.holds.push(url.href); await gate;
      }
      observation.action = 'fulfill-from-origin'; return route.fulfill({ response });
    }
    return route.continue();
  });
  const page = await context.newPage(); fixture.page = page;
  page.on('request', request => { if (new URL(request.url()).origin === origin) fixture.outgoing.push(request); });
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) transportFailures.push({ url: response.url(), status: response.status() }); });
  return fixture;
}
async function close(fixture) {
  fixture.release();
  try { await waitForDocumentRequests(fixture.page); for (const request of fixture.outgoing) requestHeaders.push({ url: request.url(), headers: await request.allHeaders(), initialHeaders: request.headers(), intercepted: fixture.intercepted.get(request) || null, resourceType: request.resourceType(), redirectedFrom: request.redirectedFrom()?.url() || null, failure: request.failure() }); }
  catch (error) { transportFailures.push({ url: fixture.page.url(), message: error.message }); process.exitCode = 1; }
  finally { await fixture.context.close(); }
}
async function go(page, locale = 'ko', route = '/', { ready = true, waitUntil = 'networkidle' } = {}) {
  const target = base + routeFor(locale, route);
  const current = new URL(page.url()), next = new URL(target);
  let response;
  if (current.origin === next.origin && current.pathname === next.pathname && current.search === next.search) {
    await waitForDocumentRequests(page); response = await page.reload({ waitUntil });
  } else response = await navigateDocument(page, target, { waitUntil });
  await assertDocumentResponse(response, route);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await page.locator('main').waitFor(); await page.evaluate(() => document.fonts.ready);
  if (ready) await readyIcons(page);
  return response;
}
async function readyIcons(page) {
  await page.waitForFunction(() => { const icons = [...document.querySelectorAll('[data-lucian-icon]')]; return icons.length > 0 && icons.every(element => element.dataset.iconReady === 'true'); });
}
async function frames(page, count = 2) { await page.evaluate(count => new Promise(resolve => { const tick = () => --count <= 0 ? resolve() : requestAnimationFrame(tick); requestAnimationFrame(tick); }), count); }
async function capture(page, name) { const file = path.join(output, `${name}.png`); await page.screenshot({ path: file, animations: 'disabled' }); screenshots.push(file); }
async function fit(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'The page has no horizontal overflow'); }
async function neutralRecords(page) { assert.deepEqual(await page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [savedKey, readingKey]), [null, null], 'No saved/reading records are seeded for visual QA'); }
async function contract(control, name, state, ready = true) {
  const glyph = icon(control, name);
  assert.equal(await glyph.count(), 1, `Exactly one ${name} icon wrapper in its existing control`);
  assert.equal(await glyph.getAttribute('aria-hidden'), 'true', 'The icon is decorative');
  assert.equal(await glyph.getAttribute('data-icon-ready'), String(ready));
  if (state !== undefined) assert.equal(await glyph.getAttribute('data-icon-state'), state);
  const info = await glyph.evaluate(element => {
    const r = element.getBoundingClientRect();
    const candidates = [...element.querySelectorAll('.lucian-icon__glyph')];
    const visible = candidates.filter(child => getComputedStyle(child).display !== 'none' && getComputedStyle(child.parentElement).display !== 'none');
    const child = visible[0], c = child?.getBoundingClientRect();
    return { width: r.width, height: r.height, visible: visible.length, child: child?.localName, childWidth: c?.width, childHeight: c?.height, hidden: child?.getAttribute('aria-hidden'), tone: child?.getAttribute('tone'), state: child?.getAttribute('state'), size: child?.getAttribute('size'), animate: child?.getAttribute('animate'), nativeAnimate: typeof child?.animate, shadowSvg: child?.shadowRoot?.querySelectorAll('svg').length };
  });
  assert.equal(info.visible, 1, 'Exactly one displayed custom glyph or fallback, never both');
  assert.equal(info.child, ready ? `lucian-${name}` : 'svg'); assert.equal(info.hidden, 'true');
  if (info.width > 0) {
    assert.ok(Math.abs(info.width - info.height) <= 0.1 && info.width >= 14, 'The reserved icon is a readable square');
    assert.ok(Math.abs(info.width - info.childWidth) <= 0.1 && Math.abs(info.height - info.childHeight) <= 0.1, 'The fallback and glyph use the same reserved size');
  }
  if (ready) {
    assert.equal(info.tone, 'line'); assert.equal(info.shadowSvg, 1); assert.equal(info.nativeAnimate, 'function', 'The native animate method is never clobbered by React');
    assert.equal(info.animate, name === 'book' ? 'hover' : 'none', 'Motion remains limited to state changes or book intent');
    if (state !== undefined) assert.equal(info.state, state);
  }
  return info;
}
async function readable(control, expected) {
  assert.equal(await control.isVisible(), true);
  const text = `${await control.getAttribute('aria-label') || ''} ${await control.innerText()}`;
  assert.ok(text.trim(), 'The existing control keeps its readable name');
  if (expected) assert.ok(text.includes(expected), `Expected readable label ${expected}, got ${text}`);
  const box = await control.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44, 'The existing touch target stays at least 44px');
  assert.equal(await control.evaluate(element => element.scrollWidth > element.clientWidth + 1), false, 'Control text and glyph do not clip horizontally');
}
async function openMenu(page) { const button = page.locator('#menu-toggle'); await button.click(); await page.locator('#mobile-navigation').waitFor(); await contract(button, 'menu', 'open'); return button; }
async function showTheme(page) { if (page.viewportSize().width <= 760) await openMenu(page); return page.locator(`[data-theme-toggle="${page.viewportSize().width <= 760 ? 'menu' : 'header'}"]`); }
async function themeContract(control, mode, ready = true) {
  assert.equal(await control.evaluate(element => element.tagName), 'SELECT', 'Appearance is a native select');
  assert.equal(await control.inputValue(), mode, 'Current appearance mode is explicitly selected');
  assert.deepEqual(await control.locator('option').evaluateAll(options => options.map(option => option.value)), ['system', 'light', 'dark']);
  const plate = control.locator('..');
  if (await control.getAttribute('data-theme-toggle') === 'menu') {
    assert.equal(await plate.locator('[data-lucian-icon]').count(), 0, 'Mobile appearance is a labeled native control, not an action icon');
  } else if (mode === 'system') {
    assert.equal(await plate.locator('svg.lucide-monitor').count(), 1, 'Automatic appearance uses the current System icon');
    assert.equal(await plate.locator('[data-lucian-icon]').count(), 0);
  } else {
    await contract(plate, mode === 'light' ? 'sun' : 'moon', undefined, ready);
  }
}

async function waitState(control, value) { await control.page().waitForFunction(({ selector, value }) => document.querySelector(selector)?.dataset.copyStatus === value, { selector: await control.evaluate(element => element.hasAttribute('data-recipient-copy') ? '[data-recipient-copy]' : element.closest('.share-control') ? '.share-control button[data-copy-status]' : '#inquiry button[data-copy-status]:not([data-recipient-copy])'), value }); }
async function settleCopy(page, rejected = false) { await page.evaluate(rejected => { const pending = window.__lucianBoundary.pending.shift(); if (!pending) throw new Error('Expected deferred clipboard request'); rejected ? pending.reject() : pending.resolve(); }, rejected); }
async function clipboardContract(fixture, kind) {
  const { page } = fixture;
  await go(page, 'ko', kind === 'share' ? '/guides/wallet-check' : '/support#inquiry');
  if (kind !== 'share') await page.waitForFunction(() => !document.querySelector('#inquiry-template').disabled);
  if (kind === 'composer') await page.locator('#inquiry-template').fill('Acceptance fixture draft; no email is sent.');
  const button = kind === 'share' ? share(page).locator('button').first() : kind === 'recipient' ? recipient(page) : composer(page);
  await contract(button, 'copy', 'idle');
  const before = await button.boundingBox();
  await button.click(); await waitState(button, 'pending'); await contract(button, 'copy', 'idle');
  assert.equal(await button.isDisabled(), true); assert.equal(await button.getAttribute('aria-busy'), 'true');
  assert.equal(await icon(button, 'copy').getAttribute('data-icon-state'), 'idle', 'Unresolved clipboard promises never show copied');
  await button.dispatchEvent('click'); assert.equal(await page.evaluate(() => window.__lucianBoundary.writes.length), 1, 'Pending copy retains its duplicate-call lock');
  await settleCopy(page, true); await waitState(button, 'error'); await contract(button, 'copy', 'idle');
  const feedback = kind === 'share' ? share(page).getByRole('status') : kind === 'recipient' ? page.locator('[data-recipient-copy-feedback]') : page.locator('.inquiry-copy-status');
  assert.ok((await feedback.innerText()).trim(), 'Rejected clipboard copy retains truthful fallback text');
  if (kind === 'share') assert.equal(await share(page).getByRole('textbox').inputValue(), page.url());
  await button.click(); await waitState(button, 'pending'); await settleCopy(page); await waitState(button, 'success'); await contract(button, 'copy', 'copied');
  const payloads = await page.evaluate(() => window.__lucianBoundary.writes);
  assert.equal(payloads.length, 2);
  if (kind === 'share') assert.equal(payloads.at(-1), page.url());
  if (kind === 'recipient') { assert.equal(payloads.at(-1), '0sey7ya@gmail.com'); assert.equal(await page.locator('#inquiry-template').inputValue(), ''); assert.equal(await composer(page).getAttribute('data-copy-status'), 'idle'); }
  if (kind === 'composer') assert.ok(payloads.at(-1).includes('Acceptance fixture draft; no email is sent.'));
  const after = await button.boundingBox(); assert.equal(after.height, before.height, 'Changing copy state does not change control height');
  await fit(page); await capture(page, `${kind}-copied`);
}

try {
  if (baseline) {
    await check('RED home: Lucian theme menu and Academy book are present', { width: 390 }, async ({ page }) => {
      await go(page, 'ko', '/', { ready: false }); await capture(page, 'before-home-390'); await neutralRecords(page);
      assert.equal(await page.locator('#menu-toggle [data-lucian-icon="menu"]').count(), 1, 'Approved Lucian menu replaces the existing glyph');
      assert.equal(await page.locator('[data-theme-toggle="header"]').locator('..').locator('[data-lucian-icon="sun"]').count(), 1, 'Current light appearance uses the approved Lucian sun');
      assert.equal(await page.locator('.hero-feature .feature-status [data-lucian-icon="book"]').count(), 1, 'Approved decorative Lucian book is present');
    });
    await check('RED guide: Lucian bookmark and copy controls are present', { width: 1440 }, async ({ page }) => {
      await go(page, 'ko', '/guides/wallet-check', { ready: false }); await capture(page, 'before-guide-1440'); await neutralRecords(page);
      assert.equal(await icon(bookmark(page), 'bookmark').count(), 1, 'Approved Lucian bookmark is present');
      assert.equal(await icon(share(page), 'copy').count(), 1, 'Approved Lucian copy is present');
    });
  } else {
    for (const width of widths) for (const theme of ['light', 'dark']) await check(`presentation ${width} ${theme}: all five approved placements fit`, { width, theme }, async ({ page }) => {
      await go(page); const feature = page.locator('.hero-feature'); await contract(feature.locator('.feature-status'), 'book');
      const themeControl = await showTheme(page); await themeContract(themeControl, theme); await readable(themeControl, '화면 모드');
      if (width <= 760) { await contract(page.locator('#menu-toggle'), 'menu', 'open'); await pressKey(page, 'Escape'); await contract(page.locator('#menu-toggle'), 'menu', 'closed'); }
      await fit(page); await neutralRecords(page); await capture(page, `${width}-${theme}-home`); await capture(feature, `${width}-${theme}-academy-card`);
      await go(page, 'ko', '/guides/wallet-check'); await contract(bookmark(page), 'bookmark', 'off'); await readable(bookmark(page), '나중에 읽기'); await contract(share(page), 'copy', 'idle'); await readable(share(page).locator('button').first(), '주소 복사');
      await go(page, 'ko', '/support#inquiry'); await contract(recipient(page), 'copy', 'idle'); await contract(composer(page), 'copy', 'idle'); await readable(recipient(page)); await readable(composer(page), '문의 문구 복사'); await fit(page); await neutralRecords(page);
      measurements.push({ width, theme, wrappers: await page.locator('[data-lucian-icon]').count() });
    });
    for (const locale of locales) await check(`locale ${locale} 320: affected names and controls remain readable`, { width: 320 }, async ({ page }) => {
      await go(page, locale); await readable(page.locator('.hero-feature'), translate(locale, '학습 요약 읽기'));
      const themeControl = await showTheme(page); await themeContract(themeControl, 'light'); await readable(themeControl, translate(locale, '화면 모드')); await pressKey(page, 'Escape');
      await go(page, locale, '/guides/wallet-check'); await readable(bookmark(page), translate(locale, '나중에 읽기')); await readable(share(page).locator('button').first(), translate(locale, '주소 복사'));
      await go(page, locale, '/support#inquiry'); await readable(recipient(page)); await readable(composer(page), translate(locale, '문의 문구 복사')); await contract(recipient(page), 'copy', 'idle'); await contract(composer(page), 'copy', 'idle'); await fit(page); await neutralRecords(page);
    });
    await check('theme: native selection persists and explicit preference survives system changes', { width: 1440, preference: null }, async ({ page }) => {
      await go(page); const control = page.locator('select[data-theme-toggle="header"]'); await themeContract(control, 'system');
      await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); await readyIcons(page); await themeContract(control, 'system');
      await selectTheme(page, 'light'); await readyIcons(page); await themeContract(control, 'light');
      assert.equal(await control.evaluate(element => document.activeElement === element), true, 'Native selection preserves keyboard focus');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), themeKey), 'light');
      await page.emulateMedia({ colorScheme: 'light' }); await page.emulateMedia({ colorScheme: 'dark' }); assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      await go(page); assert.equal(await page.locator('html').getAttribute('data-theme'), 'light'); await themeContract(control, 'light');
      await selectTheme(page, 'dark'); await readyIcons(page); await themeContract(control, 'dark'); assert.equal(await page.evaluate(key => localStorage.getItem(key), themeKey), 'dark');
      await selectTheme(page, 'system'); await readyIcons(page); await themeContract(control, 'system'); assert.equal(await page.evaluate(key => localStorage.getItem(key), themeKey), 'system');
      await page.emulateMedia({ colorScheme: 'light' }); await page.waitForFunction(() => document.documentElement.dataset.theme === 'light'); await themeContract(control, 'system');
    });
    await check('menu: keyboard state Escape and existing link navigation close correctly', { width: 390 }, async ({ page }) => {
      await go(page); const button = page.locator('#menu-toggle'); await contract(button, 'menu', 'closed'); await button.focus(); await pressKey(page, 'Enter'); await page.locator('#mobile-navigation').waitFor(); await contract(button, 'menu', 'open');
      await pressKey(page, 'Escape'); await page.waitForFunction(() => !document.querySelector('#mobile-navigation')); await contract(button, 'menu', 'closed'); assert.equal(await button.evaluate(element => document.activeElement === element), true);
      await openMenu(page); const themeControl = page.locator('select[data-theme-toggle="menu"]'); await themeControl.focus(); await themeControl.selectOption('dark'); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); await readyIcons(page); await themeContract(themeControl, 'dark'); assert.equal(await themeControl.evaluate(element => document.activeElement === element), true, 'Selecting the native appearance keeps keyboard focus'); assert.equal(await page.evaluate(key => localStorage.getItem(key), themeKey), 'dark');
      await page.locator('#mobile-navigation a[href="/guides"]').click(); await page.waitForURL(url => url.pathname === '/guides'); await page.waitForFunction(() => !document.querySelector('#mobile-navigation')); await contract(button, 'menu', 'closed');
    });
    await check('bookmark: actual save reload and keyboard undo follow on and off', { width: 390, motion: 'no-preference', localOnly: true }, async ({ page }) => {
      await go(page, 'ko', '/guides/wallet-check'); const button = bookmark(page); await contract(button, 'bookmark', 'off'); await button.focus(); await pressKey(page, 'Space'); await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]').getAttribute('aria-pressed') === 'true'); await contract(button, 'bookmark', 'on');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '["wallet-check"]'); await go(page, 'ko', '/guides/wallet-check'); await contract(button, 'bookmark', 'on');
      assert.deepEqual(await page.evaluate(() => window.__lucianAnimationCalls), [], 'A restored saved state starts settled with no initial state animation');
      await button.focus(); await pressKey(page, 'Enter'); await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]').getAttribute('aria-pressed') === 'false'); await contract(button, 'bookmark', 'off'); assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '[]');
    });
    await check('storage fallback: real bookmark remains operable when storage access is blocked', { width: 390, blockedStorage: true, localOnly: true }, async ({ page }) => {
      await go(page, 'ko', '/guides/wallet-check'); await bookmark(page).click(); await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]').getAttribute('aria-pressed') === 'true'); await contract(bookmark(page), 'bookmark', 'on');
      assert.ok((await bookmark(page).locator('..').getByRole('status').innerText()).includes('이 탭에서만')); await bookmark(page).click(); await page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]').getAttribute('aria-pressed') === 'false'); await contract(bookmark(page), 'bookmark', 'off');
    });
    for (const kind of ['share', 'recipient', 'composer']) await check(`clipboard ${kind}: deferred reject and success never show false copied`, { width: 390, clipboard: true, localOnly: true }, fixture => clipboardContract(fixture, kind));
    await check('native share: existing share stays native and only explicit fallback uses copy', { width: 390, mobile: true, clipboard: true, native: true, localOnly: true }, async ({ page }) => {
      await go(page, 'ko', '/guides/wallet-check'); const control = share(page); await control.getByRole('button', { name: '공유하기', exact: true }).waitFor(); assert.equal(await control.locator('[data-lucian-icon="copy"]').count(), 0, 'Native Share2 is unchanged');
      await control.getByRole('button', { name: '공유하기', exact: true }).click(); assert.deepEqual(await page.evaluate(() => window.__lucianBoundary.shares), [{ title: await page.title(), url: page.url(), activation: true }]); assert.deepEqual(await page.evaluate(() => window.__lucianBoundary.writes), []);
      await page.evaluate(() => window.__lucianBoundary.sharePending.reject('AbortError')); await page.waitForFunction(() => document.querySelector('.share-control button').disabled === false); assert.equal(await control.getByRole('status').innerText(), '');
      await control.getByRole('button', { name: '공유하기', exact: true }).click(); await page.evaluate(() => window.__lucianBoundary.sharePending.reject('NotAllowedError')); await control.getByRole('button', { name: '주소 복사', exact: true }).waitFor(); const button = control.locator('button').nth(1); await readyIcons(page); await contract(button, 'copy', 'idle'); assert.deepEqual(await page.evaluate(() => window.__lucianBoundary.writes), []);
      await button.click(); await settleCopy(page); await page.waitForFunction(() => document.querySelectorAll('.share-control button')[1].dataset.copyStatus === 'success'); await contract(button, 'copy', 'copied');
    });
    await check('motion: idle icons do not loop and reduced motion includes pointer press', { width: 1440, motion: 'no-preference' }, async ({ page }) => {
      await go(page); const feature = page.locator('.hero-feature'), glyph = icon(feature, 'book'); await page.mouse.move(0, 0);
      const activeAnimations = () => page.locator('[data-lucian-icon]').evaluateAll(elements => elements.flatMap(element => [...element.querySelectorAll('.lucian-icon__glyph')].flatMap(child => child.shadowRoot ? child.shadowRoot.getAnimations({ subtree: true }) : child.getAnimations({ subtree: true }))).filter(animation => ['running', 'pending'].includes(animation.playState)).map(animation => ({ playState: animation.playState, iterations: animation.effect?.getTiming().iterations })));
      assert.deepEqual(await activeAnimations(), [], 'Idle icons have no active animation');
      assert.deepEqual(await page.evaluate(() => window.__lucianAnimationCalls), [], 'Initial connection does not trigger state or effect animation');
      await feature.hover(); assert.equal(await feature.getAttribute('href'), '/academy/01'); await contract(feature, 'book');
      assert.ok((await page.evaluate(() => window.__lucianAnimationCalls)).some(call => call.icon === 'lucian-book'), 'Hovering the existing Academy link plays its decorative book effect');
      await page.waitForFunction(() => [...document.querySelectorAll('[data-lucian-icon]')].every(element => [...element.querySelectorAll('.lucian-icon__glyph')].every(child => !child.shadowRoot || child.shadowRoot.getAnimations({ subtree: true }).every(animation => !['running', 'pending'].includes(animation.playState)))));
      assert.deepEqual(await activeAnimations(), [], 'Intent-triggered book animation finishes rather than loops');
      await page.emulateMedia({ reducedMotion: 'reduce' }); const beforeReduced = await page.evaluate(() => window.__lucianAnimationCalls.length); await page.mouse.move(0, 0); await feature.hover(); await glyph.dispatchEvent('pointerdown', { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 }); await glyph.dispatchEvent('pointerup', { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0 }); assert.deepEqual(await activeAnimations(), [], 'Reduced-motion hover and press create no active icon animation');
      await selectTheme(page, 'dark'); await readyIcons(page); assert.deepEqual(await activeAnimations(), [], 'Reduced-motion theme state change creates no active icon animation');
      assert.equal(await page.evaluate(() => window.__lucianAnimationCalls.length), beforeReduced, 'Reduced-motion pointer and state interactions invoke no Web Animation');
      await feature.focus(); await pressKey(page, 'Enter'); await page.waitForURL(url => url.pathname === '/academy/01'); await page.locator('main').waitFor();
    });
    await check('optional modules: loading keeps geometry and blocked imports keep usable fallbacks', { width: 390, moduleMode: 'hold', localOnly: true }, async fixture => {
      const { page } = fixture; await go(page, 'ko', '/', { ready: false, waitUntil: 'domcontentloaded' }); await page.locator('.hero-feature [data-lucian-icon="book"]').waitFor(); await page.waitForFunction(() => document.querySelector('.hero-feature [data-lucian-icon="book"]').dataset.iconReady === 'false');
      await bounded(fixture.firstModule, 'Optional icon module was not requested');
      assert.ok(fixture.holds.length > 0, 'The fixture holds an actual optional icon chunk'); const before = await contract(page.locator('.hero-feature'), 'book', undefined, false); const buttonBefore = await page.locator('#menu-toggle').boundingBox(); await capture(page, 'module-loading-fallback');
      fixture.release(); await readyIcons(page); const after = await contract(page.locator('.hero-feature'), 'book'); const buttonAfter = await page.locator('#menu-toggle').boundingBox(); assert.equal(after.width, before.width); assert.equal(after.height, before.height); assert.deepEqual(buttonAfter, buttonBefore, 'Replacing a fallback never shifts the menu target');
      const shifts = await page.evaluate(() => window.__lucianShifts); assert.equal(shifts.filter(shift => shift.sources?.some(Boolean)).reduce((sum, shift) => sum + shift.value, 0), 0, 'Icon replacement creates no observed layout shift');
      const blocked = await createFixture({ width: 390, moduleMode: 'block', clipboard: true });
      try {
        await go(blocked.page, 'ko', '/guides/wallet-check', { ready: false }); assert.ok(blocked.blocked.length > 0, 'The fixture blocks an actual optional icon chunk'); await contract(bookmark(blocked.page), 'bookmark', 'off', false); await bookmark(blocked.page).click(); await blocked.page.waitForFunction(() => document.querySelector('[data-guide-bookmark="wallet-check"]').getAttribute('aria-pressed') === 'true'); await contract(bookmark(blocked.page), 'bookmark', 'on', false);
        const copyButton = share(blocked.page).locator('button').first(); await copyButton.click(); await settleCopy(blocked.page); await waitState(copyButton, 'success'); await contract(copyButton, 'copy', 'copied', false); await openMenuFallback(blocked.page); await fit(blocked.page); await capture(blocked.page, 'module-blocked-fallback');
      } finally { await close(blocked); }
      return { held: fixture.moduleRequests.length };
    });
    await check('SSR and approved identity: decorative book preserves link photo and server fallback', { width: 1440, javaScriptEnabled: false }, async ({ page }) => {
      const response = await go(page, 'ko', '/', { ready: false }); const feature = page.locator('.hero-feature'); await contract(feature.locator('.feature-status'), 'book', undefined, false); assert.equal(await feature.getAttribute('href'), '/academy/01'); assert.equal(await feature.getAttribute('aria-label'), 'OSEY Academy 첫 번째 이야기 학습 내용 읽기'); assert.equal(await feature.locator('a,button,input,select,textarea').count(), 0); assert.doesNotMatch(await feature.ariaSnapshot(), /lucian|book|icon/iu, 'The book adds no accessible name or independent action');
      assert.ok((await response.text()).includes('data-lucian-icon="book"'), 'Server HTML contains the same-size decorative fallback');
      const image = feature.locator('img'); await image.evaluate(element => element.decode()); const src = await image.evaluate(element => element.currentSrc); const approved = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8')).outputs.find(item => new URL(src).pathname === item.file.replace(/^public/u, '')); assert.ok(approved, 'The image retains an approved source');
      const imageResponse = await page.context().request.get(src); assert.equal(createHash('sha256').update(await imageResponse.body()).digest('hex'), approved.sha256, 'The approved photograph bytes are unchanged'); await fit(page);
    });
  }
  if (selected('privacy: DNT GPC no counting requests and no remote icon scripts')) {
    const name = 'privacy: DNT GPC no counting requests and no remote icon scripts';
    try { assert.deepEqual(privacyRequests, [], 'An opted-out fixture must never even attempt usage, presence, or RUM'); assert.deepEqual(remoteScripts, [], 'Icons never import scripts from a CDN'); assert.ok(requestHeaders.length > 0);
    for (const observation of routeObservations) { assert.equal(observation.headers.dnt, '1', `${observation.url}: routed DNT`); assert.equal(observation.headers['sec-gpc'], '1', `${observation.url}: routed GPC`); }
    for (const item of requestHeaders) {
      // JavaScript-disabled Chromium can emit an internal script request that
      // is denied by the browser before interception or network transport.
      if (item.intercepted) { assert.equal(item.intercepted.headers.dnt, '1', `${item.url}: DNT before interception`); assert.equal(item.intercepted.headers['sec-gpc'], '1', `${item.url}: GPC before interception`); }
      if (!item.headers.dnt && !item.headers['sec-gpc']) { assert.equal(item.intercepted, null, 'A browser-denied request never reaches interception'); assert.equal(item.failure?.errorText, 'csp', `${item.url}: only browser-denied script metadata may lack headers`); assert.equal(item.resourceType, 'script'); continue; }
      assert.equal(item.headers.dnt, '1', `${item.url}: actual DNT`); assert.equal(item.headers['sec-gpc'], '1', `${item.url}: actual GPC`);
    } results.push({ name, status: 'PASS', requests: requestHeaders.length }); console.log(`PASS ${name}`); }
    catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
  }
  const name = 'transport: no runtime HTTP or strict document-settle failures';
  try { assert.deepEqual(errors, []); assert.deepEqual(transportFailures, []); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, local, engine, baseline, widths, locales, results, errors, transportFailures, privacyRequests, blockedOptionalScripts, remoteScripts, routeObservations, requestHeaders, measurements, screenshots }, null, 2) + '\n');
}
async function bounded(promise, message) { let timer; try { await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), 6000); })]); } finally { clearTimeout(timer); } }
async function openMenuFallback(page) { await page.locator('#menu-toggle').click(); await page.locator('#mobile-navigation').waitFor(); await contract(page.locator('#menu-toggle'), 'menu', 'open', false); const themeControl = page.locator('select[data-theme-toggle="menu"]'); await themeControl.selectOption('dark'); await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark'); await waitForDocumentRequests(page); await themeContract(themeControl, 'dark', false); await pressKey(page, 'Escape'); await contract(page.locator('#menu-toggle'), 'menu', 'closed', false); }
