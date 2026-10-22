import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/academy-next-step');
const progressKey = 'odyssey-osey-reading-progress-v1';
const ids = ['01', '02', '03', '04', '05', '06', '07', '08'];
const primaryHref = '/start#participation-checklist';
const secondaryHref = '/support#official-links';
const filtered = '/academy?q=%EA%B3%84%ED%9A%8D&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); process.exitCode = 1; console.error(`FAIL ${name}: ${error.message}`); }
}
async function fixture(options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', ...options });
  context.on('page', page => { page.setDefaultTimeout(7000); page.on('pageerror', error => errors.push(error.message)); });
  return { context, page: await context.newPage() };
}
async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, new URL(route, base).href, { waitUntil: 'networkidle' }), route);
}
async function visibleTarget(page, id, focused = true) {
  await page.locator(`#${id}`).waitFor({ state: 'visible' });
  if (focused) await page.waitForFunction(id => document.activeElement?.id === id, id);
  const targetFitsViewport = id => {
    const target = document.getElementById(id).getBoundingClientRect();
    const header = document.querySelector('.site-header').getBoundingClientRect();
    return target.top >= header.bottom && target.bottom <= innerHeight;
  };
  if (focused) await page.waitForFunction(targetFitsViewport, id);
  else {
    // Disabled page JavaScript stops Chrome's RAF poller after its first sample.
    // Keep the same geometry assertion and deadline, polling from Node instead.
    const deadline = Date.now() + 7000;
    let visible = await page.evaluate(targetFitsViewport, id);
    while (!visible && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, Math.min(50, deadline - Date.now())));
      visible = await page.evaluate(targetFitsViewport, id);
    }
    assert.equal(visible, true, `${id}: native hash target must be below the sticky header and inside the viewport within 7000ms`);
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'No horizontal document overflow');
}
async function targetSize(link) {
  const box = await link.boundingBox();
  assert.ok(box && box.height >= 44 && box.width >= 44, 'Link has a 44px touch target');
}
async function activate(page, link, keyboard = false) {
  await link.scrollIntoViewIfNeeded();
  if (keyboard) {
    await link.focus();
    await pressKey(page, 'Shift+Tab');
    await pressKey(page, 'Tab');
    assert.equal(await link.evaluate(element => document.activeElement === element), true, 'Link is reachable in the keyboard tab order');
    assert.ok(await link.evaluate(element => parseFloat(getComputedStyle(element).outlineWidth) >= 2), 'Keyboard link focus is visibly outlined');
    await pressKey(page, 'Enter');
  }
  else await link.click();
}
try {
  await check('last lesson named checklist link missing on baseline', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page, '/academy/08');
      assert.equal(await page.getByRole('link', { name: '다음으로 확인할 것 참여 전 확인 목록', exact: true }).count(), 1, 'Last lesson must expose a named participation checklist deep link');
      assert.equal(await page.locator(`.lesson-pagination a[href="${primaryHref}"]`).count(), 1);
    } finally { await context.close(); }
  });
  for (const width of [320, 390, 1440]) for (const theme of ['light', 'dark']) for (const reducedMotion of ['reduce', 'no-preference']) {
    await check(`actual final links arrive focused and visible ${width} ${theme} ${reducedMotion}`, async () => {
      // A fresh document/context per width avoids WebKit reload scroll restoration.
      const { context, page } = await fixture({ viewport: { width, height: 900 }, reducedMotion });
      await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
      try {
        await goto(page, '/academy/08');
        assert.equal(await page.evaluate(() => document.documentElement.dataset.theme || 'light'), theme);
        assert.equal(await page.locator('.lesson-pagination > a').count(), 2);
        const primary = page.locator(`.lesson-pagination a[href="${primaryHref}"]`);
        const secondary = page.getByRole('link', { name: '공식 자료·링크 확인', exact: true });
        assert.equal(await secondary.getAttribute('href'), secondaryHref);
        await targetSize(primary); await targetSize(secondary);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Final story has no horizontal document overflow');
        assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), null, 'Arrival must not mark a story read');
        await primary.scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(output, `final-${width}-${theme}-${reducedMotion}.png`) });
        await activate(page, primary, width !== 390);
        await page.waitForURL(url => url.pathname === '/start' && url.hash === '#participation-checklist');
        await visibleTarget(page, 'participation-checklist');
        assert.equal(await page.locator('#participation-checklist').textContent(), '참여 전 확인 목록');
        assert.equal(await page.locator('#participation-checklist').getAttribute('tabindex'), '-1');
        await page.screenshot({ path: path.join(output, `checklist-${width}-${theme}-${reducedMotion}.png`) });
        assert.equal(await page.evaluate(() => localStorage.getItem('odyssey-osey-reading-progress-v1')), null);
        // Independent route arrival, not a same-URL reload after a viewport change.
        await goto(page, '/academy/08');
        await activate(page, page.getByRole('link', { name: '공식 자료·링크 확인', exact: true }), width === 390);
        await page.waitForURL(url => url.pathname === '/support' && url.hash === '#official-links');
        await visibleTarget(page, 'official-links');
      } finally { await context.close(); }
    });
  }
  await check('first seven next links and last previous retain Academy return query', async () => {
    const { context, page } = await fixture();
    try {
      for (let index = 0; index < 7; index++) {
        await goto(page, `/academy/${ids[index]}?from=${encodeURIComponent(filtered)}`);
        const next = page.locator('.lesson-pagination > a').last();
        await page.waitForFunction(href => document.querySelector('.lesson-pagination > a:last-child')?.getAttribute('href') === href, `/academy/${ids[index + 1]}?from=${encodeURIComponent(filtered)}#lesson-summary`);
        assert.ok((await next.textContent()).includes(`다음 학습 가이드 · ${ids[index + 1]}`));
        assert.equal(await page.getByRole('link', { name: '공식 자료·링크 확인', exact: true }).count(), 0);
      }
      await goto(page, `/academy/08?from=${encodeURIComponent(filtered)}`);
      await page.waitForFunction(href => document.querySelector('.lesson-pagination > a')?.getAttribute('href') === href, `/academy/07?from=${encodeURIComponent(filtered)}#lesson-summary`);
      await page.locator('.lesson-pagination > a').first().click();
      await page.waitForURL(url => url.pathname === '/academy/07' && url.hash === '#lesson-summary');
      assert.equal(new URL(page.url()).searchParams.get('from'), filtered);
      await page.locator('.back-link').click();
      await page.waitForFunction(() => document.querySelector('#academy-search')?.value === '계획');
      assert.equal(await page.locator('.lesson-list article').count(), 2);
    } finally { await context.close(); }
  });
  await check('last story preserves zero read, undo, all read and resume without automatic completion', async () => {
    const { context, page } = await fixture();
    try {
      await goto(page, '/academy/08');
      const mark = page.getByRole('button', { name: '읽음으로 표시', exact: true });
      assert.equal(await mark.getAttribute('aria-pressed'), 'false');
      assert.equal(await page.getByText('8편의 학습 요약을 모두 읽음으로 표시했어요.', { exact: true }).count(), 0);
      await page.locator('.back-link').click();
      await page.locator('.academy-reading-count').getByText('0/8편', { exact: true }).waitFor();
      assert.equal(await page.locator('.academy-resume a').first().getAttribute('href'), '/academy/08#lesson-summary');
      await page.locator('.academy-resume a').first().click();
      await mark.click();
      await page.getByText('마지막 이야기를 읽음으로 표시했어요. 현재 1/8편 읽음.', { exact: true }).waitFor();
      await page.getByRole('button', { name: '읽음 표시 취소', exact: true }).click();
      assert.equal(await mark.getAttribute('aria-pressed'), 'false');
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), progressKey), []);
      await page.evaluate(({ key, ids }) => { localStorage.setItem(key, JSON.stringify(ids)); window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage })); }, { key: progressKey, ids });
      await page.getByText('8편의 학습 요약을 모두 읽음으로 표시했어요.', { exact: true }).waitFor();
      await activate(page, page.locator(`.lesson-pagination a[href="${primaryHref}"]`));
      await visibleTarget(page, 'participation-checklist');
      assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), progressKey), ids);
      await goto(page, '/academy');
      await page.locator('.academy-reading-count').getByText('8/8편', { exact: true }).waitFor();
      await page.locator('.academy-resume').getByText('8편 읽음', { exact: true }).waitFor();
    } finally { await context.close(); }
  });
  await check('native links work without JavaScript and plain Start does not force checklist focus', async () => {
    for (const width of [320, 390, 1440]) {
      const { context, page } = await fixture({ javaScriptEnabled: false, viewport: { width, height: 900 } });
      try {
        await goto(page, '/academy/08');
        await page.locator(`.lesson-pagination a[href="${primaryHref}"]`).click();
        await visibleTarget(page, 'participation-checklist', false);
        await goto(page, '/academy/08');
        await page.getByRole('link', { name: '공식 자료·링크 확인', exact: true }).click();
        await visibleTarget(page, 'official-links', false);
      } finally { await context.close(); }
    }
    const { context, page } = await fixture();
    try {
      await goto(page, '/start');
      assert.equal(await page.evaluate(() => document.activeElement?.id === 'participation-checklist'), false);
      assert.ok(await page.evaluate(() => scrollY < 100));
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, [], 'No browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), `${JSON.stringify({ results, errors }, null, 2)}\n`);
}
