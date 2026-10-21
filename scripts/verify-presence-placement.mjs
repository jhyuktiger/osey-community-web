import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/presence-placement');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const liveSmoke = process.env.TEST_LIVE_SMOKE === '1';
// Threshold transport fixtures must never create production browser sessions.
if (!liveSmoke) assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Run API threshold fixtures only on a local preview');
else assert.ok(['127.0.0.1', 'localhost', 'osey.app'].includes(new URL(base).hostname), 'Live smoke is restricted to the approved site or a local preview');
const routeFor = locale => locale === 'ko' ? '/' : `/${locale}`;
const oldBasis = { ko: '최근 5분 활동 기준', en: 'Active in the last 5 min', 'zh-CN': '最近5分钟内活跃', ja: '過去5分間のアクティビティ', es: 'Actividad de los últimos 5 min', id: 'Aktif dalam 5 menit terakhir' };
const togetherPresence = { ko: '지금 다른 방문자도 둘러보고 있어요', en: 'Others are browsing this site too', 'zh-CN': '其他访客也在浏览这个网站', ja: 'ほかの方もこのサイトを閲覧中', es: 'Más personas están viendo el sitio', id: 'Pengunjung lain juga menjelajah' };
function expectedPresence(locale, active) {
  if (active < 2) return null;
  if (active < 10) return togetherPresence[locale];
  const shown = new Intl.NumberFormat(locale).format(active < 100 ? 10 : active);
  return {
    ko: `${shown}명${active < 100 ? ' 이상' : ''} 둘러보는 중`,
    en: `${shown}${active < 100 ? '+' : ''} browsing now`,
    es: `${shown}${active < 100 ? '+' : ''} personas explorando`,
    ja: `${shown}人${active < 100 ? '以上' : ''}が閲覧中`,
    'zh-CN': `${shown}人${active < 100 ? '以上' : ''}正在浏览`,
    id: `${shown}${active < 100 ? '+' : ''} sedang menjelajah`,
  }[locale];
}
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json', 'utf8'));
const baseline = process.env.TEST_BASELINE_REPORT ? JSON.parse(await fs.readFile(process.env.TEST_BASELINE_REPORT, 'utf8')).measurements : [];
const results = [], errors = [], measurements = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, { active = 2, theme = 'light', motion = 'reduce', delayed = false } = {}) {
  let release;
  const gate = delayed ? new Promise(resolve => { release = resolve; }) : Promise.resolve();
  const state = { active, status: 200 };
  const requests = [];
  const context = await browser.newContext({ viewport: { width, height: width > 760 ? 1000 : 1120 }, reducedMotion: motion, colorScheme: theme,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: 'odyssey-osey-reading-progress-v1', value: '["01"]' },
      { name: 'odyssey-osey-saved-guides-v1', value: '["node-basics"]' },
    ] }] } });
  context.setDefaultTimeout(6000);
  await context.route(`${new URL(base).origin}/api/presence`, async route => {
    requests.push({ method: route.request().method(), body: route.request().postData() });
    await gate;
    await route.fulfill(state.status === 200 ? { status: 200, json: { available: true, active: state.active, windowSeconds: 300 } } : { status: state.status, json: { available: false } });
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => { if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400 && !response.url().includes('/api/presence')) errors.push({ url: response.url(), status: response.status() }); });
  return { context, page, state, requests, release };
}
async function close(context, page) { await waitForDocumentRequests(page); await context.close(); }
async function go(page, locale, waitUntil = 'networkidle') {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale), { waitUntil }));
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function geometry(page) {
  return page.evaluate(() => {
    const selectors = { copy: '.hero-copy', actions: '.hero-actions', start: '.hero-actions > a:first-child', about: '.hero-actions > a:last-child', search: '.home-search', card: '.hero-feature', image: '.hero-feature .feature-image', slot: '[data-presence-slot]' };
    const boxes = Object.fromEntries(Object.entries(selectors).map(([name, selector]) => {
      const rect = document.querySelector(selector)?.getBoundingClientRect();
      return [name, rect ? { x: rect.x, y: rect.y, width: rect.width, height: rect.height, right: rect.right, bottom: rect.bottom } : null];
    }));
    return { boxes, actionMargin: getComputedStyle(document.querySelector('.hero-actions')).marginBottom, overflow: document.documentElement.scrollWidth > innerWidth + 1 };
  });
}
function stable(before, after, names, label) {
  for (const name of names) for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before.boxes[name][key] - after.boxes[name][key]) <= .5, `${label}: ${name}.${key} moved`);
}
async function preservePortrait(context, page) {
  const image = page.locator('.hero-feature .feature-image img');
  assert.equal(await image.count(), 1, 'One approved OSEY portrait remains in the home card');
  await image.evaluate(element => element.decode());
  const currentSrc = await image.evaluate(element => element.currentSrc);
  const approved = provenance.outputs.find(entry => new URL(currentSrc).pathname === entry.file.replace(/^public/, ''));
  assert.ok(approved, 'Responsive portrait is an approved variant');
  const response = await context.request.get(currentSrc);
  assert.equal(createHash('sha256').update(await response.body()).digest('hex'), approved.sha256);
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
}
async function preserveState(page) {
  assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["01"]');
  assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-saved-guides-v1')), '["node-basics"]');
}

// This path has no routes, synthetic responses, storage seeds or direct API
// calls. One shared browser context visits normal pages, as a real visitor.
async function runLiveSmoke() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', colorScheme: 'light' });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  const transport = [];
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  try {
    for (const locale of ['ko', 'en', 'es', 'ja', 'zh-CN', 'id']) {
      const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/api/presence');
      await go(page, locale);
      const response = await responsePromise;
      assert.equal(response.status(), 200, 'The live presence endpoint is available');
      const actual = await response.json();
      transport.push({ locale, status: response.status(), available: actual.available, active: actual.active });
      assert.equal(actual.available, true);
      assert.ok(Number.isSafeInteger(actual.active) && actual.active >= 0, 'Live counts come from the real endpoint');
      assert.equal(response.request().method(), 'POST');
      assert.equal(response.request().postData(), null, 'No visitor identifiers or synthetic counts are submitted');
      const expected = expectedPresence(locale, actual.active);
      await page.locator('[data-presence-status]').waitFor({ state: expected === null ? 'hidden' : 'visible' });
      for (const width of locale === 'ko' ? [1440, 390] : ['en', 'es'].includes(locale) ? [900] : [390]) {
        await check(`live ${locale} ${width}: real presence and approved layout`, async () => {
          await page.setViewportSize({ width, height: width > 760 ? 1000 : 1120 });
          await waitForDocumentRequests(page);
          await page.evaluate(() => document.fonts.ready);
          const measured = await geometry(page);
          measurements.push({ locale, width, ...measured });
          assert.equal(measured.overflow, false);
          assert.equal(await page.locator('.hero-copy [data-presence-slot]').count(), 0);
          assert.equal(measured.actionMargin, `${width <= 760 ? 26 : 35}px`);
          const status = expected === null ? null : await page.locator('[data-presence-status]').boundingBox();
          if (expected === null) {
            assert.equal(await page.locator('[data-presence-status]').count(), 0, 'A single visitor must not imply other visitors');
            assert.equal(await page.locator('[data-presence-dot]').count(), 0);
          } else {
            assert.ok(status.y + status.height <= measured.boxes.card.y + .5);
            assert.ok(Math.abs(status.x + status.width - measured.boxes.card.right) <= 1);
            const copy = measured.boxes.copy;
            assert.ok(Math.min(status.x + status.width, copy.right) - Math.max(status.x, copy.x) <= .5 || Math.min(status.y + status.height, copy.bottom) - Math.max(status.y, copy.y) <= .5);
            assert.ok(status.height <= 24);
            assert.equal((await page.locator('[data-presence-status]').innerText()).trim(), expected);
            assert.ok(!(await page.locator('[data-presence-status]').innerText()).includes(oldBasis[locale]));
          }
          await preservePortrait(context, page);
          await page.screenshot({ path: path.join(output, `${locale}-${width}-live-home.png`) });
          if (locale === 'ko' && width === 390) {
            await page.locator('#home-search').fill('EP.02'); await page.locator('#home-search').press('Enter');
            await page.locator('#global-search-dialog[open]').waitFor();
            assert.ok(await page.locator('#global-search-results a[href*="/academy/05"]').count());
            await page.keyboard.press('Escape');
          }
        });
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await fs.writeFile(path.join(output, 'live-transport.json'), JSON.stringify(transport, null, 2) + '\n');
    await close(context, page);
  }
}

try {
  if (liveSmoke) await runLiveSmoke();
  else {
  for (const locale of locales) for (const width of (process.env.TEST_WIDTHS ? widths : [...new Set([...widths, 320, ...(locale === 'ko' ? [760, 761] : ['en', 'es'].includes(locale) ? [761, 900] : [])])])) {
    await check(`${locale} ${width}: presence belongs to Academy and restores CTA spacing`, async () => {
      const { context, page, requests } = await fixture(width);
      try {
        await go(page, locale);
        await page.locator('[data-presence-status]').waitFor();
        const measured = await geometry(page);
        if (process.env.TEST_CAPTURE_REFERENCE === '1') {
          // Reconstruct only the two home changes introduced by2611fb4 inside
          // this disposable preview context: pre-presence687126a had no slot
          // in hero-copy and used the unchanged global action margins.
          // This is a source-backed reference, not a claim to build687126a.
          const style = await page.addStyleTag({ content: `.hero-copy [data-presence-slot]{display:none!important}.hero-actions{margin-bottom:${width <= 760 ? 26 : 35}px!important}` });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          measured.referenceBeforePresence = await geometry(page);
          await style.evaluate(element => element.remove());
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        }
        measurements.push({ locale, width, ...measured });
        if (['ko', 'es'].includes(locale)) await page.screenshot({ path: path.join(output, `${locale}-${width}-home.png`) });
        assert.equal(await page.locator('[data-presence-slot]').count(), 1, 'Only one responsive presence placement exists');
        assert.equal(await page.locator('.hero-copy [data-presence-slot]').count(), 0, 'Status must not interrupt CTA and search');
        const originalGap = width <= 760 ? 26 : 35;
        assert.equal(measured.actionMargin, `${originalGap}px`, 'Restore the original hero action margin');
        assert.ok(Math.abs(measured.boxes.search.y - measured.boxes.actions.bottom - originalGap) <= .5, 'Search follows the action group with its original gap');
        assert.equal(measured.overflow, false);
        const status = await page.locator('[data-presence-status]').boundingBox();
        const card = measured.boxes.card;
        const copy = measured.boxes.copy;
        const overlapWidth = Math.min(status.x + status.width, copy.right) - Math.max(status.x, copy.x);
        const overlapHeight = Math.min(status.y + status.height, copy.bottom) - Math.max(status.y, copy.y);
        assert.ok(overlapWidth <= .5 || overlapHeight <= .5, 'Presence must not overlap the hero text or its links at tablet widths');
        assert.ok(status.y + status.height <= card.y + .5, 'Presence is above Academy rather than over the photo or CTA');
        assert.ok(card.y - status.y - status.height <= 20, 'Presence stays visually attached to Academy');
        assert.ok(Math.abs(status.x + status.width - card.right) <= 1, 'Presence aligns with the card right edge');
        if (width > 760) assert.ok(status.x >= card.x, 'PC presence remains in the Academy column');
        else assert.ok(status.y >= measured.boxes.search.bottom, 'Mobile presence is below search near Academy');
        assert.ok(!(await page.locator('[data-presence-status]').innerText()).includes(oldBasis[locale]), 'The basis sentence is not visible in the status');
        assert.equal((await page.locator('[data-presence-status]').innerText()).trim(), togetherPresence[locale], 'The low-count message explains that other visitors are browsing this site');
        assert.ok(status.height <= 24, 'The concise online label stays on a single quiet line');
        await preservePortrait(context, page);
        await preserveState(page);
        assert.deepEqual(requests, [{ method: 'POST', body: null }]);
        const before = baseline.find(value => value.locale === locale && value.width === width);
        if (before) {
          // CTA coordinates should remain unchanged; only the removed intervening
          // status changes the following search and Academy vertical placement.
          stable(before.referenceBeforePresence || before, measured, ['start', 'about'], 'Approved buttons retain their placement');
          assert.ok(Math.abs(before.boxes.card.width - card.width) <= .5, 'Card width is preserved');
          assert.ok(Math.abs(before.boxes.image.width / before.boxes.image.height - measured.boxes.image.width / measured.boxes.image.height) < .001, 'Portrait frame ratio is preserved');
        }
      } finally { await close(context, page); }
    });
  }
  for (const locale of locales.filter(value => ['ko', 'ja', 'zh-CN'].includes(value))) for (const width of [390, 1440]) {
    await check(`${locale} ${width}: loading, low counts and failure do not move CTA or Academy`, async () => {
      const { context, page, state, release } = await fixture(width, { delayed: true });
      try {
        await page.clock.install();
        await go(page, locale, 'domcontentloaded');
        await page.waitForFunction(() => document.querySelector('[data-presence-slot]') && document.querySelector('#home-search'));
        const before = await geometry(page);
        assert.equal(await page.locator('[data-presence-status]').count(), 0);
        release(); await page.locator('[data-presence-status]').waitFor();
        stable(before, await geometry(page), ['actions', 'start', 'about', 'search', 'card', 'image'], 'Loading response');
        state.active = 1;
        await page.clock.fastForward(180001); await page.mouse.click(5, 5);
        await page.waitForFunction(() => !document.querySelector('[data-presence-status]'));
        assert.equal(await page.locator('[data-presence-dot]').count(), 0);
        stable(before, await geometry(page), ['actions', 'search', 'card', 'image'], 'One confirmed browser');
        state.active = 2;
        await page.clock.fastForward(180001); await page.mouse.click(5, 5);
        await page.locator('[data-presence-status]').waitFor();
        assert.equal((await page.locator('[data-presence-status]').innerText()).trim(), togetherPresence[locale]);
        stable(before, await geometry(page), ['actions', 'search', 'card', 'image'], 'Other visitor returns');
        state.status = 503;
        await page.clock.fastForward(180001);
        await page.mouse.click(5, 5);
        await page.waitForFunction(() => !document.querySelector('[data-presence-status]'));
        stable(before, await geometry(page), ['actions', 'start', 'about', 'search', 'card', 'image'], 'Unavailable response');
      } finally { release(); await close(context, page); }
    });
  }
  if (locales.includes('ko')) {
    const bandGeometry = new Map();
    for (const width of [390, 1440]) for (const active of [0, 1, 2, 9, 10, 99, 100]) {
      await check(`ko ${width}: actual count band ${active}`, async () => {
        const { context, page } = await fixture(width, { active });
        try {
          await go(page, 'ko');
          const status = page.locator('[data-presence-status]');
          const expected = expectedPresence('ko', active);
          if (expected === null) {
            assert.equal(await status.count(), 0, 'Zero or one confirmed browser cannot imply other visitors');
            assert.equal(await page.locator('[data-presence-dot]').count(), 0, 'A hidden message also hides its dot');
          } else {
            await status.waitFor();
            assert.equal((await status.innerText()).trim(), expected);
          }
          const measured = await geometry(page);
          if (bandGeometry.has(width)) stable(bandGeometry.get(width), measured, ['actions', 'search', 'card', 'image'], 'All actual-count bands retain the same layout');
          else bandGeometry.set(width, measured);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        } finally { await close(context, page); }
      });
    }
    for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
      await check(`ko ${width}: ${theme} brighter dot and restrained pulse`, async () => {
        const { context, page } = await fixture(width, { theme, motion: 'no-preference' });
        try {
          await go(page, 'ko');
          const status = page.locator('[data-presence-status]'); await status.waitFor(); await status.scrollIntoViewIfNeeded();
          await page.waitForFunction(() => document.querySelector('[data-presence-status]')?.dataset.animate === 'true');
          const dot = page.locator('[data-presence-dot]');
          const style = await dot.evaluate(element => ({ color: getComputedStyle(element).backgroundColor, width: getComputedStyle(element).width, pulse: getComputedStyle(element, '::after').animationName }));
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme, 'Check the requested theme rather than an uninitialized light default');
          assert.equal(style.color, theme === 'dark' ? 'rgb(74, 222, 128)' : 'rgb(34, 197, 94)');
          const rgb = style.color.match(/\d+/g).map(Number);
          assert.ok(rgb[1] >= 160 && rgb[1] > rgb[0] && rgb[1] > rgb[2], 'Online green is visibly brighter than the previous dark green');
          assert.ok(parseFloat(style.width) >= 6 && parseFloat(style.width) <= 9, 'Dot remains small');
          assert.notEqual(style.pulse, 'none');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          assert.equal(await dot.evaluate(element => getComputedStyle(element, '::after').animationName), 'none');
          await page.screenshot({ path: path.join(output, `ko-${width}-${theme}-presence.png`) });
        } finally { await close(context, page); }
      });
    }
    await check('ko 390: home search remains usable after relocation', async () => {
      const { context, page } = await fixture(390);
      try {
        await go(page, 'ko'); await page.locator('#home-search').fill('EP.02'); await page.locator('#home-search').press('Enter');
        await page.locator('#global-search-dialog[open]').waitFor(); assert.ok(await page.locator('#global-search-results a[href*="/academy/05"]').count());
        await page.keyboard.press('Escape'); await preserveState(page);
      } finally { await close(context, page); }
    });
  }
  assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, results, errors, measurements }, null, 2) + '\n');
}
