import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/filter-inquiry-flow/compact-filters');
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id'];
const stageKeys = ['all', 'understand', 'start', 'nodes', 'economy', 'rewards', 'account', 'updates'];
const topicKeys = ['all', 'project', 'service', 'wallet', 'nodes', 'token', 'rewards', 'account', 'sources'];
const results = [], runtimeErrors = [];
let failures = 0;
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const routeFor = locale => `${locale === 'ko' ? '' : `/${locale}`}/guides`;

async function check(name, run, options = {}) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await run(page);
    assert.deepEqual(errors, [], 'Filter interactions have no runtime errors');
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
  } finally {
    runtimeErrors.push(...errors.map(message => ({ name, message })));
    await context.close();
  }
}
async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
}
async function noOverflow(page, label) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, label);
}
async function focused(page, selector) {
  await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), selector);
  assert.ok(await page.locator(selector).isVisible(), `${selector} retains visible focus`);
}

try {
  // Removing either compact control, its label, or its mobile sizing must fail this case.
  for (const locale of locales) await check(`compact controls ${locale}`, async page => {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await goto(page, `${routeFor(locale)}?stage=start&topic=nodes&sort=title&view=grid`);
      const stage = page.locator('#guide-stage'), topic = page.locator('#guide-topic');
      assert.equal(await stage.count(), 1, `${locale}/${width}: one native stage select`);
      assert.equal(await topic.count(), 1, `${locale}/${width}: one native topic select`);
      await page.waitForFunction(() => document.querySelector('#guide-stage')?.value === 'start');
      assert.equal(await topic.inputValue(), 'nodes');
      for (const [select, keys] of [[stage, stageKeys], [topic, topicKeys]]) {
        assert.deepEqual(await select.locator('option').evaluateAll(items => items.map(item => item.value)), keys);
        const labels = await select.locator('option').allTextContents();
        assert.ok(labels.every(label => label.trim().length > 0), `${locale}: every choice is named`);
        if (locale !== 'ko') assert.ok(labels.every(label => !/[가-힣]/.test(label)), `${locale}: choices are localized`);
        assert.ok(await select.evaluate(item => {
          const id = item.getAttribute('aria-labelledby');
          return (item.labels?.length > 0) || (id && document.getElementById(id)?.textContent.trim());
        }), `${locale}: select has a real label`);
      }
      const toggle = page.locator('#guide-filter-toggle');
      if (width <= 900) {
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await toggle.click();
        for (const select of [stage, topic]) {
          assert.ok(await select.isVisible());
          assert.ok(await select.isEnabled());
          assert.ok((await select.boundingBox()).height >= 48, `${locale}/${width}: 48px native target`);
          assert.ok(await select.evaluate(item => parseFloat(getComputedStyle(item).fontSize) >= 16), `${locale}/${width}: 16px input text`);
        }
        assert.equal(await page.locator('.library-options button:visible').count(), 0, 'Desktop choices never duplicate mobile tab stops');
        const panel = await page.locator('#guide-filter-panel').boundingBox();
        assert.ok(panel.height <= 560, `${locale}/${width}: compact expanded panel is bounded at 560px, got ${panel.height}`);
        await page.screenshot({ path: path.join(output, `${locale}-${width}-expanded.png`), fullPage: true });
      } else {
        assert.equal(await toggle.isVisible(), false);
        assert.equal(await stage.isVisible(), false);
        assert.equal(await topic.isVisible(), false);
        assert.equal(await page.locator('.library-options button:visible').count(), 17, 'Desktop retains the original full choices');
        assert.equal(await page.locator('[data-guide-filter-choice="stage"] button[aria-pressed="true"]').innerText(), await stage.locator('option:checked').innerText());
      }
      await noOverflow(page, `${locale}/${width}: no overflow`);
    }
  });

  // A select that fails to update shared state, loses URL state on Back, or strands resize focus must fail.
  for (const locale of locales) await check(`state and resize ${locale}`, async page => {
    const route = routeFor(locale);
    await goto(page, `${route}?q=node&sort=title&view=grid`);
    await page.locator('#guide-filter-toggle').focus();
    await pressKey(page, 'Enter');
    await page.locator('#guide-topic').selectOption('nodes');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('topic') === 'nodes');
    assert.equal(await page.locator('.library-guide').count(), 3);
    assert.deepEqual(Object.fromEntries(new URL(page.url()).searchParams), { q: 'node', topic: 'nodes', sort: 'title', view: 'grid' });
    await page.locator('#guide-topic').focus();
    await page.setViewportSize({ width: 1440, height: 900 });
    await focused(page, '[data-guide-filter-choice="topic"] button[aria-pressed="true"]');
    await page.setViewportSize({ width: 320, height: 844 });
    await focused(page, '#guide-filter-toggle');
    assert.equal(await page.locator('#guide-filter-toggle').getAttribute('aria-expanded'), 'false');
    await page.locator('#guide-filter-toggle').click();
    assert.equal(await page.locator('#guide-topic').inputValue(), 'nodes');
    await page.locator('#guide-filter-panel > button').last().focus();
    await pressKey(page, 'Enter');
    await focused(page, '#guide-results-count');
    const filtered = new URL(page.url()).pathname + new URL(page.url()).search;
    await page.locator('.library-guide h3 a').first().click();
    await page.locator('.guide-detail h1').waitFor();
    await page.goBack({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
    assert.equal(new URL(page.url()).pathname + new URL(page.url()).search, filtered);
    assert.equal(await page.locator('.library-guide').count(), 3);
    await page.locator('#guide-filter-toggle').click();
    assert.equal(await page.locator('#guide-topic').inputValue(), 'nodes');
    await page.locator('#guide-stage').selectOption('understand');
    await page.waitForFunction(() => new URL(location.href).searchParams.get('stage') === 'understand');
    assert.equal(await page.locator('.library-guide').count(), 0, 'Stage intersects topic and query');
    await page.locator('.library-reset').click();
    await focused(page, '#guide-search');
    assert.ok(await page.locator('.library-guide').count() > 3, 'Filter reset retains query results beyond the removed topic');
    assert.ok(await page.locator('.library-guide').count() < 19, 'Filter reset retains the node search');
    assert.equal(await page.locator('#guide-stage').inputValue(), 'all');
    assert.equal(await page.locator('#guide-topic').inputValue(), 'all');
    assert.equal(new URL(page.url()).search, '?q=node&sort=title&view=grid');
    assert.equal(await page.locator('#guide-search').inputValue(), 'node');
    assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
    assert.ok(await page.locator('.library-reset').isDisabled(), 'Search and sort do not count as selected filters');
    await noOverflow(page, `${locale}: reset and Back preserve layout`);
  });

  await check('no JavaScript native disclosure reveals unavailable compact controls while guides remain readable', async page => {
    await goto(page, '/guides');
    const summary = page.locator('summary#guide-filter-toggle');
    assert.ok(await summary.isVisible());
    assert.equal(await summary.evaluate(element => element.closest('details')?.open), false);
    assert.equal(await page.locator('#guide-filter-panel').isVisible(), false);
    assert.equal(await page.locator('.library-guide').count(), 19);
    await summary.focus();
    await pressKey(page, 'Enter');
    assert.equal(await summary.evaluate(element => element.closest('details')?.open), true, 'native summary works without hydration');
    assert.ok(await page.locator('#guide-stage').isVisible());
    assert.ok(await page.locator('#guide-topic').isVisible());
    assert.ok(await page.locator('#guide-stage').isDisabled());
    assert.ok(await page.locator('#guide-topic').isDisabled());
    assert.equal(await page.locator('.library-guide').count(), 19);
    await noOverflow(page, 'No JavaScript guide library');
    await pressKey(page, 'Enter');
    assert.equal(await summary.evaluate(element => element.closest('details')?.open), false);
    await page.setViewportSize({ width: 1440, height: 900 });
    assert.equal(await summary.isVisible(), false);
    assert.ok(await page.locator('#guide-filter-panel').isVisible(), 'desktop sidebar remains visible without JavaScript');
    assert.equal(await page.locator('.library-options button:visible').count(), 17);
    await noOverflow(page, 'No JavaScript desktop guide library');
  }, { javaScriptEnabled: false });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, results, runtimeErrors }, null, 2)}\n`);
  if (failures || runtimeErrors.length) process.exitCode = 1;
}
