import { launchBrowser, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/static-search');
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
const page = await context.newPage();
const results = [];
const errors = [];
page.setDefaultTimeout(7000);
page.on('pageerror', error => errors.push(error.message));
await fs.mkdir(output, { recursive: true });
const input = target => target.locator('#search-page-query');
const links = target => target.locator('main .search-page-result');
const resultIds = target => links(target).evaluateAll(items => items.map(item => item.id));
const starterDestinations = ['/start', '/about', '/academy', '/nodes', '/staking', '/guides', '/support', '/support#site-help-videos', '/academy/bitcoin', '/academy/bitcoin/resources'];
async function assertDestination(target, id, pathname, hash = '') {
  const result = target.locator(`#search-page-result-${id}`);
  assert.equal(await result.count(), 1, id);
  const destination = new URL(await result.getAttribute('href'), base);
  assert.equal(destination.pathname, pathname, id);
  assert.equal(destination.hash, hash, id);
}
async function assertGuideOrigins(target) {
  const current = new URL(target.url());
  const source = new URLSearchParams();
  if (current.searchParams.has('q')) source.set('q', current.searchParams.get('q'));
  if (current.searchParams.has('shown')) source.set('shown', current.searchParams.get('shown'));
  const expected = `${current.pathname}${source.size ? `?${source}` : ''}`;
  const guides = await links(target).evaluateAll(items => items.filter(item => item.id.startsWith('search-page-result-guide-')).map(item => ({ id: item.id, href: item.getAttribute('href') })));
  assert.ok(guides.length > 0, 'The query contains a guide result whose origin can be checked');
  for (const guide of guides) {
    const destination = new URL(guide.href, base);
    assert.equal(destination.pathname, `/guides/${guide.id.slice('search-page-result-guide-'.length)}`);
    assert.deepEqual([...destination.searchParams.keys()], ['from']);
    assert.deepEqual(destination.searchParams.getAll('from'), [expected], guide.id);
  }
}
async function goto(target, route) {
  const response = await navigateDocument(target, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response, route);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

try {
  await check('the static search input retains pre-hydration focus and typed text while scripts are delayed', async () => {
    for (const route of ['/search', '/search?q=node']) {
      const delayed = await browser.newContext({ viewport: { width: 390, height: 900 } });
      let releaseScripts;
      const scriptsReady = new Promise(resolve => { releaseScripts = resolve; });
      try {
        const target = await delayed.newPage();
        await target.route('**/*', async route => {
          if (route.request().resourceType() === 'script') await scriptsReady;
          await route.fallback();
        });
        await target.goto(`${base}${route}`, { waitUntil: 'commit' });
        await input(target).fill('노드');
        const original = await input(target).elementHandle();
        assert.equal(await input(target).evaluate(element => document.activeElement === element), true);
        releaseScripts();
        await target.waitForLoadState('networkidle');
        await target.waitForFunction(() => typeof window.next === 'object');
        await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.equal(await original.evaluate(element => element === document.querySelector('#search-page-query')), true, 'hydration must preserve the original static form');
        assert.equal(await input(target).evaluate(element => document.activeElement === element), true);
        assert.equal(await input(target).inputValue(), '노드');
        await input(target).press('Enter');
        await target.waitForURL(url => url.searchParams.get('q') === '노드');
        await target.waitForLoadState('networkidle');
        await assertDestination(target, 'guide-node-basics', '/guides/node-basics');
        await assertGuideOrigins(target);
      } finally { releaseScripts(); await delayed.close(); }
    }
  });
  await check('static no-JavaScript search gives one useful catalog with an explicit browser-search notice', async () => {
    const native = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const target = await native.newPage();
    target.setDefaultTimeout(5000);
    try {
      for (const route of ['/search', '/search?q=node', '/search?q=no-match-zzzz']) {
        await goto(target, route);
        assert.equal(await links(target).count(), 10, 'static HTML retains the current ten-link starter catalog for every query');
        assert.deepEqual(await links(target).evaluateAll(items => items.map(item => item.getAttribute('href'))), starterDestinations);
        assert.equal(await input(target).inputValue(), '', 'static HTML cannot claim that a URL query has been applied');
        assert.ok(await target.getByText('검색은 JavaScript가 켜진 브라우저에서 사용할 수 있어요. 아래 주요 페이지에서 원하는 내용을 살펴보세요.', { exact: true }).isVisible());
        assert.deepEqual(await target.locator('[id]').evaluateAll(items => items.map(item => item.id).filter((id, i, all) => all.indexOf(id) !== i)), []);
      }
    } finally { await native.close(); }
  });
  await check('direct and refreshed URL queries retain all four result kinds and bilingual aliases', async () => {
    await goto(page, '/search?q=node');
    assert.equal(await input(page).inputValue(), 'node');
    const english = await resultIds(page);
    await assertGuideOrigins(page);
    for (const kind of ['페이지', '가이드', '학습', '질문']) assert.ok(await page.locator('.search-result-kind').filter({ hasText: new RegExp(`^${kind}$`) }).count() > 0, kind);
    await assertDestination(page, 'page-nodes', '/nodes');
    await assertDestination(page, 'guide-node-basics', '/guides/node-basics');
    await assertDestination(page, 'lesson-05', '/academy/05', '#video-02');
    await assertDestination(page, 'qa-node-price-supply', '/support', '#qa-node-price-supply');
    await page.reload({ waitUntil: 'networkidle' });
    assert.deepEqual(await resultIds(page), english);
    await assertGuideOrigins(page);
    await goto(page, `/search?q=${encodeURIComponent('노드')}`);
    assert.deepEqual(await resultIds(page), english);
    await assertGuideOrigins(page);
    assert.ok(await links(page).count() <= 24);
  });
  await check('native GET form, edited reset, back and forward keep query and results in sync', async () => {
    await goto(page, '/search');
    assert.equal(await links(page).count(), 10);
    await input(page).fill('오디세이, 어떤 프로젝트인가요?');
    await page.getByRole('button', { name: '검색', exact: true }).click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === '/search' && url.searchParams.get('q') === '오디세이, 어떤 프로젝트인가요?');
    await page.waitForLoadState('networkidle');
    await assertDestination(page, 'lesson-01', '/academy/01', '#video-01');
    await input(page).fill('no-match-zzzz');
    await input(page).press('Enter');
    await page.waitForURL(url => url.searchParams.get('q') === 'no-match-zzzz');
    await page.waitForLoadState('networkidle');
    assert.equal(await links(page).count(), 0);
    await page.goBack({ waitUntil: 'networkidle' });
    assert.equal(await input(page).inputValue(), '오디세이, 어떤 프로젝트인가요?');
    await assertDestination(page, 'lesson-01', '/academy/01', '#video-01');
    await page.goForward({ waitUntil: 'networkidle' });
    assert.equal(await input(page).inputValue(), 'no-match-zzzz');
    await input(page).fill('edited query');
    await page.getByRole('link', { name: '검색 초기화', exact: true }).click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === '/search' && !url.search);
    await page.waitForFunction(() => document.querySelector('#search-page-query')?.value === '');
    assert.equal(await input(page).inputValue(), '');
    assert.equal(await links(page).count(), 10);
  });
  await check('URL input remains bounded and escaped and repeated q keeps original empty-query behavior', async () => {
    const unsafe = '<img src=x onerror=alert(1)>';
    await goto(page, `/search?q=${encodeURIComponent(unsafe)}`);
    assert.equal(await input(page).inputValue(), unsafe);
    assert.equal(await page.locator('main img').count(), 0);
    await goto(page, `/search?q=${'x'.repeat(170)}`);
    assert.equal((await input(page).inputValue()).length, 160);
    assert.equal(await input(page).getAttribute('maxlength'), '160');
    await goto(page, '/search?q=node&q=staking');
    assert.equal(await input(page).inputValue(), '');
    assert.equal(await links(page).count(), 10);
    await goto(page, '/search?q=%20%20');
    assert.equal(await links(page).count(), 10);
    assert.ok(await page.getByRole('status').filter({ hasText: '처음이라면, 여기서 시작하세요.' }).isVisible());
  });
  await check('FAQ result navigation opens the real answer and keyboard focus', async () => {
    await goto(page, `/search?q=${encodeURIComponent('오디세이와 OneAI는 어떤 관계인가요?')}`);
    const origin = new URL(page.url());
    const searchReturn = `${origin.pathname}${origin.searchParams.size ? `?${origin.searchParams}` : ''}`;
    await page.locator('#search-page-result-qa-project-structure').click();
    await page.waitForURL(url => url.pathname === '/support' && url.hash === '#qa-project-structure' && url.searchParams.get('from') === searchReturn);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#qa-project-structure summary'));
    assert.equal(await page.locator('#qa-project-structure').evaluate(item => item.open), true);
    assert.equal(await page.locator('#qa-project-structure [data-search-return]').getAttribute('href'), searchReturn);
  });
  await check('mobile and desktop light/dark search stay accessible without overflow or runtime errors', async () => {
    for (const theme of ['light', 'dark']) for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 1080 });
      await goto(page, '/search?q=node');
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${theme}/${width}`);
      assert.deepEqual(await page.locator('[id]').evaluateAll(items => items.map(item => item.id).filter((id, i, all) => all.indexOf(id) !== i)), []);
      const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      assert.deepEqual(audit.violations.map(item => item.id), [], `${theme}/${width}`);
      await page.screenshot({ path: `${output}/search-${theme}-${width}.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
  });
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, capturedAt: new Date().toISOString(), results, runtimeErrors: errors }, null, 2));
  await browser.close();
}
