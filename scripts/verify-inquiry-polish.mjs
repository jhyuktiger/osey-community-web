import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = process.env.TEST_REPORT_DIR || 'test-results/reading-surface-polish/inquiry';
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser(), results = [], errors = [];
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function visit(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await page.locator('#inquiry-topic:not(:disabled)').waitFor({ state: 'visible' });
}
async function focusedHeading(page, keyboard = true) {
  await page.waitForFunction(() => document.activeElement?.id === 'inquiry-title', null, { timeout: 5000 });
  const geometry = await page.locator('#inquiry-title').evaluate(el => {
    const r = el.getBoundingClientRect(), h = document.querySelector('.site-header').getBoundingClientRect(), style = getComputedStyle(el);
    return { top: r.top, bottom: r.bottom, width: r.width, header: h.bottom, outline: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth) };
  });
  assert.ok(geometry.top >= geometry.header - 2 && geometry.bottom < 844, 'focused title clears the sticky header');
  if (keyboard) {
    assert.notEqual(geometry.outline, 'none', 'title retains a visible keyboard focus indicator');
    assert.ok(geometry.outlineWidth >= 2, 'title focus is not reduced to an imperceptible line');
  }
  assert.equal(await page.locator('#inquiry').evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'long section is not outlined');
}
async function frames(page) { await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))))); }

try {
  for (const theme of ['light', 'dark']) for (const width of [320, 390, 1440]) {
    await check(`arrival: ${width}px ${theme}, title focus and one populated email action`, async () => {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
      await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), theme);
      const page = await context.newPage(); page.setDefaultTimeout(5000); page.on('pageerror', e => errors.push(e.message));
      try {
        await visit(page, '/support#inquiry'); await focusedHeading(page);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        const card = page.locator('.inquiry-template');
        const recipient = card.locator('[data-inquiry-recipient]');
        assert.equal(await recipient.innerText(), '0sey7ya@gmail.com');
        assert.equal(await recipient.evaluate(el => el.closest('a') === null && getComputedStyle(el).userSelect === 'text'), true, 'recipient is selectable text');
        assert.equal(await card.locator('a[href^="mailto:"]').count(), 1, 'one hydrated mailto action');
        assert.equal(await card.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true }).count(), 1);
        await pressKey(page, 'Tab'); assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-topic', 'Tab proceeds into the form without a recipient detour');
        await page.getByRole('navigation', { name: '도움말 바로가기', exact: true }).getByRole('link', { name: '이메일 문의', exact: true }).focus();
        await pressKey(page, 'Enter'); await focusedHeading(page);
        await page.screenshot({ path: `${output}/arrival-${theme}-${width}.png` });
        await card.screenshot({ path: `${output}/actions-${theme}-${width}.png`, style: '.site-header { visibility: hidden !important; }' });
        await waitForDocumentRequests(page);
      } finally { await context.close(); }
    });
  }
  await check('same-document links preserve drafts; FAQ context cancel preserves and explicit discard clears them', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(5000); page.on('pageerror', e => errors.push(e.message));
    try {
      await visit(page, '/support');
      await page.locator('#faq-search').fill('노드');
      await page.locator('.faq-item summary').first().click();
      const openFaq = await page.locator('.faq-item[open]').first().getAttribute('id');
      const nav = page.getByRole('navigation', { name: '도움말 바로가기', exact: true });
      await nav.getByRole('link', { name: '이메일 문의', exact: true }).click(); await focusedHeading(page, false);
      await revealInquirySubject(page);
      await page.locator('#inquiry-subject').fill('작성 중인 제목 fixture');
      await page.locator('#inquiry-template').fill('작성 중인 본문 fixture');
      await nav.getByRole('link', { name: '공식 자료·링크 확인', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.id === 'resources-title');
      await page.goBack(); await focusedHeading(page, false);
      assert.equal(await page.locator('#faq-search').inputValue(), '노드');
      assert.equal(await page.locator(`#${openFaq}`).getAttribute('open'), '');
      assert.equal(await page.locator('#inquiry-subject').inputValue(), '작성 중인 제목 fixture');
      assert.equal(await page.locator('#inquiry-template').inputValue(), '작성 중인 본문 fixture');
      await page.locator('#faq-search').fill('');
      const inquiryFaq = page.locator('#faq-20');
      await inquiryFaq.locator('summary').click();
      const inquiryLink = inquiryFaq.getByRole('link', { name: '이메일 문의 안내 보기', exact: true });
      assert.equal(await inquiryLink.getAttribute('href'), '/support?inquiry=faq-20#inquiry', 'FAQ handoff carries only the known source identity');
      await inquiryLink.focus();
      const historyPosition = () => page.evaluate(() => ({
        url: location.href,
        length: history.length,
        entry: window.navigation?.currentEntry ? { index: window.navigation.currentEntry.index, key: window.navigation.currentEntry.key } : null,
      }));
      const before = await historyPosition();
      const modal = page.locator('#inquiry-leave-dialog');
      await pressKey(page, 'Enter');
      await modal.waitFor({ state: 'visible' });
      assert.deepEqual(await historyPosition(), before, 'pending context does not alter navigation');
      await page.locator('#inquiry-keep-writing').click();
      assert.equal(await modal.isVisible(), false);
      assert.equal(await inquiryLink.evaluate(element => document.activeElement === element), true, 'cancel returns focus to the originating FAQ link');
      assert.equal(await page.locator('#inquiry-subject').inputValue(), '작성 중인 제목 fixture');
      assert.equal(await page.locator('#inquiry-template').inputValue(), '작성 중인 본문 fixture', 'cancel preserves the authored draft');
      assert.deepEqual(await historyPosition(), before);
      await pressKey(page, 'Enter');
      await modal.waitFor({ state: 'visible' });
      await page.locator('#inquiry-leave-page').click();
      await page.waitForURL(url => url.pathname === '/support' && url.search === '?inquiry=faq-20' && url.hash === '#inquiry');
      await focusedHeading(page, false);
      await page.waitForFunction(() => document.querySelector('#inquiry-template')?.value === '');
      assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'), null, 'explicit discard closes the subject editor');
      assert.equal(await page.locator('#inquiry-subject').inputValue(), `[OSEY 문의] ${await page.locator('#inquiry-topic').inputValue()}`, 'discard restores the source-mapped automatic subject');
      const confirmed = await historyPosition();
      if (before.entry) {
        assert.ok(confirmed.entry, 'Navigation API remains available after confirmation');
        assert.equal(confirmed.entry.index, before.entry.index + 1, 'confirmed context advances exactly one entry, truncating the existing forward branch');
        assert.notEqual(confirmed.entry.key, before.entry.key, 'confirmation creates its destination entry');
      }
      // The prior Back left a forward entry; pushing the context replaces that
      // branch rather than increasing history.length. Prove adjacency with real
      // traversal as well, including WebKit where Navigation API is unavailable.
      await waitForDocumentRequests(page);
      await page.goBack({ waitUntil: 'networkidle' });
      await page.waitForURL(before.url);
      const returned = await historyPosition();
      assert.equal(returned.length, confirmed.length, 'one Back adds no history entries');
      if (before.entry) assert.deepEqual(returned.entry, before.entry, 'one Back returns to the exact source entry');
      await waitForDocumentRequests(page);
      await page.goForward({ waitUntil: 'networkidle' });
      await page.waitForURL(confirmed.url);
      const forwarded = await historyPosition();
      assert.equal(forwarded.length, confirmed.length, 'one Forward adds no history entries');
      if (confirmed.entry) assert.deepEqual(forwarded.entry, confirmed.entry, 'one Forward returns to the exact confirmed destination');
      await waitForDocumentRequests(page);
    } finally { await context.close(); }
  });
  await check('queued hash focus yields to a user moving onto an input and ignores stale destinations', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(5000); page.on('pageerror', e => errors.push(e.message));
    try {
      await visit(page, '/support#faq');
      await revealInquirySubject(page);
      await page.evaluate(() => {
        document.querySelector('nav[aria-label="도움말 바로가기"] a[href="#inquiry"]').click();
        document.getElementById('inquiry-subject').focus();
      });
      await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.insertText('빠른 입력 fixture');
      await frames(page);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-subject', 'delayed frames do not steal input focus');
      assert.equal(await page.locator('#inquiry-subject').inputValue(), '빠른 입력 fixture');
      await page.evaluate(() => {
        document.querySelector('nav[aria-label="도움말 바로가기"] a[href="#inquiry"]').focus();
        document.querySelector('nav[aria-label="도움말 바로가기"] a[href="#inquiry"]').click();
        location.hash = '#official-links';
      });
      await page.waitForFunction(() => document.activeElement?.id === 'official-links');
      await frames(page); assert.equal(await page.evaluate(() => document.activeElement?.id), 'official-links');
      await waitForDocumentRequests(page);
    } finally { await context.close(); }
  });
  await check('without JavaScript native inquiry hash, local title indicator and explicit email fallback remain', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    try {
      await assertDocumentResponse(await navigateDocument(page, base + '/support', { waitUntil: 'networkidle' }), '/support');
      const link = page.getByRole('navigation', { name: '도움말 바로가기', exact: true }).getByRole('link', { name: '이메일 문의', exact: true });
      await link.focus(); await pressKey(page, 'Enter'); await page.waitForURL(url => url.hash === '#inquiry');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry', 'native section anchor is retained');
      assert.equal(await page.locator('#inquiry').evaluate(el => getComputedStyle(el).outlineStyle), 'none');
      assert.notEqual(await page.locator('#inquiry-title').evaluate(el => getComputedStyle(el).outlineStyle), 'none', 'native section focus is displayed on its title');
      assert.equal(await page.locator('#inquiry-subject').isDisabled(), true);
      assert.equal(await page.locator('#inquiry noscript a').getAttribute('href'), 'mailto:0sey7ya@gmail.com');
      assert.match(await page.locator('#inquiry noscript').innerText(), /직접/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      await page.screenshot({ path: `${output}/native-nojs-320.png` });
      await waitForDocumentRequests(page);
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors }, null, 2));
  await browser.close();
}
