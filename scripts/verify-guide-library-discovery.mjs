import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { sourceResourceCountLabel } from '../src/i18n/quantity-labels.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/guide-library-discovery');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const resources = JSON.parse(await fs.readFile(new URL('../src/data/resource-previews.json', import.meta.url), 'utf8'));
const results = [], measurements = [], runtimeErrors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const routeFor = (locale, route) => `${locale === 'ko' ? '' : `/${locale}`}${route}`;

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await run(page);
    assert.deepEqual(errors, [], 'Guide library interactions have no runtime errors');
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  } finally {
    runtimeErrors.push(...errors.map(message => ({ name, message })));
    await context.close();
  }
}

async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
  await page.evaluate(() => document.fonts.ready);
}

async function openFilters(page) {
  const toggle = page.locator('#guide-filter-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}

try {
  for (const locale of locales) await check(`complete sort labels and one recent filter ${locale}`, async page => {
    await goto(page, routeFor(locale, '/guides'));
    await page.waitForFunction(() => document.querySelector('#guide-filter-toggle')?.hasAttribute('aria-expanded'));
    assert.equal(await page.locator('.library-recent').count(), 1, 'There is one recent-updates control');
    assert.equal(await page.locator('#guide-filter-panel .library-recent').count(), 1, 'Recent updates belongs to the filter disclosure');
    assert.equal(await page.locator('.library-result-tools .library-recent').count(), 0);
    assert.equal(await page.locator('.library-recent').isVisible(), false, 'Collapsed filters leave sort and view readable');
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const value of ['recommended', 'updated', 'title']) {
        await page.locator('#guide-sort').selectOption(value);
        const sort = await page.locator('#guide-sort').evaluate(item => {
          const style = getComputedStyle(item), canvas = document.createElement('canvas').getContext('2d');
          canvas.font = style.font;
          const rect = item.getBoundingClientRect();
          return { text: item.selectedOptions[0].text, x: rect.x, y: rect.y, width: rect.width, height: rect.height, available: item.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight), needed: canvas.measureText(item.selectedOptions[0].text).width };
        });
        const view = await page.locator('.library-view').boundingBox();
        assert.ok(sort.available >= sort.needed, `${locale}/${width}/${value}: complete selected label needs ${sort.needed}px, has ${sort.available}px`);
        assert.ok(Math.abs(sort.y - view.y) < 2, `${locale}/${width}: sort and view occupy one intentional row`);
        assert.ok(sort.x + sort.width <= view.x + 1, `${locale}/${width}: sort does not overlap view`);
        for (const control of await page.locator('#guide-sort,.library-view button').all()) {
          const bounds = await control.boundingBox();
          assert.ok(bounds.width >= 44 && bounds.height >= 44, 'Result tools retain 44px targets');
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${locale}/${width}: no horizontal page overflow`);
        measurements.push({ locale, width, value, sort, view });
      }
      await page.screenshot({ path: path.join(output, `${locale}-${width}-tools.png`), fullPage: true });
    }
    await openFilters(page);
    const recent = page.locator('#guide-filter-panel .library-recent');
    assert.ok(await recent.isVisible());
    const bounds = await recent.boundingBox();
    assert.ok(bounds.width >= 44 && bounds.height >= 44);
    await recent.click();
    await page.waitForFunction(() => new URL(location.href).searchParams.get('recent') === '1');
    assert.equal(await recent.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-remove-filter="recent"]').count(), 1);
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title', 'Recent filtering preserves sorting');
    await page.locator('.library-reset').click();
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('recent'));
    assert.equal(await recent.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    await page.setViewportSize({ width: 901, height: 900 });
    assert.ok(await recent.isVisible(), 'Desktop presents the same filter control');
    await recent.focus();
    await page.setViewportSize({ width: 900, height: 900 });
    await page.waitForFunction(() => document.activeElement?.id === 'guide-filter-toggle');
    assert.equal(await recent.isVisible(), false, 'The mobile disclosure collapses without leaving hidden focus');
    await page.setViewportSize({ width: 901, height: 900 });
    await page.waitForFunction(() => document.querySelector('#guide-filter-panel')?.contains(document.activeElement));
    assert.ok(await page.locator(':focus').isVisible());
  });

  for (const locale of locales) await check(`source count shortcut and return context ${locale}`, async page => {
    const route = routeFor(locale, '/guides?q=node&sort=title&view=grid');
    const destination = routeFor(locale, '/support#resources-title');
    await goto(page, route);
    await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
    const shortcut = page.locator(`main a[href="${destination}"]`);
    assert.equal(await shortcut.count(), 1, 'Guides has one compact original-source shortcut');
    assert.equal(await shortcut.innerText(), sourceResourceCountLabel(locale, resources.length), 'Count follows the original-resource data');
    const bounds = await shortcut.boundingBox();
    assert.ok(bounds.width >= 44 && bounds.height >= 44, 'The shortcut has a 44px target');
    assert.equal(await page.locator('.source-preview').count(), 0, 'Guides does not duplicate the source cards');
    await shortcut.focus();
    await pressKey(page, 'Enter');
    await page.waitForURL(`${base}${destination}`);
    await page.waitForFunction(() => document.activeElement?.id === 'resources-title');
    const title = await page.locator('#resources-title').boundingBox(), header = await page.locator('.site-header').boundingBox();
    assert.ok(title.y >= header.height - 1 && title.y < 900, 'Source heading is visible below the sticky header');
    await page.goBack({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, route, 'Back preserves the guide browsing context');
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    assert.ok(await page.locator('.library-grid').isVisible());
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, results, measurements, runtimeErrors }, null, 2)}\n`);
}
