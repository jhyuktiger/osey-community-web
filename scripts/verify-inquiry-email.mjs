import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || process.env.TEST_REPORT_DIR || 'test-results/inquiry-email/focused');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const results = [], errors = [];
let storageBefore, initialBody, initialTopic;
const recipient = '0sey7ya@gmail.com';
const subjectText = '문의 비공개fixture 📨 & ? = # % +';
const situationText = '추가 상황 비공개fixture 📨 & ? = # % +\n%0D%0ABcc:other@example.com\n마지막 상황';
const bodyText = '본문 비공개fixture 📨 & ? = # % +\n\n%0D%0ABcc:other@example.com\n마지막 줄';
async function check(name, run) { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
async function goto(page) { await assertDocumentResponse(await navigateDocument(page, `${base}/support#inquiry`, { waitUntil: 'networkidle' }), '/support'); }
function assertMailto(value, subject, body) {
  const uri = new URL(value);
  assert.equal(uri.protocol, 'mailto:'); assert.equal(uri.pathname, recipient);
  assert.deepEqual([...uri.searchParams.keys()], ['subject', 'body']);
  assert.equal(uri.searchParams.get('subject'), subject);
  assert.equal(uri.searchParams.get('body'), body.replace(/\r\n|\r|\n/g, '\r\n'));
}
const context = await browser.newContext({ viewport: { width: 1440, height: 1080 } });
await context.addInitScript(() => {
  window.inquiryFixture = { writes: [], clicks: [], mode: 'success' };
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText(value) {
    inquiryFixture.writes.push(value);
    if (inquiryFixture.mode === 'error') return Promise.reject(new Error('denied'));
    if (inquiryFixture.mode === 'pending') return new Promise(resolve => { inquiryFixture.resolve = resolve; });
    return Promise.resolve();
  } } });
  // Capture only the external navigation's default. React validation still runs.
  window.addEventListener('click', event => {
    const anchor = event.target.closest?.('a[href^="mailto:"]');
    if (anchor) { if (!event.defaultPrevented) inquiryFixture.clicks.push(anchor.href); event.preventDefault(); }
  });
});
const page = await context.newPage();
page.setDefaultTimeout(5000);
// These fixtures intentionally reload between drafts; the dedicated guard suite tests cancel.
page.on('dialog', async dialog => { assert.equal(dialog.type(), 'beforeunload', 'Only intentional draft-reset reloads may prompt'); await dialog.accept(); });
page.on('pageerror', error => errors.push(error.message));
const requests = [];
page.on('request', request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
// Cloudflare injects performance beacons on the public host. They must never carry draft text.
const isPerformanceBeacon = request => {
  const url = new URL(request.url);
  return request.method === 'POST' && url.origin === new URL(base).origin && url.pathname === '/cdn-cgi/rum';
};
function assertDraftPrivacy() {
  assert.deepEqual(requests.filter(request => !['GET', 'HEAD'].includes(request.method) && !isPerformanceBeacon(request)), [], 'no application submission');
  assert.ok(requests.every(request => !request.url.includes('fixture') && !request.body?.includes('fixture')), 'no draft sentinel in any observed request, including performance beacons');
}
try {
  await check('Optional situation remains in email/copy after collapsing and topic/FAQ changes; blank detail stays omitted', async () => {
    await goto(page);
    await page.locator('#inquiry-subject').waitFor({ state: 'visible' });
    const details = page.locator('#inquiry-situation-details');
    assert.equal(await details.count(), 1, 'optional detailed situation is available without a long default form');
    assert.equal(await details.getAttribute('open'), null, 'optional situation starts closed');
    await page.locator('#inquiry-subject').fill(subjectText);
    await page.locator('#inquiry-template').fill(bodyText);
    const link = page.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true });
    assertMailto(await link.getAttribute('href'), subjectText, bodyText);
    await details.locator('summary').click();
    await page.locator('#inquiry-situation').fill(situationText);
    await details.locator('summary').click();
    await page.locator('#inquiry-topic').selectOption('노드');
    await page.locator('#faq-search').fill('출금');
    await page.getByRole('button', { name: '전체', exact: true }).click();
    assert.equal(await page.locator('#inquiry-template').inputValue(), bodyText);
    assert.equal(await page.locator('#inquiry-situation').inputValue(), situationText);
    assert.equal(await details.getAttribute('open'), null);
    const combinedBody = `${bodyText}\n\n상세 상황:\n${situationText}`;
    for (const entry of await page.locator('#inquiry a[href^="mailto:"]').all()) {
      await entry.click();
      assertMailto((await page.evaluate(() => inquiryFixture.clicks)).at(-1), subjectText, combinedBody);
    }
    const copy = page.locator('.inquiry-template .copy-feedback-button');
    await copy.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
    assert.equal((await page.evaluate(() => inquiryFixture.writes)).at(-1), `제목: ${subjectText}\n\n${combinedBody}`);
    await details.locator('summary').click();
    await page.locator('#inquiry-situation').fill('  \n  ');
    assertMailto(await link.getAttribute('href'), subjectText, bodyText);
    await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), '/support reset');
    assert.equal(await page.locator('#inquiry-situation').inputValue(), '', 'optional situation is not persisted');
    assertDraftPrivacy();
  });
  await check('Editable subject/body preserve custom drafts across topic and FAQ changes', async () => {
    assert.equal(await page.locator('#inquiry-subject').count(), 1, 'editable subject exists');
    await page.locator('#inquiry-subject').waitFor({ state: 'visible' });
    storageBefore = await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href }));
    initialBody = await page.locator('#inquiry-template').inputValue();
    assert.equal(initialBody, '', 'writing cues are a placeholder, never a populated draft');
    assert.ok((await page.locator('#inquiry-template').getAttribute('placeholder'))?.trim(), 'the empty question provides a writing example');
    initialTopic = await page.locator('#inquiry-topic').inputValue();
    assert.equal(initialTopic, '프로젝트', 'simple project questions are not preselected as account/subscription incidents');
    assert.equal(await page.locator('#inquiry-subject').inputValue(), `[OSEY 문의] ${initialTopic}`);
    assert.equal(await page.locator('#inquiry-template').getAttribute('readonly'), null);
    assert.equal(await page.locator('#inquiry-subject').getAttribute('maxlength'), '120');
    assert.equal(await page.locator('#inquiry-template').getAttribute('maxlength'), '4000');
    await page.locator('#inquiry-topic').selectOption('노드');
    assert.equal(await page.locator('#inquiry-subject').inputValue(), '[OSEY 문의] 노드');
    assert.equal(await page.locator('#inquiry-template').inputValue(), '', 'topic selection never inserts text into the question');
    await page.locator('#inquiry-subject').fill(subjectText);
    await page.locator('#inquiry-topic').selectOption(initialTopic);
    assert.equal(await page.locator('#inquiry-subject').inputValue(), subjectText);
    assert.equal(await page.locator('#inquiry-template').inputValue(), initialBody);
    await page.locator('#inquiry-template').fill(bodyText);
    await page.locator('#inquiry-topic').selectOption('노드');
    await page.locator('#faq-search').fill('출금');
    await page.getByRole('button', { name: '전체', exact: true }).click();
    assert.equal(await page.locator('#inquiry-subject').inputValue(), subjectText);
    assert.equal(await page.locator('#inquiry-template').inputValue(), bodyText);
    assert.equal(await page.locator('button[type=submit]').count(), 0);
  });
  await check('Every email entry uses the current UTF-8 draft and copy includes subject/body without draft submission/storage', async () => {
    assert.ok(!JSON.stringify(await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href }))).includes('fixture'), 'draft sentinel never appears in storage or page URL');
    for (const link of await page.locator('#inquiry a[href^="mailto:"]').all()) {
      await link.click(); assertMailto((await page.evaluate(() => inquiryFixture.clicks)).at(-1), subjectText, bodyText);
    }
    assert.ok((await page.evaluate(() => inquiryFixture.clicks)).length >= 1);
    const copy = page.locator('.inquiry-template .copy-feedback-button'); await copy.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
    assert.equal((await page.evaluate(() => inquiryFixture.writes)).at(-1), `제목: ${subjectText}\n\n${bodyText}`);
    assert.deepEqual(await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href })), storageBefore);
    assertDraftPrivacy();
  });
  await check('Blank drafts block mailto and copy with associated errors and focus; preparation is voluntary', async () => {
    const open = page.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true });
    const before = (await page.evaluate(() => inquiryFixture.clicks)).length;
    const copiesBefore = (await page.evaluate(() => inquiryFixture.writes)).length;
    for (const action of [open, page.locator('.inquiry-template .copy-feedback-button')]) {
      await page.locator('#inquiry-subject').fill('   '); await action.click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'inquiry-subject');
      assert.equal(await page.locator('#inquiry-subject').getAttribute('aria-invalid'), 'true');
      assert.ok(await page.locator(`#${await page.locator('#inquiry-subject').getAttribute('aria-describedby')}`).isVisible());
      await page.locator('#inquiry-subject').fill(subjectText); await page.locator('#inquiry-template').fill(' \n '); await action.click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'inquiry-template');
      assert.equal(await page.locator('#inquiry-template').getAttribute('aria-invalid'), 'true');
    }
    assert.equal((await page.evaluate(() => inquiryFixture.clicks)).length, before);
    assert.equal((await page.evaluate(() => inquiryFixture.writes)).length, copiesBefore);
    await page.locator('#inquiry-template').fill(bodyText); await open.click();
    assertMailto((await page.evaluate(() => inquiryFixture.clicks)).at(-1), subjectText, bodyText);
    assert.equal(await page.locator('.inquiry-checklist input:checked').count(), 0);
  });
  await check('Pending copy stays locked and ignores completions after any draft or topic edit', async () => {
    const button = page.locator('.inquiry-template .copy-feedback-button');
    await page.locator('#inquiry-situation-details summary').click();
    for (const field of ['#inquiry-subject', '#inquiry-template', '#inquiry-topic', '#inquiry-situation']) {
      await page.evaluate(() => { inquiryFixture.mode = 'pending'; }); await button.click();
      assert.equal(await button.isDisabled(), true);
      if (field === '#inquiry-topic') await page.locator(field).selectOption((await page.locator(field).inputValue()) === '노드' ? '프로젝트' : '노드'); else await page.locator(field).fill(`${field} 변경`);
      assert.equal(await button.isDisabled(), true);
      await page.evaluate(() => inquiryFixture.resolve());
      await page.waitForFunction(() => !document.querySelector('.inquiry-template .copy-feedback-button').disabled);
      assert.equal(await button.getAttribute('data-copy-status'), 'idle');
    }
    await page.evaluate(() => { inquiryFixture.mode = 'error'; }); await button.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'error');
    assert.equal(await page.locator('#inquiry-template').isEditable(), true);
    await page.evaluate(() => { inquiryFixture.mode = 'success'; }); await button.click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
  });
  await check('Desktop/mobile light/dark fields and actions fit, remain readable, and show focus', async () => {
    for (const theme of ['light', 'dark']) {
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 1080 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${theme}@${width}`);
        for (const selector of ['#inquiry-topic', '#inquiry-subject', '#inquiry-template', '#inquiry-situation', '.inquiry-template .copy-feedback-button', '.inquiry-template a.button']) {
          const bounds = await page.locator(selector).boundingBox();
          assert.ok(bounds.height >= 44, `${selector}: ${bounds.height}px at ${width}px/${theme}`);
          if (width <= 390 && selector.startsWith('#')) assert.ok(Number.parseFloat(await page.locator(selector).evaluate(el => getComputedStyle(el).fontSize)) >= 16, selector);
        }
        await page.locator('#inquiry-template').focus();
        assert.notEqual(await page.locator('#inquiry-template').evaluate(el => getComputedStyle(el).outlineStyle), 'none');
        await page.locator('#inquiry-template').screenshot({ path: `${output}/body-${theme}-${width}.png` });
        await page.locator('#inquiry').screenshot({ path: `${output}/composer-${theme}-${width}.png`, style: '.site-header, .skip-link { visibility: hidden !important; }' });
      }
    }
  });
  await check('Expanded optional situation remains usable at 320px with enlarged text and keyboard disclosure', async () => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const disclosure = page.locator('#inquiry-situation-details summary');
    await disclosure.focus();
    await pressKey(page, 'Tab');
    await pressKey(page, 'Shift+Tab');
    assert.equal(await disclosure.evaluate(el => document.activeElement === el), true);
    assert.notEqual(await disclosure.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#inquiry-situation-details').getAttribute('open'), null);
    await page.keyboard.press('Enter');
    assert.notEqual(await page.locator('#inquiry-situation-details').getAttribute('open'), null);
    for (const selector of ['#inquiry-subject', '#inquiry-template', '#inquiry-situation', '.inquiry-template .copy-feedback-button', '.inquiry-template a.button']) {
      const bounds = await page.locator(selector).boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 321, `${selector} stays inside a narrow enlarged-text viewport`);
      assert.ok(bounds.height >= 44, selector);
    }
    await page.locator('#inquiry').screenshot({ path: `${output}/composer-enlarged-320.png`, style: '.site-header, .skip-link { visibility: hidden !important; }' });
    await page.evaluate(() => { document.documentElement.style.removeProperty('font-size'); });
  });
  await check('Long body remains complete in the link and clipboard; reload does not persist the draft', async () => {
    await page.locator('#inquiry-situation').fill('');
    const longBody = '한글 📨&'.repeat(500);
    await page.locator('#inquiry-subject').fill(subjectText); await page.locator('#inquiry-template').fill(longBody);
    await page.getByRole('link', { name: '작성한 내용으로 이메일 열기', exact: true }).click();
    assertMailto((await page.evaluate(() => inquiryFixture.clicks)).at(-1), subjectText, longBody);
    await page.locator('.inquiry-template .copy-feedback-button').click();
    await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
    assert.equal((await page.evaluate(() => inquiryFixture.writes)).at(-1), `제목: ${subjectText}\n\n${longBody}`);
    await assertDocumentResponse(await page.reload({ waitUntil: 'networkidle' }), '/support reload');
    assert.equal(await page.locator('#inquiry-subject').inputValue(), `[OSEY 문의] ${initialTopic}`);
    assert.equal(await page.locator('#inquiry-template').inputValue(), initialBody);
  });
  await check('Unhydrated/no-JS fields cannot collect an unwired draft and direct email guidance stays honest', async () => {
    const plainContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const plain = await plainContext.newPage(); await goto(plain);
    assert.equal(await plain.locator('#inquiry-subject').isDisabled(), true);
    assert.equal(await plain.locator('#inquiry-template').isDisabled(), true);
    await plain.locator('#inquiry-situation-details summary').click();
    assert.equal(await plain.locator('#inquiry-situation').isDisabled(), true);
    assert.equal(await plain.locator('#inquiry noscript a').getAttribute('href'), `mailto:${recipient}`);
    assert.ok((await plain.locator('#inquiry noscript').innerText()).includes('자동으로 채워지지'));
    await plainContext.close();
  });
  assertDraftPrivacy();
  assert.deepEqual(errors, []);
} catch (error) {
  console.error(error); results.push({ name: 'failure', status: 'FAIL', message: error.message }); process.exitCode = 1;
} finally {
  await fs.writeFile(`${output}/verification-results.json`, JSON.stringify({ base, results, errors, performanceBeaconCount: requests.filter(isPerformanceBeacon).length, safety: 'isolated clipboard; mailto external default prevented after React handlers; no OS email app; observed requests checked for draft text, only existing same-origin Cloudflare performance POSTs allowed' }, null, 2));
  await browser.close();
}
