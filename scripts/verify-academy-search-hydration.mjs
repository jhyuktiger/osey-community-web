import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:7582');
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Hydration fixtures require a local static preview');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/search-contact-fixes-2026-11-05/academy');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const browser = await launchBrowser();
const report = [];
await fs.mkdir(output, { recursive: true });

const participationQuery = new URLSearchParams({ q: '계획', category: 'ODS·참여' }).toString();
const businessTarget = `/academy?${new URLSearchParams({ q: '계획', category: '사업 구상' })}`;
const allIds = ['01', '02', '03', '04', '05', '06', '07', '08'];
const odsIds = ['01', '03', '04', '05', '06', '07', '08'];
const participationIds = ['03', '04', '05', '06'];
const cases = [
  { name: 'early-mobile', width: 390, theme: 'light', delayed: true, edit: 'ODS', expected: 'ODS', ids: odsIds },
  { name: 'early-desktop-caret', width: 1440, theme: 'dark', delayed: true, edit: 'ODS', caret: 1, expected: 'ODS', ids: odsIds },
  { name: 'early-with-category', width: 390, theme: 'light', delayed: true, query: participationQuery, edit: 'ODS', expected: 'ODS', category: 'ODS·참여', ids: participationIds },
  { name: 'early-cleared-draft', width: 390, theme: 'dark', delayed: true, query: participationQuery, edit: 'ODS', clear: true, expected: '', category: 'ODS·참여', ids: participationIds },
  { name: 'untouched-url', width: 1440, theme: 'light', delayed: true, query: businessTarget.split('?')[1], expected: '계획', category: '사업 구상', ids: ['07', '08'] },
  { name: 'early-with-reading-state', width: 390, theme: 'light', delayed: true, edit: 'ODS', expected: 'ODS', ids: odsIds, reading: true },
  { name: 'normal-edit-and-history', width: 390, theme: 'light', expected: '', ids: allIds, interaction: true },
  { name: 'client-mount-filtered-mobile', width: 390, theme: 'light', clientMount: true, expected: '계획', category: '사업 구상', ids: ['07', '08'] },
  { name: 'client-mount-filtered-desktop', width: 1440, theme: 'dark', clientMount: true, expected: '계획', category: '사업 구상', ids: ['07', '08'] },
];

async function snapshot(page) {
  return page.evaluate(() => {
    const input = document.querySelector('#academy-search');
    const probe = input.cloneNode();
    probe.defaultValue = input.value === '' ? ' ' : '';
    return {
      url: location.href, value: input.value, defaultValue: input.defaultValue,
      nativeEdited: probe.value !== probe.defaultValue,
      selection: [input.selectionStart, input.selectionEnd],
      enabled: !input.disabled, sameInput: input === window.__initialAcademySearch,
      count: document.querySelector('.academy-curriculum .result-count')?.textContent,
      category: document.querySelector('.academy-tools [aria-pressed="true"]')?.textContent,
      ids: Array.from(document.querySelectorAll('[data-academy-results] [data-lesson-id]'), item => item.dataset.lessonId),
      readIds: Array.from(document.querySelectorAll('[data-academy-results] article:has(.lesson-read-badge)'), item => item.dataset.lessonId),
      resumeId: document.querySelector('[data-academy-results] [data-resume-lesson]')?.dataset.resumeLesson,
    };
  });
}

async function assertState(page, value, category = '전체', ids) {
  await page.waitForFunction(({ value, category }) => {
    const params = new URLSearchParams(location.search);
    return document.querySelector('#academy-search')?.value === value && (params.get('q') || '') === value &&
      (params.get('category') || '전체') === category &&
      document.querySelector('.academy-tools [aria-pressed="true"]')?.textContent === category;
  }, { value, category });
  if (ids) assert.deepEqual((await snapshot(page)).ids, ids, 'Visible lessons agree with the retained query and topic');
}

try {
  for (const test of cases) {
    if (process.env.TEST_CASE_PATTERN && !new RegExp(process.env.TEST_CASE_PATTERN).test(test.name)) continue;
    const context = await browser.newContext({ viewport: { width: test.width, height: 900 }, colorScheme: test.theme, reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    await context.addInitScript(({ reading, origin }) => {
      Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true });
      if (reading && location.origin === origin) {
        localStorage.setItem('odyssey-osey-reading-progress-v1', JSON.stringify(['03']));
        localStorage.setItem('odyssey-osey-academy-resume-v1', '05');
      }
    }, { reading: !!test.reading, origin: base.origin });
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      return !['GET', 'HEAD'].includes(request.method()) || url.origin !== base.origin || /\/api(?:\/|$)|\/cdn-cgi\/rum/.test(url.pathname) ? route.abort('blockedbyclient') : route.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    let heldScripts = 0;
    if (test.delayed) await context.route('**/_next/static/chunks/*.js', async route => { heldScripts++; await gate; return route.fallback(); });
    const result = { name: test.name, engine, status: 'FAIL' };
    try {
      const destination = test.clientMount ? `/academy/08?from=${encodeURIComponent(businessTarget)}` : `/academy${test.query ? `?${test.query}` : ''}`;
      await assertDocumentResponse(await navigateDocument(page, new URL(destination, base).href, { waitUntil: 'domcontentloaded' }));
      if (test.clientMount) {
        await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
        await page.waitForFunction(target => document.querySelector('.back-link')?.getAttribute('href') === target, businessTarget);
        await page.evaluate(() => { window.__academyDocument = true; });
        await page.locator('.back-link').click();
        await assertState(page, test.expected, test.category, test.ids);
        assert.equal(await page.evaluate(() => window.__academyDocument), true, 'Filtered return mounts through client navigation');
      }
      const input = page.locator('#academy-search');
      await input.waitFor({ state: 'visible' });
      assert.equal(await input.isEnabled(), true, 'The initial visible input accepts native typing');
      await input.evaluate(element => { window.__initialAcademySearch = element; });
      if (test.delayed) assert.equal(await page.locator('.global-search-toggle').isDisabled(), true, 'Typing occurs before client initialization');
      if (test.edit) await input.pressSequentially(test.edit);
      if (test.clear) await input.fill('');
      if (test.caret !== undefined) await input.evaluate((element, caret) => element.setSelectionRange(caret, caret), test.caret);
      result.before = await snapshot(page);
      result.heldScripts = heldScripts;
      if (test.delayed) {
        assert.ok(heldScripts > 0, 'The script boundary was intercepted');
        assert.equal(result.before.nativeEdited, !!test.edit, 'A detached clone distinguishes untouched and edited-then-cleared native input');
      }
      release();
      await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
      await waitForDocumentRequests(page);
      result.after = await snapshot(page);
      assert.equal(result.after.value, test.expected, 'Initial reconciliation preserves the native draft, including an intentional clear');
      assert.equal(result.after.sameInput, true, 'Hydration preserves the original search node');
      if (test.edit) assert.deepEqual(result.after.selection, result.before.selection, 'Adopting the native draft preserves its selection');
      await assertState(page, test.expected, test.category, test.ids);
      if (test.reading) {
        assert.deepEqual(result.after.readIds, ['03'], 'Reading reconciliation retains the existing read state');
        assert.equal(result.after.resumeId, '05', 'The recent lesson survives initial search reconciliation');
      }
      if (test.interaction) {
        await input.pressSequentially('ODS');
        await assertState(page, 'ODS', '전체', odsIds);
        await input.fill('');
        await assertState(page, '', '전체', allIds);
        await page.evaluate(target => history.pushState(null, '', target), businessTarget);
        await assertState(page, '계획', '사업 구상', ['07', '08']);
        await page.goBack();
        await assertState(page, '', '전체', allIds);
      }
      if (test.interaction || test.clientMount) {
        await page.getByRole('button', { name: '사업 구상', exact: true }).click();
        await input.fill('계획');
        await assertState(page, '계획', '사업 구상', ['07', '08']);
        await page.locator('[data-lesson-id="08"] > a').click();
        await page.locator('.lesson-page h1').waitFor();
        await page.goBack();
        await assertState(page, '계획', '사업 구상', ['07', '08']);
      }
      assert.deepEqual(errors, [], 'Search interactions have no runtime errors');
      await page.screenshot({ path: path.join(output, `${engine}-${test.name}.png`) });
      result.status = 'PASS';
      console.log(`PASS ${test.name}`);
    } catch (error) {
      result.error = error.stack;
      await page.screenshot({ path: path.join(output, `${engine}-${test.name}-failure.png`) }).catch(() => {});
      console.error(`FAIL ${test.name}: ${error.message}`);
      process.exitCode = 1;
    } finally {
      release();
      result.errors = errors;
      report.push(result);
      await context.close();
      await fs.writeFile(path.join(output, `${engine}-hydration.json`), JSON.stringify(report, null, 2));
    }
  }
} finally { await browser.close(); }
