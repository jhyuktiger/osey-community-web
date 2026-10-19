import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/inquiry-guard-filter-counts/filter-scope');
const locales = (process.env.TEST_FILTER_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const filters = ['stage', 'topic', 'recent', 'saved'];
const selected = { stage: 'start', topic: 'nodes', recent: '1', saved: '1' };
const results = [], runtimeErrors = [];
let failures = 0;
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const routeFor = locale => `${locale === 'ko' ? '' : `/${locale}`}/guides`;

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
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
async function ready(page, expected) {
  await page.waitForFunction(expected => document.querySelector('#guide-search')?.value === expected, expected);
}
async function openFilters(page) {
  const toggle = page.locator('#guide-filter-toggle');
  if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
}
async function urlSettled(page, params) {
  await page.waitForFunction(expected => JSON.stringify(Object.fromEntries(new URL(location.href).searchParams)) === JSON.stringify(expected), params);
}
async function keepContext(page, q = 'node') {
  assert.equal(await page.locator('#guide-search').inputValue(), q);
  assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
  assert.equal(new URL(page.url()).searchParams.get('view'), 'grid');
  assert.equal(new URL(page.url()).hash, '#filter-context');
  assert.ok(await page.locator('.library-grid').isVisible());
  assert.match(await page.locator('.library-context').innerText(), new RegExp(q));
}

try {
  for (const locale of locales) await check(`filter reset scope ${locale}`, async page => {
    const route = routeFor(locale);
    await goto(page, `${route}?q=node&sort=title&view=grid#filter-context`);
    await ready(page, 'node');
    const searchedCount = await page.locator('.library-guide').count();
    assert.ok(searchedCount > 0 && searchedCount < 19);
    await openFilters(page);
    assert.ok(await page.locator('.library-reset').isDisabled(), 'Search and sorting alone do not enable filter reset');
    assert.equal(await page.locator('[data-remove-filter]').count(), 0);

    await goto(page, `${route}?q=node&stage=start&topic=nodes&recent=1&saved=1&sort=title&view=grid#filter-context`);
    await ready(page, 'node');
    await page.evaluate(() => history.replaceState({ ...history.state, filterScopeFixture: { retained: true } }, '', location.href));
    await openFilters(page);
    assert.ok(await page.locator('.library-reset').isEnabled());
    await page.locator('.library-reset').focus();
    await pressKey(page, 'Enter');
    await urlSettled(page, { q: 'node', sort: 'title', view: 'grid' });
    assert.equal(await page.locator('.library-guide').count(), searchedCount);
    assert.ok(await page.locator('.library-reset').isDisabled());
    assert.equal(await page.locator('[data-remove-filter]').count(), 0);
    assert.equal(await page.locator('#guide-search').evaluate(item => item === document.activeElement), true);
    assert.deepEqual(await page.evaluate(() => history.state.filterScopeFixture), { retained: true });
    await keepContext(page);
  });

  for (const locale of locales) await check(`individual removal and focus ${locale}`, async page => {
    const route = routeFor(locale);
    await goto(page, `${route}?q=node&stage=start&topic=nodes&recent=1&saved=1&sort=title&view=grid#filter-context`);
    await ready(page, 'node');
    assert.deepEqual(await page.locator('[data-remove-filter]').evaluateAll(items => items.map(item => item.dataset.removeFilter)), filters);
    assert.equal(await page.locator('#guide-filter-toggle').getAttribute('aria-expanded'), 'false', 'Selected filters remain usable with the panel collapsed');
    await page.evaluate(() => history.replaceState({ ...history.state, filterScopeFixture: { retained: true } }, '', location.href));
    const remaining = { ...selected };
    for (const filter of ['topic', 'saved', 'stage', 'recent']) {
      const control = page.locator(`[data-remove-filter="${filter}"]`);
      const order = await page.locator('[data-remove-filter]').evaluateAll(items => items.map(item => item.dataset.removeFilter));
      const index = order.indexOf(filter);
      const nextFocus = order[index + 1] || order[index - 1];
      assert.ok((await control.getAttribute('aria-label'))?.trim(), 'Each removal has a named action');
      assert.ok((await control.getAttribute('aria-label')).includes((await control.innerText()).trim()), 'The action name includes its visible selected condition');
      await control.focus();
      await pressKey(page, 'Enter');
      delete remaining[filter];
      await page.waitForFunction(filter => !new URL(location.href).searchParams.has(filter), filter);
      assert.equal(await control.count(), 0);
      for (const name of filters) assert.equal(new URL(page.url()).searchParams.get(name), remaining[name] || null, `Only ${filter} is removed`);
      const focusSelector = nextFocus ? `[data-remove-filter="${nextFocus}"]` : '#guide-results-count';
      assert.equal(await page.locator(focusSelector).evaluate(item => item === document.activeElement), true, 'Removal leaves focus on a connected control or the result count');
      assert.deepEqual(await page.evaluate(() => history.state.filterScopeFixture), { retained: true });
      await keepContext(page);
    }
    assert.equal(await page.locator('.library-active-conditions').count(), 0);
    await openFilters(page);
    assert.ok(await page.locator('.library-reset').isDisabled());
  });

  await check('removal preserves history envelopes and Back Forward restore the remaining filters', async page => {
    await goto(page, '/guides?q=node&sort=title&view=grid#filter-context');
    await ready(page, 'node');
    await page.evaluate(() => {
      history.replaceState({ ...history.state, filterScopeFixture: { retained: true } }, '', location.href);
      history.pushState(history.state, '', '/guides?q=node&stage=start&topic=nodes&recent=1&saved=1&sort=title&view=grid#filter-context');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await page.locator('[data-remove-filter="topic"]').waitFor();
    const historyLength = await page.evaluate(() => history.length);
    await page.locator('[data-remove-filter="topic"]').click();
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('topic'));
    assert.equal(await page.evaluate(() => history.length), historyLength, 'Removal keeps the established replaceState policy');
    await page.goBack({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => !new URL(location.href).searchParams.has('stage') && !document.querySelector('[data-remove-filter]'));
    await keepContext(page);
    assert.deepEqual(await page.evaluate(() => history.state.filterScopeFixture), { retained: true });
    await page.goForward({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelectorAll('[data-remove-filter]').length === 3);
    assert.equal(new URL(page.url()).searchParams.get('topic'), null);
    for (const name of ['stage', 'recent', 'saved']) assert.equal(new URL(page.url()).searchParams.get(name), selected[name]);
    assert.deepEqual(await page.evaluate(() => history.state.filterScopeFixture), { retained: true });
    await keepContext(page);
  });

  await check('explicit all resources recovery clears query sort and filters while preserving view', async page => {
    await goto(page, '/guides?q=no-match-zzzz&stage=start&topic=nodes&recent=1&saved=1&sort=title&view=grid#filter-context');
    await ready(page, 'no-match-zzzz');
    await page.evaluate(() => history.replaceState({ ...history.state, filterScopeFixture: { retained: true } }, '', location.href));
    assert.equal(await page.locator('.library-guide').count(), 0);
    await page.locator('.library-empty > button').click();
    await urlSettled(page, { view: 'grid' });
    assert.equal(await page.locator('#guide-search').inputValue(), '');
    assert.equal(await page.locator('#guide-sort').inputValue(), 'recommended');
    assert.equal(await page.locator('.library-guide').count(), 19);
    assert.equal(await page.locator('[data-remove-filter]').count(), 0);
    assert.equal(await page.locator('#guide-search').evaluate(item => item === document.activeElement), true);
    assert.equal(new URL(page.url()).hash, '#filter-context');
    assert.deepEqual(await page.evaluate(() => history.state.filterScopeFixture), { retained: true });
  });

  for (const locale of locales) await check(`selected filter wrapping ${locale}`, async page => {
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await goto(page, `${routeFor(locale)}?q=node&stage=updates&topic=sources&recent=1&saved=1&sort=title&view=grid#filter-context`);
      await ready(page, 'node');
      const controls = page.locator('[data-remove-filter]');
      assert.equal(await controls.count(), 4);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${locale}/${width}: no horizontal overflow`);
      for (const control of await controls.all()) {
        assert.ok(await control.isVisible());
        const box = await control.boundingBox();
        assert.ok(box.height >= 44 && box.width >= 44, `${locale}/${width}: selected filters have 44px targets`);
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1, `${locale}/${width}: selected text wraps inside the viewport`);
        assert.equal(await control.evaluate(item => item.scrollWidth > item.clientWidth + 1), false, `${locale}/${width}: button content fits`);
        if (locale !== 'ko') assert.equal(/[가-힣]/.test(`${await control.innerText()} ${await control.getAttribute('aria-label')}`), false, 'Selected filters and actions are localized');
      }
      await page.screenshot({ path: path.join(output, `${locale}-${width}-selected-filters.png`), fullPage: true });
    }
  });
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ base, results, runtimeErrors }, null, 2)}\n`);
  if (failures || runtimeErrors.length) process.exitCode = 1;
}
