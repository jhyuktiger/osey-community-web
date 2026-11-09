import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { chromium, webkit } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:3048';
const origin = new URL(base).origin;
const out = path.resolve(process.env.REPORT_DIR || 'test-results/game-desktop-layout-2026-11-09');
const engines = process.argv[2] ? [process.argv[2]] : ['chromium', 'webkit'];
assert.ok(engines.every(engine => ['chromium', 'webkit'].includes(engine)));
const source = process.env.PLAYER_FILE ? await fs.readFile(process.env.PLAYER_FILE, 'utf8') : null;
const tag = process.env.REPORT_TAG || (source ? 'source-green' : 'served-green');
assert.ok(/^[a-z0-9-]+$/.test(tag));
await fs.mkdir(out, { recursive: true });
const languages = process.env.GAME_LAYOUT_LANGUAGES?.split(',') || ['ko', 'en', 'zh', 'ja', 'es', 'id', 'vi'];
const viewports = [
  { width: 1440, height: 900 }, { width: 1920, height: 1080 }, { width: 1366, height: 768 },
  { width: 1437, height: 2430 }, { width: 1514, height: 2560 },
  { width: 760, height: 1100 }, { width: 761, height: 1100 },
  { width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 },
  // A 1440x900 desktop at 200% zoom exposes this CSS viewport.
  { width: 720, height: 450 },
];
const records = { 'osey-unlocked': '1', 'osey-rate-seoul': '3', 'osey-howto-seen': '1', 'osey-sound': '0', 'odyssey-osey-reading-progress-v1': '["01"]' };
for (const engine of engines) {
  const browser = await (engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: 'chrome', headless: true }));
  const report = { base, engine, browser: browser.version(), sourcePlayerFixture: !!source, sourceSHA256: source ? crypto.createHash('sha256').update(source).digest('hex') : null, cases: [], errors: [], httpErrors: [], failures: [], limits: ['Isolated browser viewport emulation; 720x450 checks the CSS viewport equivalent of a 1440x900 desktop at 200% zoom, not an actual browser zoom claim.', 'When PLAYER_FILE is set, only the exact current player source replaces the preview player response; wrapper/runtime are served unchanged. Storage records are isolated fixture data. No game state or DOM/CSS mutation.'] };
  try {
    for (const viewport of viewports.filter(item => !process.env.GAME_LAYOUT_WIDTHS || process.env.GAME_LAYOUT_WIDTHS.split(',').includes(String(item.width)))) for (const language of languages) {
      const mobile = viewport.width <= 760;
      const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: language === 'ko' ? 'dark' : 'light', isMobile: mobile, hasTouch: mobile, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
      await context.addInitScript(({ origin, records }) => {
        Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
        Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
        if (location.origin === origin) for (const [key, value] of Object.entries(records)) localStorage.setItem(key, value);
      }, { origin, records });
      await context.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || url.pathname.startsWith('/api/')) return route.abort('blockedbyclient');
        if (source && url.pathname === '/game/player.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: source });
        return route.continue();
      });
      const page = await context.newPage();
      const key = `${viewport.width}x${viewport.height}-${language}`;
      page.on('pageerror', error => report.errors.push({ key, error: error.message }));
      page.on('response', response => { if (response.status() >= 400) report.httpErrors.push({ key, url: response.url(), status: response.status() }); });
      let state, host;
      try {
        await page.goto(`${base}/game?lang=${language}`, { waitUntil: 'domcontentloaded' });
        await page.locator('#loadScreen').waitFor({ state: 'hidden', timeout: 40000 });
        const frame = page.frames().find(frame => frame.parentFrame() === page.mainFrame());
        assert.ok(frame);
        await frame.waitForFunction(() => !!window.__game?.S);
        state = await frame.evaluate(() => {
          const rect = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, bottom: r.bottom, right: r.right }; };
          const overlay = document.getElementById('start'), card = overlay.querySelector('.card'), intro = overlay.querySelector('.start-intro'), style = getComputedStyle(overlay);
          return { width: innerWidth, height: innerHeight, overlay: { ...rect(overlay), scrollHeight: overlay.scrollHeight, clientHeight: overlay.clientHeight, align: style.alignItems, backgroundLayers: (style.backgroundImage.match(/url\(/g) || []).length }, card: rect(card), title: { ...rect(document.getElementById('start-title')), fontSize: getComputedStyle(document.getElementById('start-title')).fontSize }, intro: { ...rect(intro), scrollHeight: intro.scrollHeight, clientHeight: intro.clientHeight, overflowY: getComputedStyle(intro).overflowY }, actions: [...overlay.querySelectorAll('.start-actions button:not([hidden])')].map(button => ({ id: button.id, ...rect(button), text: button.textContent })), body: { width: document.body.clientWidth, height: document.body.clientHeight, scrollHeight: document.body.scrollHeight }, records: Object.fromEntries(['osey-unlocked', 'osey-rate-seoul', 'osey-howto-seen', 'osey-sound', 'odyssey-osey-reading-progress-v1'].map(key => [key, localStorage.getItem(key)])) };
        });
        host = await page.evaluate(() => ({ height: innerHeight, bodyHeight: document.body.clientHeight, bodyScrollHeight: document.body.scrollHeight, frame: document.querySelector('iframe').getBoundingClientRect().height, frameY: document.querySelector('iframe').getBoundingClientRect().y }));
        const compactPortrait = state.width <= 760 && state.width <= state.height;
        assert.equal(state.overlay.backgroundLayers, compactPortrait ? 2 : 1, `${key}: approved mobile layers only belong to narrow portrait screens`);
        assert.ok(state.card.x >= 0 && state.card.right <= state.width + 1, `${key}: card stays within viewport width`);
        assert.ok(state.card.y >= 0 && state.card.bottom <= state.height + 1, `${key}: first title card is fully visible`);
        for (const button of state.actions) assert.ok(button.y >= 0 && button.bottom <= state.height + 1 && button.height >= 44, `${key}: ${button.id} is visible with a usable target`);
        assert.equal(state.actions.length, 3);
        assert.deepEqual(state.records, records);
        assert.ok(host.bodyScrollHeight <= host.height + 1 && state.body.scrollHeight <= state.height + 1, `${key}: no oversized body scrolling`);
        assert.ok(state.overlay.scrollHeight <= state.overlay.clientHeight + 1, `${key}: title card does not add hidden outer overflow`);
        if (state.width > 760 && state.height > 700) {
          assert.equal(state.overlay.align, 'safe center');
          assert.equal(state.title.fontSize, '30px');
          assert.ok(Math.abs(state.card.y + state.card.height / 2 - state.height / 2) < 2, `${key}: wide title card stays centered even in a tall desktop`);
        }
        if (language === 'ko') await page.screenshot({ path: path.join(out, `${tag}-${engine}-${key}.png`) });
        if (state.height <= 600 || state.intro.scrollHeight > state.intro.clientHeight + 1) {
          assert.equal(state.intro.overflowY, 'auto');
          assert.ok(state.intro.scrollHeight > state.intro.clientHeight, `${key}: retained introduction has a real scroll region`);
          await frame.locator('.start-intro').focus();
          await page.keyboard.press('End');
          await frame.waitForFunction(() => { const e = document.querySelector('.start-intro'); return e.scrollTop > 0; });
          const after = await frame.locator('#next').boundingBox();
          const before = state.actions.find(action => action.id === 'next');
          assert.ok(after && Math.abs(after.y - host.frameY - before.y) < 1, `${key}: actions stay fixed during keyboard introduction scrolling`);
        }
        report.cases.push({ key, viewport, language, pass: true, state, host });
        if (key === '1437x2430-ko') for (const next of [{ width: 1366, height: 768 }, { width: 390, height: 844 }, { width: 844, height: 390 }, { width: 1437, height: 2430 }]) {
          await page.setViewportSize(next);
          await frame.waitForFunction(({ width }) => {
            const overlay = document.getElementById('start'), card = overlay.querySelector('.card'), r = card.getBoundingClientRect();
            const layers = (getComputedStyle(overlay).backgroundImage.match(/url\(/g) || []).length;
            return innerWidth === width && layers === (innerWidth <= 760 && innerWidth <= innerHeight ? 2 : 1) && r.y >= 0 && r.bottom <= innerHeight + 1 && (width !== 1437 || !card.classList.contains('scroll-intro')) && (width !== 1366 || card.classList.contains('scroll-intro'));
          }, next);
          const resized = await frame.evaluate(() => {
            const overlay = document.getElementById('start'), card = overlay.querySelector('.card'), r = card.getBoundingClientRect();
            return { width: innerWidth, height: innerHeight, layers: (getComputedStyle(overlay).backgroundImage.match(/url\(/g) || []).length, align: getComputedStyle(overlay).alignItems, bounded: card.classList.contains('scroll-intro'), titleSize: getComputedStyle(document.getElementById('start-title')).fontSize, card: { top: r.top, bottom: r.bottom, height: r.height }, buttons: [...overlay.querySelectorAll('.start-actions button:not([hidden])')].map(button => { const b = button.getBoundingClientRect(); return { id: button.id, top: b.top, bottom: b.bottom }; }) };
          });
          for (const button of resized.buttons) assert.ok(button.top >= 0 && button.bottom <= resized.height + 1, `live resize ${next.width}x${next.height}: ${button.id} remains visible`);
          if (next.width === 1437) { assert.equal(resized.bounded, false); assert.equal(resized.align, 'safe center'); assert.equal(resized.titleSize, '30px'); }
          if (next.width === 1366) assert.equal(resized.bounded, true);
          report.cases.push({ key: `live-resize-${next.width}x${next.height}`, pass: true, state: resized });
        }
      } catch (error) {
        report.failures.push({ key, error: error.stack, state, host });
        await page.screenshot({ path: path.join(out, `${tag}-${engine}-${key}-failure.png`) }).catch(() => {});
      } finally { await context.close(); }
      if (language === languages.at(-1)) console.log(`${engine} ${viewport.width}x${viewport.height}: checked ${languages.length} languages`);
    }
    // CSS alone chooses the desktop layout before the bottom-of-document player script runs.
    const context = await browser.newContext({ viewport: { width: 1437, height: 2430 }, javaScriptEnabled: false, serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || url.pathname.startsWith('/api/')) return route.abort('blockedbyclient');
      if (source && url.pathname === '/game/player.html') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: source });
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto(base + '/game/player.html', { waitUntil: 'domcontentloaded' });
    const fallback = await page.locator('#start').evaluate(element => ({ layers: (getComputedStyle(element).backgroundImage.match(/url\(/g) || []).length, align: getComputedStyle(element).alignItems, titleSize: getComputedStyle(element.querySelector('h1')).fontSize }));
    try { assert.equal(fallback.layers, 1); assert.equal(fallback.align, 'safe center'); assert.equal(fallback.titleSize, '30px'); report.cases.push({ key: 'tall-desktop-css-before-script', pass: true, fallback }); }
    catch (error) { report.failures.push({ key: 'tall-desktop-css-before-script', error: error.stack, fallback }); }
    await context.close();
  } finally { await fs.writeFile(path.join(out, `${tag}-${engine}.json`), JSON.stringify(report, null, 2)); await browser.close(); }
  console.log(JSON.stringify({ engine, tag, cases: report.cases.length, failures: report.failures, errors: report.errors, httpErrors: report.httpErrors }));
  if (report.failures.length || report.errors.length || report.httpErrors.length) process.exitCode = 1;
}
