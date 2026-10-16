import assert from 'node:assert/strict';
import { launchBrowser, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const browser = await launchBrowser();
const errors = [];
const results = [];
async function check(name, run) { await run(); results.push(name); console.log(`PASS ${name}`); }
async function fixture({ width = 390, mobile = true, supported = true, secure = true, javaScriptEnabled = true, route = '/guides/wallet-check' } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile, javaScriptEnabled, reducedMotion: 'reduce' });
  context.setDefaultTimeout(8000);
  if (javaScriptEnabled) await context.addInitScript(({ supported, secure }) => {
    // The OS share sheet and clipboard permission UI are the only replaced boundaries.
    const state = window.__sharing = { shares: [], writes: [], sharePending: null, copyPending: null };
    if (!secure) Object.defineProperty(window, 'isSecureContext', { value: false });
    Object.defineProperty(navigator, 'share', { configurable: true, value: supported ? data => {
      state.shares.push({ ...data, activation: navigator.userActivation?.isActive });
      if (state.sharePending) return Promise.reject(new DOMException('Another share is open', 'InvalidStateError'));
      return new Promise((resolve, reject) => { state.sharePending = { resolve: () => { state.sharePending = null; resolve(); }, reject: name => { state.sharePending = null; reject(new DOMException(name, name)); } }; });
    } : undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: value => {
      state.writes.push(value);
      return new Promise((resolve, reject) => { state.copyPending = { resolve, reject: () => reject(new DOMException('Denied', 'NotAllowedError')) }; });
    } } });
  }, { supported, secure });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response);
  return { context, page, control: page.locator('.share-control').first() };
}
async function resolveShare(page, error) {
  await page.evaluate(error => error ? window.__sharing.sharePending.reject(error) : window.__sharing.sharePending.resolve(), error);
}
async function resolveCopy(page, reject = false) {
  await page.evaluate(reject => reject ? window.__sharing.copyPending.reject() : window.__sharing.copyPending.resolve(), reject);
}
async function text(control, expected) { await control.getByRole('status').filter({ hasText: expected }).waitFor(); }
async function jumpToSection(page, id) {
  // Exercise the intercepted public TOC link, including its real history/focus path.
  await page.locator(`.guide-contents a[href="#${id}"]`).click();
  await page.waitForURL(url => url.hash === `#${id}`);
  await page.waitForFunction(id => document.activeElement.id === id, id);
}
try {
  await check('TOC changes invalidate pending requests even after returning to the original fragment, preserving their lock', async () => {
    for (const outcome of ['copy-error', 'copy-success', 'share-success', 'share-error', 'share-cancel']) {
      const copying = outcome.startsWith('copy');
      const { context, page, control } = await fixture({ supported: !copying, route: '/guides/project-overview#section-1' });
      try {
        await control.getByRole('button', { name: copying ? '주소 복사' : '공유하기', exact: true }).click();
        await jumpToSection(page, 'section-2');
        await jumpToSection(page, 'section-1');
        assert.equal(await control.getByRole('button').first().isDisabled(), true, `${outcome}: the OS operation still owns the lock`);
        await control.getByRole('button').first().dispatchEvent('click');
        assert.equal(await page.evaluate(copying => copying ? window.__sharing.writes.length : window.__sharing.shares.length, copying), 1);
        if (copying) await resolveCopy(page, outcome === 'copy-error');
        else await resolveShare(page, outcome === 'share-error' ? 'NotAllowedError' : outcome === 'share-cancel' ? 'AbortError' : undefined);
        await page.waitForFunction(() => document.querySelector('.share-control button').disabled === false);
        assert.equal(await control.getByRole('status').innerText(), '', `${outcome}: an obsolete request stays silent even at its original URL`);
        assert.equal(await control.getByRole('textbox').count(), 0);
        assert.equal(await control.getByRole('button').count(), 1);
      } finally { await context.close(); }
    }
  });
  await check('TOC jumps clear settled clipboard/native feedback and never retain an old manual URL', async () => {
    const failures = [];
    for (const outcome of ['copy-error', 'copy-success', 'share-success', 'share-error', 'share-cancel']) {
      const copying = outcome.startsWith('copy');
      const { context, page, control } = await fixture({ supported: !copying, route: '/guides/project-overview#section-1' });
      try {
        await control.getByRole('button', { name: copying ? '주소 복사' : '공유하기', exact: true }).click();
        if (copying) {
          await resolveCopy(page, outcome === 'copy-error');
          await text(control, outcome === 'copy-error' ? '주소를 선택해 복사해 주세요.' : '이 페이지 주소를 복사했습니다.');
          if (outcome === 'copy-error') assert.equal(await control.getByRole('textbox').inputValue(), `${base}/guides/project-overview#section-1`);
        } else {
          await resolveShare(page, outcome === 'share-error' ? 'NotAllowedError' : outcome === 'share-cancel' ? 'AbortError' : undefined);
          if (outcome !== 'share-cancel') await text(control, outcome === 'share-error' ? '공유 창을 열지 못했습니다.' : '공유 창에 페이지를 전달했습니다.');
          else await page.waitForFunction(() => document.querySelector('.share-control button').disabled === false);
        }
        await jumpToSection(page, 'section-2');
        assert.equal(await control.getByRole('textbox').count(), 0, `${outcome}: TOC must remove the old manual URL`);
        assert.equal(await control.getByRole('status').innerText(), '', `${outcome}: TOC must clear settled feedback`);
        assert.equal(await control.getByRole('button').count(), 1, `${outcome}: obsolete failure fallback must disappear`);
        assert.equal(await control.getByRole('button').first().isEnabled(), true);
        await control.getByRole('button', { name: copying ? '주소 복사' : '공유하기', exact: true }).click();
        if (copying) {
          await resolveCopy(page, true);
          assert.equal(await control.getByRole('textbox').inputValue(), `${base}/guides/project-overview#section-2`, 'retry offers the new fragment');
        } else {
          assert.equal(await page.evaluate(() => window.__sharing.shares.at(-1).url), `${base}/guides/project-overview#section-2`);
          await resolveShare(page, 'AbortError');
          assert.deepEqual(await page.evaluate(() => window.__sharing.writes), []);
        }
      } catch (error) { failures.push(`${outcome}: ${error.message}`); }
      finally { await context.close(); }
    }
    assert.deepEqual(failures, []);
  });
  await check('A narrow desktop keeps address copy even with native sharing available', async () => {
    const { context, page, control } = await fixture({ width: 390, mobile: false });
    try {
      await control.getByRole('button', { name: '주소 복사', exact: true }).click();
      assert.deepEqual(await page.evaluate(() => window.__sharing.shares), []);
      assert.deepEqual(await page.evaluate(() => window.__sharing.writes), [page.url()]);
      await resolveCopy(page);
      await text(control, '이 페이지 주소를 복사했습니다.');
      await page.setViewportSize({ width: 760, height: 844 });
      assert.equal(await control.getByRole('button', { name: '복사 완료', exact: true }).count(), 1);
    } finally { await context.close(); }
  });
  await check('Mobile share uses the live title and URL directly in the click; pending locks duplicate calls', async () => {
    const { context, page, control } = await fixture();
    try {
      const button = control.getByRole('button', { name: '공유하기', exact: true });
      await button.waitFor();
      const payload = await page.evaluate(() => ({ title: document.title, url: location.href }));
      await button.click();
      const calls = await page.evaluate(() => window.__sharing.shares);
      assert.deepEqual(calls, [{ ...payload, activation: true }]);
      await control.getByRole('button', { name: '공유 중…', exact: true }).waitFor();
      assert.equal(await control.getByRole('button').first().isDisabled(), true);
      await control.getByRole('button').first().dispatchEvent('click');
      assert.equal(await page.evaluate(() => window.__sharing.shares.length), 1);
      await resolveShare(page);
      await text(control, '공유 창에 페이지를 전달했습니다.');
      assert.equal(await control.getByRole('button', { name: '공유하기', exact: true }).isEnabled(), true);
      assert.deepEqual(await page.evaluate(() => window.__sharing.writes), []);
      assert.equal((await control.innerText()).includes('전송 완료'), false);
    } finally { await context.close(); }
  });
  await check('Cancel is silent; rejection exposes explicit copy which waits for clipboard and offers manual URL on denial', async () => {
    const { context, page, control } = await fixture();
    try {
      await control.getByRole('button', { name: '공유하기', exact: true }).click();
      await resolveShare(page, 'AbortError');
      await page.waitForFunction(() => document.querySelector('.share-control [role=status]').textContent === '');
      assert.deepEqual(await page.evaluate(() => window.__sharing.writes), []);
      await control.getByRole('button', { name: '공유하기', exact: true }).click();
      await resolveShare(page, 'NotAllowedError');
      await text(control, '공유 창을 열지 못했습니다.');
      assert.deepEqual(await page.evaluate(() => window.__sharing.writes), []);
      await control.getByRole('button', { name: '주소 복사', exact: true }).click();
      await text(control, '페이지 주소를 복사하고 있어요.');
      assert.equal(await control.getByRole('button', { name: '공유하기', exact: true }).isDisabled(), true);
      assert.equal((await control.innerText()).includes('복사 완료'), false);
      await resolveCopy(page, true);
      const manual = control.getByRole('textbox', { name: '복사할 페이지 주소' });
      assert.equal(await manual.inputValue(), page.url());
      assert.equal(await manual.getAttribute('readonly'), '');
      await manual.focus();
      assert.equal(await manual.evaluate(input => input.selectionEnd - input.selectionStart), page.url().length);
      await control.getByRole('button', { name: '주소 복사', exact: true }).click();
      await resolveCopy(page);
      await text(control, '이 페이지 주소를 복사했습니다.');
    } finally { await context.close(); }
  });
  await check('Desktop, unavailable API and insecure context explicitly copy, including the 760px boundary and resize', async () => {
    for (const options of [{ width: 1440 }, { supported: false }, { secure: false }, { width: 761 }]) {
      const { context, page, control } = await fixture(options);
      try {
        await control.getByRole('button', { name: '주소 복사', exact: true }).click();
        assert.deepEqual(await page.evaluate(() => window.__sharing.shares), []);
        assert.deepEqual(await page.evaluate(() => window.__sharing.writes), [page.url()]);
        assert.equal((await control.innerText()).includes('복사 완료'), false);
        await resolveCopy(page);
        await text(control, '이 페이지 주소를 복사했습니다.');
        if (options.width === 761) {
          await page.setViewportSize({ width: 760, height: 844 });
          await control.getByRole('button', { name: '공유하기', exact: true }).waitFor();
          await page.setViewportSize({ width: 1440, height: 844 });
          await control.getByRole('button', { name: '복사 완료', exact: true }).waitFor();
        }
      } finally { await context.close(); }
    }
  });
  await check('Two share instances surface OS pending rejection and allow retry after the first sheet closes', async () => {
    const { context, page, control } = await fixture();
    try {
      const second = page.locator('.share-control').nth(1);
      await control.getByRole('button', { name: '공유하기', exact: true }).click();
      await second.getByRole('button', { name: '공유하기', exact: true }).click();
      await text(second, '공유 창을 열지 못했습니다.');
      assert.equal(await page.evaluate(() => window.__sharing.shares.length), 2);
      await resolveShare(page, 'AbortError');
      await second.getByRole('button', { name: '공유하기', exact: true }).click();
      await resolveShare(page);
      await text(second, '공유 창에 페이지를 전달했습니다.');
    } finally { await context.close(); }
  });
  await check('Navigation and URL changes suppress late share and copy feedback without sharing the next route', async () => {
    const { context, page, control } = await fixture();
    try {
      await control.getByRole('button', { name: '공유하기', exact: true }).click();
      const oldURL = page.url();
      await page.locator('.guide-bottom a').first().click();
      await page.waitForURL(url => url.pathname === '/guides');
      await resolveShare(page);
      const nextControl = page.locator('.share-control').first();
      await nextControl.getByRole('button', { name: '공유하기', exact: true }).waitFor();
      assert.equal(await nextControl.getByRole('status').innerText(), '');
      assert.equal(await page.evaluate(() => window.__sharing.shares[0].url), oldURL);
      await nextControl.getByRole('button', { name: '공유하기', exact: true }).click();
      await page.evaluate(() => history.pushState(null, '', '?changed=1'));
      await resolveShare(page, 'NotAllowedError');
      await page.waitForFunction(() => document.querySelector('.share-control button').disabled === false);
      assert.equal(await nextControl.getByRole('status').innerText(), '');
    } finally { await context.close(); }
    const desktop = await fixture({ width: 1440 });
    try {
      await desktop.control.getByRole('button', { name: '주소 복사', exact: true }).click();
      await desktop.page.locator('.guide-bottom a').first().click();
      await desktop.page.waitForURL(url => url.pathname === '/guides');
      await resolveCopy(desktop.page);
      assert.equal(await desktop.page.locator('.share-control [role=status]').innerText(), '');
      const currentControl = desktop.page.locator('.share-control');
      await currentControl.getByRole('button', { name: '주소 복사', exact: true }).click();
      await desktop.page.evaluate(() => history.pushState(null, '', '?changed=2'));
      await resolveCopy(desktop.page);
      await desktop.page.waitForFunction(() => document.querySelector('.share-control button').disabled === false);
      assert.equal(await currentControl.getByRole('status').innerText(), '', 'query-only navigation also suppresses the old clipboard result');
    } finally { await desktop.context.close(); }
  });
  await check('SSR has a truthful copy label; touch, keyboard focus and reduced motion survive both themes', async () => {
    const noJS = await fixture({ javaScriptEnabled: false });
    try { assert.equal(await noJS.control.getByRole('button', { name: '주소 복사', exact: true }).count(), 1); }
    finally { await noJS.context.close(); }
    for (const width of [320, 390, 760, 1440]) {
      const { context, page, control } = await fixture({ width });
      try {
        for (const theme of ['light', 'dark']) {
          await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
          const button = control.getByRole('button').first();
          await button.focus();
          const box = await button.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44);
          const styles = await button.evaluate(button => ({ focus: button === document.activeElement, outline: getComputedStyle(button).outlineStyle, transition: getComputedStyle(button).transitionDuration }));
          assert.equal(styles.focus, true); assert.notEqual(styles.outline, 'none');
          assert.ok(styles.transition.split(',').every(duration => parseFloat(duration) === 0));
        }
      } finally { await context.close(); }
    }
  });
  assert.deepEqual(errors, []);
  console.log(`Native share: ${results.length} scenarios passed (API boundary only; no real OS delivery claimed).`);
} finally { await browser.close(); }
