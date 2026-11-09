import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3114').replace(/\/$/, '');
const origin = new URL(base).origin;
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Use a local test fixture');
const output = process.env.TEST_REPORT_DIR
  ? path.resolve(process.env.TEST_REPORT_DIR)
  : fileURLToPath(new URL('../test-results/flow-copy-fixes-2026-11-02/search/', import.meta.url));
const locales = (process.env.TEST_LOCALES || 'ko').split(',');
assert.ok(locales.every(locale => ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(locale)));
const query = 'zzosey없는질문7391 &? # / 😀';
const results = [], errors = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== origin || !['GET', 'HEAD'].includes(request.method()) || /(?:^|\/)api(?:\/|$)|^\/cdn-cgi\//.test(url.pathname)) return route.abort('blockedbyclient');
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push({ name, message: error.message }));
  try {
    await run(page);
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    await page.screenshot({ path: path.join(output, `${name}-FAIL.png`), animations: 'disabled' }).catch(() => {});
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await context.close();
  }
}

async function goto(page, route) {
  await assertDocumentResponse(await navigateDocument(page, base + route, { waitUntil: 'networkidle' }), route);
}

async function acceptFaqLink(page, actions, prefix, keyboard = false) {
  const faq = actions.locator('a').first();
  const href = `${prefix}/support?faq_view=all#faq`;
  assert.equal(await faq.getAttribute('href'), href, 'No-results help opens every FAQ without repeating an unsuccessful filter');
  const inquiry = new URL(await actions.locator('a').nth(1).getAttribute('href'), origin);
  assert.equal(inquiry.pathname, `${prefix}/support`);
  assert.equal(inquiry.hash, '#inquiry');
  assert.equal(inquiry.searchParams.get('inquiry_q'), query, 'Inquiry retains the original question');
  assert.deepEqual([...inquiry.searchParams.keys()], ['inquiry_q']);
  if (keyboard) { await faq.focus(); await pressKey(page, 'Enter'); }
  else await faq.click();
  await page.waitForURL(base + href);
  await page.waitForFunction(() => document.querySelector('#faq-search')?.disabled === false && document.querySelector('#faq-search')?.value === '' && document.querySelectorAll('#faq .faq-results .faq-item').length === 90);
  assert.equal(await page.locator('#faq-search').inputValue(), '');
  assert.equal(await page.locator('#faq .faq-item').count(), 90, 'FAQ recovery exposes the complete question catalogue');
  assert.equal(await page.locator('#global-search-dialog').evaluate(dialog => dialog.open), false, 'Accepted navigation closes the overlay');
}

try {
  for (const locale of locales) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    await check(`${locale}-search-page-keyboard`, async page => {
      await goto(page, `${prefix}/search?q=${encodeURIComponent(query)}`);
      const actions = page.locator('[data-search-empty-actions]');
      await actions.waitFor({ state: 'visible' });
      assert.equal(await page.locator('#search-page-query').inputValue(), query);
      await acceptFaqLink(page, actions, prefix, true);
    });
    await check(`${locale}-global-search`, async page => {
      await goto(page, prefix || '/');
      await page.locator('.global-search-toggle').click();
      await page.locator('#global-search-input').fill(query);
      const actions = page.locator('#global-search-dialog [data-search-empty-actions]');
      await actions.waitFor({ state: 'visible' });
      await acceptFaqLink(page, actions, prefix);
    });
    await check(`${locale}-same-support-global-search`, async page => {
      await goto(page, `${prefix}/support`);
      await page.locator('#faq-search:enabled').fill('node');
      await page.locator('.global-search-toggle').click();
      await page.locator('#global-search-input').fill(query);
      const actions = page.locator('#global-search-dialog [data-search-empty-actions]');
      await actions.waitFor({ state: 'visible' });
      await acceptFaqLink(page, actions, prefix);
    });
  }
  assert.deepEqual(errors, [], 'No client errors during the handoffs');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, locales, results, errors }, null, 2) + '\n');
}
