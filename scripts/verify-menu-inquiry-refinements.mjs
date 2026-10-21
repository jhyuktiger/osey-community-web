import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const live = process.env.TEST_LIVE_SMOKE === '1';
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3003').replace(/\/$/, '');
assert.ok((live ? ['127.0.0.1', 'localhost', 'osey.app'] : ['127.0.0.1', 'localhost']).includes(new URL(base).hostname));
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/menu-inquiry-refinements');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const routeFor = (locale, route = '/') => `${locale === 'ko' ? '' : '/' + locale}${route === '/' && locale !== 'ko' ? '' : route}`;
const fields = { subject: ['#inquiry-subject', 120], body: ['#inquiry-template', 4000], situation: ['#inquiry-situation', 2000] };
const approved = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json', 'utf8'));
const storage = [{ name: 'odyssey-osey-reading-progress-v1', value: '["01"]' }, { name: 'odyssey-osey-saved-guides-v1', value: '["node-basics"]' }];
const results = [], errors = [], httpFailures = [], measurements = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function contextFor(width) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, reducedMotion: 'reduce', colorScheme: process.env.TEST_COLOR_SCHEME || 'light',
    ...(live ? {} : { storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: storage }] } }) });
  // Browser-local clipboard fixture: no system clipboard reads/writes, email
  // applications, presence interception or synthetic visitor counts.
  await context.addInitScript(() => {
    window.__inquiryTestWrites = [];
    window.__inquiryTestCopyFailure = false;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => {
      if (window.__inquiryTestCopyFailure) throw new Error('Test clipboard unavailable');
      window.__inquiryTestWrites.push(value);
    } } });
  });
  return context;
}
async function newPage(context) {
  const page = await context.newPage(); page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400 && !response.url().includes('/api/presence')) httpFailures.push({ url: response.url(), status: response.status() });
  });
  return page;
}
async function go(page, locale, route = '/') {
  const target = new URL(base + routeFor(locale, route)), current = new URL(page.url());
  // Each form scenario starts with a fresh document. A goto to the same hash
  // is only a same-document navigation and intentionally has no HTTP response.
  let response;
  if (current.origin === target.origin && current.pathname === target.pathname && current.search === target.search) {
    await waitForDocumentRequests(page); response = await page.reload({ waitUntil: 'networkidle' });
  } else response = await navigateDocument(page, target.href, { waitUntil: 'networkidle' });
  await assertDocumentResponse(response);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}
async function check(name, page, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1;
    await page.screenshot({ path: path.join(output, `failure-${results.length}.png`) }).catch(() => {});
  }
}
async function noOverflow(page) { assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false); }
async function readyForm(page) { await page.waitForFunction(() => document.querySelector('#inquiry-template') && !document.querySelector('#inquiry-template').disabled); }
async function expandFields(page) {
  for (const id of ['inquiry-subject-details', 'inquiry-situation-details']) await page.locator(`#${id}`).evaluate(element => { element.open = true; });
}
async function cleanDraft(page, initialSubject) {
  if (!await page.locator('#inquiry-template').count()) return;
  if (await page.locator('#inquiry-leave-dialog[open]').count()) await page.locator('#inquiry-keep-writing').click();
  await expandFields(page);
  await page.locator('#inquiry-template').fill(''); await page.locator('#inquiry-situation').fill('');
  if (initialSubject !== undefined) await page.locator('#inquiry-subject').fill(initialSubject);
}
async function counter(page, field, length) {
  const [selector, limit] = fields[field], control = page.locator(selector), count = page.locator(`[data-inquiry-count="${field}"]`);
  assert.equal((await count.innerText()).replace(/\D/g, ''), `${length}${limit}`, `${field} count follows native UTF-16 maxlength`);
  const id = await count.getAttribute('id');
  assert.ok(id && (await control.getAttribute('aria-describedby'))?.split(/\s+/).includes(id), 'The visible limit is associated with its field');
  assert.ok(!['status', 'alert'].includes(await count.getAttribute('role')), 'Counters do not announce each keystroke');
  assert.ok([null, 'off'].includes(await count.getAttribute('aria-live')));
  const size = await count.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
  assert.ok(size >= 12 && size <= 14, 'Counter remains compact and readable');
}
async function selection(control, start, end = start) { await control.evaluate((element, range) => { element.focus(); element.setSelectionRange(...range); }, [start, end]); }
async function paste(control, text) {
  // Synthetic paste is inspected by the real React handler. If permitted,
  // emulate the browser's default text edit without touching the OS clipboard.
  return control.evaluate((element, value) => {
    element.focus(); const data = new DataTransfer(); data.setData('text/plain', value);
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data });
    const allowed = element.dispatchEvent(event);
    if (allowed) document.execCommand('insertText', false, value);
    return { prevented: !allowed, value: element.value, start: element.selectionStart, end: element.selectionEnd };
  }, text);
}
async function preserveHome(context, page) {
  const image = page.locator('.hero-feature .feature-image img');
  assert.equal(await image.count(), 1); await image.evaluate(element => element.decode());
  const src = await image.evaluate(element => element.currentSrc), asset = approved.outputs.find(item => new URL(src).pathname === item.file.replace(/^public/, ''));
  assert.ok(asset); const response = await context.request.get(src);
  assert.equal(createHash('sha256').update(await response.body()).digest('hex'), asset.sha256);
  if (!live) for (const item of storage) assert.equal(await page.evaluate(key => localStorage.getItem(key), item.name), item.value);
}

async function runPair(context, page, locale, width) {
  await page.setViewportSize({ width, height: 1000 });
  await check(`${locale} ${width}: home logo, keyboard and draft guard`, page, async () => {
    await go(page, locale); await preserveHome(context, page);
    if (width <= 760) {
      await page.locator('#menu-toggle').click(); await page.locator('#mobile-navigation').waitFor();
      await page.locator('.site-header .brand').click();
      await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
      assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
      await page.locator('#menu-toggle').click(); await page.locator('.site-header .brand').focus(); await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
      await page.locator('#menu-toggle').click(); await page.locator('#mobile-navigation a[aria-current="page"]').first().click();
      await page.waitForFunction(() => !document.querySelector('#mobile-navigation'));
    } else {
      await page.locator('.site-header .brand').focus(); await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'main-content');
    }
    if (locale === 'ko' && width === 390 || locale === 'es' && width === 320) {
      await page.locator('#home-search').fill('EP.02'); await page.locator('#home-search').press('Enter');
      await page.locator('#global-search-dialog[open]').waitFor();
      assert.ok(await page.locator('#global-search-results a[href*="/academy/05"]').count()); await page.keyboard.press('Escape');
    }
    if (locale === 'ko') await page.screenshot({ path: path.join(output, `${locale}-${width}-home.png`) });
    await go(page, locale, '/support#inquiry'); await readyForm(page);
    const initialSubject = await page.locator('#inquiry-subject').inputValue();
    try {
      await page.locator('#inquiry-template').fill('Temporary test draft; no email is sent.');
      if (width <= 760) await page.locator('#menu-toggle').click();
      await page.locator('.site-header .brand').click(); await page.locator('#inquiry-leave-dialog[open]').waitFor();
      assert.ok(new URL(page.url()).pathname.endsWith('/support'));
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Temporary test draft; no email is sent.');
      await page.locator('#inquiry-keep-writing').click();
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Temporary test draft; no email is sent.');
    } finally { await cleanDraft(page, initialSubject); }
    await noOverflow(page);
  });

  await check(`${locale} ${width}: compact limits preserve pasted and composed drafts`, page, async () => {
    await go(page, locale, '/support#inquiry'); await readyForm(page); await expandFields(page);
    const initialSubject = await page.locator('#inquiry-subject').inputValue();
    try {
      for (const [field, [selector, limit]] of Object.entries(fields)) {
        const control = page.locator(selector), feedback = page.locator(`[data-inquiry-limit-feedback="${field}"]`);
        assert.equal(await control.getAttribute('maxlength'), String(limit));
        await control.fill('한글🙂'); await counter(page, field, 4);
        await control.fill('retain'); await selection(control, 1, 4);
        const rejected = await paste(control, 'X'.repeat(limit + 1));
        assert.equal(rejected.prevented, true); assert.equal(rejected.value, 'retain');
        assert.deepEqual([rejected.start, rejected.end], [1, 4], 'Rejected paste preserves the selected range');
        assert.ok((await feedback.innerText()).trim());
        assert.deepEqual(await control.evaluate(element => [element.selectionStart, element.selectionEnd]), [1, 4], 'Selection also survives warning rendering');
        await counter(page, field, 6);
        await control.fill('A'.repeat(limit)); await counter(page, field, limit);
        assert.ok((await feedback.innerText()).trim(), 'At-limit input explains why more text cannot be entered');
        await selection(control, 10, 20); const fitting = await paste(control, 'B'.repeat(10));
        assert.equal(fitting.value, 'A'.repeat(10) + 'B'.repeat(10) + 'A'.repeat(limit - 20)); await counter(page, field, limit);
        if (width === 390) {
          await selection(control, 10, 20); const replacement = await paste(control, 'C'.repeat(11));
          assert.equal(replacement.prevented, true); assert.equal(replacement.value, fitting.value);
          await control.fill('🙂'.repeat(limit / 2)); await counter(page, field, limit);
          assert.equal((await control.inputValue()).endsWith('🙂'), true, 'Emoji are not sliced into unmatched surrogates');
          await control.fill('keep'); await selection(control, 4); await paste(control, 'X'.repeat(limit));
          await control.dispatchEvent('compositionstart', { data: '' });
          assert.equal(await control.inputValue(), 'keep'); assert.equal((await feedback.innerText()).trim(), '');
          await control.dispatchEvent('compositionend', { data: '' });
        }
        await control.fill(''); await counter(page, field, 0);
      }
      if (width === 390) {
        const body = page.locator('#inquiry-template'); await body.fill(''); await selection(body, 0);
        await paste(body, 'a\r\nb\rc');
        const multiline = await body.inputValue();
        // execCommand editing preserves CR in WebKit; this test emulates paste,
        // so check content equivalence and the actual native value's counter.
        assert.equal(multiline.replace(/\r\n?/g, '\n'), 'a\nb\nc');
        await counter(page, 'body', multiline.length);
        const subject = page.locator('#inquiry-subject'); await subject.fill(''); await selection(subject, 0);
        await paste(subject, 'a\r\nb\nc');
        const singleLine = await subject.inputValue();
        assert.doesNotMatch(singleLine, /[\r\n]/); assert.equal(singleLine.replace(/\s/g, ''), 'abc');
        await counter(page, 'subject', singleLine.length);
        await subject.fill('A'.repeat(119)); await selection(subject, 119);
        const boundary = await paste(subject, '\nB');
        assert.equal(boundary.prevented, true, 'Linebreak sizing must not allow native editing to silently clamp the final letter');
        assert.equal(boundary.value, 'A'.repeat(119));
        await subject.fill('A'.repeat(118)); await selection(subject, 118);
        const fittingLine = await paste(subject, '\r\nB');
        assert.ok(fittingLine.value.endsWith('B')); assert.ok(fittingLine.value.length <= 120);
        await counter(page, 'subject', fittingLine.value.length);
        // Synthetic composition integration, not a claim about a particular OS IME.
        await body.dispatchEvent('compositionstart', { data: '' });
        await body.evaluate(element => {
          Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(element, '한'.repeat(4001));
          element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText', isComposing: true, data: '한' }));
        });
        await body.dispatchEvent('compositionend', { data: '한' });
        assert.equal((await body.inputValue()).length, 4001, 'Composition text is preserved rather than silently sliced');
        await counter(page, 'body', 4001);
        assert.ok((await page.locator('[data-inquiry-limit-feedback="body"]').innerText()).trim());
        assert.equal(await body.getAttribute('aria-invalid'), 'true');
        const emailAction = page.locator('#inquiry a[aria-describedby="inquiry-send-guidance"]');
        assert.equal(await emailAction.getAttribute('href'), null, 'Oversized drafts cannot open a mail application');
        assert.equal(await emailAction.getAttribute('aria-disabled'), 'true');
        const writes = await page.evaluate(() => window.__inquiryTestWrites.length);
        await page.locator('#inquiry button[data-copy-status]:not([data-recipient-copy])').click();
        assert.equal(await page.evaluate(() => window.__inquiryTestWrites.length), writes, 'Oversized draft cannot enter full-message copy');
      }
      await noOverflow(page);
    } finally { await cleanDraft(page, initialSubject); }
    for (const id of ['inquiry-subject-details', 'inquiry-situation-details']) await page.locator(`#${id}`).evaluate(element => { element.open = false; });
    const row = await page.locator('[data-inquiry-count="body"]').boundingBox(); measurements.push({ locale, width, bodyCounter: row });
    if (locale === 'ko' || locale === 'es' && width === 320) { await page.locator('[data-recipient-copy]').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(output, `${locale}-${width}-inquiry.png`) }); }
  });

  await check(`${locale} ${width}: recipient-only copy has independent success and failure`, page, async () => {
    await go(page, locale, '/support#inquiry'); await readyForm(page);
    const initialSubject = await page.locator('#inquiry-subject').inputValue();
    const address = page.locator('[data-recipient-copy]'), message = page.locator('#inquiry button[data-copy-status]:not([data-recipient-copy])');
    try {
      await address.click(); await page.waitForFunction(() => document.querySelector('[data-recipient-copy]')?.dataset.copyStatus === 'success');
      assert.equal(await page.evaluate(() => window.__inquiryTestWrites.at(-1)), '0sey7ya@gmail.com');
      assert.equal(await page.locator('#inquiry-template').inputValue(), ''); assert.equal(await message.getAttribute('data-copy-status'), 'idle');
      assert.equal(await page.locator('#inquiry-template').getAttribute('aria-invalid'), null, 'Address copy does not validate an empty draft');
      await page.locator('.site-header .brand').click(); await page.waitForURL(url => url.pathname.replace(/\/$/, '') === routeFor(locale).replace(/\/$/, ''));
      assert.equal(await page.locator('#inquiry-leave-dialog[open]').count(), 0, 'Address copy alone does not create a dirty draft');
      await go(page, locale, '/support#inquiry'); await readyForm(page);
      await page.locator('#inquiry-template').fill('Test inquiry body; never sent.');
      await message.click(); await page.waitForFunction(() => document.querySelector('#inquiry button[data-copy-status]:not([data-recipient-copy])')?.dataset.copyStatus === 'success');
      assert.ok((await page.evaluate(() => window.__inquiryTestWrites.at(-1))).includes('Test inquiry body; never sent.'));
      await page.evaluate(() => { window.__inquiryTestCopyFailure = true; }); await address.click();
      await page.waitForFunction(() => document.querySelector('[data-recipient-copy]')?.dataset.copyStatus === 'error');
      assert.ok((await page.locator('[data-recipient-copy-feedback]').innerText()).trim());
      assert.equal(await message.getAttribute('data-copy-status'), 'success', 'Recipient failure does not overwrite full-message feedback');
      assert.equal(await page.locator('#inquiry-template').inputValue(), 'Test inquiry body; never sent.');
      await message.click(); await page.waitForFunction(() => document.querySelector('#inquiry button[data-copy-status]:not([data-recipient-copy])')?.dataset.copyStatus === 'error');
      await page.evaluate(() => { window.__inquiryTestCopyFailure = false; }); await address.click();
      await page.waitForFunction(() => document.querySelector('[data-recipient-copy]')?.dataset.copyStatus === 'success');
      assert.equal(await message.getAttribute('data-copy-status'), 'error', 'Recipient success does not overwrite full-message failure');
      assert.equal(await page.evaluate(() => window.__inquiryTestWrites.at(-1)), '0sey7ya@gmail.com');
      const box = await address.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44);
      await noOverflow(page);
    } finally { await cleanDraft(page, initialSubject); }
  });
  if (!live) for (const item of storage) assert.equal(await page.evaluate(key => localStorage.getItem(key), item.name), item.value, 'Interactions preserve existing reading and saved-guide state');
}

const pairs = live ? [['ko', 390], ['ko', 1440], ...locales.filter(locale => locale !== 'ko').map(locale => [locale, 320])] : locales.flatMap(locale => widths.map(width => [locale, width]));
let sharedContext, sharedPage;
try {
  if (live) { sharedContext = await contextFor(390); sharedPage = await newPage(sharedContext); }
  for (const [locale, width] of pairs) {
    const context = sharedContext || await contextFor(width), page = sharedPage || await newPage(context);
    try { await runPair(context, page, locale, width); }
    finally { if (!live) { await cleanDraft(page).catch(() => {}); await waitForDocumentRequests(page); await context.close(); } }
  }
  assert.deepEqual(errors, []); assert.deepEqual(httpFailures, []);
} finally {
  if (sharedContext) { await cleanDraft(sharedPage).catch(() => {}); await waitForDocumentRequests(sharedPage); await sharedContext.close(); }
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, live, results, errors, httpFailures, measurements }, null, 2) + '\n');
}
