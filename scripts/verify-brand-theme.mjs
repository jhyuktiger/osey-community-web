import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || process.env.TEST_SCREENSHOT_DIR || 'test-results/logo-theme');
assertLocalThemeFixture(base);
const browser = await launchBrowser();
const results = [], measurements = [], errors = [];
const selectors = {
  header: '.site-header', headerFrame: '.header-inner', headerBrand: '.site-header .brand',
  tools: '.header-tools', footer: '.site-footer', footerFrame: '.footer-top', footerBrand: '.site-footer .brand',
};
await fs.mkdir(output, { recursive: true });

async function snapshot(page) {
  return page.evaluate(selectors => {
    const footerY = document.querySelector('.site-footer').getBoundingClientRect().y;
    return {
      theme: document.documentElement.dataset.theme || 'light',
      overflow: document.documentElement.scrollWidth - innerWidth,
      frames: Object.fromEntries(Object.entries(selectors).map(([name, selector]) => {
        const element = document.querySelector(selector);
        if (!element) throw new Error(`Missing ${selector}`);
        const rect = element.getBoundingClientRect();
        // Existing theme styling inside the page can move the whole footer in document flow.
        // Compare the footer's own layout, rather than unrelated preceding content height.
        return [name, { x: rect.x, y: name.startsWith('footer') ? rect.y - footerY : rect.y, width: rect.width, height: rect.height }];
      })),
    };
  }, selectors);
}

function compareFrames(reference, observed, label, failures) {
  for (const [name, expected] of Object.entries(reference.frames)) {
    for (const key of ['x', 'y', 'width', 'height']) {
      const actual = observed.frames[name][key];
      if (Math.abs(actual - expected[key]) > 0.5) failures.add(`${label}: ${name}.${key} changed ${expected[key]} → ${actual}`);
    }
  }
  if (observed.overflow > 1) failures.add(`${label}: horizontal overflow ${observed.overflow}px`);
}

async function inspectLogos(page, theme, failures) {
  const logos = [];
  for (const region of ['.site-header', '.site-footer']) {
    const brand = page.locator(`${region} .brand`);
    const accessible = page.locator(region).getByRole('img', { name: 'ODYSSEY', exact: true });
    const count = await accessible.count();
    if (count !== 1) {
      failures.add(`${theme} ${region}: expected one accessible ODYSSEY image, found ${count}`);
      continue;
    }
    await accessible.scrollIntoViewIfNeeded();
    const image = await accessible.evaluate(async image => {
      image.loading = 'eager';
      let timer;
      try {
        await Promise.race([image.decode(), new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Logo decode exceeded 5000ms: ${image.currentSrc}`)), 5000);
        })]);
      } finally { clearTimeout(timer); }
      const rect = image.getBoundingClientRect();
      return { src: new URL(image.currentSrc).pathname, width: image.naturalWidth, height: image.naturalHeight, visibleWidth: rect.width, visibleHeight: rect.height };
    });
    const expected = theme === 'dark' ? '/brand/odyssey-white.png' : '/brand/odyssey.png';
    if (image.src !== expected) failures.add(`${theme} ${region}: expected ${expected}, got ${image.src}`);
    if (!image.width || !image.height || !image.visibleWidth || !image.visibleHeight) failures.add(`${theme} ${region}: visible PNG did not decode`);
    const plate = await brand.evaluate(element => {
      const style = getComputedStyle(element);
      return { background: style.backgroundColor, image: style.backgroundImage, shadow: style.boxShadow, border: ['Top', 'Right', 'Bottom', 'Left'].map(side => Number.parseFloat(style[`border${side}Width`])) };
    });
    if (!['transparent', 'rgba(0, 0, 0, 0)'].includes(plate.background) || plate.image !== 'none' || plate.shadow !== 'none' || plate.border.some(width => width !== 0)) {
      failures.add(`${theme} ${region}: logo has a background plate ${JSON.stringify(plate)}`);
    }
    logos.push({ region, ...image, plate });
  }
  // Logo inspection may scroll to the lazy footer image; all frame comparisons use the same origin.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  return logos;
}

async function toggle(page, theme, reference, failures) {
  await selectTheme(page, theme);
  await page.waitForFunction(theme => document.documentElement.dataset.theme === theme, theme, { timeout: 5000 });
  const frames = [];
  // Observe real rendered frames during the theme change, rather than only its endpoint.
  for (let frame = 0; frame < 12; frame++) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    const observed = await snapshot(page);
    compareFrames(reference, observed, `${theme} frame ${frame}`, failures);
    frames.push(observed);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-concept-theme')), theme, 'The appearance selection persists the selected theme');
  return frames;
}

try {
  for (const width of [320, 390, 1440]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const name = `${width}px ${reducedMotion}: stable light → dark → light logos and persisted theme`;
      if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) continue;
      const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: 'light', reducedMotion });
      context.setDefaultTimeout(5000);
  await protectThemeFixture(context);
      await context.addInitScript(() => {
        if (!localStorage.getItem('odyssey-concept-theme')) localStorage.setItem('odyssey-concept-theme', 'light');
      });
      const page = await context.newPage();
      const failures = new Set();
      const record = { name, width, reducedMotion };
      page.on('pageerror', error => errors.push({ name, url: page.url(), message: error.message, stack: error.stack }));
      try {
        await assertDocumentResponse(await navigateDocument(page, `${base}/`, { waitUntil: 'networkidle' }), '/');
        await page.locator('button[data-theme-toggle="header"]').waitFor({ state: 'attached' });
        record.lightLogos = await inspectLogos(page, 'light', failures);
        record.light = await snapshot(page);
        assert.equal(record.light.theme, 'light');
        compareFrames(record.light, record.light, 'initial light', failures);

        record.darkFrames = await toggle(page, 'dark', record.light, failures);
        record.darkLogos = await inspectLogos(page, 'dark', failures);
        record.dark = await snapshot(page);
        compareFrames(record.light, record.dark, 'settled dark', failures);
        await page.screenshot({ path: path.join(output, `home-${width}-${reducedMotion}-dark.png`) });

        // Prepare a normal document reload; rapid prefetch cancellation is a separate engine diagnostic.
        await waitForDocumentRequests(page);
        await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), 'persisted dark reload');
        await page.waitForFunction(() => document.querySelector('button[data-theme-toggle="header"]')?.dataset.themeMode === 'dark');
        record.reloadedLogos = await inspectLogos(page, 'dark', failures);
        record.reloaded = await snapshot(page);
        assert.equal(record.reloaded.theme, 'dark', 'Dark theme survives a real reload');
        compareFrames(record.light, record.reloaded, 'persisted dark reload', failures);

        record.returnFrames = await toggle(page, 'light', record.light, failures);
        record.returnLogos = await inspectLogos(page, 'light', failures);
        record.returned = await snapshot(page);
        compareFrames(record.light, record.returned, 'returned light', failures);
        const otherMotion = measurements.find(item => item.width === width && item.light);
        if (otherMotion) compareFrames(otherMotion.light, record.light, 'motion preference', failures);
        await page.screenshot({ path: path.join(output, `home-${width}-${reducedMotion}-light.png`) });
        assert.deepEqual([...failures], []);
        results.push({ name, status: 'PASS' });
        console.log(`PASS ${name}`);
      } catch (error) {
        results.push({ name, status: 'FAIL', error: error.stack, failures: [...failures] });
        console.error(`FAIL ${name}: ${error.message.slice(0, 600)}`);
      } finally {
        measurements.push(record);
        try { await waitForDocumentRequests(page); }
        catch (error) { results.push({ name: `${name}: document cleanup readiness`, status: 'FAIL', error: error.stack }); }
        finally { await context.close(); }
      }
    }
  }
  try {
    assert.deepEqual(errors, [], 'No browser runtime errors');
    results.push({ name: 'No browser runtime errors', status: 'PASS' });
    console.log('PASS No browser runtime errors');
  } catch (error) { results.push({ name: 'No browser runtime errors', status: 'FAIL', error: error.stack }); }
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: browser.browserType().name(), results, measurements, errors }, null, 2));
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
