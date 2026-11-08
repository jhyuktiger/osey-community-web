import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lessons as lessonCatalog } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/u, '');
const origin = new URL(base).origin;
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/academy-policy-layout/${local ? 'local' : 'public'}-${engine}`);
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '320,1440').split(',').map(Number);
const readingKey = 'odyssey-osey-reading-progress-v1', savedKey = 'odyssey-osey-saved-guides-v1';
const expectedState = { [readingKey]: local ? '["02"]' : null, [savedKey]: local ? '["node-basics"]' : null };
const lessons = ['01', '02', '03', '04', '05', '06', '07', '08'];
const publishedIds = ['01', '05', '03', '04', '06'];
const videoIds = ['lgdE_U85d4I', 'ZnJChR1Oc10', 'mBJbeowHO_I', '6fuUSlkWnpc', 'lq0XpqfWpg4', 'DM4ZV21jXyM'];
const fullTitles = ['오디세이, 어떤 프로젝트인가요? | EP.01', '노드, 도대체 뭘 사는 걸까요? | EP.02', 'ODS는 어떻게 만들어지고 배분될까? | EP.03', 'ODS 스테이킹, 어떻게 작동할까요? | EP.04', '추천 보상과 VIP 보상은 어떻게 이루어질까요? | EP.05', 'VIP 등급은 어떻게 달성할까요? | EP.05-1'];
const publishedVideos = getPublishedVideos(lessonCatalog);
const videoEntryPath = video => `/academy/${video.lessonId}#video-${video.episodeLabel}`;
assert.deepEqual(publishedVideos.map(video => video.key), ['01', '05', '03', '04', '06', '06-1']);
assert.deepEqual(publishedVideos.map(video => video.title), fullTitles);
assert.deepEqual(publishedVideos.map(video => video.youtubeUrl), videoIds.map(id => `https://www.youtube.com/shorts/${id}`));
const sourcePath = '/sources/odyssey-node-benefits-postponement-notice.jpg';
const historicalSourcePath = '/sources/odyssey-node-benefits-notice-2026-10-16.png';
const languageNames = { ko: '한국어', en: 'Korean', 'zh-CN': '韩语', ja: '韓国語', es: 'coreano', id: 'Korea' };
const dictionaries = Object.fromEntries(await Promise.all(locales.filter(l => l !== 'ko').map(async locale => [locale, JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`))])));
const translate = (locale, text) => locale === 'ko' ? text : dictionaries[locale][text] || text;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const results = [], measurements = [], errors = [], privacy = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;

async function check(name, run) {
  if (process.env.TEST_CASE && !process.env.TEST_CASE.split('|').some(value => name.includes(value))) return;
  try { const detail = await run(); results.push({ name, status: 'PASS', detail }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

async function fixture(width, theme = 'light', options = {}) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', colorScheme: theme,
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, ...options,
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(expectedState).filter(([, value]) => value !== null).map(([name, value]) => ({ name, value })) }] },
  });
  context.setDefaultTimeout(6000);
  await context.addInitScript(({ theme, origin }) => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
    if (location.origin === origin) localStorage.setItem('odyssey-concept-theme', theme);
  }, { theme, origin });
  // No third-party transport, RUM, synthetic usage, or presence traffic is needed.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin !== origin || /\/cdn-cgi\/rum(?:\?|$)|cloudflareinsights/u.test(url.href) ? route.abort() : route.continue();
  });
  const page = await context.newPage(), requests = [];
  page.on('request', request => requests.push(request));
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message, stack: error.stack }));
  page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() }); });
  return { context, page, requests, noJs: options.javaScriptEnabled === false };
}
async function closeFixture(f) {
  try {
    await waitForDocumentRequests(f.page);
    const outgoing = [];
    for (const request of f.requests) {
      if (new URL(request.url()).origin !== origin) continue;
      const headers = await request.allHeaders();
      if (f.noJs && request.resourceType() === 'script' && request.failure()?.errorText === 'csp' && !(await request.response())) continue;
      assert.equal(headers.dnt, '1', 'DNT is sent on first-party requests');
      assert.equal(headers['sec-gpc'], '1', 'GPC is sent on first-party requests');
      assert.ok(!/\/api\/(usage|presence)(?:\/|$)/u.test(new URL(request.url()).pathname), 'No usage/presence fixture traffic');
      outgoing.push(request.url());
    }
    if (!f.noJs) assert.deepEqual(await f.page.evaluate(() => ({ dnt: navigator.doNotTrack, gpc: navigator.globalPrivacyControl })), { dnt: '1', gpc: true });
    privacy.push({ url: f.page.url(), theme: await f.page.locator('html').getAttribute('data-theme'), dnt: '1', gpc: true, outgoing: outgoing.length, synthetic: 0 });
  } finally { await f.context.close(); }
}
async function go(page, locale, route) {
  const url = base + routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, url, { waitUntil: 'networkidle' }), route);
  await waitForDocumentRequests(page);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function state(page) { return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), [readingKey, savedKey]); }
async function fit(page, element) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No page horizontal overflow');
  if (element) assert.equal(await element.evaluate(e => e.scrollWidth > e.clientWidth + 1), false, 'Region has no clipped horizontal content');
}
async function academy(page, locale, width, theme) {
  const rows = page.locator('.lesson-list article');
  assert.deepEqual(await rows.evaluateAll(items => items.map(item => item.dataset.lessonId)), lessons);
  const titles = fullTitles.map(t => translate(locale, t));
  assert.deepEqual(await page.locator('[data-published-videos] h3').allTextContents(), titles, 'All six full published titles stay exact and ordered');
  const published = page.locator('[data-published-videos] [data-video-guide-id]');
  assert.deepEqual(await published.evaluateAll(items => items.map(item => item.dataset.videoKey)), ['01', '05', '03', '04', '06', '06-1']);
  assert.deepEqual(await published.evaluateAll(items => items.map(item => item.dataset.videoGuideId)), ['01', '05', '03', '04', '06', '06']);
  assert.deepEqual(await published.evaluateAll(items => items.map(item => item.dataset.videoEpisode)), ['1', '2', '3', '4', '5', '05-1']);
  const info = [];
  for (const id of lessons) {
    const row = page.locator(`.lesson-list article[data-lesson-id="${id}"]`), link = row.locator(':scope > a');
    const url = new URL(await link.getAttribute('href'), base);
    assert.equal(url.pathname, routeFor(locale, `/academy/${id}`));
    assert.equal(url.hash, '#lesson-summary');
    assert.equal(await row.locator('a').count(), 1, 'Compact identity adds no nested or extra action');
    const text = await row.innerText(), expectedEpisode = publishedIds.indexOf(id) + 1;
    for (const title of titles) assert.ok(!text.includes(title), 'Full video titles are absent from reading rows');
    if (expectedEpisode) {
      assert.equal(await row.locator('[data-academy-video-episode]').getAttribute('data-academy-video-episode'), String(expectedEpisode));
      assert.match(text, new RegExp(`EP\\.0${expectedEpisode}(?:\\D|$)`, 'u'), `${id} maps to published EP0${expectedEpisode}`);
      for (const video of publishedVideos.filter(item => item.lessonId === id)) assert.ok(text.includes(`EP.${video.episodeLabel}`), `${id} identifies each connected public video`);
      assert.equal(await row.locator('[data-media-language="ko"]').count(), 1, 'Korean original video language remains visible');
      const descriptions = (await link.getAttribute('aria-describedby') || '').split(/\s+/u).filter(Boolean);
      const described = await page.evaluate(ids => ids.map(id => document.getElementById(id)?.textContent || '').join(' '), descriptions);
      assert.match(described, new RegExp(`EP\\.0${expectedEpisode}`, 'u'), 'Compact connection is included in link accessibility');
    } else assert.ok(!/EP\.\d/u.test(text), `${id} has no unpublished episode indicator`);
    const box = await row.boundingBox(); info.push({ id, height: box.height, episode: expectedEpisode || null, text });
    assert.ok((await link.boundingBox()).height >= 44);
  }
  await fit(page, page.locator('.lesson-list'));
  assert.deepEqual(await state(page), expectedState);
  measurements.push({ locale, width, theme, route: '/academy', rowHeights: info.map(r => ({ id: r.id, height: r.height })), rows: info });
  if (width === 320 || locale === 'ko') {
    await page.locator('.lesson-list').screenshot({ path: `${output}/${locale}-${width}-${theme}-academy.png` });
    await page.locator('.lesson-list article[data-lesson-id="05"]').screenshot({ path: `${output}/${locale}-${width}-${theme}-guide05-ep02.png` });
  }
}
async function policy(page, locale, width, theme, route) {
  const region = page.locator('[data-policy-comparison]');
  assert.equal(await region.count(), 1);
  const visible = await region.innerText();
  assert.equal(visible.split('2026.11.08').length - 1, 1, 'Postponed effective date is visible once in shared context');
  assert.equal(visible.split('2026.11.01').length - 1, 1, 'Original effective date is visible once as postponement history');
  assert.equal(visible.split('2026.10.16').length - 1, 0, 'Original announcement date remains in the collapsed history');
  assert.equal(await region.locator('time[datetime="2026-11-08"]').count(), 1);
  assert.equal(await region.locator('time[datetime="2026-11-01"]').count(), 1);
  assert.equal(await region.locator('details time[datetime="2026-10-16"]').count(), 1);
  const table = region.locator('table'); assert.equal(await table.count(), 1);
  assert.equal(await table.getAttribute('aria-describedby'), `${await region.getAttribute('id')}-scope`);
  const headers = table.locator('thead th[scope="col"]');
  assert.equal(await headers.count(), 3, 'Benefit, before and after headings are shared');
  assert.ok((await headers.allTextContents()).every(text => text.trim() && !/2026/u.test(text)), 'Shared rate headings omit dates');
  const rows = table.locator('tbody tr'); assert.equal(await rows.count(), 2);
  for (const row of await rows.all()) {
    assert.equal(await row.locator('th[scope="row"]').count(), 1, 'Each benefit has a semantic row heading');
    assert.deepEqual(await row.locator('td').allTextContents(), ['25%', '20%']);
    assert.ok(await row.isVisible());
    const geometry = await row.locator('td').evaluateAll(items => items.map(e => ({ x: e.getBoundingClientRect().x, y: e.getBoundingClientRect().y, font: parseFloat(getComputedStyle(e).fontSize) })));
    assert.ok(geometry.every(g => g.font >= 20), 'Rates remain comfortably legible');
    assert.ok(geometry[1].x > geometry[0].x, 'Before and after rates stay in readable parallel columns');
  }
  const facts = {
    ko: [/신규.*가입/u, /기존 조정 공고.*기타.*혜택.*유지/u, /현금.*수익률.*아닙/u],
    en: [/new nodes/u, /other.*benefits.*unchanged/u, /not cash rates of return/u],
    'zh-CN': [/新加入.*节点/u, /其他.*权益.*不变/u, /并非现金收益率/u],
    ja: [/新規加入/u, /当初の調整公告.*特典.*維持/u, /現金の利回りではありません/u],
    es: [/nodos nuevos/u, /aviso de ajuste original.*demás beneficios.*mantienen/u, /no tasas de rentabilidad en efectivo/u],
    id: [/node baru/u, /Pengumuman penyesuaian awal.*manfaat node lainnya.*tetap berlaku/u, /bukan tingkat imbal hasil tunai/u],
  };
  for (const fact of facts[locale]) assert.match(visible, fact);
  const source = region.locator('[data-policy-source="node-benefits-2026-11"]');
  assert.equal(await source.getAttribute('href'), sourcePath);
  assert.equal(await source.getAttribute('target'), '_blank');
  assert.match(await source.getAttribute('rel'), /noopener/u); assert.match(await source.getAttribute('rel'), /noreferrer/u);
  const disclosure = region.locator('details'), summary = disclosure.locator('summary');
  assert.equal(await disclosure.getAttribute('open'), null, 'Applicability starts natively collapsed');
  if (!(await source.isVisible())) await summary.click();
  assert.ok((await source.boundingBox()).height >= 44);
  const metadataId = await source.getAttribute('aria-describedby');
  assert.ok(metadataId, 'Source action identifies its language/format/new-tab metadata accessibly');
  const metadata = page.locator(`[id="${metadataId}"]`);
  const metadataPresentation = await metadata.evaluate(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { width: r.width, height: r.height, fontSize: parseFloat(s.fontSize), clip: s.clip, display: s.display, visibility: s.visibility }; });
  assert.ok(metadataPresentation.width > 40 && metadataPresentation.height >= 15 && metadataPresentation.fontSize >= 12 && metadataPresentation.clip === 'auto' && metadataPresentation.visibility === 'visible', 'Source metadata is visibly rendered, not only screen-reader text');
  const metadataText = await metadata.innerText();
  assert.ok(metadataText.includes(languageNames[locale]), 'Korean original language is visibly disclosed');
  assert.match(metadataText, /JPEG/u, 'The latest source is identified as a JPEG image');
  const newTabText = { ko: '새 탭', en: 'new tab', 'zh-CN': '新标签页', ja: '新しいタブ', es: 'pestaña nueva', id: 'tab baru' };
  assert.ok(metadataText.includes(newTabText[locale]), 'New-tab behavior is visibly disclosed');
  if (await disclosure.getAttribute('open') !== null) await summary.click();
  assert.equal(await disclosure.getAttribute('open'), null, 'Applicability starts natively collapsed');
  assert.ok((await summary.boundingBox()).height >= 44);
  await fit(page, region);
  const height = (await region.boundingBox()).height;
  measurements.push({ locale, width, theme, route, policyHeight: height, text: visible, rateLabels: await headers.allTextContents() });
  if (width === 320 || locale === 'ko') {
    await region.screenshot({ path: `${output}/${locale}-${width}-${theme}-${route === '/nodes' ? 'nodes' : 'guide'}-policy.png` });
    const sourceIsFolded = !(await metadata.isVisible());
    if (sourceIsFolded) await summary.click();
    await metadata.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${output}/${locale}-${width}-${theme}-${route === '/nodes' ? 'nodes' : 'guide'}-source-viewport.png` });
    if (sourceIsFolded) await summary.click();
  }
  await summary.focus(); await pressKey(page, 'Enter');
  assert.notEqual(await disclosure.getAttribute('open'), null, 'Applicability opens from keyboard');
  const focus = await summary.evaluate(e => ({ visible: e.matches(':focus-visible'), width: parseFloat(getComputedStyle(e).outlineWidth), style: getComputedStyle(e).outlineStyle }));
  assert.ok(focus.visible && focus.width >= 2 && focus.style !== 'none', 'Keyboard disclosure keeps visible focus');
  assert.ok((await disclosure.locator('p').first().innerText()).length > 40);
  assert.equal(await disclosure.locator(`a[href="${historicalSourcePath}"]`).count(), 1, 'Historical October notice remains in the existing disclosure');
  if (locale === 'ko') assert.match(await disclosure.innerText(), /개인.*적용.*최신/su);
  if (locale === 'ko' && width === 390 && theme === 'light' && route === '/nodes') {
    await waitForDocumentRequests(page);
    const popupPromise = page.waitForEvent('popup'); await source.click(); const popup = await popupPromise;
    try { await popup.waitForLoadState('load'); assert.equal(new URL(popup.url()).pathname, sourcePath, 'Source action opens the postponement JPEG in another tab'); }
    finally { await popup.close(); }
  }
  await summary.click(); assert.equal(await disclosure.getAttribute('open'), null);
  assert.deepEqual(await state(page), expectedState);
}

try {
  const responsiveCases = [
    ...locales.filter(locale => locale === 'ko').flatMap(locale => widths.map(width => ({ locale, width, theme: 'light' }))),
    ...locales.filter(locale => locale === 'ko').flatMap(locale => ['light', 'dark'].map(theme => ({ locale, width: 390, theme }))),
    ...locales.filter(locale => locale !== 'ko').flatMap(locale => widths.map(width => ({ locale, width, theme: 'light' }))),
  ];
  for (const { locale, width, theme } of responsiveCases) await check(`${locale} ${width} ${theme}: compact Academy and dated policy on both hosts`, async () => {
    const f = await fixture(width, theme);
    try { await go(f.page, locale, '/academy'); await academy(f.page, locale, width, theme);
      for (const route of ['/nodes', '/guides/update-check']) { await go(f.page, locale, route); await policy(f.page, locale, width, theme, route); }
    } finally { await closeFixture(f); }
  });
  await check('EP.02 search preserves guide05 summary focus, filtered return and reading/saved storage', async () => {
    const f = await fixture(390);
    try {
      const page = f.page; await go(page, 'ko', '/academy');
      await page.locator('#academy-search').fill('EP.02');
      await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
      assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '05');
      await page.waitForFunction(() => new URLSearchParams(location.search).get('q') === 'EP.02');
      const target = new URL(page.url()).pathname + new URL(page.url()).search;
      const link = page.locator('.lesson-list article > a'); await link.focus(); await pressKey(page, 'Enter');
      await page.waitForURL(url => url.pathname === '/academy/05' && url.hash === '#lesson-summary');
      await page.waitForFunction(() => document.activeElement?.id === 'lesson-summary');
      const summary = await page.locator('#lesson-summary').evaluate(e => ({ top: e.getBoundingClientRect().top, header: document.querySelector('.site-header').getBoundingClientRect().bottom, visible: e.matches(':focus-visible'), outline: parseFloat(getComputedStyle(e).outlineWidth) }));
      assert.ok(summary.top >= summary.header + 8 && summary.top < summary.header + 200, 'Reading entry lands below the fixed header');
      assert.ok(summary.visible && summary.outline >= 2, 'Keyboard reading entry visibly focuses the summary');
      assert.equal(await page.locator('.youtube-player iframe').getAttribute('src'), 'https://www.youtube-nocookie.com/embed/ZnJChR1Oc10');
      assert.deepEqual(await state(page), expectedState, 'Reading entry does not mark anything read');
      await waitForDocumentRequests(page);
      await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, target);
      if (local) {
        await page.locator('.reading-progress button[aria-pressed]').click();
        assert.equal(await page.locator('.reading-progress button[aria-pressed]').getAttribute('aria-pressed'), 'true');
        const next = await state(page); assert.deepEqual(JSON.parse(next[readingKey]), ['02', '05']); assert.equal(next[savedKey], expectedState[savedKey]);
        await page.locator('.reading-progress button[aria-pressed]').click();
      }
      await page.locator('.back-link').click();
      await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.02');
      assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '05');
      assert.deepEqual(await state(page), expectedState);
      await waitForDocumentRequests(page);
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForFunction(() => document.querySelector('#academy-search')?.value === 'EP.02');
      assert.equal(await page.locator('.lesson-list article').getAttribute('data-lesson-id'), '05');
      assert.deepEqual(await state(page), expectedState);
    } finally { await closeFixture(f); }
  });
  await check('all six published entries keep exact video IDs and immediate embeds', async () => {
    const f = await fixture(1440);
    try { for (const [index, video] of publishedVideos.entries()) {
      await go(f.page, 'ko', '/academy');
      const link = f.page.locator(`[data-published-videos] [data-video-key="${video.key}"] a`);
      assert.equal((await link.locator('h3').innerText()).trim(), fullTitles[index]);
      const expectedHref = videoEntryPath(video);
      assert.equal(await link.getAttribute('href'), expectedHref);
      await link.click();
      const iframe = f.page.locator(`.youtube-player iframe[src="https://www.youtube-nocookie.com/embed/${videoIds[index]}"]`);
      await iframe.waitFor();
      assert.equal(new URL(f.page.url()).pathname, `/academy/${video.lessonId}`);
      assert.equal(new URL(f.page.url()).hash, `#video-${video.episodeLabel}`);
      const target = f.page.locator(`#video-${video.episodeLabel}`);
      assert.equal(await target.count(), 1, 'Each published UI entry reaches one exact video anchor');
      assert.equal(await target.locator('iframe').getAttribute('src'), `https://www.youtube-nocookie.com/embed/${videoIds[index]}`);
      const guideVideoIds = publishedVideos.filter(item => item.lessonId === video.lessonId).map(item => videoIds[publishedVideos.indexOf(item)]);
      assert.deepEqual(await f.page.locator('.youtube-player iframe').evaluateAll(items => items.map(item => item.getAttribute('src'))), guideVideoIds.map(id => `https://www.youtube-nocookie.com/embed/${id}`));
      assert.equal(await iframe.count(), 1);
      assert.equal(await iframe.getAttribute('title'), fullTitles[index]);
      assert.deepEqual(await state(f.page), expectedState);
    } } finally { await closeFixture(f); }
  });
  for (const route of ['/nodes', '/guides/update-check']) await check(`320 no-JavaScript: ${route} keeps shared context and native disclosure`, async () => {
    const f = await fixture(320, 'light', { javaScriptEnabled: false });
    try { await go(f.page, 'ko', route); await policy(f.page, 'ko', 320, 'nojs', route); }
    finally { await closeFixture(f); }
  });
  await check('route-specific approved home and Academy photo bytes and fallback stay intact', async () => {
    const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json'));
    const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json'));
    for (const entry of [...provenance.outputs, ...homeProvenance.outputs]) assert.equal(hash(await fs.readFile(entry.file)), entry.sha256);
    for (const route of ['/', '/academy']) {
      const activeProvenance = route === '/' ? homeProvenance : provenance;
      const f = await fixture(390);
      let before;
      try {
        await go(f.page, 'ko', route);
        const selector = route === '/' ? '.feature-image' : '.academy-brand-visual', frame = f.page.locator(selector), image = frame.locator('img');
        await image.evaluate(img => img.decode());
        const src = await image.evaluate(img => img.currentSrc), selected = activeProvenance.outputs.find(entry => new URL(src).pathname === entry.file.replace(/^public/u, ''));
        assert.ok(selected, 'Exact approved photo output is used');
        assert.equal(hash(await (await f.context.request.get(src)).body()), selected.sha256);
        assert.equal(await image.evaluate(img => getComputedStyle(img).objectFit), 'contain');
        before = await frame.boundingBox();
        await frame.screenshot({ path: `${output}/${route === '/' ? 'home' : 'academy'}-photo.png` });
      } finally { await closeFixture(f); }
      // Fresh contexts force real interception even when WebKit cached decoded images.
      const failed = await fixture(390);
      try {
        let intercepted = 0;
        await failed.context.route(url => activeProvenance.outputs.some(entry => url.pathname === entry.file.replace(/^public/u, '')), request => { intercepted++; return request.abort(); });
        await go(failed.page, 'ko', route);
        const selector = route === '/' ? '.feature-image' : '.academy-brand-visual', frame = failed.page.locator(selector), image = frame.locator('img');
        await failed.page.waitForFunction(selector => document.querySelector(`${selector} img`)?.getAttribute('src')?.includes('osey-brand.webp'), selector);
        await image.evaluate(img => img.decode()); assert.ok(intercepted > 0);
        assert.equal(new URL(await image.evaluate(img => img.currentSrc)).pathname, '/brand/osey-brand.webp');
        const after = await frame.boundingBox();
        for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(after[key] - before[key]) <= 1, `Stable fallback ${key}`);
        const fallbackBytes = await (await failed.context.request.get(base + '/brand/osey-brand.webp')).body();
        assert.equal(hash(fallbackBytes), hash(await fs.readFile('public/brand/osey-brand.webp')));
        await fit(failed.page, frame);
        measurements.push({ route, photoFrame: before, fallbackFrame: after, intercepted });
        await frame.screenshot({ path: `${output}/${route === '/' ? 'home' : 'academy'}-fallback.png` });
      } finally { await closeFixture(failed); }
    }
  });
  await check('latest postponement source is a JPEG and the historical source remains a PNG', async () => {
    const context = await browser.newContext({ extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    try {
      const response = await context.request.get(base + sourcePath); assert.equal(response.status(), 200); assert.match(response.headers()['content-type'], /image\/jpeg/u); assert.equal((await response.body()).subarray(0, 3).toString('hex'), 'ffd8ff');
      const original = await context.request.get(base + historicalSourcePath); assert.equal(original.status(), 200); assert.match(original.headers()['content-type'], /image\/png/u); assert.equal((await original.body()).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
    finally { await context.close(); }
  });
  await check('no application or first-party response errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, engine, results, measurements, privacy, errors }, null, 2));
}
