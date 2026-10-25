import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/academy-entry');
const visitKey = 'odyssey-osey-academy-resume-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const browser = await launchBrowser();
const results = [], errors = [], measurements = [];
await fs.mkdir(output, { recursive: true });
async function fixture(options = {}, state = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce', ...options });
  context.setDefaultTimeout(5000);
  await context.addInitScript(({ visitKey, readKey, state }) => {
    if (state.blocked) Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('Storage blocked', 'SecurityError'); } });
    else {
      localStorage.clear();
      if (state.last) localStorage.setItem(visitKey, state.last);
      if (state.read) localStorage.setItem(readKey, JSON.stringify(state.read));
    }
  }, { visitKey, readKey, state });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await assertDocumentResponse(await navigateDocument(page, `${base}/academy`, { waitUntil: 'networkidle' }));
  return { context, page };
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
const jump = page => page.locator('nav[data-academy-browse] a[href="#curriculum-title"]');
async function settle(page) {
  await page.waitForFunction(() => {
    const title = document.querySelector('#curriculum-title').getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    return title.top > header.bottom + 4 && title.top < 200;
  });
}
try {
  await check('first visit reaches the curriculum sooner without a large reserved CTA gap', async () => {
    const { context, page } = await fixture();
    try {
      const primary = await page.locator('.academy-resume .button').boundingBox();
      const actions = await page.locator('.academy-resume').boundingBox();
      const first = await page.locator('.lesson-list h3').first().boundingBox();
      measurements.push({ state: 'first', width: 390, actionsHeight: actions.height, firstTitleY: first.y });
      assert.ok(actions.y + actions.height - (primary.y + primary.height) <= 60, 'first visit must not reserve 90px for absent resume content');
      assert.ok(first.y < 1300, `first learning title should move above baseline 1325px, got ${first.y}`);
      assert.ok(await jump(page).isVisible(), 'curriculum shortcut is available before the brand image');
      const link = await jump(page).boundingBox();
      assert.ok(link.height >= 44 && link.width >= 44);
      assert.ok(link.y > primary.y && link.y < (await page.locator('.academy-brand-visual').boundingBox()).y);
      await page.screenshot({ path: `${output}/academy-first-390.png`, fullPage: true });
    } finally { await context.close(); }
  });

  await check('keyboard curriculum jump focuses a visible heading below the sticky header at all widths', async () => {
    for (const width of [320, 390, 760, 1440]) {
      for (const reducedMotion of ['reduce', 'no-preference']) {
        const { context, page } = await fixture({ viewport: { width, height: 900 }, reducedMotion });
        try {
          await jump(page).focus();
          await pressKey(page, 'Enter');
          await page.waitForURL(url => url.hash === '#curriculum-title');
          await settle(page);
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'curriculum-title');
          const heading = await page.locator('#curriculum-title').boundingBox();
          const header = await page.locator('.site-header').boundingBox();
          assert.ok(heading.y > header.y + header.height + 4, 'heading must clear the sticky header');
          assert.notEqual(await page.locator('#curriculum-title').evaluate(element => getComputedStyle(element).outlineStyle), 'none');
          await pressKey(page, 'Tab');
          assert.equal(await page.evaluate(() => document.activeElement?.closest('.academy-curriculum') !== null), true, 'next keyboard control belongs to the list');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
          if (width === 390 && reducedMotion === 'reduce') await page.screenshot({ path: `${output}/academy-list-jump-390.png` });
        } finally { await context.close(); }
      }
    }
  });

  await check('resume next complete and storage-denied states keep readable actions without overlap', async () => {
    for (const [name, state, primaryLabel, href] of [
      ['resume', { last: '04', read: ['01', '02'] }, '이어서 읽기 · 04', '/academy/04#lesson-summary'],
      ['next', { last: '02', read: ['01', '02'] }, '다음 이야기 읽기 · 03', '/academy/03#lesson-summary'],
      ['complete', { last: '08', read: ['01', '02', '03', '04', '05', '06', '07', '08'] }, '참여 전 확인 목록 읽기', '/start#participation-checklist'],
      ['storage-denied', { blocked: true }, '첫 번째 이야기 읽기', '/academy/01#lesson-summary'],
    ]) {
      const { context, page } = await fixture({}, state);
      try {
        const primary = page.locator('.academy-resume').getByRole('link', { name: primaryLabel, exact: true });
        await primary.waitFor();
        assert.equal(await primary.getAttribute('href'), href);
        for (const width of [320, 390, 760, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          // Resize rules may settle between remote reads; sample related geometry together.
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          const actions = page.locator('.academy-resume');
          const geometry = await actions.evaluate(element => ({
            bounds: element.getBoundingClientRect().toJSON(),
            links: [...element.querySelectorAll('a')].map(link => { const rect = link.getBoundingClientRect(); return { x: rect.x, y: rect.y, bottom: rect.bottom, height: rect.height, right: rect.right }; }),
            browseY: document.querySelector('[data-academy-browse]').getBoundingClientRect().y,
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            viewport: innerWidth,
          }));
          const { bounds, links, browseY, overflow } = geometry;
          measurements.push({ state: name, width, ...geometry });
          assert.ok(links.every(link => link.height >= 44 && link.x >= 0 && link.right <= width), `${name} ${width}px actions remain usable`);
          assert.ok(links.every(link => link.bottom <= bounds.y + bounds.height + 1), `${name} ${width}px actions grow around wrapped content`);
          // Compact mobile actions may share a line; compare both axes for every pair.
          for (let index = 0; index < links.length; index++) for (let other = index + 1; other < links.length; other++) {
            const a = links[index], b = links[other];
            const overlapX = Math.min(a.right, b.right) - Math.max(a.x, b.x);
            const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
            assert.ok(overlapX <= 1 || overlapY <= 1, `${name} ${width}px action targets ${index}/${other} must not overlap`);
          }
          assert.ok(browseY >= bounds.y + bounds.height, `${name} ${width}px browse shortcuts follow every primary action`);
          assert.equal(overflow, false, `${name} ${width}px document must not overflow`);
          assert.equal(await page.locator('.academy-brand-visual img').getAttribute('src').then(src => src.includes('osey-academy-guide-seal-v2')), true);
          if (width === 390) await page.locator('.academy-hero').screenshot({ path: `${output}/academy-${name}-390.png` });
        }
        await jump(page).click();
        await settle(page);
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'curriculum-title');
      } finally { await context.close(); }
    }
  });

  await check('first visitor has stable pre-hydration geometry and a native no-JavaScript list shortcut', async () => {
    const noJs = await fixture({ javaScriptEnabled: false });
    const enhanced = await fixture();
    try {
      const before = await noJs.page.locator('.academy-resume').boundingBox();
      const after = await enhanced.page.locator('.academy-resume').boundingBox();
      assert.ok(Math.abs(before.height - after.height) <= 1 && Math.abs(before.y - after.y) <= 1, 'first visit has no reserved-space collapse during hydration');
      assert.equal(await jump(noJs.page).getAttribute('href'), '#curriculum-title');
      await jump(noJs.page).click();
      await noJs.page.waitForURL(url => url.hash === '#curriculum-title');
      await settle(noJs.page);
      assert.equal(await noJs.page.locator('.lesson-list article').count(), 8);
      assert.ok((await noJs.page.locator('#curriculum-title').boundingBox()).y >= 90);
    } finally { await noJs.context.close(); await enhanced.context.close(); }
  });

  await check('mobile desktop and dark theme preserve accessible Academy entry', async () => {
    const { context, page } = await fixture();
    try {
      for (const width of [320, 390, 1440]) for (const theme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; window.scrollTo({ top: 0, behavior: 'instant' }); }, theme);
        await page.bringToFront();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.evaluate(async () => { await Promise.all(document.getAnimations().map(animation => animation.finished)); });
        await page.waitForFunction(() => getComputedStyle(document.querySelector('.footer-osey')).color === getComputedStyle(document.querySelector('.footer-bottom')).color);
        const colors = await page.evaluate(() => ({
          footerText: getComputedStyle(document.querySelector('.footer-osey')).color,
          footerBackground: getComputedStyle(document.querySelector('.site-footer')).backgroundColor,
        }));
        measurements.push({ width, theme, ...colors });
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        await fs.writeFile(`${output}/academy-${width}-${theme}-accessibility.json`, JSON.stringify(axe.violations, null, 2));
        assert.deepEqual(axe.violations.map(({ id, impact }) => ({ id, impact })), []);
        await page.locator('.academy-hero').screenshot({ path: `${output}/academy-${width}-${theme}.png` });
      }
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, [], 'entry scenarios must not generate runtime or hydration errors');
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, measurements, errors }, null, 2));
  await browser.close();
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
