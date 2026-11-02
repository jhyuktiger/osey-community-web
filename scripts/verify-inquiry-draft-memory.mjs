import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser-engine.mjs';
import { revealInquirySubject } from './inquiry-fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3114';
const output = path.resolve(root, process.env.TEST_REPORT_DIR || 'test-results/flow-copy-fixes-2026-11-02/inquiry');
const browser = await launchBrowser();
const engine = browser.browserType().name();
const results = [], runtimeErrors = [], diagnostics = [];
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const context = await browser.newContext({ viewport: { width: Number(process.env.TEST_WIDTH || 390), height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' } });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const blocked = !['GET', 'HEAD'].includes(request.method()) || url.origin !== new URL(base).origin || /^\/api(?:\/|$)/.test(url.pathname) || url.pathname === '/cdn-cgi/rum' || request.resourceType() === 'media' || /\.(?:mp4|webm|mov|mp3|m4a|wav|ogg)(?:$|\?)/i.test(url.pathname);
    return blocked ? route.abort('blockedbyclient') : route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', error => runtimeErrors.push(error.message));
  try {
    const detail = await run(page, context);
    results.push({ name, status: 'PASS', detail });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  } finally { await context.close(); }
}
async function ready(page) {
  await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function fields(page) {
  return page.evaluate(() => Object.fromEntries(['topic', 'subject', 'template', 'situation'].map(field => [field, document.getElementById(`inquiry-${field}`).value])));
}
async function probe(page, step) {
  if (!process.env.TEST_TRACE) return;
  const state = await page.evaluate(() => ({ url: location.href, fields: Object.fromEntries(['topic', 'subject', 'template', 'situation'].map(field => [field, document.getElementById(`inquiry-${field}`)?.value])), reference: document.querySelector('[data-inquiry-context] a')?.getAttribute('href'), historyLength: history.length }));
  diagnostics.push({ step, ...state });
  console.log(`TRACE ${JSON.stringify({ step, ...state })}`);
}
async function fill(page, text) {
  await ready(page);
  await revealInquirySubject(page);
  await page.locator('#inquiry-topic').selectOption({ index: 2 });
  await page.locator('#inquiry-subject').fill(`private-fixture subject ${text}`);
  await page.locator('#inquiry-template').fill(`private-fixture body ${text}`);
  await page.locator('#inquiry-situation-details > summary').click();
  await page.locator('#inquiry-situation').fill(`private-fixture situation ${text}`);
  return fields(page);
}

try {
  for (const locale of (process.env.TEST_LOCALES || 'ko').split(',')) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    await check(`same-tab SPA Back/Forward restores all fields ${locale}`, async page => {
      await page.goto(`${base}${prefix || '/'}`, { waitUntil: 'domcontentloaded' });
      const activation = await page.evaluate(() => performance.getEntriesByType('navigation')[0].name);
      await page.locator(`footer .footer-links a[href="${prefix}/support"]`).click();
      await page.waitForURL(url => url.pathname === `${prefix}/support`);
      assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].name), activation, 'fixture must arrive by SPA navigation');
      const written = await fill(page, locale);
      const initialLength = await page.evaluate(() => history.length);
      const back = page.goBack({ waitUntil: 'commit', timeout: 1500 }).catch(() => null);
      await page.waitForFunction(() => document.querySelector('#inquiry-leave-dialog')?.open || !location.pathname.endsWith('/support'));
      if (await page.locator('#inquiry-leave-dialog').isVisible()) {
        assert.equal(engine, 'chromium', 'Chromium retains its existing enhanced guard');
        await page.locator('#inquiry-keep-writing').click();
        await back;
        assert.deepEqual(await fields(page), written, 'cancel retains every authored field');
        return { guarded: true };
      }
      await back;
      assert.equal(engine, 'webkit', 'only WebKit needs the unguarded SPA traversal recovery');
      await page.goForward({ waitUntil: 'commit' });
      await ready(page);
      await page.waitForFunction(expected => document.querySelector('#inquiry-template')?.value === expected, written.template);
      assert.deepEqual(await fields(page), written, 'forward restores subject/topic/body/situation');
      assert.equal(await page.evaluate(() => history.length), initialLength, 'recovery creates no history entries');
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, history.state])), /private-fixture/, 'draft stays out of web storage and history state');
      page.on('dialog', dialog => dialog.accept());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await ready(page);
      assert.equal((await fields(page)).template, '', 'a new document has no cached draft');
      return { guarded: false, restored: true, documentReloadClearsMemory: true };
    });

    await check(`operation inquiry same-page link retains reference and draft ${locale}`, async page => {
      await page.goto(`${base}${prefix}/support?inquiry=guide-node-basics#resources-title`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      await page.locator('[data-inquiry-context]').waitFor();
      const written = await fill(page, 'same-page');
      const source = await page.locator('[data-inquiry-context] a').getAttribute('href');
      const inquiryLink = page.locator('.support-resources a.resource-link').filter({ hasText: locale === 'ko' ? '이 사이트 운영 문의 안내' : '' });
      const target = locale === 'ko' ? inquiryLink : page.locator('.support-resources a[href="#inquiry"]');
      await target.click();
      assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(), false, 'same-page section link must not ask to discard');
      assert.equal(new URL(page.url()).searchParams.get('inquiry'), 'guide-node-basics');
      assert.equal(new URL(page.url()).hash, '#inquiry');
      assert.deepEqual(await fields(page), written);
      assert.equal(await page.locator('[data-inquiry-context] a').getAttribute('href'), source);
      await page.waitForFunction(() => document.activeElement?.id === 'inquiry-title');
    });

    await check(`explicit discard removes the cached draft ${locale}`, async page => {
      await page.goto(`${base}${prefix}/support#inquiry`, { waitUntil: 'domcontentloaded' });
      await fill(page, 'discard');
      await page.locator('header a.brand').click();
      await page.locator('#inquiry-leave-dialog[open]').waitFor();
      await page.locator('#inquiry-leave-page').click();
      await page.waitForURL(url => url.pathname === (prefix || '/'));
      await page.locator(`footer .footer-links a[href="${prefix}/support"]`).click();
      await ready(page);
      const restored = await fields(page);
      assert.equal(restored.template, '');
      assert.equal(restored.situation, '');
      assert.doesNotMatch(restored.subject, /private-fixture/);
    });

    await check(`context bindings isolate drafts and reference removal moves them ${locale}`, async page => {
      await page.goto(`${base}${prefix}/support?inquiry=guide-node-basics#inquiry`, { waitUntil: 'domcontentloaded' });
      await page.locator('[data-inquiry-context]').waitFor();
      const first = await fill(page, 'first-binding');
      await probe(page, 'first-binding written');
      // Next documents native history writes as a supported query transition.
      // Commit directly here to exercise recovery independently of the guard.
      const bind = async query => {
        await probe(page, `before bind ${query}`);
        await page.evaluate(query => history.replaceState(null, '', `${location.pathname}${query}#inquiry`), query);
        try { await page.waitForFunction(() => document.querySelector('#inquiry-template')?.value === ''); }
        finally { await probe(page, `after bind ${query}`); }
      };
      await bind('?inquiry=faq-20');
      assert.match(await page.locator('[data-inquiry-context] a').getAttribute('href'), /#faq-20$/);
      const second = await fill(page, 'second-binding');
      await probe(page, 'second-binding written');
      await page.evaluate(() => history.replaceState(null, '', `${location.pathname}?inquiry=guide-node-basics#inquiry`));
      await page.waitForFunction(expected => document.querySelector('#inquiry-template')?.value === expected, first.template);
      assert.deepEqual(await fields(page), first);
      await probe(page, 'first-binding restored');
      await page.locator('[data-inquiry-context-remove]').click();
      await probe(page, 'reference removed');
      // The native URL changes synchronously; Next commits useSearchParams in
      // a transition. Let that removal commit before another synthetic write
      // returns to the exact previous query and coalesces the intermediate one.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(new URL(page.url()).searchParams.has('inquiry'), false);
      assert.equal(await page.locator('[data-inquiry-context]').count(), 0);
      assert.deepEqual(await fields(page), first, 'reference exclusion retains all authored fields');
      await bind('?inquiry=guide-node-basics');
      assert.equal((await fields(page)).template, '', 'excluded binding has no stale cached copy');
      await page.evaluate(() => history.replaceState(null, '', `${location.pathname}?inquiry=faq-20#inquiry`));
      await page.waitForFunction(expected => document.querySelector('#inquiry-template')?.value === expected, second.template);
      assert.deepEqual(await fields(page), second);
      await bind('?inquiry=guide-node-basics&inquiry=faq-20');
      assert.equal(await page.locator('[data-inquiry-context]').count(), 0, 'ambiguous handoff does not recover the general draft');
    });

    await check(`inquiry input boundaries have three-to-one contrast ${locale}`, async page => {
      await page.goto(`${base}${prefix}/support#inquiry`, { waitUntil: 'domcontentloaded' });
      await ready(page);
      const measurements = [];
      for (const theme of ['light', 'dark']) {
        await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        const measurement = await page.locator('#inquiry-topic').evaluate(field => {
          const style = getComputedStyle(field);
          const color = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(channel => { const n = value.startsWith('color(srgb') ? channel : channel / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }).reduce((sum, n, index) => sum + n * [.2126, .7152, .0722][index], 0);
          const border = color(style.borderTopColor), background = color(style.backgroundColor);
          const parent = color(getComputedStyle(field.closest('.inquiry-template')).backgroundColor);
          return { border: style.borderTopColor, background: style.backgroundColor, inside: (Math.max(border, background) + .05) / (Math.min(border, background) + .05), outside: (Math.max(border, parent) + .05) / (Math.min(border, parent) + .05) };
        });
        assert.ok(measurement.inside >= 3, `${theme} inside boundary: ${measurement.inside}`);
        assert.ok(measurement.outside >= 3, `${theme} outside boundary: ${measurement.outside}`);
        measurements.push({ theme, ...measurement });
      }
      return measurements;
    });
  }
  assert.deepEqual(runtimeErrors, [], 'no browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, `draft-memory-${engine}-${process.env.TEST_WIDTH || 390}.json`), JSON.stringify({ base, engine, results, runtimeErrors, diagnostics }, null, 2));
}
