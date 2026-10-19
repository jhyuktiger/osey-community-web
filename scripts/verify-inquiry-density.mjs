import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3003';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/inquiry-density');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
async function ready(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
}
function assertMailto(value, subject, body) {
  const uri = new URL(value);
  assert.equal(uri.protocol, 'mailto:');
  assert.equal(uri.pathname, '0sey7ya@gmail.com');
  assert.deepEqual([...uri.searchParams.keys()], ['subject', 'body']);
  assert.equal(uri.searchParams.get('subject'), subject);
  assert.equal(uri.searchParams.get('body'), body.replace(/\r\n|\r|\n/g, '\r\n'));
}
try {
  for (const locale of locales) for (const width of widths) {
    const route = `${locale === 'ko' ? '' : `/${locale}`}/support#inquiry`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      window.inquiryDensityFixture = { writes: [], clicks: [] };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText(value) { inquiryDensityFixture.writes.push(value); return Promise.resolve(); } } });
      window.addEventListener('click', event => {
        const anchor = event.target.closest?.('a[href^="mailto:"]');
        if (anchor) { if (!event.defaultPrevented) inquiryDensityFixture.clicks.push(anchor.href); event.preventDefault(); }
      });
    });
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(`${locale}@${width}: ${error.message}`));
    const requests = [];
    page.on('request', request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
    try {
      await ready(page, route);
      const disclosure = page.locator('#inquiry-subject-details'), summary = disclosure.locator('summary');
      const subject = page.locator('#inquiry-subject'), body = page.locator('#inquiry-template');
      const topic = page.locator('#inquiry-topic'), copy = page.locator('.inquiry-template .copy-feedback-button');
      const mail = page.locator('.inquiry-template a[href^="mailto:"]');
      const initialSubject = await subject.inputValue(), options = await topic.locator('option').allTextContents();
      await check(`compact subject and single primary sending guidance ${locale}@${width}`, async () => {
        assert.equal(await disclosure.count(), 1, 'subject uses an accessible native edit disclosure');
        assert.equal(await disclosure.getAttribute('open'), null, 'subject editor starts collapsed');
        assert.equal(await subject.isVisible(), false, 'auto subject does not add an initial input row');
        assert.equal(await summary.locator('[data-inquiry-subject-preview]').innerText(), initialSubject);
        assert.equal(await page.locator('#inquiry-send-guidance').count(), 1);
        assert.equal(await mail.getAttribute('aria-describedby'), 'inquiry-send-guidance');
        assert.equal(await page.locator('#inquiry ol li').count(), 3, 'all three approved email steps remain');
        await topic.focus(); await pressKey(page, 'Tab');
        assert.equal(await summary.evaluate(el => document.activeElement === el), true, 'native disclosure follows topic in keyboard order');
        await pressKey(page, 'Tab'); assert.equal(await body.evaluate(el => document.activeElement === el), true, 'collapsed subject editor adds no hidden tab stop');
        for (const theme of ['light', 'dark']) {
          await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${theme}: no horizontal overflow`);
          const box = await summary.boundingBox(); assert.ok(box.height >= 44, 'edit disclosure is a full touch target');
          await page.locator('.inquiry-template').screenshot({ path: `${output}/compact-${locale}-${width}-${theme}.png`, style: '.site-header { visibility: hidden !important; }' });
        }
      });
      await check(`subject editing collapses safely and invalid hidden subject is revealed ${locale}@${width}`, async () => {
        assert.equal(await disclosure.count(), 1, 'edit disclosure is available');
        await summary.focus(); await pressKey(page, 'Enter');
        await subject.fill('Custom density fixture 📨 & ? = # % +'); await body.fill('Question density fixture\nAnother line');
        await summary.click(); await topic.selectOption(options[1]);
        assert.equal(await subject.inputValue(), 'Custom density fixture 📨 & ? = # % +');
        assert.equal(await summary.locator('[data-inquiry-subject-preview]').innerText(), await subject.inputValue());
        await summary.click(); assert.equal(await subject.inputValue(), 'Custom density fixture 📨 & ? = # % +');
        for (const action of [copy, mail]) {
          await subject.fill('  '); await summary.click();
          const before = await page.evaluate(() => ({ writes: inquiryDensityFixture.writes.length, clicks: inquiryDensityFixture.clicks.length }));
          await action.click();
          assert.notEqual(await disclosure.getAttribute('open'), null, 'validation opens the subject disclosure');
          assert.equal(await subject.evaluate(el => document.activeElement === el), true, 'validation focuses the revealed input');
          assert.equal(await subject.getAttribute('aria-invalid'), 'true');
          assert.equal(await page.locator('#inquiry-subject-error').isVisible(), true);
          assert.deepEqual(await page.evaluate(() => ({ writes: inquiryDensityFixture.writes.length, clicks: inquiryDensityFixture.clicks.length })), before, 'invalid subject reaches neither email nor clipboard');
        }
        await subject.fill(initialSubject); await topic.selectOption(options[0]);
        await body.fill(''); await summary.click(); await copy.click();
        assert.equal(await body.evaluate(el => document.activeElement === el), true, 'empty question keeps normal focused validation');
        assert.equal(await disclosure.getAttribute('open'), null, 'body validation leaves a valid subject compact');
        await topic.selectOption(options[1]); assert.notEqual(await subject.inputValue(), initialSubject, 'restoring auto subject lets it follow the topic');
        await body.fill('Question density fixture\nAnother line');
        await copy.click(); await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success');
        assert.ok((await page.evaluate(() => inquiryDensityFixture.writes)).at(-1).includes(await subject.inputValue()));
        await mail.click(); assertMailto((await page.evaluate(() => inquiryDensityFixture.clicks)).at(-1), await subject.inputValue(), await body.inputValue());
        assert.equal(await page.locator('#inquiry-leave-dialog[open]').count(), 0, 'email handoff does not trigger the navigation guard');
        const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href }));
        assert.ok(!stored.includes('density fixture'), 'draft is absent from storage and URL');
        assert.ok(requests.every(request => !request.url.includes('density%20fixture') && !request.body?.includes('density fixture')), 'draft is absent from observed requests');
      });
    } finally { await context.close(); }
  }
  await check('no-JavaScript subject disclosure and direct email fallback remain accessible', async () => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 900 } });
    const page = await context.newPage(); page.setDefaultTimeout(5000);
    try {
      await assertDocumentResponse(await navigateDocument(page, base + '/support#inquiry', { waitUntil: 'networkidle' }), '/support');
      await page.locator('#inquiry-subject-details summary').click();
      assert.equal(await page.locator('#inquiry-subject').isVisible(), true, 'native disclosure needs no JavaScript');
      assert.equal(await page.locator('#inquiry-subject').isDisabled(), true, 'unwired subject cannot collect a draft');
      assert.equal(await page.locator('#inquiry noscript a').getAttribute('href'), 'mailto:0sey7ya@gmail.com');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    } finally { await context.close(); }
  });
  assert.deepEqual(errors, []);
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors, safety: 'isolated clipboard; OS mailto prevented after validation; no draft persistence or submission' }, null, 2));
  await browser.close();
}
