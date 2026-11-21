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
const journey = page.locator('[data-home-journey]');
const destinations = [['프로젝트 이해', '/about'], ['입문 3편 읽기', '/academy/01?learning=overview#lesson-summary'], ['참여 조건 안내', '/start#participation-checklist']];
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
    const animations = element.getAnimations({ subtree: true }).filter(animation => Number.isFinite(animation.effect.getTiming().iterations));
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
    assert.equal(await journey.count(), 1);
    assert.equal(await page.getByRole('navigation', { name: '처음 이용하는 순서', exact: true }).count(), 1);
    assert.equal(await journey.getAttribute('aria-labelledby'), 'home-journey-title');
    assert.equal(await journey.locator('#home-journey-title').innerText(), '처음 이용하는 순서');
    assert.equal(await journey.locator('ol > li').count(), 3);
    assert.equal(await journey.getByRole('link').count(), 3);
    assert.deepEqual((await journey.locator('[data-journey-step]').allTextContents()).map(text => text.trim()), ['1', '2', '3']);
    assert.equal(await page.locator('[data-journey-line]').count(), 0);
    for (const [index, [name, href]] of destinations.entries()) {
      const link = journey.locator('ol > li > a').nth(index);
      assert.ok(await link.isVisible());
      assert.ok((await link.innerText()).includes(name));
      assert.equal(await link.locator('[data-journey-step]').count(), 1);
      assert.equal(await link.locator('svg').count(), 1, 'Every step has a visible action cue');
      assert.equal(await link.getAttribute('href'), href);
      await link.focus(); await pressKey(page, 'Enter'); await page.waitForURL(`${base}${href}`);
      assert.equal(await page.locator('h1').count(), 1);
      await goto();
    }
  });
  await check('Home controls, portrait and search remain stable as finite motion settles', async () => {
    await goto();
    const before = await geometry();
    assert.equal(await journey.evaluate(element => element.getAnimations({ subtree: true }).length), 0, 'Numbered actions do not simulate progress through animation');
    const done = await finishMotion();
    assert.ok(done.every(item => item.state === 'finished'));
    assert.deepEqual(await geometry(), before);
    assert.equal(await page.getByRole('img', { name: '한 손을 펼쳐 학습을 안내하는 오세이', exact: true }).count(), 1);
    assert.equal(await page.locator('.feature-image img').evaluate(image => getComputedStyle(image).objectFit), 'contain');
    assert.equal(await page.locator('.feature-image').evaluate(element => element.getAnimations({ subtree: true }).length), 0);
    await page.locator('.home-search input').fill('노드');
    await page.locator('.home-search button').click();
    await page.locator('#global-search-dialog[open]').waitFor();
    assert.equal(await page.locator('#global-search-input').inputValue(), '노드');
    assert.ok(await page.locator('.global-search-kind').filter({ hasText: /^학습$/ }).count() > 0);
    await pressKey(page, 'Escape');
  });
  await check('Mobile retains title, introduction, actions, search and Academy order', async () => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1080 }); await goto();
      await finishMotion(); await overflow();
      if (width <= 760) {
        const order = await page.locator('#home-title, .hero-lead, .hero-actions, .home-search, .hero-feature').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
        assert.ok(order.every((top, index) => !index || top > order[index - 1]));
        assert.equal(await journey.evaluate(element => element.getAnimations({ subtree: true }).length), 0);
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
    assert.equal(await journey.evaluate(element => element.getAnimations({ subtree: true }).length), 0);
    assert.deepEqual((await journey.locator('[data-journey-step]').allTextContents()).map(text => text.trim()), ['1', '2', '3']);
    for (const link of await journey.getByRole('link').all()) assert.ok(await link.isVisible());
    await overflow();
    await page.locator('.home-hero').screenshot({ path: `${output}/hero-reduced-motion.png` });
  });
  await check('Journey links and approved portrait work with JavaScript disabled', async () => {
    const staticContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const staticPage = await staticContext.newPage(); await goto(staticPage);
    const nav = staticPage.locator('[data-home-journey]');
    assert.equal(await nav.getByRole('link').count(), 3);
    assert.deepEqual((await nav.locator('[data-journey-step]').allTextContents()).map(text => text.trim()), ['1', '2', '3']);
    assert.ok(await staticPage.getByRole('img', { name: '한 손을 펼쳐 학습을 안내하는 오세이', exact: true }).isVisible());
    await nav.locator('ol > li > a').first().click(); await staticPage.waitForURL(`${base}/about`);
    await staticContext.close();
  });
  assert.deepEqual(errors, []);
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ capturedAt: new Date().toISOString(), base, results, errors }, null, 2));
} finally { await browser.close(); }
