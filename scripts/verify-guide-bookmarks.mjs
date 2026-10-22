import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/guide-bookmarks');
const key = 'odyssey-osey-saved-guides-v1';
const title = '시작 전 지갑·주소 확인';
const errors = [], results = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(page, route = '/guides/wallet-check') {
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1080 }, ...options });
  context.setDefaultTimeout(10_000);
  await context.addInitScript(key => {
    const state = { hold: false, pending: [], observed: [] };
    window.__guideBookmarkRegression = state;
    window.addEventListener('storage', event => {
      if (event.key !== key && event.key !== null) return;
      state.observed.push({ key: event.key, newValue: event.newValue });
      if (!state.hold) return;
      state.pending.push({ key: event.key, oldValue: event.oldValue, newValue: event.newValue, url: event.url, storageArea: event.storageArea });
      event.stopImmediatePropagation();
    }, { capture: true });
  }, key);
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const page = await context.newPage();
  await goto(page);
  return { context, page };
}
function bookmark(page, id = 'wallet-check') { return page.locator(`button[data-guide-bookmark="${id}"]`); }
async function pressed(page, saved, id = 'wallet-check') {
  await page.waitForFunction(({ id, saved }) => document.querySelector(`button[data-guide-bookmark="${id}"]`)?.getAttribute('aria-pressed') === String(saved), { id, saved });
}
async function external(target, source, raw) {
  const previous = await target.evaluate(() => window.__guideBookmarkRegression.observed.length);
  await source.evaluate(({ key, raw }) => raw === null ? localStorage.clear() : localStorage.setItem(key, raw), { key, raw });
  await target.waitForFunction(previous => window.__guideBookmarkRegression.observed.length > previous, previous);
}
async function returnToLibrary(page) {
  await page.locator('.guide-breadcrumb a').click();
  await page.waitForURL(url => url.pathname === '/guides');
}
async function openWalletGuide(page) {
  await page.locator('.library-results h3 a').filter({ hasText: title }).click();
  await page.waitForURL(url => url.pathname === '/guides/wallet-check');
}

try {
  await check('Detail bookmark names its guide, saves only its ID, survives reload, and undoes by keyboard', async () => {
    const { context, page } = await fixture();
    try {
      // This first assertion is the intentional browser RED before bookmark UI exists.
      assert.equal(await bookmark(page).count(), 1, 'guide detail must expose its later-reading bookmark');
      assert.match(await bookmark(page).getAttribute('aria-label'), new RegExp(title));
      await pressed(page, false);
      assert.equal((await bookmark(page).innerText()).trim(), '나중에 읽기');
      await bookmark(page).focus();
      await pressKey(page, 'Space');
      await pressed(page, true);
      assert.equal((await bookmark(page).innerText()).trim(), '저장됨');
      assert.equal(await page.evaluate(key => localStorage.getItem(key), key), '["wallet-check"]');
      await page.reload({ waitUntil: 'networkidle' });
      await pressed(page, true);
      await page.screenshot({ path: path.join(output, 'detail-saved-desktop.png'), fullPage: true, animations: 'disabled' });
      await bookmark(page).focus();
      await pressKey(page, 'Enter');
      await pressed(page, false);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), key), '[]');
      const box = await bookmark(page).boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, 'bookmark needs a 44px touch target');
    } finally { await context.close(); }
  });

  await check('Library and detail share the same bookmark through client navigation', async () => {
    const { context, page } = await fixture();
    try {
      await bookmark(page).click();
      await returnToLibrary(page);
      await pressed(page, true);
      await bookmark(page).click();
      await pressed(page, false);
      await openWalletGuide(page);
      await pressed(page, false);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), key), '[]');
    } finally { await context.close(); }
  });

  await check('Other-tab changes ignore unknown IDs and clear updates visible bookmarks', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source);
      for (const [raw, saved] of [
        ['["wallet-check","unknown","wallet-check",1]', true],
        ['{broken', false],
        ['{"wallet-check":true}', false],
        ['["wallet-check"]', true],
        [null, false],
      ]) {
        await external(target, source, raw);
        await pressed(target, saved);
      }
    } finally { await context.close(); }
  });

  await check('A delayed other-tab event preserves a newer local bookmark and the next undo', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source, '/guides/node-basics');
      await target.evaluate(() => { window.__guideBookmarkRegression.hold = true; });
      await bookmark(source, 'node-basics').click();
      await target.waitForFunction(() => window.__guideBookmarkRegression.pending.length === 1);
      await bookmark(target).click();
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["wallet-check","node-basics"]');
      await target.evaluate(() => {
        const state = window.__guideBookmarkRegression;
        state.hold = false;
        for (const event of state.pending.splice(0)) window.dispatchEvent(new StorageEvent('storage', event));
      });
      await pressed(target, true);
      await bookmark(target).click();
      await pressed(target, false);
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["node-basics"]');
    } finally { await context.close(); }
  });

  await check('A delayed event cannot erase a quota-failed save, while a later real clear still resets it', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source, '/guides/node-basics');
      await target.evaluate(() => { window.__guideBookmarkRegression.hold = true; });
      await bookmark(source, 'node-basics').click();
      await target.waitForFunction(() => window.__guideBookmarkRegression.pending.length === 1);
      await target.evaluate(key => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === key) throw new DOMException('Bookmark write blocked', 'QuotaExceededError');
          return setItem.call(this, name, value);
        };
      }, key);
      await bookmark(target).click();
      await pressed(target, true);
      assert.equal(await target.evaluate(key => localStorage.getItem(key), key), '["node-basics"]');
      await target.evaluate(() => {
        const state = window.__guideBookmarkRegression;
        state.hold = false;
        for (const event of state.pending.splice(0)) window.dispatchEvent(new StorageEvent('storage', event));
      });
      await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await bookmark(target).getAttribute('aria-pressed'), 'true', 'the queued unchanged record must preserve the failed-write memory save');
      await returnToLibrary(target);
      await pressed(target, true);
      await external(target, source, null);
      await pressed(target, false);
    } finally { await context.close(); }
  });

  await check('Blocked writes retain in-memory saves through library and detail navigation', async () => {
    const { context, page } = await fixture();
    try {
      await page.evaluate(key => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (name === key) throw new DOMException('Bookmark write blocked', 'QuotaExceededError');
          return setItem.call(this, name, value);
        };
      }, key);
      await bookmark(page).click();
      await pressed(page, true);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), key), null);
      await returnToLibrary(page);
      await pressed(page, true);
      await openWalletGuide(page);
      await pressed(page, true);
      await bookmark(page).click();
      await pressed(page, false);
    } finally { await context.close(); }
  });

  await check('Blocked storage access preserves memory through clear events and same-tab remounts', async () => {
    const { context, page: target } = await fixture();
    const source = await context.newPage();
    try {
      await goto(source);
      await target.evaluate(() => {
        Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked', 'SecurityError'); } });
      });
      await bookmark(target).click();
      await pressed(target, true);
      await external(target, source, '["node-basics"]');
      await pressed(target, true);
      await returnToLibrary(target);
      await pressed(target, true);
      await external(target, source, null);
      await pressed(target, true);
      await openWalletGuide(target);
      await pressed(target, true);
    } finally { await context.close(); }
  });

  await check('Bookmark stays legible on mobile and dark theme, with immediate reduced-motion state', async () => {
    const { context, page } = await fixture({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
    try {
      const box = await bookmark(page).boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
      await bookmark(page).click();
      await pressed(page, true);
      const motion = await bookmark(page).evaluate(button => {
        const icon = button.querySelector('[data-lucian-icon="bookmark"]');
        const glyph = icon?.querySelector('lucian-bookmark');
        const svg = glyph?.shadowRoot?.querySelector('svg') ?? icon?.querySelector('svg') ?? button.querySelector('svg');
        const nodes = [button, icon, svg, ...Array.from(glyph?.shadowRoot?.querySelectorAll('[data-part]') ?? [])].filter(Boolean);
        return { hasGlyph: !!svg, styles: nodes.map(node => ({ duration: getComputedStyle(node).transitionDuration, animation: getComputedStyle(node).animationName })), running: nodes.flatMap(node => node.getAnimations()).filter(animation => animation.playState === 'running').length };
      });
      assert.ok(motion.hasGlyph, 'The saved state retains a visible icon or fallback');
      assert.ok(motion.styles.every(value => value.duration.split(',').every(duration => parseFloat(duration) === 0) && value.animation === 'none'), 'reduced motion must change state immediately');
      assert.equal(motion.running, 0, 'Reduced motion also disables SVG state animations inside Shadow DOM');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
      await page.screenshot({ path: path.join(output, 'detail-saved-mobile.png'), fullPage: true, animations: 'disabled' });
      const light = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      assert.deepEqual(light.violations, [], 'light detail must pass accessibility checks');
      await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      await page.screenshot({ path: path.join(output, 'detail-saved-mobile-dark.png'), fullPage: true, animations: 'disabled' });
      const dark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      assert.deepEqual(dark.violations, [], 'dark detail must pass accessibility checks');
    } finally { await context.close(); }
  });

  assert.deepEqual(errors, [], 'bookmark scenarios must not produce browser runtime errors');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ results, errors }, null, 2));
  await browser.close();
}
