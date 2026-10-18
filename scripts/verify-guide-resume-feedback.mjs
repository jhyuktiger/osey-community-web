import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/reading-context/guide-resume');
const key = 'odyssey-osey-guide-position-v1';
const saved = { guideId: 'node-basics', updatedAt: '2026-10-17', section: 'section-2', ratio: 0.35 };
const other = { guideId: 'project-overview', updatedAt: '2026-10-08', section: 'section-3', ratio: 0.2 };
const browser = await launchBrowser();
const results = [], errors = [], measurements = [];
await fs.mkdir(output, { recursive: true });
const settle = page => page.waitForTimeout(350);
const notice = page => page.locator('.guide-reading-resume-copy');
const restart = page => page.getByRole('button', { name: '처음부터', exact: true });
async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }));
  await settle(page);
}
async function fixture(records = [], viewport = { width: 390, height: 844 }, options = {}) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await goto(page, '/guides');
  await page.evaluate(({ key, records }) => {
    localStorage.setItem(key, typeof records === 'string' ? records : JSON.stringify(records));
    localStorage.setItem('odyssey-osey-reading-progress-v1', '["01","03"]');
    localStorage.setItem('odyssey-osey-academy-resume-v1', '04');
    localStorage.setItem('odyssey-osey-saved-guides-v1', '["node-basics"]');
  }, { key, records });
  return { context, page };
}
async function readAt(page, section = 'section-2', ratio = 0.35) {
  await page.mouse.wheel(0, 1);
  await page.evaluate(({ section, ratio }) => {
    const target = document.getElementById(section);
    const header = document.querySelector('.site-header').getBoundingClientRect().height;
    const bar = document.querySelector('.guide-reading-nav').getBoundingClientRect().height;
    window.scrollTo({ top: scrollY + target.getBoundingClientRect().top + target.getBoundingClientRect().height * ratio - header - bar - 16, behavior: 'instant' });
  }, { section, ratio });
  await settle(page);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
try {
  await check('saved restoration explains its position without changing bar height or reading offset', async () => {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const { context, page } = await fixture([], viewport);
      try {
        await goto(page, '/guides/node-basics');
        assert.equal(await notice(page).count(), 0, 'fresh entry has no restored-position notice');
        await readAt(page);
        const before = await page.evaluate(() => ({ y: scrollY, height: document.querySelector('.guide-reading-nav').getBoundingClientRect().height }));
        const reopened = await context.newPage();
        reopened.on('pageerror', error => errors.push(error.message));
        await goto(reopened, '/guides/node-basics');
        const observed = await reopened.evaluate(() => ({ y: scrollY, height: document.querySelector('.guide-reading-nav').getBoundingClientRect().height }));
        measurements.push({ width: viewport.width, before, observed });
        assert.ok(observed.y > 600, `baseline saved-position restoration actually ran: ${JSON.stringify(observed)}`);
        assert.ok(Math.abs(observed.y - before.y) < 8, `resume notice preserves prior offset: ${JSON.stringify({ before, observed })}`);
        assert.equal(await notice(reopened).isVisible(), true, 'actual restoration displays its explanation');
        assert.equal(await restart(reopened).isVisible(), true, 'actual restoration offers start-over');
        assert.ok(Math.abs(observed.height - before.height) < 1, 'notice fits existing reading bar height');
        assert.equal(await reopened.evaluate(() => document.activeElement.tagName), 'BODY', 'automatic restoration never takes focus');
        assert.equal(await reopened.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        const copyBounds = await notice(reopened).boundingBox();
        const toggleBounds = await reopened.locator('.guide-reading-toggle').boundingBox();
        assert.ok(copyBounds.x + copyBounds.width <= toggleBounds.x - 4, 'restored notice and TOC control do not overlap on narrow screens');
        const line = await reopened.evaluate(() => {
          const section = document.getElementById('section-2').getBoundingClientRect();
          const bar = document.querySelector('.guide-reading-nav').getBoundingClientRect();
          return { anchor: section.top + section.height * 0.35, bottom: bar.bottom };
        });
        assert.ok(line.anchor >= line.bottom + 12, `restored reading line is clear of toolbar: ${JSON.stringify(line)}`);
        await reopened.screenshot({ path: path.join(output, `guide-resume-${viewport.width}.png`) });
      } finally { await context.close(); }
    }
  });
  await check('start-over cancels stale pending saves, focuses the beginning and preserves other records', async () => {
    const { context, page } = await fixture([saved, other]);
    try {
      const route = '/guides/node-basics?from=%2Fguides%3Ftopic%3Dnodes';
      await goto(page, route);
      assert.equal(await notice(page).isVisible(), true);
      await page.evaluate(() => {
        history.replaceState({ ...history.state, resumeVerification: 'keep' }, '', `${location.pathname}${location.search}#section-2`);
        window.scrollBy({ top: 20, behavior: 'instant' });
      });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(true))));
      await restart(page).click();
      await settle(page);
      assert.equal(await notice(page).count(), 0);
      assert.equal(await restart(page).count(), 0);
      assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, route);
      assert.equal(new URL(page.url()).hash, '', 'start-over clears a later fragment without changing its return query');
      assert.equal(await page.evaluate(() => history.state.resumeVerification), 'keep');
      const beginning = await page.locator('.guide-heading h1').evaluate(node => ({ focused: document.activeElement === node, top: node.getBoundingClientRect().top, header: document.querySelector('.site-header').getBoundingClientRect().bottom }));
      assert.equal(beginning.focused, true, 'start-over focuses the guide title');
      assert.ok(beginning.top >= beginning.header && beginning.top <= beginning.header + 32, `beginning clears fixed header: ${JSON.stringify(beginning)}`);
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key), [other]);
      assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["01","03"]');
      assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-academy-resume-v1')), '04');
      assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-saved-guides-v1')), '["node-basics"]');
      await page.locator('.guide-breadcrumb a').click();
      await page.waitForURL(url => url.pathname === '/guides');
      await settle(page);
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key), [other], 'unmount cleanup cannot restore stale reading data');
      await page.locator('a[href^="/guides/node-basics"]').first().click();
      await page.waitForURL(url => url.pathname === '/guides/node-basics');
      await settle(page);
      assert.equal(await notice(page).count(), 0, 'same-tab memory was cleared too');
      assert.ok(await page.evaluate(() => scrollY) < 200, 'subsequent reopen starts fresh');
      await readAt(page, 'section-2', 0.5);
      assert.ok((await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)).some(item => item.guideId === 'node-basics'), 'intentional reading after start-over saves normally');
      await page.screenshot({ path: path.join(output, 'guide-start-over.png') });
    } finally { await context.close(); }
  });
  await check('320px with 200% text keeps restoration notice, TOC and start-over readable', async () => {
    const { context, page } = await fixture([saved], { width: 320, height: 568 });
    try {
      await page.addInitScript(() => {
        const apply = () => {
          if (!document.documentElement) return;
          document.documentElement.style.fontSize = '200%';
          observer.disconnect();
        };
        const observer = new MutationObserver(apply);
        observer.observe(document, { childList: true });
        apply();
      });
      await goto(page, '/guides/node-basics');
      assert.equal(await notice(page).isVisible(), true);
      const geometry = await page.evaluate(() => {
        const box = selector => {
          const node = document.querySelector(selector), rect = node.getBoundingClientRect();
          return { x: rect.x, right: rect.right, y: rect.y, bottom: rect.bottom, height: rect.height, clientWidth: node.clientWidth, scrollWidth: node.scrollWidth };
        };
        const section = document.getElementById('section-2').getBoundingClientRect();
        return { font: getComputedStyle(document.documentElement).fontSize, copy: box('.guide-reading-resume-copy'), toggle: box('.guide-reading-toggle'), restart: box('.guide-reading-start-over'), bar: box('.guide-reading-nav'), anchor: section.top + section.height * 0.35, overflow: document.documentElement.scrollWidth > innerWidth };
      });
      measurements.push({ width: 320, textZoom: '200%', geometry });
      assert.equal(geometry.font, '32px');
      assert.equal(geometry.overflow, false, 'text zoom does not create page overflow');
      assert.ok(geometry.copy.right <= geometry.toggle.x - 4, 'wrapped explanation stays clear of TOC control');
      assert.ok(geometry.restart.y >= geometry.copy.bottom, 'start-over reflows below the explanation');
      assert.ok(geometry.restart.height >= 44);
      assert.ok(geometry.copy.scrollWidth <= geometry.copy.clientWidth + 1, 'explanation remains unclipped');
      assert.ok(geometry.anchor >= geometry.bar.bottom + 12, 'zoomed restoration clears the adaptive reading bar');
      await page.screenshot({ path: path.join(output, 'guide-resume-320-text-200.png') });
      await restart(page).click(); await settle(page);
      assert.equal(await page.locator('.guide-heading h1').evaluate(node => document.activeElement === node), true);
    } finally { await context.close(); }
  });
  await check('fresh, malformed, stale-revision and incoming-hash entries never claim restoration', async () => {
    for (const records of [[], '{broken', [{ ...saved, updatedAt: 'old' }], [{ ...saved, section: 'section-99' }]]) {
      const { context, page } = await fixture(records);
      try {
        await goto(page, '/guides/node-basics');
        assert.equal(await notice(page).count(), 0);
        assert.equal(await restart(page).count(), 0);
        assert.equal(await page.evaluate(() => scrollY), 0);
      } finally { await context.close(); }
    }
    const { context, page } = await fixture([saved]);
    try {
      await goto(page, '/guides/node-basics#section-1');
      assert.equal(await notice(page).count(), 0);
      const geometry = await page.locator('#section-1').evaluate(node => ({ top: node.getBoundingClientRect().top, header: document.querySelector('.site-header').getBoundingClientRect().bottom }));
      assert.ok(geometry.top >= geometry.header, `incoming hash stays above saved section and below header: ${JSON.stringify(geometry)}`);
    } finally { await context.close(); }
  });
  await check('native Back and pre-restoration user input do not announce a saved-position restore', async () => {
    const { context, page } = await fixture([]);
    try {
      await goto(page, '/guides/node-basics');
      await readAt(page);
      await goto(page, '/guides');
      await page.goBack(); await settle(page);
      assert.equal(await notice(page).count(), 0, 'native history keeps precedence; historical scroll-offset gate belongs to existing suite');
    } finally { await context.close(); }
    const interrupted = await fixture([saved]);
    try {
      await interrupted.page.addInitScript(() => {
        const listen = window.addEventListener.bind(window);
        let queued = false;
        window.addEventListener = (type, listener, options) => {
          listen(type, listener, options);
          // Deliver input after the real listener exists but before the guide's
          // two-frame restore; do not replace the restore implementation.
          if (type === 'wheel' && !queued) {
            queued = true;
            requestAnimationFrame(() => window.dispatchEvent(new WheelEvent('wheel', { deltaY: 80 })));
          }
        };
      });
      await goto(interrupted.page, '/guides/node-basics');
      assert.equal(await notice(interrupted.page).count(), 0, 'input between mount and deferred restore wins');
      assert.equal(await interrupted.page.evaluate(() => scrollY), 0);
    } finally { await interrupted.context.close(); }
  });
  await check('storage-denied same-tab restoration can start over and remain cleared on reopen', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await context.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } }));
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    try {
      await goto(page, '/guides/node-basics'); await readAt(page);
      await page.locator('.guide-bottom a').click(); await page.waitForURL(url => url.pathname === '/guides'); await settle(page);
      await page.locator('a[href^="/guides/node-basics"]').first().click(); await page.waitForURL(url => url.pathname === '/guides/node-basics'); await settle(page);
      assert.equal(await notice(page).isVisible(), true, 'same-tab fallback actually restores');
      assert.equal(await page.getByRole('status').filter({ hasText: '현재 탭' }).isVisible(), true);
      await restart(page).click(); await settle(page);
      await page.locator('.guide-breadcrumb a').click(); await page.waitForURL(url => url.pathname === '/guides'); await settle(page);
      await page.locator('a[href^="/guides/node-basics"]').first().click(); await page.waitForURL(url => url.pathname === '/guides/node-basics'); await settle(page);
      assert.equal(await notice(page).count(), 0);
      assert.ok(await page.evaluate(() => scrollY) < 200);
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', results, errors, measurements }, null, 2)}\n`);
}
