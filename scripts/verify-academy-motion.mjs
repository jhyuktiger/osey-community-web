import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/academy-motion');
const browser = await launchBrowser();
const results = [], errors = [], transitionSamples = [];
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.addInitScript(() => {
  window.__academyTransitions = [];
  if (!document.startViewTransition) return;
  const original = document.startViewTransition.bind(document);
  document.startViewTransition = (...args) => {
    const transition = original(...args);
    transition.ready.then(() => {
      window.__academyTransitions.push(document.getAnimations().map(animation => ({
        pseudo: animation.effect?.pseudoElement,
        duration: animation.effect?.getTiming().duration,
        name: animation.animationName,
      })).filter(animation => animation.pseudo));
    }, () => {});
    return transition;
  };
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.setDefaultTimeout(8000);
await fs.mkdir(output, { recursive: true });
const filtered = '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
async function goto(route, tab = page) {
  await assertDocumentResponse(await navigateDocument(tab, new URL(route, base).href, { waitUntil: 'networkidle' }));
}
async function ready(query = '', tab = page) {
  await tab.waitForFunction(query => document.querySelector('#academy-search')?.value === query, query);
}
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function clearProgress() {
  await page.evaluate(() => localStorage.removeItem('odyssey-osey-reading-progress-v1'));
  await page.reload({ waitUntil: 'networkidle' });
}
try {
  await check('SSR-focused search retains its original input node and focus through delayed hydration', async () => {
    const delayed = await browser.newContext({ viewport: { width: 390, height: 844 } });
    let releaseScripts;
    const scriptsReady = new Promise(resolve => { releaseScripts = resolve; });
    try {
      const tab = await delayed.newPage();
      await tab.route('**/*', async route => {
        if (route.request().resourceType() === 'script') await scriptsReady;
        await route.continue();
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
    assert.match(await next.innerText(), /OneAI는 무엇을 만들까요\?/);
    assert.equal(new URL(await next.getAttribute('href'), base).pathname, '/academy/02');
    assert.equal(new URL(await next.getAttribute('href'), base).searchParams.get('from'), filtered);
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
    await page.reload({ waitUntil: 'networkidle' });
    await next.waitFor();
    assert.equal(await page.locator('.lesson-next-step').evaluate(element => getComputedStyle(element).animationName), 'none', 'restored progress should not replay a manual-action entrance');
    await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    assert.equal(await page.locator('.lesson-next-step').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), '[]');
  });
  await check('last story distinguishes a single last-story check from all eight manual checks', async () => {
    await goto('/academy/08'); await clearProgress();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    await page.locator('.lesson-next-step').waitFor();
    assert.match(await page.locator('.lesson-next-step').innerText(), /1\/8편/);
    assert.doesNotMatch(await page.locator('.lesson-next-step').innerText(), /모두|09|인증|수료/);
    assert.equal(await page.locator('.lesson-next-step a[href^="/academy/09"]').count(), 0);
    await page.evaluate(() => localStorage.setItem('odyssey-osey-reading-progress-v1', '["01","02","03","04","05","06","07","08"]'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('.lesson-next-step')?.textContent.includes('모두'));
    assert.match(await page.locator('.lesson-next-step').innerText(), /8편.*모두.*읽음/);
    assert.equal(new URL(await page.locator('.lesson-next-step a').getAttribute('href'), base).pathname, '/academy');
  });
  await check('next-story navigation retains filtered list context and browser Back', async () => {
    await goto(filtered); await ready('계획');
    const row = page.locator('[data-lesson-id="07"]');
    await row.locator('a').scrollIntoViewIfNeeded();
    const offset = await row.evaluate(element => element.getBoundingClientRect().top);
    await row.locator('a').click(); await page.waitForURL(url => url.pathname === '/academy/07');
    if (await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).count()) await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    await page.locator('.lesson-next-step a').click();
    await page.waitForURL(url => url.pathname === '/academy/08');
    assert.equal(new URL(page.url()).searchParams.get('from'), filtered);
    assert.equal(await page.locator('.back-link').getAttribute('href'), filtered);
    await page.locator('.back-link').click(); await ready('계획');
    await page.waitForFunction(offset => Math.abs(document.querySelector('[data-lesson-id="07"]').getBoundingClientRect().top - offset) < 12, offset);
    await page.goBack(); await page.waitForURL(url => url.pathname === '/academy/08');
    await page.goBack(); await page.waitForURL(url => url.pathname === '/academy/07');
    await page.locator('.back-link').click(); await ready('계획');
    assert.equal(await page.locator('.lesson-list article').count(), 2);
    await page.goBack(); await page.waitForURL(url => url.pathname === '/academy/07');
    await page.goForward(); await ready('계획');
  });
  await check('list/detail share only the chosen episode number and title in 180–240ms', async () => {
    for (const width of [390, 1440]) for (const id of ['01', '02', '08']) {
      await page.setViewportSize({ width, height: 844 });
      const query = id === '08' ? '계획' : '';
      await goto(id === '08' ? filtered : '/academy'); await ready(query);
      const row = page.locator(`[data-lesson-id="${id}"]`);
      await row.locator('a').scrollIntoViewIfNeeded();
      const offset = await row.evaluate(element => element.getBoundingClientRect().top);
      // Warm the supported Next link cache so the pair commits together even in dev.
      await row.locator('a').hover(); await page.waitForLoadState('networkidle');
      await page.evaluate(() => { window.__academyTransitions = []; });
      await row.locator('a').click(); await page.waitForURL(url => url.pathname === `/academy/${id}`);
      await page.waitForTimeout(300);
      if (await page.evaluate(() => typeof document.startViewTransition === 'function')) {
        const frames = await page.evaluate(() => window.__academyTransitions.flat());
        transitionSamples.push({ id, width, direction: 'detail', frames });
        const shared = frames.filter(frame => new RegExp(`::view-transition-group\\(academy-(number|title)-${id}\\)`).test(frame.pseudo));
        assert.equal(new Set(shared.map(frame => frame.pseudo)).size, 2, JSON.stringify(frames));
        assert.ok(shared.every(frame => frame.duration >= 180 && frame.duration <= 240), JSON.stringify(shared));
        assert.ok(frames.filter(frame => frame.duration > 0).every(frame => new RegExp(`academy-(number|title)-${id}`).test(frame.pseudo)), `only title/number should animate: ${JSON.stringify(frames)}`);
      }
      await page.evaluate(() => { window.__academyTransitions = []; });
      await page.locator('.back-link').click(); await ready(query);
      await page.waitForFunction(({ id, offset }) => Math.abs(document.querySelector(`[data-lesson-id="${id}"]`).getBoundingClientRect().top - offset) < 12, { id, offset });
      await page.waitForTimeout(300);
      const backFrames = await page.evaluate(() => window.__academyTransitions.flat());
      transitionSamples.push({ id, width, direction: 'list', frames: backFrames });
      if (await page.evaluate(() => typeof document.startViewTransition === 'function')) {
        const groups = backFrames.filter(frame => new RegExp(`::view-transition-group\\(academy-(number|title)-${id}\\)`).test(frame.pseudo));
        assert.equal(new Set(groups.map(frame => frame.pseudo)).size, 2, `list return: ${JSON.stringify(backFrames)}`);
      }
      assert.equal(await page.locator('.lesson-list article').count(), id === '08' ? 2 : 8);
    }
    // Stories 03–07 remain ordinary routes during this limited pilot.
    await goto('/academy'); await ready();
    await page.locator('[data-lesson-id="03"] a').scrollIntoViewIfNeeded();
    await page.evaluate(() => { window.__academyTransitions = []; });
    await page.locator('[data-lesson-id="03"] a').click(); await page.waitForURL(url => url.pathname === '/academy/03');
    await page.waitForTimeout(300);
    assert.ok((await page.evaluate(() => window.__academyTransitions.flat())).every(frame => frame.duration === 0), 'non-pilot routes stay ordinary navigation');
    assert.match(await page.locator('.lesson-page h1').innerText(), /ODS/);
    await page.locator('.back-link').click(); await ready();
  });
  await check('reduced motion disables next-step entrance and shared-element movement', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await goto('/academy/01'); await clearProgress();
    await page.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
    assert.equal(await page.locator('.lesson-next-step').evaluate(element => getComputedStyle(element).animationName), 'none');
    await goto(filtered); await ready('계획');
    await page.locator('[data-lesson-id="08"] a').scrollIntoViewIfNeeded();
    await page.locator('[data-lesson-id="08"] a').hover(); await page.waitForLoadState('networkidle');
    await page.evaluate(() => { window.__academyTransitions = []; });
    await page.locator('[data-lesson-id="08"] a').click(); await page.waitForURL(url => url.pathname === '/academy/08');
    await page.waitForTimeout(300);
    assert.ok((await page.evaluate(() => window.__academyTransitions.flat())).every(frame => frame.duration === 0));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
  await check('blocked storage still offers next-story navigation with honest local state', async () => {
    const blocked = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await blocked.addInitScript(() => {
      Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new DOMException('blocked', 'QuotaExceededError'); } });
    });
    try {
      const tab = await blocked.newPage(); await goto('/academy/01', tab);
      await tab.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await tab.locator('.lesson-next-step a').waitFor();
      assert.match(await tab.locator('.reading-progress').innerText(), /저장 공간.*현재 화면/);
      await tab.locator('.lesson-next-step a').click(); await tab.waitForURL(url => url.pathname === '/academy/02');
    } finally { await blocked.close(); }
  });
  await check('unsupported browser and JavaScript-free routes keep native navigation', async () => {
    const unsupported = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await unsupported.addInitScript(() => { Object.defineProperty(document, 'startViewTransition', { value: undefined }); });
    try {
      const tab = await unsupported.newPage(); await goto('/academy', tab); await ready('', tab);
      await tab.locator('[data-lesson-id="01"] a').click(); await tab.waitForURL(url => url.pathname === '/academy/01');
      await tab.getByRole('button', { name: '읽음으로 표시', exact: true }).click();
      await tab.locator('.lesson-next-step a').click(); await tab.waitForURL(url => url.pathname === '/academy/02');
    } finally { await unsupported.close(); }
    const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    try {
      const tab = await noJs.newPage(); await goto('/academy', tab);
      assert.equal(await tab.locator('.lesson-list article a').count(), 8);
      await tab.locator('[data-lesson-id="01"] a').click();
      assert.equal(await tab.locator('.lesson-page h1').innerText(), '오디세이의 출발점');
      await tab.locator('.lesson-pagination a').last().click();
      assert.equal(new URL(tab.url()).pathname, '/academy/02');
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
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors, transitionSamples }, null, 2)}\n`);
}
