import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/academy-motion');
const browser = await launchBrowser();
const results = [], errors = [], transitionSamples = [], readingEntries = [], coldNavigation = [];
let currentStep = 'setup';
const failures = [], networkFailures = [];
const scriptlessPages = new WeakSet();
function instrumentTransitions() {
  window.__academyTransitions = [];
  window.__academyTransitionRecords = [];
  window.__academyPendingTransitions = 0;
  if (!document.startViewTransition) return;
  const original = document.startViewTransition.bind(document);
  document.startViewTransition = (...args) => {
    const record = { started: performance.now(), url: location.href, ready: 'pending', finished: 'pending' };
    window.__academyTransitionRecords.push(record);
    window.__academyPendingTransitions++;
    const transition = original(...args);
    transition.updateCallbackDone.then(() => { record.committed = performance.now(); }, error => { record.commitError = error.name + ': ' + error.message; });
    transition.ready.then(() => {
      record.ready = performance.now();
      record.frames = document.getAnimations().map(animation => ({
        pseudo: animation.effect?.pseudoElement,
        duration: animation.effect?.getTiming().duration,
        name: animation.animationName,
      })).filter(animation => animation.pseudo);
      window.__academyTransitions.push(record.frames);
    }, error => { record.ready = error.name + ': ' + error.message; });
    transition.finished.then(() => { record.finished = performance.now(); }, error => { record.finished = error.name + ': ' + error.message; }).finally(() => { window.__academyPendingTransitions--; });
    return transition;
  };
}
async function newContext(options) {
  const value = await browser.newContext(options);
  value.setDefaultTimeout(8000);
  value.on('page', tab => {
    if (options.javaScriptEnabled === false) scriptlessPages.add(tab);
    tab.on('pageerror', error => errors.push(error.message));
    tab.on('requestfailed', request => networkFailures.push({ step: currentStep, url: request.url(), resource: request.resourceType(), error: request.failure()?.errorText }));
    tab.on('response', response => { if (response.status() >= 400) networkFailures.push({ step: currentStep, url: response.url(), status: response.status() }); });
  });
  await value.addInitScript(instrumentTransitions);
  return value;
}
const context = await newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.setDefaultTimeout(8000);
await fs.mkdir(output, { recursive: true });
const filtered = '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
const titles = { '01': '오디세이, 어떤 프로젝트인가요?', '02': 'OneAI, 어떤 서비스를 이용할 수 있을까요?', '03': 'ODS는 어떻게 만들어지고 배분될까?', '07': '오디세이의 AI 사업은 어디까지 확장될까요?', '08': '오디세이가 바라보는 글로벌 비전' };
async function step(name, run) { currentStep = name; return run(); }
async function settled(tab = page) {
  if (scriptlessPages.has(tab)) return;
  await step('native transition finished', () => tab.waitForFunction(() => !window.__academyPendingTransitions));
}
async function goto(route, tab = page) {
  await settled(tab);
  await step(`document ${route}`, async () => {
    await assertDocumentResponse(await navigateDocument(tab, new URL(route, base).href, { waitUntil: 'networkidle' }));
  });
}
async function ready(query = '', tab = page) {
  await step(`Academy list ready: ${query || 'all'}`, () => tab.waitForFunction(query => location.pathname === '/academy' &&
    (new URLSearchParams(location.search).get('q') || '') === query && document.querySelector('#academy-search')?.value === query, query));
}
async function lessonReady(id, target = '/academy', tab = page) {
  // A history URL may update before the destination DOM, so a generic back link is insufficient.
  await step(`lesson ${id} title and validated return link ready`, () => tab.waitForFunction(({ id, title, target }) =>
    location.pathname === `/academy/${id}` && location.hash === '#lesson-summary' && document.querySelector('.lesson-page h1')?.textContent === title &&
    document.querySelector('.back-link')?.getAttribute('href') === target, { id, title: titles[id], target }));
  // Finish current frame requests before an immediate next link or history move.
  await waitForDocumentRequests(tab);
}
async function resetTransitions(tab = page) {
  await settled(tab);
  await tab.evaluate(() => { window.__academyTransitions = []; window.__academyTransitionRecords = []; });
}
async function sharedPair(id, tab = page) {
  const records = await tab.evaluate(() => window.__academyTransitionRecords);
  const expected = new Set([`::view-transition-group(academy-number-${id})`, `::view-transition-group(academy-title-${id})`]);
  // Both identities must coexist in ONE native transition, never a union of separate commits.
  const paired = records.find(record => {
    const groups = (record.frames || []).filter(frame => expected.has(frame.pseudo));
    return groups.length === 2 && new Set(groups.map(frame => frame.pseudo)).size === 2;
  });
  assert.ok(paired, `one native transition must share both identities: ${JSON.stringify(records)}`);
  const groups = paired.frames.filter(frame => expected.has(frame.pseudo));
  assert.ok(groups.every(frame => frame.duration >= 180 && frame.duration <= 240), JSON.stringify(groups));
  assert.ok(records.flatMap(record => record.frames || []).filter(frame => frame.duration > 0)
    .every(frame => new RegExp(`academy-(number|title)-${id}`).test(frame.pseudo)), JSON.stringify(records));
  return { frames: paired.frames, native: paired, nativeCount: records.length };
}
async function snapshot(tab = page) {
  return tab.evaluate(() => ({ url: location.href, title: document.querySelector('h1')?.textContent,
    back: document.querySelector('.back-link')?.getAttribute('href'), query: document.querySelector('#academy-search')?.value,
    rows: Array.from(document.querySelectorAll('[data-lesson-id]')).map(element => ({ id: element.dataset.lessonId, top: element.getBoundingClientRect().top })),
    scrollY, pending: window.__academyPendingTransitions, transitions: window.__academyTransitionRecords,
    position: (() => { try { return sessionStorage.getItem('odyssey-osey-academy-list-position-v1'); } catch { return 'unavailable'; } })() }));
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  currentStep = name;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) {
    const state = await snapshot().catch(failure => ({ diagnosticError: failure.message }));
    const failure = { name, step: currentStep, message: error.message, stack: error.stack, state };
    failures.push(failure); results.push({ name, status: 'FAIL', ...failure });
    console.error(`FAIL ${name} [${currentStep}]: ${error.message}`); process.exitCode = 1;
  }
}
async function clearProgress() {
  await page.evaluate(() => localStorage.removeItem('odyssey-osey-reading-progress-v1'));
  await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' });
}
try {
  await check('SSR-focused search retains its original input node and focus through delayed hydration', async () => {
    const delayed = await newContext({ viewport: { width: 390, height: 844 } });
    let releaseScripts;
    const scriptsReady = new Promise(resolve => { releaseScripts = resolve; });
    try {
      const tab = await delayed.newPage();
      await tab.route('**/*', async route => {
        if (route.request().resourceType() === 'script') await scriptsReady;
        // Preserve lower-priority privacy and fixture handlers after this gate.
        await route.fallback();
      });
      await tab.goto(new URL('/academy', base).href, { waitUntil: 'commit' });
      const search = tab.locator('#academy-search');
      await search.click();
      const original = await search.elementHandle();
      assert.equal(await search.evaluate(element => document.activeElement === element), true);
      releaseScripts();
      await tab.waitForLoadState('networkidle');
      await tab.waitForFunction(() => typeof window.next === 'object');
      await tab.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await original.evaluate(element => element === document.querySelector('#academy-search')), true, 'hydration must preserve the server input node');
      assert.equal(await search.evaluate(element => document.activeElement === element), true, 'hydration must retain an already-focused search without moving focus');
      assert.equal(await tab.locator('.lesson-list article a').count(), 8);
    } finally { releaseScripts(); await delayed.close(); }
  });
  await check('manual check reveals the next sequential title nearby, persists and can undo', async () => {
    await goto(`/academy/01?from=${encodeURIComponent(filtered)}`); await clearProgress();
    assert.equal(await page.locator('.lesson-next-step').count(), 0);
    const check = page.getByRole('button', { name: '읽음으로 표시', exact: true });
    await check.focus(); await pressKey(page, 'Enter');
    await page.locator('.lesson-next-step').waitFor();
    const next = page.locator('.lesson-next-step a');
    assert.equal(await next.locator('strong').innerText(), titles['02']);
    assert.equal(new URL(await next.getAttribute('href'), base).pathname, '/academy/02');
    assert.equal(new URL(await next.getAttribute('href'), base).searchParams.get('from'), filtered);
    assert.equal(new URL(await next.getAttribute('href'), base).hash, '#lesson-summary');
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["01"]');
    assert.equal(await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).evaluate(element => document.activeElement === element), true);
    const distance = await page.locator('.reading-progress').evaluate(element => {
      const button = element.querySelector('button').getBoundingClientRect();
      const link = element.querySelector('.lesson-next-step a').getBoundingClientRect();
      return link.top - button.bottom;
    });
    assert.ok(distance >= 0 && distance < 100, `next action is close to the check (${distance}px)`);
    const entrance = await page.locator('.lesson-next-step').evaluate(element => getComputedStyle(element).animationDuration);
    assert.ok(parseFloat(entrance) >= .18 && parseFloat(entrance) <= .22, entrance);
    await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' });
    await next.waitFor();
    assert.equal(await page.locator('.lesson-next-step').evaluate(element => getComputedStyle(element).animationName), 'none', 'restored progress should not replay a manual-action entrance');
    await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    assert.equal(await page.locator('.lesson-next-step').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '[]');
  });
  await check('last story continues to an unread guide and only completes after all eight manual checks', async () => {
    await goto('/academy/08'); await clearProgress();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    await page.locator('.lesson-next-step').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["08"]');
    assert.equal(await page.locator('.lesson-next-step p').innerText(), '다음 미완료 학습 · 01');
    assert.equal(await page.locator('.lesson-next-step a strong').innerText(), titles['01']);
    assert.equal(new URL(await page.locator('.lesson-next-step a').getAttribute('href'), base).pathname, '/academy/01');
    assert.equal(new URL(await page.locator('.lesson-next-step a').getAttribute('href'), base).hash, '#lesson-summary');
    assert.doesNotMatch(await page.locator('.lesson-next-step').innerText(), /모두|09|인증|수료/);
    assert.equal(await page.locator('.lesson-next-step a[href^="/academy/09"]').count(), 0);
    await page.evaluate(() => localStorage.setItem('odyssey-osey-reading-progress-v1', '["01","02","03","04","05","06","07","08"]'));
    await waitForDocumentRequests(page);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('.lesson-next-step')?.textContent.includes('모두'));
    assert.match(await page.locator('.lesson-next-step').innerText(), /8편.*모두.*읽음/);
    assert.equal(new URL(await page.locator('.lesson-next-step a').getAttribute('href'), base).pathname, '/academy');
  });
  await check('next-story navigation retains filtered list context and browser Back', async () => {
    await goto(filtered); await clearProgress(); await ready('계획');
    const row = page.locator('[data-lesson-id="07"]');
    await row.locator('a').scrollIntoViewIfNeeded();
    const offset = await row.evaluate(element => element.getBoundingClientRect().top);
    await row.locator('a').click(); await lessonReady('07', filtered);
    if (await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).count()) await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    await page.locator('.lesson-next-step a').click();
    await lessonReady('08', filtered);
    assert.equal(new URL(page.url()).searchParams.get('from'), filtered);
    assert.equal(await page.locator('.back-link').getAttribute('href'), filtered);
    await page.locator('.back-link').click(); await ready('계획');
    await step('origin row 07 restored within 12px', () => page.waitForFunction(offset => Math.abs(document.querySelector('[data-lesson-id="07"]').getBoundingClientRect().top - offset) < 12, offset));
    await page.goBack(); await lessonReady('08', filtered);
    await page.goBack(); await lessonReady('07', filtered);
    await page.locator('.back-link').click(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.goBack(); await lessonReady('07', filtered);
    await page.goForward(); await ready('계획');
  });
  await check('reading card entries avoid orphan text motion and visible returns share both identities in 180–240ms', async () => {
    const filteredPair = '/academy?' + new URLSearchParams({ q: '지역 거점', category: '사업 구상' });
    for (const width of [390, 1440]) for (const id of ['01', '02', '08']) {
      await page.setViewportSize({ width, height: 844 });
      const query = id === '08' ? '지역 거점' : '';
      await goto(id === '08' ? filteredPair : '/academy'); await ready(query);
      const row = page.locator(`[data-lesson-id="${id}"]`);
      await row.locator('a').scrollIntoViewIfNeeded();
      const target = id === '08' ? filteredPair : '/academy';
      // Shared pairs require a complete cached route, not just an idle prefetch request.
      // Prime through the real UI without injecting cache data or replacing server responses.
      await step(`prime ${width}px lesson ${id}`, async () => {
        await row.locator('a').click(); await lessonReady(id, target);
        await page.waitForLoadState('networkidle'); await settled();
        await page.locator('.back-link').click(); await ready(query); await settled();
      });
      await row.locator('a').scrollIntoViewIfNeeded();
      const offset = await row.evaluate(element => element.getBoundingClientRect().top);
      await resetTransitions();
      await step(`measure ${width}px lesson ${id} reading entry`, async () => {
        await row.locator('a').click(); await lessonReady(id, target); await settled();
      });
      await step(`lesson ${id} reading heading focused below the header`, () => page.waitForFunction(() => {
        const summary = document.querySelector('#lesson-summary');
        const header = document.querySelector('.site-header')?.getBoundingClientRect();
        const rect = summary?.getBoundingClientRect();
        return document.activeElement === summary && rect && rect.top >= (header?.bottom ?? 0) - 1 && rect.top < innerHeight;
      }));
      currentStep = `assert ${width}px lesson ${id} reading entry has no orphan text animation`;
      const supported = await page.evaluate(() => typeof document.startViewTransition === 'function');
      const entry = await page.evaluate(() => {
        const bounds = selector => {
          const rect = document.querySelector(selector)?.getBoundingClientRect();
          return rect ? { top: rect.top, bottom: rect.bottom, height: rect.height } : null;
        };
        return { url: location.href, hash: location.hash, from: new URLSearchParams(location.search).get('from'),
          focused: document.activeElement?.id, scrollY, summary: bounds('#lesson-summary'),
          introTitle: bounds('.lesson-page-intro h1'), introNumber: bounds('.lesson-page-intro p span'),
          native: window.__academyTransitionRecords };
      });
      assert.equal(entry.hash, '#lesson-summary');
      assert.equal(entry.from, target);
      assert.equal(entry.focused, 'lesson-summary');
      assert.ok(entry.introTitle && entry.introTitle.bottom < 0 && entry.introNumber && entry.introNumber.bottom < 0,
        `reading entry leaves both page-intro identities above the viewport: ${JSON.stringify(entry)}`);
      const positiveFrames = entry.native.flatMap(record => record.frames || []).filter(frame => frame.duration > 0);
      readingEntries.push({ id, width, kind: 'reading-entry', supported, positiveFrames, ...entry });
      if (supported) assert.ok(entry.native.length > 0, 'the cached reading navigation must be observed by native transition instrumentation');
      assert.deepEqual(positiveFrames, [], `reading entry must not animate unmatched card text: ${JSON.stringify(entry.native)}`);
      await resetTransitions();
      // The actual back link scrolls the source intro into view before activation.
      // Only this visible source and its restored list row form a shared pair.
      await page.locator('.back-link').scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => ['.lesson-page-intro h1', '.lesson-page-intro p span'].every(selector => {
        const rect = document.querySelector(selector)?.getBoundingClientRect();
        return rect && rect.bottom >= 0 && rect.top <= innerHeight;
      })), 'both source identities are visible before the real return-link navigation');
      await page.locator('.back-link').click(); await ready(query);
      await page.waitForFunction(({ id, offset }) => Math.abs(document.querySelector(`[data-lesson-id="${id}"]`).getBoundingClientRect().top - offset) < 12, { id, offset });
      await settled();
      currentStep = `assert ${width}px lesson ${id} list pair`;
      const listSample = supported ? await sharedPair(id) : { frames: [], unsupported: true };
      transitionSamples.push({ id, width, direction: 'list', kind: 'shared-return', ...listSample });
      assert.equal(await page.locator('.lesson-list article').count(), id === '08' ? 1 : 8);
    }
    assert.equal(readingEntries.length, 6, 'all six real reading entries are checked without forcing an offscreen shared pair');
    assert.equal(transitionSamples.length, 6, 'all six visible return pairs retain both identities in one native transition');
    // Stories 03–07 remain ordinary routes during this limited pilot.
    await goto('/academy'); await ready();
    await page.locator('[data-lesson-id="03"] a').scrollIntoViewIfNeeded();
    await resetTransitions();
    await page.locator('[data-lesson-id="03"] a').click(); await lessonReady('03');
    await settled();
    assert.ok((await page.evaluate(() => window.__academyTransitions.flat())).every(frame => frame.duration === 0), 'non-pilot routes stay ordinary navigation');
    assert.match(await page.locator('.lesson-page h1').innerText(), /ODS/);
    await page.locator('.back-link').click(); await ready();
  });
  await check('cold 600ms payload delay preserves real lesson navigation, manual reading and text-only motion', async () => {
    const cold = await newContext({ viewport: { width: 390, height: 844 } });
    const held = [];
    let tab, clickedAt, pendingAtClick = 0, signalClick, signalRequest;
    const clicked = new Promise(resolve => { signalClick = resolve; });
    const requested = new Promise(resolve => { signalRequest = resolve; });
    try {
      await cold.route('**/*', async route => {
        const request = route.request(); const url = new URL(request.url());
        const payload = url.pathname.startsWith('/academy/02/') || url.pathname === '/academy/02.txt' ||
          (url.pathname === '/academy/02' && request.headers().rsc === '1');
        if (payload) {
          const record = { pathname: url.pathname, requestedAt: Date.now(), releasedAt: null };
          held.push(record); signalRequest();
          await clicked;
          await new Promise(resolve => setTimeout(resolve, 600));
          record.releasedAt = Date.now();
        }
        // Preserve lower-priority privacy and fixture handlers after this gate.
        await route.fallback();
      });
      tab = await cold.newPage();
      await tab.exposeBinding('recordAcademyColdClick', (_source, at) => {
        clickedAt = at; pendingAtClick = held.filter(record => record.requestedAt < at && (record.releasedAt === null || record.releasedAt >= at)).length; signalClick();
      });
      await goto('/academy', tab); await ready('', tab);
      await tab.evaluate(() => document.addEventListener('click', event => {
        if (event.target.closest('a')?.getAttribute('href')?.startsWith('/academy/02?')) window.recordAcademyColdClick(Date.now());
      }, { once: true, capture: true }));
      await tab.locator('[data-lesson-id="02"] a').scrollIntoViewIfNeeded();
      const click = tab.locator('[data-lesson-id="02"] a').click();
      let deadline;
      try { await Promise.all([click, Promise.race([requested, new Promise((_, reject) => { deadline = setTimeout(() => reject(new Error('cold payload did not start within 8000ms')), 8000); })])]); }
      finally { clearTimeout(deadline); }
      await lessonReady('02', '/academy', tab); await settled(tab);
      assert.equal(pendingAtClick, 0, 'the real measured click occurred before any route payload was prefetched');
      assert.ok(held.length > 0 && held.every(record => record.requestedAt >= clickedAt && record.releasedAt >= record.requestedAt + 600), JSON.stringify({ clickedAt, pendingAtClick, held }));
      const frames = await tab.evaluate(() => window.__academyTransitions.flat());
      assert.ok(frames.filter(frame => frame.duration > 0).every(frame => /academy-(number|title)-02/.test(frame.pseudo)), JSON.stringify(frames));
      assert.ok(frames.filter(frame => frame.duration > 0).every(frame => frame.duration >= 180 && frame.duration <= 240), JSON.stringify(frames));
      await tab.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      assert.equal(await tab.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '["02"]');
      await tab.locator('.lesson-next-step a').click(); await lessonReady('03', '/academy', tab);
      await tab.locator('.back-link').click(); await ready('', tab);
      assert.equal(await tab.locator('.lesson-list article a').count(), 8);
      coldNavigation.push({ clickedAt, pendingAtClick, held, frames, state: await snapshot(tab) });
    } catch (error) {
      coldNavigation.push({ clickedAt, pendingAtClick, held, stack: error.stack, state: tab ? await snapshot(tab).catch(() => null) : null });
      throw error;
    } finally { signalClick(); await cold.close(); }
  });
  await check('reduced motion disables next-step entrance and shared-element movement', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await goto('/academy/01'); await clearProgress();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    assert.equal(await page.locator('.lesson-next-step').evaluate(element => getComputedStyle(element).animationName), 'none');
    // 지역 거점 matches the lesson itself; "계획" intentionally opens its StockFi update.
    await goto('/academy?' + new URLSearchParams({ q: '지역 거점', category: '사업 구상' })); await ready('지역 거점');
    await page.locator('[data-lesson-id="08"] a').scrollIntoViewIfNeeded();
    await page.locator('[data-lesson-id="08"] a').hover(); await page.waitForLoadState('networkidle');
    await resetTransitions();
    await page.locator('[data-lesson-id="08"] a').click(); await page.waitForURL(url => url.pathname === '/academy/08' && url.hash === '#lesson-summary');
    await settled();
    assert.ok((await page.evaluate(() => window.__academyTransitions.flat())).every(frame => frame.duration === 0));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
  await check('blocked storage still offers next-story navigation with honest local state', async () => {
    const blocked = await newContext({ viewport: { width: 390, height: 844 } });
    await blocked.addInitScript(() => {
      Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new DOMException('blocked', 'QuotaExceededError'); } });
    });
    try {
      const tab = await blocked.newPage(); await goto('/academy/01', tab);
      await tab.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await tab.locator('.lesson-next-step a').waitFor();
      assert.match(await tab.locator('.reading-progress').innerText(), /저장 공간.*현재 화면/);
      await tab.locator('.lesson-next-step a').click(); await tab.waitForURL(url => url.pathname === '/academy/02' && url.hash === '#lesson-summary');
    } finally { await blocked.close(); }
  });
  await check('unsupported browser and JavaScript-free routes keep native navigation', async () => {
    const unsupported = await newContext({ viewport: { width: 390, height: 844 } });
    await unsupported.addInitScript(() => { Object.defineProperty(document, 'startViewTransition', { value: undefined }); });
    try {
      const tab = await unsupported.newPage(); await goto('/academy', tab); await ready('', tab);
      await tab.locator('[data-lesson-id="01"] a').click(); await tab.waitForURL(url => url.pathname === '/academy/01' && url.hash === '#lesson-summary');
      await tab.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await tab.locator('.lesson-next-step a').click(); await tab.waitForURL(url => url.pathname === '/academy/02' && url.hash === '#lesson-summary');
    } finally { await unsupported.close(); }
    const noJs = await newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const tab = await noJs.newPage(); await goto('/academy', tab);
      assert.equal(await tab.locator('.lesson-list article a').count(), 8);
      await tab.locator('[data-lesson-id="01"] a').click();
      assert.equal(await tab.locator('.lesson-page h1').innerText(), '오디세이, 어떤 프로젝트인가요?');
      // The static video footer keeps reading navigation in native disclosure.
      await tab.locator('details[data-reading-sequence] > summary').click();
      await tab.locator('.lesson-pagination a').last().click();
      assert.equal(new URL(tab.url()).pathname, '/academy/02');
      assert.equal(new URL(tab.url()).hash, '#lesson-summary');
    } finally { await noJs.close(); }
  });
  await check('next-step layout stays readable at 320/390/760/1440 in both themes', async () => {
    for (const width of [320, 390, 760, 1440]) for (const theme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 844 }); await goto('/academy/01');
      await page.evaluate(theme => document.documentElement.setAttribute('data-theme', theme), theme);
      if (await page.getByRole('button', { name: '읽음으로 표시', exact: true }).count()) await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await page.locator('.lesson-next-step a').scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}/${theme} overflow`);
      assert.ok((await page.locator('.lesson-next-step a').boundingBox()).height >= 44);
      await page.screenshot({ path: path.join(output, `academy-next-${width}-${theme}.png`) });
    }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors, transitionSamples, readingEntries, coldNavigation, failures, networkFailures }, null, 2)}\n`);
}
