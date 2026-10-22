import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3003';
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname), 'Clipboard and email handoff fixtures must run on a local origin');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/filter-inquiry-flow/inquiry');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const example = '궁금한 내용을 자유롭게 적어주세요. 예: 노드 참여 전에 어떤 조건을 확인해야 하나요?';
const recipient = '0sey7ya@gmail.com';
const subjectText = '질문 fixture 📨 & ? = # % +';
const bodyText = '노드 조건 fixture 📨 & ? = # % +\n%0D%0ABcc:other@example.com\n마지막 줄';
const situationText = '상황 fixture 📨 & ? = # % +\n추가 내용';
const results = [], errors = [], privacyRequests = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}
function assertMailto(href, subject, body) {
  const uri = new URL(href);
  assert.equal(uri.protocol, 'mailto:');
  assert.equal(uri.pathname, recipient);
  assert.deepEqual([...uri.searchParams.keys()], ['subject', 'body']);
  assert.equal(uri.searchParams.get('subject'), subject);
  assert.equal(uri.searchParams.get('body'), body.replace(/\r\n|\r|\n/g, '\r\n'));
}
async function copySucceeded(page) {
  await page.waitForFunction(() => document.querySelector('.inquiry-template .copy-feedback-button').dataset.copyStatus === 'success', null, { timeout: 5000 });
}
async function assertValidation(page, field) {
  assert.equal(await page.evaluate(() => document.activeElement?.id), field);
  const input = page.locator(`#${field}`);
  assert.equal(await input.getAttribute('aria-invalid'), 'true');
  const description = await input.getAttribute('aria-describedby');
  assert.ok(description, 'invalid field associates its visible error');
  const descriptionIds = description.trim().split(/\s+/u);
  const errorId = field === 'inquiry-subject' ? 'inquiry-subject-error' : 'inquiry-body-error';
  assert.ok(descriptionIds.includes(errorId), 'error is associated alongside count and limit descriptions');
  for (const id of descriptionIds) assert.equal(await page.locator(`#${id}`).count(), 1, `Description ${id} exists exactly once`);
  assert.equal(await page.locator(`#${errorId}`).isVisible(), true);
}

try {
  for (const locale of locales) {
    const widths = (process.env.TEST_WIDTHS || (locale === 'ko' || locale === 'en' ? '320,390,1440' : '390')).split(',').map(Number);
    const messages = locale === 'ko' ? {} : JSON.parse(await fs.readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const t = value => messages[value] || value;
    const context = await browser.newContext({ viewport: { width: widths[0], height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
      Object.defineProperty(window, 'doNotTrack', { configurable: true, get: () => '1' });
      Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
      window.inquiryWritingFixture = { writes: [], clicks: [] };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText(value) { inquiryWritingFixture.writes.push(value); return Promise.resolve(); } } });
      // Let React validate before blocking the OS email handoff.
      window.addEventListener('click', event => {
        const anchor = event.target.closest?.('a[href^="mailto:"]');
        if (anchor) { if (!event.defaultPrevented) inquiryWritingFixture.clicks.push(anchor.href); event.preventDefault(); }
      });
    });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (/\/api\/(?:usage|presence)(?:\/|$)|\/cdn-cgi\/rum(?:\/|$)/u.test(url.pathname)) {
        privacyRequests.push(url.href);
        return route.abort();
      }
      if (url.hostname === 'static.cloudflareinsights.com') return route.abort();
      return route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
// These fixtures intentionally reload between drafts; the dedicated guard suite tests cancel.
page.on('dialog', async dialog => { assert.equal(dialog.type(), 'beforeunload', 'Only intentional draft-reset reloads may prompt'); await dialog.accept(); });
    page.on('pageerror', error => errors.push(`${locale}: ${error.message}`));
    const requests = [];
    page.on('request', request => requests.push({ url: request.url(), method: request.method(), body: request.postData() }));
    const route = `${locale === 'ko' ? '' : `/${locale}`}/support#inquiry`;
    try {
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 });
        let response;
        if (page.url() === base + route) {
          await waitForDocumentRequests(page);
          response = await page.reload({ waitUntil: 'networkidle' });
        } else response = await navigateDocument(page, base + route, { waitUntil: 'networkidle' });
        await assertDocumentResponse(response, route);
        await page.locator('#inquiry-topic:not(:disabled)').waitFor({ state: 'visible' });
        const subject = page.locator('#inquiry-subject'), body = page.locator('#inquiry-template');
        const topic = page.locator('#inquiry-topic'), details = page.locator('#inquiry-situation-details');
        const mail = page.locator('.inquiry-template a[href^="mailto:"]');
        const copy = page.locator('.inquiry-template .copy-feedback-button');
        const initialTopic = await topic.inputValue();
        const initialSubject = `${t('[OSEY 문의]')} ${initialTopic}`;
        const choices = await topic.locator('option').allTextContents();

        await check(`initial empty question and localized example ${locale}@${width}`, async () => {
          assert.equal(await body.inputValue(), '', 'the required message starts truly empty');
          assert.equal(await body.getAttribute('placeholder'), t(example));
          if (locale !== 'ko') assert.doesNotMatch(await body.getAttribute('placeholder'), /[가-힣]/, 'example is translated');
          assert.equal(await details.getAttribute('open'), null, 'optional situation starts closed');
          assert.equal(await subject.inputValue(), initialSubject);
          assertMailto(await mail.getAttribute('href'), initialSubject, '');
          assert.equal(await body.evaluate(el => getComputedStyle(el, '::placeholder').opacity), '1', 'writing example remains readable at the browser opacity boundary');
          if (width === widths[0] || width === 1440) await page.locator('.inquiry-template').screenshot({ path: `${output}/empty-${locale}-${width}.png`, style: '.site-header { visibility: hidden !important; }' });
          await topic.focus(); await pressKey(page, 'Tab');
          assert.equal(await page.locator('#inquiry-subject-details > summary').evaluate(el => document.activeElement === el), true, 'subject editing follows topic through its native disclosure');
          await pressKey(page, 'Tab');
          assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-template', 'question follows the compact subject');
          await pressKey(page, 'Tab');
          assert.equal(await details.locator('summary').evaluate(el => el === document.activeElement), true, 'closed optional fields do not add a hidden tab stop');
          await page.locator('#inquiry-subject-details > summary').focus(); await pressKey(page, 'Enter');
          await pressKey(page, 'Tab'); assert.equal(await page.evaluate(() => document.activeElement?.id), 'inquiry-subject', 'opened native disclosure exposes the subject input');
        });

        await check(`blank copy and email share validation ${locale}@${width}`, async () => {
          await revealInquirySubject(page);
          const before = await page.evaluate(() => ({ writes: inquiryWritingFixture.writes.length, clicks: inquiryWritingFixture.clicks.length }));
          for (const action of [copy, mail]) {
            await subject.fill('  '); await body.fill(' \n '); await action.click();
            await assertValidation(page, 'inquiry-subject');
            await subject.fill(initialSubject); await action.click();
            await assertValidation(page, 'inquiry-template');
          }
          assert.deepEqual(await page.evaluate(() => ({ writes: inquiryWritingFixture.writes.length, clicks: inquiryWritingFixture.clicks.length })), before, 'invalid drafts never reach clipboard or email handoff');
          await body.fill('');
          await copy.click(); await assertValidation(page, 'inquiry-template');
          assert.equal(await copy.getAttribute('data-copy-status'), 'idle', 'validation is not reported as a successful copy');
        });

        await check(`custom drafts optional detail and encoded handoffs ${locale}@${width}`, async () => {
          await revealInquirySubject(page);
          await subject.fill(initialSubject); await body.fill('');
          await topic.selectOption(choices[1]);
          assert.equal(await subject.inputValue(), `${t('[OSEY 문의]')} ${choices[1]}`);
          assert.equal(await body.inputValue(), '', 'topic change never inserts writing cues into the question');
          await body.fill(bodyText); await subject.fill(subjectText);
          await topic.selectOption(choices[0]);
          assert.equal(await subject.inputValue(), subjectText, 'topic changes preserve a custom subject');
          assert.equal(await body.inputValue(), bodyText, 'topic changes preserve the question');
          assert.equal(await mail.count(), 1, 'one populated email action');
          assertMailto(await mail.getAttribute('href'), subjectText, bodyText);
          await details.locator('summary').click();
          await page.locator('#inquiry-situation').fill(situationText);
          await details.locator('summary').click();
          const combined = `${bodyText}\n\n${t('상세 상황:')}\n${situationText}`;
          await mail.click();
          assertMailto((await page.evaluate(() => inquiryWritingFixture.clicks)).at(-1), subjectText, combined);
          await copy.click(); await copySucceeded(page);
          assert.equal((await page.evaluate(() => inquiryWritingFixture.writes)).at(-1), `${t('제목:')} ${subjectText}\n\n${combined}`);
          await details.locator('summary').click(); await page.locator('#inquiry-situation').fill(' \n ');
          await details.locator('summary').click();
          assertMailto(await mail.getAttribute('href'), subjectText, bodyText);
          await copy.click(); await copySucceeded(page);
          assert.equal((await page.evaluate(() => inquiryWritingFixture.writes)).at(-1), `${t('제목:')} ${subjectText}\n\n${bodyText}`, 'blank optional situation is omitted from copied text too');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
          for (const control of [topic, subject, body, mail, copy]) {
            const rect = await control.boundingBox();
            assert.ok(rect.height >= 44 && rect.x >= 0 && rect.x + rect.width <= width + 1, 'writing controls fit and retain usable target sizes');
          }
          const privacy = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage }, url: location.href }));
          assert.ok(!privacy.includes('fixture'), 'drafts are absent from storage and the current URL');
          assert.ok(requests.every(request => !request.url.includes('fixture') && !request.body?.includes('fixture')), 'drafts are absent from observed requests');
          assert.deepEqual(requests.filter(request => !['GET', 'HEAD'].includes(request.method) && !(new URL(request.url).origin === new URL(base).origin && new URL(request.url).pathname === '/cdn-cgi/rum' && request.method === 'POST')), [], 'no application submission');
          if (width === widths[0]) await page.locator('.inquiry-template').screenshot({ path: `${output}/writing-${locale}-${width}.png`, style: '.site-header { visibility: hidden !important; }' });
        });
      }
      await waitForDocumentRequests(page);
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(privacyRequests, [], 'Opted-out fixtures never attempt counting or telemetry');
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, results, errors, privacyRequests, safety: 'Local only; DNT/GPC before app code and counter requests blocked; clipboard isolated; OS mailto prevented after validation; no draft submission or persistence.' }, null, 2));
  await browser.close();
}
