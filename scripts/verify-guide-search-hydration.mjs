import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:7581');
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Hydration fixtures require a local static preview');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/library-learning-fixes-2026-11-05/input');
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const browser = await launchBrowser();
const report = [];
await fs.mkdir(output, { recursive: true });

const filterQuery = 'q=node&stage=nodes&topic=nodes&sort=title&recent=1&saved=1&view=grid';
const cases = [
  { name: 'early-mobile', width: 390, theme: 'light', delayed: true, edit: '원금', expected: '원금' },
  { name: 'early-desktop', width: 1440, theme: 'dark', delayed: true, edit: '원금', caret: 1, expected: '원금' },
  { name: 'early-with-filters', width: 390, theme: 'light', delayed: true, query: filterQuery, edit: '원금', expected: '원금' },
  { name: 'early-cleared-draft', width: 390, theme: 'light', delayed: true, query: filterQuery, edit: '원금', clear: true, expected: '' },
  { name: 'untouched-url', width: 1440, theme: 'light', delayed: true, query: filterQuery, expected: 'node' },
  { name: 'normal-edit-and-history', width: 390, theme: 'light', expected: '', interaction: true },
];

async function snapshot(page) {
  return page.evaluate(() => {
    const input = document.querySelector('#guide-search');
    const probe = input.cloneNode();
    probe.defaultValue = input.value === '' ? ' ' : '';
    return {
      url: location.href, value: input.value, defaultValue: input.defaultValue,
      nativeEdited: probe.value !== probe.defaultValue,
      selection: [input.selectionStart, input.selectionEnd],
      enabled: !input.disabled, sameInput: input === window.__initialGuideSearch,
      count: document.querySelector('.library-count')?.textContent,
      sort: document.querySelector('#guide-sort')?.value,
      grid: !!document.querySelector('.library-grid'),
    };
  });
}

async function assertQuery(page, value) {
  await page.waitForFunction(value => (new URL(location.href).searchParams.get('q') || '') === value, value);
  assert.equal(await page.locator('#guide-search').inputValue(), value, 'The controlled input retains the current draft');
}

try {
  for (const test of cases) {
    if (process.env.TEST_CASE_PATTERN && !new RegExp(process.env.TEST_CASE_PATTERN).test(test.name)) continue;
    const context = await browser.newContext({ viewport: { width: test.width, height: 900 }, colorScheme: test.theme, reducedMotion: 'reduce', serviceWorkers: 'block', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
    await context.addInitScript(() => { Object.defineProperty(navigator, 'globalPrivacyControl', { get: () => true }); });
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
      await assertDocumentResponse(await navigateDocument(page, new URL(`/guides${test.query ? `?${test.query}` : ''}`, base).href, { waitUntil: 'domcontentloaded' }));
      const input = page.locator('#guide-search');
      await input.waitFor({ state: 'visible' });
      assert.equal(await input.isEnabled(), true, 'The initial visible input accepts native typing');
      await input.evaluate(element => { window.__initialGuideSearch = element; });
      if (test.delayed) assert.equal(await page.locator('.global-search-toggle').isDisabled(), true, 'Typing occurs before client initialization');
      if (test.edit) await input.pressSequentially(test.edit);
      if (test.clear) await input.fill('');
      if (test.caret !== undefined) await input.evaluate((element, caret) => element.setSelectionRange(caret, caret), test.caret);
      result.before = await snapshot(page);
      if (test.delayed) assert.ok(heldScripts > 0, 'The script boundary was intercepted');
      if (test.delayed) assert.equal(result.before.nativeEdited, !!test.edit, 'A detached clone distinguishes untouched and edited-then-cleared native input');
      release();
      await page.waitForFunction(() => !document.querySelector('.global-search-toggle')?.disabled);
      await waitForDocumentRequests(page);
      result.after = await snapshot(page);
      assert.equal(result.after.value, test.expected, 'Initial reconciliation preserves the native draft, including an intentional clear');
      assert.equal(result.after.sameInput, true, 'Hydration preserves the original search node');
      if (test.edit) assert.deepEqual(result.after.selection, result.before.selection, 'Adopting the native draft preserves its selection');
      await assertQuery(page, test.expected);
      if (test.query) {
        const params = new URL(page.url()).searchParams;
        for (const key of ['stage', 'topic', 'sort', 'recent', 'saved', 'view']) assert.equal(params.get(key), new URLSearchParams(filterQuery).get(key), `${key} survives initial search reconciliation`);
        assert.equal(result.after.sort, 'title');
        assert.equal(result.after.grid, true);
        assert.equal(await page.locator('[data-remove-filter="saved"]').count(), 1);
      }
      if (test.interaction) {
        await input.pressSequentially('원금');
        await assertQuery(page, '원금');
        // Exercise the browser composition event path; this is not an OS IME test.
        await input.dispatchEvent('compositionstart', { data: '' });
        await input.evaluate(element => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, '원금한');
          element.dispatchEvent(new InputEvent('input', { bubbles: true, data: '한', inputType: 'insertCompositionText', isComposing: true }));
        });
        await input.dispatchEvent('compositionend', { data: '한' });
        await assertQuery(page, '원금한');
        await input.fill('');
        await assertQuery(page, '');
        await page.evaluate(() => history.pushState(null, '', '/guides?q=지갑&topic=wallet&sort=title&view=grid'));
        await page.waitForFunction(() => document.querySelector('#guide-search')?.value === '지갑');
        await page.goBack();
        await page.waitForFunction(() => document.querySelector('#guide-search')?.value === '');
        await input.pressSequentially('노드');
        await assertQuery(page, '노드');
        const detail = page.locator('.library-guide h3 a').first();
        await detail.click();
        await page.locator('.guide-detail h1').waitFor();
        await page.goBack();
        await page.waitForFunction(() => document.querySelector('#guide-search')?.value === '노드');
        await assertQuery(page, '노드');
      }
      assert.deepEqual(errors, [], 'Search interactions have no runtime errors');
      await page.screenshot({ path: path.join(output, `${engine}-${test.name}.png`) });
      result.status = 'PASS';
      console.log(`PASS ${test.name}`);
    } catch (error) {
      result.error = error.stack;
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
