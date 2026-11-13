import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/presence-ux-refinements');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Run synthetic presence transport only on a local preview');
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(locale => locale !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`, 'utf8'))])));
const translated = (locale, source) => locale === 'ko' ? source : dictionaries[locale]?.[source] || source;
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json', 'utf8'));
const guideCatalog = JSON.parse(await fs.readFile('src/data/guides.json', 'utf8'));
const togetherPresence = { ko: '지금 다른 방문자도 둘러보고 있어요', en: 'Others are browsing this site too', 'zh-CN': '其他访客也在浏览这个网站', ja: 'ほかの方もこのサイトを閲覧中', es: 'Más personas están viendo el sitio', id: 'Pengunjung lain juga menjelajah' };
const groupedPresence = { ko: '10명 이상 둘러보는 중', en: '10+ browsing now', 'zh-CN': '10人以上正在浏览', ja: '10人以上が閲覧中', es: '10+ personas explorando', id: '10+ sedang menjelajah' };
const results = [], errors = [], measurements = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function fixture(width, options = {}) {
  const presenceRequests = [];
  const localStorage = [...(options.storage || [])];
  if (options.presence !== undefined || options.presenceUnavailable) localStorage.push({ name: 'osey-presence-preference-v1', value: 'enabled' });
  const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: options.reducedMotion || 'reduce', storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage }] } });
  context.setDefaultTimeout(5000);
  // Only third-party player transport is replaced; source URLs and original
  // language are still checked by the existing episode-discovery suite.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="ko"><title>Test player transport</title></html>' }));
  // A test-only API transport fixture exercises the real client threshold/failure
  // states without counting automation browsers or injecting production numbers.
  await context.route(`${new URL(base).origin}/api/presence`, route => {
    presenceRequests.push({ method: route.request().method(), body: route.request().postData(), path: new URL(route.request().url()).pathname });
    return route.fulfill(options.presence === undefined ? { status: 503, json: { available: false } } : { json: { available: true, active: options.presence, windowSeconds: 300 } });
  });
  // Capture copy output locally; the acceptance run never sends an email.
  await context.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__testCopiedText = text; } } }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400 && !response.url().includes('/api/presence')) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page, presenceRequests };
}
async function close(context, page) { await waitForDocumentRequests(page); await context.close(); }
async function noOverflow(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal document overflow');
}
async function go(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' }));
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  await noOverflow(page);
}
async function preservePortrait(context, page) {
  const image = page.locator('.academy-brand-visual img');
  await image.evaluate(element => element.decode());
  const currentSrc = await image.evaluate(element => element.currentSrc);
  const approved = provenance.outputs.find(entry => new URL(currentSrc).pathname === entry.file.replace(/^public/, ''));
  assert.ok(approved, 'Browser selected an approved OSEY portrait variant');
  const response = await context.request.get(currentSrc);
  assert.equal(response.status(), 200);
  assert.equal(createHash('sha256').update(await response.body()).digest('hex'), approved.sha256, 'Exact approved portrait bytes preserved');
  assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
}
async function initialGeometry(page, locale, width, surface, selector) {
  const bounds = await page.locator(selector).boundingBox();
  assert.ok(bounds, `${surface} first useful control is visible`);
  measurements.push({ locale, width, surface, firstEntryTop: bounds.y, firstEntryHeight: bounds.height });
  if (width < 760) assert.ok(bounds.y < 800, `${surface} exposes a useful entry within the initial 844px viewport (top=${Math.round(bounds.y)})`);
  return bounds;
}

try {
  for (const locale of locales) for (const width of widths) {
    await check(`${locale} ${width}: Academy latest release shares its existing published row`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '/academy');
        await preservePortrait(context, page);
        const published = page.locator('[data-published-videos]');
        await published.scrollIntoViewIfNeeded();
        if (locale === 'ko' || locale === 'es') await page.screenshot({ path: path.join(output, `${locale}-${width}-academy-published.png`) });
        measurements.push({ locale, width, surface: 'academy', heroEpisodeLinks: await page.locator('.academy-hero a[href$="/academy/05"]').count(), latestCues: await published.locator('[data-latest-published]').count() });
        assert.equal(await page.locator('.academy-hero a[href$="/academy/05"]').count(), 0, 'Hero no longer duplicates the existing EP.02 video entry');
        assert.equal(await published.locator('[data-latest-published]').count(), 1, 'One quiet latest-release cue is attached to the existing published list');
        const latest = published.locator('[data-video-guide-id="06"]');
        assert.equal((await latest.locator('[data-latest-published]').innerText()).trim(), translated(locale, '최근 공개'));
        assert.equal(await latest.locator('a').getAttribute('href'), routeFor(locale, '/academy/06'));
        assert.deepEqual(await published.locator('[data-video-episode]').evaluateAll(items => items.map(item => [item.dataset.videoEpisode, item.dataset.videoGuideId])), [['1', '01'], ['2', '05'], ['3', '03'], ['4', '04'], ['5', '06']], 'Publication order preserves stable learning guide IDs');
        assert.deepEqual(await page.locator('.lesson-list article').evaluateAll(items => items.map(item => item.dataset.lessonId)), ['01', '02', '03', '04', '05', '06', '07', '08'], 'All eight learning guides stay separate');
        for (const row of await published.locator('a').all()) {
          const bounds = await row.boundingBox();
          assert.ok(bounds?.height >= 44 && bounds.width >= 44, 'Existing published rows keep touch targets');
        }
        assert.ok(await page.locator('.academy-hero a[href$="#curriculum-title"]').count(), 'Existing curriculum jump remains');
        await noOverflow(page);
        await go(page, locale, '/');
        assert.equal(await page.locator('[data-published-videos] [data-latest-published]').count(), 0, 'Home published list retains its existing appearance');
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: inquiry body arrives sooner and trusted context remains optional`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '/support?inquiry=video-05#inquiry');
        await page.waitForFunction(() => !document.querySelector('#inquiry-template')?.disabled && document.querySelector('[data-inquiry-context]'));
        await initialGeometry(page, locale, width, 'inquiry', '#inquiry-template');
        const reference = page.locator('[data-inquiry-context-details]');
        assert.equal(await reference.getAttribute('open'), null, 'Long source detail starts folded');
        assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'), null);
        assert.equal(await page.locator('#inquiry-situation-details').getAttribute('open'), null);
        for (const selector of ['#inquiry-topic', '#inquiry-template']) assert.ok(Number(await page.locator(selector).evaluate(element => parseFloat(getComputedStyle(element).fontSize))) >= 16, 'Mobile form input does not trigger zoom');
        const remove = page.locator('[data-inquiry-context-remove]');
        const removeBounds = await remove.boundingBox();
        assert.ok(removeBounds?.width >= 44 && removeBounds.height >= 44, 'Optional reference removal remains touch accessible');
        if (locale === 'ko' || locale === 'es') await page.screenshot({ path: path.join(output, `${locale}-${width}-inquiry-entry.png`) });
        await reference.locator('summary').click();
        assert.equal(await reference.locator('a').getAttribute('href'), routeFor(locale, '/academy/05'));
        const draft = 'Acceptance draft: please explain this learning guide.';
        await page.locator('#inquiry-template').fill(draft);
        const mailto = new URL(await page.locator('#inquiry a[href^="mailto:"]').getAttribute('href'));
        assert.equal(mailto.pathname, '0sey7ya@gmail.com');
        assert.ok(mailto.searchParams.get('body').includes(draft));
        assert.ok(mailto.searchParams.get('body').includes('ZnJChR1Oc10'), 'Published video reference is included without changing editable body');
        await page.locator('#inquiry [data-copy-status]').click();
        await page.waitForFunction(() => document.querySelector('#inquiry [data-copy-status]')?.dataset.copyStatus === 'success');
        assert.ok(await page.evaluate(() => window.__testCopiedText.includes('ZnJChR1Oc10')));
        await remove.click();
        assert.equal(await page.locator('[data-inquiry-context]').count(), 0);
        assert.equal(await page.locator('#inquiry-template').inputValue(), draft, 'Removing reference preserves the authored draft');
        assert.equal(new URL(page.url()).searchParams.has('inquiry'), false);
        const after = new URL(await page.locator('#inquiry a[href^="mailto:"]').getAttribute('href'));
        assert.equal(after.searchParams.get('body'), draft, 'Removed reference no longer enters the email');
        await noOverflow(page);
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: mobile library enters the catalog sooner without shrinking controls`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '/guides');
        await page.waitForFunction(() => document.querySelectorAll('.library-guide').length === 19);
        await initialGeometry(page, locale, width, 'guide-library', '.library-guide:first-child h3');
        assert.ok(Number(await page.locator('#guide-search').evaluate(element => parseFloat(getComputedStyle(element).fontSize))) >= 16);
        for (const selector of ['.library-search-field', '#guide-sort']) {
          const bounds = await page.locator(selector).boundingBox();
          assert.ok(bounds?.height >= 44, 'Compact library controls retain comfortable touch sizes');
        }
        if (locale === 'ko' || locale === 'es') await page.screenshot({ path: path.join(output, `${locale}-${width}-library-entry.png`) });
        await page.locator('#guide-search').fill('node');
        await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'node');
        assert.ok(await page.locator('.library-guide').count() > 0, 'Search continues to return actual catalog entries');
        await page.locator('#guide-sort').selectOption('title');
        await page.waitForFunction(() => new URLSearchParams(location.search).get('sort') === 'title');
        await noOverflow(page);
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: validated selections carry from comparison and staking into inquiry`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const selection of [
          { route: '/nodes?nodes=explorer,warrior#node-comparison-title', kind: 'nodes', id: 'nodes-explorer-warrior', source: '/nodes', parameter: 'nodes', value: 'explorer,warrior' },
          { route: '/staking?period=540#staking-selection-title', kind: 'staking', id: 'staking-540', source: '/staking', parameter: 'period', value: '540' },
        ]) {
          await go(page, locale, selection.route);
          const action = page.locator(`[data-selection-inquiry="${selection.kind}"]`);
          await action.waitFor();
          await page.waitForFunction(({ kind, id }) => document.querySelector(`[data-selection-inquiry="${kind}"]`)?.getAttribute('href')?.includes(`inquiry=${id}`), selection);
          const href = await action.getAttribute('href');
          assert.equal(new URL(href, base).searchParams.get('inquiry'), selection.id);
          await action.click();
          await page.waitForURL(url => url.pathname === routeFor(locale, '/support') && url.searchParams.get('inquiry') === selection.id);
          const reference = page.locator('[data-inquiry-context-details]');
          await reference.waitFor();
          assert.equal(await reference.getAttribute('open'), null);
          await reference.locator('summary').click();
          const source = new URL(await reference.locator('a').getAttribute('href'), base);
          assert.equal(source.pathname, routeFor(locale, selection.source));
          assert.equal(source.searchParams.get(selection.parameter), selection.value);
          await page.locator('#inquiry-template').fill('Selection acceptance draft');
          const email = new URL(await page.locator('#inquiry a[href^="mailto:"]').getAttribute('href'));
          assert.ok(email.searchParams.get('body').includes(`${selection.parameter}=${selection.value}`), 'Only catalog-validated conditions enter the reference');
          // Finish this scenario without triggering an actual external app or
          // a dirty-draft navigation; authored text stays local to this fixture.
          await page.locator('#inquiry-template').fill('');
        }
        await noOverflow(page);
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: library resume retains the actual saved section and result return state`, async () => {
      // Text editions have independent reading geometry, as in the existing
      // localized-source contract; bookmarks and Academy read IDs stay shared.
      const positionKey = `odyssey-osey-guide-position-v1${locale === 'ko' ? '' : '-' + locale}`;
      const storage = [
        { name: positionKey, value: JSON.stringify([{ guideId: 'node-basics', updatedAt: '2026-10-17', section: 'section-2', ratio: 0.25 }]) },
        { name: 'odyssey-osey-saved-guides-v1', value: '["node-basics"]' },
        { name: 'odyssey-osey-reading-progress-v1', value: '["01"]' },
      ];
      const { context, page } = await fixture(width, { storage });
      try {
        await go(page, locale, '/guides?q=node&topic=nodes&sort=title');
        const resume = page.locator('.library-resume');
        await resume.waitFor();
        assert.ok((await resume.innerText()).includes(translated(locale, '읽던 가이드 이어 읽기')));
        const href = new URL(await resume.getAttribute('href'), base);
        assert.equal(href.pathname, routeFor(locale, '/guides/node-basics'));
        assert.equal(href.searchParams.get('from'), routeFor(locale, '/guides?q=node&topic=nodes&sort=title'));
        await resume.click();
        await page.waitForURL(url => url.pathname === routeFor(locale, '/guides/node-basics'));
        assert.ok(await page.locator('#section-2').count(), 'Stored section exists in actual current guide');
        await page.locator('.guide-reading-nav[data-resumed]').waitFor({ state: 'visible' });
        assert.equal(await page.locator('.guide-reading-location .guide-reading-count').innerText(), `2 / ${guideCatalog.find(guide => guide.id === 'node-basics').sections.length}`, 'Existing recovery restores the actual saved section');
        assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-saved-guides-v1')), '["node-basics"]');
        assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["01"]');
        await page.goBack();
        await page.waitForFunction(() => document.querySelector('#guide-search')?.value === 'node');
        assert.equal(new URL(page.url()).searchParams.get('topic'), 'nodes');
        assert.equal(await page.locator('#guide-sort').inputValue(), 'title');
        await page.locator('.library-resume').focus();
        await page.evaluate(key => { localStorage.removeItem(key); dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage })); }, positionKey);
        await page.waitForFunction(() => !document.querySelector('.library-resume'));
        assert.equal(await page.locator('#guide-search').evaluate(element => document.activeElement === element), true, 'Removing a focused resume shortcut falls back to the search field');
        await noOverflow(page);
      } finally { await close(context, page); }
    });
    await check(`${locale} ${width}: real presence transport gates hidden, other-visitor and numerical states`, async () => {
      for (const active of [0, 1, 2, 9, 10, 99, 100]) {
        const { context, page, presenceRequests } = await fixture(width, { presence: active });
        try {
          await go(page, locale, '/');
          const status = page.locator('[data-presence-status]');
          if (active < 2) {
            assert.equal(await status.count(), 0, 'Zero or one confirmed browser cannot imply another visitor');
            assert.equal(await page.locator('[data-presence-dot]').count(), 0, 'No disconnected online dot is shown without other visitors');
          } else {
            await status.waitFor();
            assert.equal(await status.getAttribute('data-state'), 'online');
            const text = await status.evaluate(element => element.children[1].firstChild.textContent.trim());
            if (active < 10) assert.equal(text, togetherPresence[locale], 'Low traffic explains that other visitors are also browsing this site');
            else if (active < 100) assert.equal(text, groupedPresence[locale], 'The10+ lower bound requires at least10 active browsers');
            else assert.ok(text.includes('100'), 'Threshold state shows the actual API count');
            assert.equal(await page.locator('[data-presence-dot]').evaluate(element => getComputedStyle(element, '::after').animationName), 'none', 'Reduced-motion suppresses pulse');
          }
          assert.deepEqual(presenceRequests, [{ method: 'POST', body: null, path: '/api/presence' }], 'Anonymous presence sends no page, search, contact or authored content');
          await noOverflow(page);
        } finally { await close(context, page); }
      }
      const { context, page, presenceRequests } = await fixture(width, { presenceUnavailable: true });
      try {
        await go(page, locale, '/');
        assert.equal(presenceRequests.length, 1, 'An opted-in visitor attempts the unavailable endpoint');
        assert.equal(await page.locator('[data-presence-status]').count(), 0, 'Unavailable API never displays fabricated online status');
        assert.equal(await page.locator('[data-presence-slot]').count(), 1, 'Reserved height remains available to stabilize first loading');
      } finally { await close(context, page); }
    });
  }
  await check('presence visibility and pulse respect browser state', async () => {
    const { context, page, presenceRequests } = await fixture(390, { presence: 100, reducedMotion: 'no-preference' });
    try {
      await page.clock.install();
      await go(page, locales[0], '/');
      await page.locator('[data-presence-status]').waitFor();
      await page.waitForFunction(() => document.querySelector('[data-presence-status]')?.dataset.animate === 'true');
      assert.notEqual(await page.locator('[data-presence-dot]').evaluate(element => getComputedStyle(element, '::after').animationName), 'none', 'Visible online status has the requested subtle pulse');
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForFunction(() => !document.querySelector('[data-presence-status]'));
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.locator('[data-presence-status]').waitFor();
      assert.equal(presenceRequests.length, 1, 'A quick tab return reuses fresh confirmed state without an extra request');
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.clock.fastForward(181000);
      assert.equal(presenceRequests.length, 1, 'Background tab sends no heartbeat');
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.locator('[data-presence-status]').waitFor();
      assert.equal(presenceRequests.length, 2, 'Returning visible visitor resumes actual heartbeat');
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
        dispatchEvent(new Event('offline'));
      });
      await page.waitForFunction(() => !document.querySelector('[data-presence-status]'));
      await page.clock.fastForward(181000);
      assert.equal(presenceRequests.length, 2, 'Offline browser sends no presence request');
    } finally { await close(context, page); }
  });
  assert.deepEqual(errors, [], 'No unexpected runtime or first-party resource errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, results, errors, measurements }, null, 2));
}
