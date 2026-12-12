import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3112').replace(/\/$/u, '');
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/home-entry-clarity/' + engine);
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const records = {
  'osey-unlocked': '3', 'osey-rate-seoul': '2',
  'odyssey-osey-reading-progress-v1': '["01","02"]',
  'odyssey-osey-academy-resume-v1': '05',
  'odyssey-osey-saved-guides-v1': '["node-basics"]',
  'osey-academy-bitcoin-progress-v1': '{"readIds":["btc-money-and-trust"],"lastVisitedId":"btc-what-is-bitcoin"}',
};
const resumeKey = 'odyssey-osey-academy-resume-v1';
const contextKey = 'odyssey-osey-academy-resume-context-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const protectedKeys = [...Object.keys(records), contextKey];
const firstReading = '/academy/01?learning=overview#lesson-summary';
const results = [], measurements = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const prefix = locale => locale === 'ko' ? '' : '/' + locale;
async function fixture(width, locale, theme, seeded = {}, javaScriptEnabled = true, reducedMotion = 'reduce', allowPortraitMotion = false, height = width < 700 ? 844 : 900) {
  const context = await browser.newContext({ viewport: { width, height },
    isMobile: width < 700, hasTouch: width < 700, colorScheme: theme, reducedMotion, javaScriptEnabled,
    serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries({ ...seeded, 'odyssey-concept-theme': theme }).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(8000);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const mediaAllowed = request.resourceType() !== 'media' || (allowPortraitMotion && url.pathname === '/brand/osey-home-academy-v3-loop.mp4');
    return ['GET', 'HEAD'].includes(request.method()) && url.origin === origin && !/^\/(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) && mediaAllowed ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ width, locale, theme, error: error.message }));
  return { page, context };
}
async function go(page, locale, js = true) {
  await assertDocumentResponse(await navigateDocument(page, base + (prefix(locale) || '/') , { waitUntil: 'domcontentloaded' }));
  if (js) await page.locator('.global-search-toggle:not(:disabled)').waitFor({ timeout: base === 'https://osey.app' ? 15000 : 8000 });
  await page.evaluate(() => document.fonts.ready);
}
async function fit(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'The document fits the viewport');
}
async function check(name, width, locale, theme, run, options = {}) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const seeded = options.records ?? (options.seeded ? records : {});
  const { page, context } = await fixture(width, locale, theme, seeded, options.js !== false, options.motion || 'reduce', options.allowPortraitMotion, options.height);
  try {
    await go(page, locale, options.js !== false);
    await run(page);
    await fit(page);
    const keys = protectedKeys.filter(key => !options.allowVisit || ![resumeKey, contextKey].includes(key));
    assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), keys),
      Object.fromEntries(keys.map(key => [key, seeded[key] ?? null])), 'Home interactions preserve reading, saved guides and game records without inventing first-visit progress');
    results.push({ name, width, locale, theme, status: 'PASS' }); console.log('PASS', engine, name, width, locale, theme);
  } catch (error) {
    results.push({ name, width, locale, theme, status: 'FAIL', url: page.url(), error: error.stack }); process.exitCode = 1;
    console.error('FAIL', engine, name, width, locale, theme, error.message);
    await page.screenshot({ path: path.join(output, `${name}-${locale}-${width}-${theme}-failure.png`) });
  } finally { await context.close(); }
}
async function journeyContract(page, locale) {
  const journey = page.locator('nav[data-home-journey]');
  assert.equal(await journey.count(), 1, 'Home exposes one explicitly numbered reading order');
  const details = journey.locator('details[data-home-journey-details]');
  assert.equal(await details.count(), 1, 'Optional guidance uses one native disclosure');
  assert.equal(await details.getAttribute('open'), null, 'Optional guidance is closed on first render');
  assert.equal(await details.locator(':scope > summary #home-journey-title').count(), 1);
  assert.equal(await details.locator(':scope > summary').isVisible(), true);
  assert.equal(await journey.locator('ol').isVisible(), false, 'A closed reading-order disclosure leaves the primary action prominent');
  assert.equal(await journey.getAttribute('aria-labelledby'), 'home-journey-title');
  assert.deepEqual(await journey.locator('ol > li [data-journey-step]').allTextContents(), ['1', '2', '3']);
  assert.deepEqual(await journey.locator('ol > li > a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))),
    ['/about', '/academy/01?learning=overview#lesson-summary', '/start#participation-checklist'].map(href => prefix(locale) + href));
  assert.equal(await page.locator('[data-journey-line],nav[data-home-journey] [role="progressbar"],nav[data-home-journey] [aria-valuenow]').count(), 0, 'Reading order never claims completed learning');
  assert.equal(await page.locator('[data-home-controls] nav[data-home-journey]').count(), 1);
  if (locale === 'ko') {
    assert.equal(await journey.locator('#home-journey-title').textContent(), '이용 순서 보기');
    assert.ok((await journey.locator('p').allTextContents()).includes('순서대로 읽거나 필요한 항목을 눌러보세요.'));
  } else assert.doesNotMatch(await journey.textContent(), /[가-힣]/u, 'Foreign editions translate the new guidance');
}

async function openJourney(page) {
  const details = page.locator('details[data-home-journey-details]');
  await details.locator(':scope > summary').click();
  assert.notEqual(await details.getAttribute('open'), null, 'Native summary opens the reading-order choices');
  assert.equal(await details.locator('ol').isVisible(), true);
}

async function primaryContract(page, locale, href, { label, kind = 'lesson' } = {}) {
  const target = prefix(locale) + href;
  const primary = page.locator('.hero-actions a[data-home-primary-learning]');
  assert.equal(await primary.count(), 1, 'Home has one primary reading action');
  await page.waitForFunction(target => document.querySelector('.hero-actions [data-home-primary-learning]')?.getAttribute('href') === target &&
    document.querySelector('[data-home-academy] a.hero-feature')?.getAttribute('href') === target, target);
  assert.equal(await primary.getAttribute('href'), target);
  assert.equal(await page.locator('[data-home-academy] a.hero-feature').getAttribute('href'), target, 'Primary and approved-photo card resolve the same validated learning destination');
  assert.equal(await page.locator('[data-home-academy] a.hero-feature').getAttribute('data-home-academy-kind'), kind);
  const text = (await primary.innerText()).trim();
  assert.ok(text, 'Every locale has a readable primary-action label');
  if (label) assert.equal(text, label);
  if (locale !== 'ko') assert.doesNotMatch(text, /[가-힣]/u, 'Foreign primary labels never fall back to Korean');
  const rect = await primary.boundingBox();
  assert.ok(rect && rect.width >= 44 && rect.height >= 44, 'The primary action is a usable touch target');
  assert.equal(await page.locator('[data-home-content-panel] .home-recent-learning').count(), 0, 'Home avoids a duplicate reading continuation inside the content panel');
  measurements.push({ name: 'primary-learning', locale, viewport: page.viewportSize(), href: target, kind, label: text, rect });
  return primary;
}

async function followPrimary(page, locale, href) {
  const primary = page.locator('.hero-actions a[data-home-primary-learning]');
  await primary.focus();
  await pressKey(page, 'Enter');
  await page.waitForURL(base + prefix(locale) + href);
  if (href.includes('#lesson-summary')) await page.waitForFunction(() => {
    const target = document.getElementById('lesson-summary'), header = document.querySelector('.site-header');
    if (!target || document.activeElement !== target) return false;
    const rect = target.getBoundingClientRect();
    return rect.top >= (header?.getBoundingClientRect().bottom ?? 0) - 2 && rect.top < innerHeight - 40;
  });
}

async function targetVisible(page) {
  await page.waitForFunction(() => {
    const target = document.getElementById('home-learning');
    if (!target || document.activeElement !== target || !target.matches(':target')) return false;
    const rect = target.getBoundingClientRect(), header = document.querySelector('.site-header').getBoundingClientRect();
    return rect.top >= header.bottom - 2 && rect.top < innerHeight - 40;
  });
}

async function layout(page, width, locale, theme, href = firstReading) {
  await journeyContract(page, locale);
  await primaryContract(page, locale, href, { label: locale === 'ko' && href === firstReading ? '입문 3편 시작' : undefined });
  await page.screenshot({ path: path.join(output, `home-${locale}-${width}-${theme}-closed.png`) });
  await openJourney(page);
  const journey = page.locator('[data-home-journey]');
  const rows = await journey.locator('ol > li > a').evaluateAll(nodes => nodes.map(node => {
    const rect = node.getBoundingClientRect();
    return { text: node.textContent.trim(), top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height, scrollWidth: node.scrollWidth, clientWidth: node.clientWidth };
  }));
  assert.ok(rows.every(row => row.width >= 44 && row.height >= 44 && row.left >= -1 && row.right <= width + 1 && row.scrollWidth <= row.clientWidth + 1), 'Every numbered destination is a visible readable touch target');
  if (width <= 760) assert.ok(rows.every((row, index) => !index || row.top >= rows[index - 1].bottom - 1), 'Mobile presents the three choices as separate rows');
  else assert.ok(rows.every(row => Math.abs(row.top - rows[0].top) < 1), 'Desktop keeps the compact three-column reading order');
  const priority = await page.evaluate(() => {
    const first = selector => document.querySelector(selector);
    const before = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const actions = first('.hero-actions'), journey = first('[data-home-journey]'), search = first('.home-search'), panel = first('[data-home-content-panel]'), play = first('[data-home-play]');
    return { journeyAfterActions: before(actions, journey), searchAfterJourney: before(journey, search), panelAfterSearch: before(search, panel), playAfterPanel: before(panel, play) };
  });
  assert.deepEqual(priority, { journeyAfterActions: true, searchAfterJourney: true, panelAfterSearch: true, playAfterPanel: true }, 'Reading and search come before optional play');
  assert.equal(await page.locator('.hero-actions a[data-home-primary-learning][href="' + prefix(locale) + href + '"]').count(), 1);
  assert.equal(await page.locator('.hero-actions a[href="#home-learning"]').count(), 1);
  assert.equal(await page.locator('.hero-actions a[href="' + prefix(locale) + '/about"]').count(), 0, 'The secondary action now names the learning courses');
  const play = page.locator('aside[data-home-play]');
  assert.equal(await play.count(), 1);
  assert.ok((await play.locator('h2').textContent()).trim());
  assert.equal(await play.locator('[data-osey-game-entry="hero"]').count(), 1);
  assert.equal(await play.locator('[data-moonlight-entry="home"]').count(), 1);
  assert.equal(await play.locator('details').count(), 0, 'Optional play remains discoverable without opening a fold');
  const courses = page.locator('#home-learning');
  assert.equal(await courses.getAttribute('tabindex'), '-1');
  assert.equal(await courses.getAttribute('aria-labelledby'), 'home-learning-title');
  assert.equal(await courses.locator('[data-home-course-choices] a').count(), 2);
  if (locale === 'ko') {
    assert.equal(await courses.locator('#home-learning-title').textContent(), '학습 과정 선택');
    assert.equal(await play.locator('h2').textContent(), '잠깐 쉬어가기');
  }
  const image = page.locator('[data-home-academy] img');
  await image.evaluate(node => node.decode());
  assert.match(new URL(await image.getAttribute('src'), base).pathname, /^\/brand\/static\/osey-home-academy-v3-/u, 'The approved OSEY photo remains');
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
  const measurement = await page.evaluate(() => {
    const rect = selector => { const node = document.querySelector(selector), r = node.getBoundingClientRect(); return { selector, top: r.top + scrollY, left: r.left, width: r.width, height: r.height }; };
    return { scrollHeight: document.documentElement.scrollHeight, elements: ['#home-title', '.hero-actions', '[data-home-journey]', '.home-search', '[data-home-content-panel]', '[data-home-play]', '[data-home-academy]', '#home-learning', '#home-more'].map(rect) };
  });
  measurements.push({ width, locale, theme, rows, ...measurement });
  await page.screenshot({ path: path.join(output, `home-${locale}-${width}-${theme}-top.png`) });
  await journey.screenshot({ path: path.join(output, `journey-${locale}-${width}-${theme}.png`) });
}

try {
  await check('numbered-contract', 390, 'ko', 'light', page => journeyContract(page, 'ko'));
  for (const width of [390, 1440]) await check('first-reading-primary-click', width, 'ko', 'light', async page => {
    await primaryContract(page, 'ko', firstReading, { label: '입문 3편 시작' });
    await followPrimary(page, 'ko', firstReading);
    await page.waitForFunction(() => localStorage.getItem('odyssey-osey-academy-resume-v1') === '01');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), contextKey), '{"id":"01","topic":"overview"}', 'A real introductory click records the existing overview context');
    assert.equal(await page.locator('[data-learning-path-next]').getAttribute('href'), '/academy/02?learning=overview#lesson-summary', 'The actual first click keeps the 01→02→05 beginner path');
    await page.locator('header a.brand[href="/"]').click();
    await page.waitForURL(base + '/');
    await primaryContract(page, 'ko', firstReading);
  }, { allowVisit: true });
  for (const locale of locales) await check('returning-reading-primary-click', 320, locale, 'light', async page => {
    await primaryContract(page, locale, '/academy/05#lesson-summary');
    await followPrimary(page, locale, '/academy/05#lesson-summary');
    assert.equal(await page.locator('.reading-progress button').getAttribute('aria-pressed'), 'false', 'Opening a returning story does not mark it read');
    await page.locator(`header a.brand[href="${prefix(locale) || '/'}"]`).click();
    await page.waitForURL(base + (prefix(locale) || '/'));
    await primaryContract(page, locale, '/academy/05#lesson-summary');
  }, { seeded: true });
  await check('topic-guide-primary-click', 390, 'ko', 'light', async page => {
    await primaryContract(page, 'ko', '/guides/node-basics?learning=nodes', { kind: 'guide' });
    await followPrimary(page, 'ko', '/guides/node-basics?learning=nodes');
    await page.locator('[data-learning-path-return="nodes"]').first().waitFor();
    assert.equal(await page.locator('[data-learning-path-return="nodes"]').first().getAttribute('href'), '/start?topic=nodes#learning-interests');
    await page.waitForFunction(() => localStorage.getItem('odyssey-osey-academy-resume-context-v1') === '{"id":"05","topic":"nodes","guideId":"node-basics"}');
  }, { records: { ...records, [readKey]: '["05"]', [contextKey]: '{"id":"05","topic":"nodes"}' }, allowVisit: true });
  await check('overview-complete-primary-click', 390, 'ko', 'light', async page => {
    const href = '/start#participation-checklist';
    await primaryContract(page, 'ko', href, { kind: 'checklist' });
    await followPrimary(page, 'ko', href);
    await page.waitForFunction(() => document.activeElement?.id === 'participation-checklist');
    assert.equal(await page.locator('[data-checklist-item]').count(), 5, 'Three completed overview stories lead to the real five-item checklist');
  }, { records: { ...records, [readKey]: '["01","02","05"]', [contextKey]: '{"id":"05","topic":"overview"}' } });
  await check('eight-complete-primary-click', 390, 'ko', 'light', async page => {
    await primaryContract(page, 'ko', '/academy', { kind: 'library' });
    assert.equal(await page.locator('.hero-actions a[href*="/academy/09"],[data-home-academy] a[href*="/academy/09"]').count(), 0, 'Completed learning never invents a ninth story');
    await followPrimary(page, 'ko', '/academy');
    assert.deepEqual(await page.locator('[data-academy-results] [data-lesson-id]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-lesson-id'))),
      ['01', '02', '03', '04', '05', '06', '07', '08'], 'The completion action opens the existing eight-story library');
  }, { records: { ...records, [resumeKey]: '08', [readKey]: '["01","02","03","04","05","06","07","08"]' } });
  await check('invalid-history-primary-keeps-first-reading', 390, 'ko', 'light', async page => {
    await primaryContract(page, 'ko', firstReading, { label: '입문 3편 시작' });
  }, { records: { ...records, [resumeKey]: '//untrusted.example/academy/05', [readKey]: '["bitcoin-03","09"]', [contextKey]: '{"id":"05","topic":"nodes","href":"//untrusted.example"}' } });
  for (const locale of locales) await check('layout', 320, locale, 'light', page => layout(page, 320, locale, 'light'));
  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) {
    await check('layout', width, 'ko', theme, page => layout(page, width, 'ko', theme));
    await check('learning-anchor', width, 'ko', theme, async page => {
      const link = page.locator('.hero-actions a[href="#home-learning"]');
      await link.focus();
      await pressKey(page, 'Tab');
      assert.ok(await page.locator('.hero-feature').evaluate(node => node === document.activeElement && node.matches(':focus-visible')), 'The featured lesson follows the learning actions');
      for (const control of await page.locator('[data-home-help="desktop"] :is(button,a):visible').all()) {
        await pressKey(page, 'Tab');
        assert.ok(await control.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), 'Desktop help follows the featured lesson');
      }
      await pressKey(page, 'Tab');
      const summary = page.locator('[data-home-journey-details] > summary');
      assert.equal(await summary.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true, 'Keyboard users can reach the closed optional reading order');
      await pressKey(page, 'Enter');
      assert.notEqual(await page.locator('[data-home-journey-details]').getAttribute('open'), null, 'Enter opens the native disclosure');
      await pressKey(page, 'Tab');
      const first = page.locator('[data-home-journey] ol > li > a').first();
      assert.equal(await first.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true, 'Keyboard users can see the first numbered destination');
      await link.focus(); await pressKey(page, 'Enter');
      await page.waitForURL(base + '/#home-learning');
      await targetVisible(page);
      await page.screenshot({ path: path.join(output, `learning-anchor-${width}-${theme}.png`) });
    }, { seeded: true });
  }
  await check('layout', 320, 'es', 'dark', page => layout(page, 320, 'es', 'dark'));
  for (const width of [390, 1440]) await check('search-and-resume', width, 'ko', 'light', async page => {
    await primaryContract(page, 'ko', '/academy/05#lesson-summary');
    assert.ok((await page.locator('[data-home-course-choices] a').nth(1).getAttribute('href')).includes('/academy/bitcoin/what-is-bitcoin'));
    await page.locator('.home-search input').fill('노드');
    await page.locator('.home-search button').focus(); await pressKey(page, 'Enter');
    await page.locator('#global-search-dialog[open]').waitFor();
    assert.equal(await page.locator('#global-search-input').inputValue(), '노드');
    await pressKey(page, 'Escape');
    await page.waitForFunction(() => !document.querySelector('#global-search-dialog')?.open);
    assert.equal(await page.locator('.home-search button').evaluate(node => node === document.activeElement), true, 'Closing search returns focus to its submit control');
  }, { seeded: true });
  for (const locale of ['ko', 'es']) await check('no-javascript', 390, locale, 'light', async page => {
    await journeyContract(page, locale);
    await primaryContract(page, locale, firstReading, { label: locale === 'ko' ? '입문 3편 시작' : undefined });
    await openJourney(page);
    await page.locator('.hero-actions a[href="#home-learning"]').click();
    await page.waitForURL(base + (prefix(locale) || '/') + '#home-learning');
    await targetVisible(page);
    await page.locator('.hero-actions a[data-home-primary-learning]').click();
    await page.waitForURL(base + prefix(locale) + firstReading);
    assert.equal(await page.locator('#lesson-summary').count(), 1, 'No-JavaScript primary entry reaches the existing reading summary');
  }, { js: false });
  await check('reduced-motion', 390, 'ko', 'light', async page => {
    assert.equal(await page.locator('[data-home-journey]').evaluate(node => node.getAnimations({ subtree: true }).length), 0);
    assert.equal(await page.locator('[data-home-academy] img').count(), 1);
    assert.equal(await page.locator('[data-home-portrait-video]').count(), 0, 'Reduced motion retains the approved still photo');
  });
  await check('portrait-motion', 1440, 'ko', 'light', async page => {
    const video = page.locator('[data-home-portrait-video]');
    await page.waitForFunction(() => {
      const video = document.querySelector('[data-home-portrait-video]');
      return video?.dataset.ready === 'true' && !video.paused && video.currentTime > 0;
    });
    assert.equal(new URL(await video.getAttribute('src'), base).pathname, '/brand/osey-home-academy-v3-loop.mp4');
    await page.locator('[data-home-portrait-toggle]').click();
    await page.waitForFunction(() => document.querySelector('[data-home-portrait-video]')?.paused);
    await page.locator('[data-home-portrait-toggle]').click();
    await page.waitForFunction(() => document.querySelector('[data-home-portrait-video]')?.paused === false);
  }, { seeded: true, motion: 'no-preference', allowPortraitMotion: true });
  await check('zoom-equivalent-reflow', 720, 'ko', 'light', async page => {
    // A 1440x900 desktop at 200% exposes a 720x450 CSS viewport. This is a
    // responsive-reflow equivalent, not physical browser zoom or CSS zoom.
    await layout(page, 720, 'ko', 'light', '/academy/05#lesson-summary');
    const headerControls = await page.locator('.site-header .brand,header [data-language-switcher] > summary,.site-header .global-search-toggle,#menu-toggle').evaluateAll(nodes => nodes.map(node => {
      const r = node.getBoundingClientRect(); return { text: node.getAttribute('aria-label') || node.textContent.trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    }));
    measurements.push({ name: 'zoom-equivalent-header', method: '720x450 CSS viewport; responsive reflow equivalent only', headerControls });
    assert.ok(headerControls.length === 4 && headerControls.every(r => r.left >= -1 && r.right <= 721 && r.top >= -1 && r.bottom <= 451), 'Header controls fit the 200%-equivalent viewport');
    const link = page.locator('.hero-actions a[href="#home-learning"]');
    await link.focus(); await pressKey(page, 'Enter');
    await targetVisible(page);
    measurements.push({ name: 'zoom-equivalent-reflow', method: '1440x900 at 200% equivalent CSS viewport720x450; responsive reflow only, not actual browser zoom or CSS zoom', headerControls, target: await page.locator('#home-learning').boundingBox(), viewport: page.viewportSize() });
    await page.screenshot({ path: path.join(output, 'zoom-equivalent-720x450-learning.png') });
  }, { seeded: true, height: 450 });
  assert.ok(results.length > 0, 'TEST_CASE must select at least one browser check');
  assert.deepEqual(errors, [], 'No browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, engine, results, measurements, errors }, null, 2));
}
