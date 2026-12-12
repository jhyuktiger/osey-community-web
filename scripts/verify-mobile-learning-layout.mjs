import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/task1-mobile');
const browser = await launchBrowser();
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}

async function geometry(page, selectors) {
  return page.evaluate(selectors => Object.fromEntries(Object.entries(selectors).map(([name, selector]) => {
    const element = document.querySelector(selector);
    if (!element) throw new Error(`Missing ${selector}`);
    return [name, element.getBoundingClientRect().toJSON()];
  })), selectors);
}

async function assetsAndOverflow(page) {
  await page.locator('img').evaluateAll(images => Promise.all(images.map(async image => {
    // Decode below-the-fold logos too; a lazy image need not load until it scrolls into view.
    image.loading = 'eager';
    await Promise.race([image.decode(), new Promise((_, reject) => setTimeout(() => reject(new Error(`Image decode timed out: ${image.alt}`)), 5000))]);
    if (!image.naturalWidth || !image.naturalHeight) throw new Error(`Undecoded image: ${image.alt}`);
  })));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal document overflow');
}

try {
  for (const width of [320, 390, 760, 1440]) {
    for (const theme of ['light', 'dark']) {
      await check(`${width}px ${theme} mobile learning geometry and preserved assets`, async () => {
        const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: theme });
        await context.addInitScript(theme => { localStorage.clear(); localStorage.setItem('odyssey-concept-theme', theme); }, theme);
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        const failures = [];
        try {
          await assertDocumentResponse(await navigateDocument(page, `${base}/`, { waitUntil: 'networkidle' }), '/');
          await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
          await assetsAndOverflow(page);
          const home = await geometry(page, { card: '.hero-feature', title: '.hero-feature h2', caption: '.feature-caption', status: '.feature-status', portrait: '.feature-image', start: '.hero-actions', search: '.home-search' });
          measurements.push({ route: '/', width, theme, ...home });
          const portrait = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이');
          assert.equal(await portrait.count(), 1, 'One approved portrait');
          assert.equal(await portrait.evaluate(image => getComputedStyle(image).objectFit), 'contain', 'Guide image retains the whole generated canvas');
          assert.match(await portrait.evaluate(image => image.currentSrc), /osey-home-academy-v3/);
          assert.equal(await page.locator('.hero-feature').getAttribute('href'), '/academy/01?learning=overview#lesson-summary');
          assert.equal(await page.locator('.hero-feature h2').count(), 1, 'One lesson title');
          if (width <= 760) {
            assert.ok(home.portrait.y < page.viewportSize().height, 'The guide is visible on the first screen');
            assert.ok(home.portrait.bottom <= home.caption.y + 1 && home.caption.bottom <= home.status.y + 1, 'Mobile presents the approved image, then the lesson and reading cue');
            assert.ok(home.start.bottom <= home.card.y && home.card.bottom <= home.search.y, 'Start CTA, featured lesson and search retain their mobile order');
          } else {
            assert.ok(home.portrait.bottom <= home.caption.y + 1, 'Desktop retains image then caption');
            assert.ok(home.caption.bottom <= home.status.y + 1, 'Desktop retains bottom reading cue');
          }
          await page.screenshot({ path: `${output}/home-${width}-${theme}.png`, fullPage: true });
          await page.locator('.hero-feature').screenshot({ path: `${output}/home-card-${width}-${theme}.png` });

          await assertDocumentResponse(await navigateDocument(page, `${base}/academy`, { waitUntil: 'networkidle' }), '/academy');
          await assetsAndOverflow(page);
          const closedRow = await page.locator('.lesson-list article').first().boundingBox();
          await page.locator('[data-academy-entry-options] summary').click();
          const academy = await geometry(page, { intro: '.academy-hero', brand: '.academy-brand-visual', row: '.lesson-list article', title: '.lesson-list h3', primary: '.academy-resume .button', shortcut: 'nav[data-academy-browse] a[href="#curriculum-title"]' });
          measurements.push({ route: '/academy', width, theme, ...academy });
          assert.equal(await page.locator('.academy-brand-visual img').count(), 1, 'One approved Academy portrait');
          assert.match(new URL(await page.locator('.academy-brand-visual img').evaluate(image => image.currentSrc)).pathname, /\/brand\/(?:static\/)?osey-academy-guide-seal-v2(?:-\d+)?\.webp$/);
          assert.ok(academy.brand.height >= 130, 'Branding remains visible');
          assert.ok(academy.shortcut.height >= 44 && academy.primary.height >= 44, 'Reading and list links remain touch accessible');
          if (width <= 760 && closedRow.y >= 1200) failures.push(`First Academy row must precede the 1230px baseline with at least 30px gained; got ${closedRow.y}`);
          await page.screenshot({ path: `${output}/academy-${width}-${theme}.png`, fullPage: true });
          await page.locator('.academy-hero').screenshot({ path: `${output}/academy-intro-${width}-${theme}.png` });
          const jump = page.locator('nav[data-academy-browse] a[href="#curriculum-title"]');
          await jump.focus();
          await pressKey(page, 'Enter');
          await page.waitForURL(url => url.hash === '#curriculum-title');
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'curriculum-title');
          const target = await geometry(page, { heading: '#curriculum-title', header: '.site-header' });
          assert.ok(target.heading.y > target.header.bottom, 'List jump clears the sticky header');
          assert.deepEqual(failures, []);
        } finally { await context.close(); }
      });
    }
  }

  await check('320px and 760px native no-JavaScript entry and list access', async () => {
    for (const width of [320, 760]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false, reducedMotion: 'reduce' });
      const page = await context.newPage();
      try {
        await page.goto(`${base}/`, { waitUntil: 'networkidle' });
        const home = await geometry(page, { caption: '.feature-caption', portrait: '.feature-image', status: '.feature-status' });
        assert.ok(home.portrait.bottom <= home.caption.y + 1 && home.caption.bottom <= home.status.y + 1, 'SSR presents the same portrait and reading order');
        await page.goto(`${base}/academy`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('.academy-resume .button').getAttribute('href'), '/academy/01?learning=overview#lesson-summary');
        await page.locator('[data-academy-entry-options] summary').click();
        await page.locator('nav[data-academy-browse] a[href="#curriculum-title"]').click();
        await page.waitForURL(url => url.hash === '#curriculum-title');
        assert.equal(await page.locator('.lesson-list article').count(), 8);
        await assetsAndOverflow(page);
      } finally { await context.close(); }
    }
  });
  await check('no runtime errors', async () => assert.deepEqual(errors, []));
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine: browser.browserType().name(), results, measurements, errors }, null, 2));
  await browser.close();
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
