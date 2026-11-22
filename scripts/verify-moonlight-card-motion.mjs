import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3112').replace(/\/$/u, '');
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/moonlight-card-motion/' + engine);
const baselineDir = path.resolve(process.env.TEST_BASELINE_DIR || '/private/tmp/osey-moonlight-motion-baseline-' + (engine === 'chromium' ? 'chrome' : engine));
const cardSelector = '[data-moonlight-entry="home"]';
const records = {
  'osey-unlocked': '3', 'osey-rate-seoul': '2',
  'odyssey-osey-reading-progress-v1': '["01","02"]',
  'odyssey-osey-academy-resume-v1': '05',
  'odyssey-osey-saved-guides-v1': '["node-basics"]',
  'osey-academy-bitcoin-progress-v1': '{"readIds":["btc-money-and-trust"],"lastVisitedId":"btc-what-is-bitcoin"}',
};
const results = [], measurements = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const prefix = locale => locale === 'ko' ? '' : '/' + locale;
async function fixture(width, locale = 'ko', theme = 'light', motion = 'no-preference', js = true) {
  const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 900 },
    isMobile: width < 700, hasTouch: width < 700, colorScheme: theme, reducedMotion: motion,
    serviceWorkers: 'block', javaScriptEnabled: js, extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...records, 'odyssey-concept-theme': theme }).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(8000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    return ['GET', 'HEAD'].includes(request.method()) && url.origin === origin && !/^\/(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) && request.resourceType() !== 'media' ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ width, locale, theme, error: error.message }));
  await assertDocumentResponse(await navigateDocument(page, base + (prefix(locale) || '/'), { waitUntil: 'domcontentloaded' }));
  if (js) await page.locator('.global-search-toggle:not(:disabled)').waitFor({ timeout: base === 'https://osey.app' ? 15000 : 8000 });
  await page.evaluate(() => document.fonts.ready);
  return { context, page };
}
async function fit(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Motion never introduces horizontal page overflow');
}
async function measureCard(page) {
  return page.locator(cardSelector).evaluate(card => {
    const box = node => { const rect = node.getBoundingClientRect(); return { x: rect.x, y: rect.y + scrollY, width: rect.width, height: rect.height }; };
    return { href: card.getAttribute('href'), text: card.textContent.replace(/\s+/gu, ' ').trim(), card: box(card), copy: [...card.querySelectorAll('strong,span')].filter(node => !node.hasAttribute('data-moonlight-motion-part')).map(node => ({ text: node.textContent.trim(), ...box(node) })), art: card.querySelector('img,svg[viewBox="0 0 640 560"]') ? box(card.querySelector('img,svg[viewBox="0 0 640 560"]')) : null };
  });
}
async function parts(page) {
  return page.locator(cardSelector).evaluate(card => Object.fromEntries(['boat', 'moon', 'reflection', 'arrow'].map(name => {
    const node = card.querySelector(`[data-moonlight-motion-part="${name}"]`);
    return [name, node ? { transform: getComputedStyle(node).transform, opacity: getComputedStyle(node).opacity,
      animations: node.getAnimations().map(animation => ({ currentTime: animation.currentTime, playState: animation.playState, pending: animation.pending, timing: { duration: animation.effect.getTiming().duration, iterations: animation.effect.getTiming().iterations } })) } : null];
  })));
}
async function state(page, value) {
  await page.waitForFunction(({ selector, value }) => document.querySelector(selector)?.dataset.moonlightMotion === value, { selector: cardSelector, value });
}
async function pauseCommitted(page) {
  // pause() reports playState synchronously, but its pending task can consume
  // the next animation frame. Compare frozen times only after that commit.
  await page.waitForFunction(selector => {
    const animations = document.querySelector(selector)?.getAnimations({ subtree: true }) || [];
    return animations.length === 4 && animations.every(animation => animation.playState === 'paused' && !animation.pending);
  }, cardSelector, { polling: 25 });
}
async function start(page) {
  await page.locator(cardSelector).scrollIntoViewIfNeeded();
  await state(page, 'running');
}
function nearBox(actual, expected, label) {
  for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(actual[key] - expected[key]) < 1, `${label}/${key}: ${actual[key]} vs ${expected[key]}`);
}
function relativeBox(box, card) {
  return { ...box, x: box.x - card.x, y: box.y - card.y };
}
async function contract(page) {
  const card = page.locator(cardSelector);
  assert.equal(await card.count(), 1);
  assert.equal(await card.getAttribute('href'), '/sea');
  const art = card.locator('svg[viewBox="0 0 640 560"]');
  assert.equal(await art.count(), 1, 'The existing illustration is inline for selective motion');
  assert.equal(await art.getAttribute('aria-hidden'), 'true');
  assert.equal(await art.getAttribute('focusable'), 'false');
  for (const name of ['boat', 'moon', 'reflection', 'arrow']) assert.equal(await card.locator(`[data-moonlight-motion-part="${name}"]`).count(), 1, `The existing ${name} exposes its bounded motion target`);
  assert.equal(await card.locator('button,a').count(), 0, 'The card remains one native destination without nested controls');
}
async function stableLayout(page, width, locale, theme) {
  await contract(page);
  const actual = await measureCard(page);
  let before;
  try { before = JSON.parse(await fs.readFile(path.join(baselineDir, `baseline-${locale}-${width}-${theme}.json`), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (before) {
    assert.equal(actual.href, before.href); assert.equal(actual.text, before.text, 'Approved card wording remains exact');
    const placement = await page.evaluate(() => {
      const box = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; };
      return { copy: box('.hero-copy'), academy: box('[data-home-academy]'), play: box('[data-home-play]') };
    });
    const rightColumn = placement.academy.x > placement.copy.x + 10;
    if (rightColumn) {
      // The approved desktop move changes only placement and available width.
      // Keep original artwork size/right inset and text metrics/left padding.
      assert.ok(Math.abs(actual.card.x - placement.academy.x) < 1, 'Desktop Moonlight aligns with Academy');
      assert.ok(Math.abs(actual.card.width - placement.academy.width) < 1, 'Desktop Moonlight fills the Academy column');
      assert.ok(Math.abs(placement.play.y - placement.academy.y - placement.academy.height - 24) < 1, 'Desktop play follows Academy with its 24px gap');
      assert.ok(Math.abs(actual.card.height - before.card.height) < 1, 'Approved card height remains');
      const actualArt = relativeBox(actual.art, actual.card), beforeArt = relativeBox(before.art, before.card);
      nearBox({ ...actualArt, x: actual.card.width - actualArt.x - actualArt.width }, { ...beforeArt, x: before.card.width - beforeArt.x - beforeArt.width }, 'original-art-size-and-right-inset');
    } else {
      // Copy above may change document Y; one-column card geometry stays exact.
      nearBox({ ...actual.card, y: 0 }, { ...before.card, y: 0 }, 'card-size-and-gutter');
      nearBox(relativeBox(actual.art, actual.card), relativeBox(before.art, before.card), 'relative-art');
    }
    assert.equal(actual.copy.length, before.copy.length);
    actual.copy.forEach((box, i) => { assert.equal(box.text, before.copy[i].text); nearBox(relativeBox(box, actual.card), relativeBox(before.copy[i], before.card), 'relative-copy' + i); });
  }
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
  measurements.push({ name: 'layout', width, locale, theme, baselineCompared: Boolean(before), baselineCoordinateSystem: 'Desktop: Academy column and compact gap; one-column: original gutter/size; original art size/right inset and copy metrics throughout', documentYDelta: before ? actual.card.y - before.card.y : null, ...actual });
  await page.locator(cardSelector).screenshot({ path: path.join(output, `card-${locale}-${width}-${theme}.png`) });
}
async function check(name, width, locale, theme, run, options = {}) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const { context, page } = await fixture(width, locale, theme, options.motion || 'no-preference', options.js !== false);
  try {
    await run(page);
    await fit(page);
    if (options.js !== false) assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(records)), records, 'Existing search/learning/game records remain unchanged');
    results.push({ name, width, locale, theme, status: 'PASS' }); console.log('PASS', engine, name, width, locale, theme);
  } catch (error) {
    results.push({ name, width, locale, theme, status: 'FAIL', url: page.url(), error: error.stack }); process.exitCode = 1;
    console.error('FAIL', engine, name, width, locale, theme, error.message);
    await page.screenshot({ path: path.join(output, `${name}-${locale}-${width}-${theme}-failure.png`) });
  } finally { await context.close(); }
}

try {
  if (process.env.TEST_BASELINE_ONLY === '1') {
    for (const [width, locale, theme] of [
      ...['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].map(locale => [320, locale, 'light']),
      [320, 'es', 'dark'], [390, 'ko', 'light'], [390, 'ko', 'dark'], [1440, 'ko', 'light'], [1440, 'ko', 'dark'],
    ]) await check('baseline', width, locale, theme, async page => {
      const measurement = { name: 'baseline', width, locale, theme, ...(await measureCard(page)) };
      measurements.push(measurement);
      await fs.writeFile(path.join(output, `baseline-${locale}-${width}-${theme}.json`), JSON.stringify(measurement, null, 2));
      if (locale === 'ko' || theme === 'dark') await page.locator(cardSelector).screenshot({ path: path.join(output, `baseline-${locale}-${width}-${theme}.png`) });
    }, { motion: 'reduce' });
  } else {
  await check('motion-contract', 390, 'ko', 'light', async page => {
    measurements.push({ name: 'before-motion-contract', width: 390, locale: 'ko', theme: 'light', ...(await measureCard(page)) });
    assert.equal(await page.locator(cardSelector + ' [data-moonlight-motion-part="boat"]').count(), 1, 'The existing Moonlight illustration exposes its animated paper boat');
    assert.equal(await page.locator(cardSelector + ' [data-moonlight-motion-part="arrow"]').count(), 1, 'The existing entry arrow has its own gentle cue');
  });
  for (const [width, locale, theme] of [
    ...['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].map(locale => [320, locale, 'light']),
    [320, 'es', 'dark'], [390, 'ko', 'light'], [390, 'ko', 'dark'], [1440, 'ko', 'light'], [1440, 'ko', 'dark'],
  ]) await check('layout', width, locale, theme, page => stableLayout(page, width, locale, theme), { motion: 'reduce' });
  for (const width of [390, 1440]) await check('finite-real-frames', width, 'ko', 'light', async page => {
    await contract(page);
    await state(page, 'idle');
    assert.ok(Object.values(await parts(page)).every(part => !part.animations.length), 'No automatic movement starts while the card is off screen');
    await start(page);
    const timings = await parts(page);
    for (const [name, part] of Object.entries(timings)) {
      assert.equal(part.animations.length, 1, name + ' has one real animation');
      assert.deepEqual(part.animations[0].timing, { duration: 4800, iterations: 1 }, name + ' finishes within the approved finite run');
    }
    const samples = await page.locator(cardSelector).evaluate(async card => {
      const samples = [], start = performance.now();
      do {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const box = node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; };
        samples.push({ at: performance.now() - start, card: box(card), copy: box(card.querySelector('strong').parentElement), parts: Object.fromEntries(['boat', 'moon', 'reflection', 'arrow'].map(name => {
          const node = card.querySelector(`[data-moonlight-motion-part="${name}"]`); return [name, { transform: getComputedStyle(node).transform, opacity: getComputedStyle(node).opacity }];
        })) });
      } while (performance.now() - start < 950);
      return samples;
    });
    for (const name of ['boat', 'moon', 'reflection', 'arrow']) assert.ok(new Set(samples.map(sample => JSON.stringify(sample.parts[name]))).size > 1, name + ' actually moves or shimmers across rendered frames');
    for (const sample of samples) { nearBox(sample.card, samples[0].card, 'moving-card'); nearBox(sample.copy, samples[0].copy, 'moving-copy'); }
    await state(page, 'done');
    const settled = await parts(page);
    assert.ok(Object.values(settled).every(part => part.animations.every(animation => animation.playState === 'finished')), 'The finite run ends without an infinite animation');
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.locator(cardSelector).scrollIntoViewIfNeeded();
    await page.waitForTimeout(220);
    assert.equal(await page.locator(cardSelector).getAttribute('data-moonlight-motion'), 'done', 'Completed motion never replays when the card is revisited');
    measurements.push({ name: 'finite-real-frames', width, timings, samples, settled });
  });
  await check('offscreen-pause-resume', 390, 'ko', 'light', async page => {
    await start(page);
    await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations({ subtree: true }).some(animation => Number(animation.currentTime) >= 350), cardSelector);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await state(page, 'paused');
    const pendingPause = await parts(page);
    await pauseCommitted(page);
    const paused = await parts(page);
    await page.waitForTimeout(320);
    const still = await parts(page);
    for (const name of Object.keys(paused)) {
      assert.equal(still[name].animations[0].playState, 'paused');
      assert.ok(Math.abs(still[name].animations[0].currentTime - paused[name].animations[0].currentTime) < 2, name + ' stops consuming its finite timeline offscreen');
    }
    await start(page);
    const resumed = await parts(page);
    for (const name of Object.keys(paused)) assert.ok(Number(resumed[name].animations[0].currentTime) >= Number(paused[name].animations[0].currentTime) - 2, name + ' resumes its remaining time instead of restarting');
    measurements.push({ name: 'offscreen-pause-resume', pendingPause, paused, still, resumed });
  });
  await check('visibility-pause-resume', 390, 'ko', 'light', async page => {
    await start(page);
    await page.waitForFunction(selector => document.querySelector(selector)?.getAnimations({ subtree: true }).some(animation => Number(animation.currentTime) >= 250), cardSelector);
    const other = await page.context().newPage(); await other.bringToFront();
    const nativeHidden = await page.evaluate(() => document.hidden);
    if (!nativeHidden) await page.evaluate(() => {
      // Headless engines may expose every page as visible. This fixture tests
      // the real visibility listener; it does not claim physical-tab coverage.
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await state(page, 'paused');
    const pendingPause = await parts(page);
    await pauseCommitted(page);
    const paused = await parts(page); await page.waitForTimeout(280); const still = await parts(page);
    for (const name of Object.keys(paused)) {
      assert.equal(still[name].animations[0].playState, 'paused');
      assert.ok(Math.abs(still[name].animations[0].currentTime - paused[name].animations[0].currentTime) < 2, name + ' pauses when its document is hidden');
    }
    await other.close(); await page.bringToFront();
    if (!nativeHidden) await page.evaluate(() => {
      delete document.hidden; delete document.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await state(page, 'running'); const resumed = await parts(page);
    for (const name of Object.keys(paused)) assert.ok(Number(resumed[name].animations[0].currentTime) >= Number(paused[name].animations[0].currentTime) - 2, name + ' continues its remaining time after visibility returns');
    measurements.push({ name: 'visibility-pause-resume', method: nativeHidden ? 'Native Page Visibility on tab change' : 'Simulated Page Visibility getter/event fixture; headless engine kept both pages visible', pendingPause, paused, still, resumed });
  });
  await check('reduced-motion-static', 390, 'ko', 'light', async page => {
    await page.locator(cardSelector).scrollIntoViewIfNeeded();
    await state(page, 'static');
    assert.ok(Object.values(await parts(page)).every(part => !part.animations.length));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(180);
    assert.equal(await page.locator(cardSelector).getAttribute('data-moonlight-motion'), 'static', 'Reduced-motion static fallback stays quiet for this document');
  }, { motion: 'reduce' });
  await check('reduced-motion-midrun', 1440, 'ko', 'light', async page => {
    await start(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await state(page, 'static');
    assert.ok(Object.values(await parts(page)).every(part => !part.animations.length));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(180);
    assert.equal(await page.locator(cardSelector).getAttribute('data-moonlight-motion'), 'static');
  });
  await check('keyboard-and-search', 390, 'ko', 'light', async page => {
    await pressKey(page, 'Tab');
    const card = page.locator(cardSelector); await card.focus();
    assert.equal(await card.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true);
    const outline = await card.evaluate(node => ({ style: getComputedStyle(node).outlineStyle, width: parseFloat(getComputedStyle(node).outlineWidth) }));
    assert.ok(outline.style !== 'none' && outline.width >= 2);
    await page.locator('.home-search input').fill('노드');
    await page.locator('.home-search button').focus(); await pressKey(page, 'Enter');
    await page.locator('#global-search-dialog[open]').waitFor();
    assert.equal(await page.locator('#global-search-input').inputValue(), '노드');
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => !document.querySelector('#global-search-dialog')?.open);
    assert.equal(await page.locator('.home-search button').evaluate(node => node === document.activeElement), true);
  });
  await check('no-javascript-native-entry', 390, 'ko', 'light', async page => {
    await contract(page);
    assert.ok(Object.values(await parts(page)).every(part => !part.animations.length));
    await fit(page);
    const response = page.waitForResponse(response => response.request().isNavigationRequest() && new URL(response.url()).pathname.replace(/\/$/u, '') === '/sea');
    await page.locator(cardSelector).click();
    await assertDocumentResponse(await response, '/sea');
    await page.waitForURL(url => url.pathname.replace(/\/$/u, '') === '/sea');
  }, { js: false });
  assert.deepEqual(errors, [], 'No browser runtime errors');
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, engine, results, measurements, errors }, null, 2));
}
