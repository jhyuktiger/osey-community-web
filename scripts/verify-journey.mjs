import { assertDocumentResponse, launchBrowser, pressKey, navigateDocument } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/journey-review');
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
const journey = page.getByRole('navigation', { name: '처음 이용하는 순서', exact: true });
async function goto(target = page) {
  const response = await navigateDocument(target, base, { waitUntil: 'load' });
  await assertDocumentResponse(response);
}
async function check(name, run) { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function geometry() {
  return page.locator('.hero-actions, .home-search, .feature-image').evaluateAll(elements => elements.map(element => {
    const { x, y, width, height } = element.getBoundingClientRect(); return { x, y, width, height };
  }));
}
async function finishMotion() {
  return page.locator('.home-hero').evaluate(async element => {
    const animations = element.getAnimations({ subtree: true });
    await Promise.all(animations.map(animation => animation.finished));
    return animations.map(animation => ({ state: animation.playState, iterations: animation.effect.getTiming().iterations }));
  });
}
async function overflow() { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false); }
async function audit(name) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await fs.writeFile(`${output}/${name}-accessibility.json`, JSON.stringify(result.violations, null, 2));
  assert.deepEqual(result.violations.map(({ id, impact }) => ({ id, impact })), []);
  await page.bringToFront();
}

try {
  await check('Three visible journey links open the existing guides', async () => {
    await goto();
    assert.equal(await journey.getByRole('link').count(), 3);
    for (const [name, href] of [['프로젝트 이해', '/about'], ['순서별 학습', '/academy'], ['참여 조건 안내', '/start']]) {
      const link = journey.getByRole('link', { name, exact: true });
      assert.ok(await link.isVisible());
      assert.equal(await link.getAttribute('href'), href);
      await link.focus(); await pressKey(page, 'Enter'); await page.waitForURL(`${base}${href}`);
      assert.equal(await page.locator('h1').count(), 1);
      await goto();
    }
  });
  await check('Entrance motion finishes once without moving controls or the portrait', async () => {
    await goto();
    const before = await geometry();
    const timing = await journey.evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.effect.getTiming()));
    assert.ok(timing.length >= 4, 'Line and three stops animate');
    for (const item of timing) { assert.equal(item.iterations, 1); assert.ok(Number(item.duration) + Number(item.delay) <= 1200); }
    const done = await finishMotion();
    assert.ok(done.length >= 5, 'Word underline and journey track are present');
    assert.ok(done.every(item => item.state === 'finished' && item.iterations === 1));
    assert.deepEqual(await geometry(), before);
    assert.equal(await page.getByRole('img', { name: '한 손을 펼쳐 학습을 안내하는 오세이', exact: true }).count(), 1);
    assert.equal(await page.locator('.feature-image img').evaluate(image => getComputedStyle(image).objectFit), 'contain');
    assert.equal(await page.locator('.feature-image').evaluate(element => element.getAnimations({ subtree: true }).length), 0);
    await page.locator('.home-search input').fill('노드');
    await page.locator('.home-search button').click();
    await page.locator('#global-search-dialog[open]').waitFor();
    assert.equal(await page.locator('#global-search-input').inputValue(), '노드');
    assert.ok(await page.locator('.global-search-kind').filter({ hasText: /^Academy$/ }).count() > 0);
    await pressKey(page, 'Escape');
  });
  await check('Mobile retains title, introduction, actions, search and Academy order', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1080 }); await goto();
      await finishMotion(); await overflow();
      if (width <= 760) {
        const order = await page.locator('#home-title, .hero-lead, .hero-actions, .home-search, .hero-feature').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
        assert.ok(order.every((top, index) => !index || top > order[index - 1]));
        const timings = await journey.evaluate(element => element.getAnimations({ subtree: true }).map(animation => animation.effect.getTiming()));
        assert.ok(timings.every(item => Number(item.duration) + Number(item.delay) <= 600));
      }
      const targets = await journey.getByRole('link').evaluateAll(elements => elements.map(element => element.getBoundingClientRect()));
      assert.ok(targets.every(rect => rect.height >= 44 && rect.width >= 44));
      await page.screenshot({ path: `${output}/home-${width}.png`, fullPage: true });
    }
  });
  await check('Light and dark home remain accessible with readable journey links', async () => {
    for (const [width, theme] of [[1440, 'light'], [390, 'light'], [1440, 'dark'], [390, 'dark']]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1080 }); await goto();
      await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
      await finishMotion(); await overflow(); await audit(`home-${width}-${theme}`);
      await page.locator('.home-hero').screenshot({ path: `${output}/hero-${width}-${theme}.png` });
    }
  });
  await check('Reduced motion shows the complete static route immediately', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await goto();
    assert.equal(await page.locator('.home-hero').evaluate(element => element.getAnimations({ subtree: true }).length), 0);
    assert.equal(await journey.locator('[data-journey-line]').evaluate(element => getComputedStyle(element).transform), 'none');
    await page.locator('.home-hero').screenshot({ path: `${output}/hero-reduced-motion.png` });
  });
  await check('Journey links and approved portrait work with JavaScript disabled', async () => {
    const staticContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const staticPage = await staticContext.newPage(); await goto(staticPage);
    const nav = staticPage.getByRole('navigation', { name: '처음 이용하는 순서', exact: true });
    assert.equal(await nav.getByRole('link').count(), 3);
    assert.ok(await staticPage.getByRole('img', { name: '한 손을 펼쳐 학습을 안내하는 오세이', exact: true }).isVisible());
    await nav.getByRole('link', { name: '프로젝트 이해', exact: true }).click(); await staticPage.waitForURL(`${base}/about`);
    await staticContext.close();
  });
  assert.deepEqual(errors, []);
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ capturedAt: new Date().toISOString(), base, results, errors }, null, 2));
} finally { await browser.close(); }
