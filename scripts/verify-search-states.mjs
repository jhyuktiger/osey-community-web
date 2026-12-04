import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser } from './browser-engine.mjs';

const origin = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:3001');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname), 'Run against the local preview');
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/search-states');
const dialog = '#global-search-dialog';
const input = '#global-search-input';
const options = '#global-search-results [role="option"]';
const fallback = '[data-search-load-fallback]';
const findings = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function inspect(page, name, state) {
  const layout = await page.locator(dialog).evaluate(panel => {
    const result = panel.querySelector('#global-search-results');
    const empty = panel.querySelector('.global-search-empty');
    const close = panel.querySelector('.global-search-heading button');
    const input = panel.querySelector('#global-search-input');
    const closeBounds = close.getBoundingClientRect();
    const keyControls = [close, input, ...panel.querySelectorAll('[data-search-load-fallback], .global-search-loading-actions button, [data-search-empty-actions] a')];
    return {
      width: innerWidth,
      height: innerHeight,
      closeWidth: close.offsetWidth,
      closeHeight: close.offsetHeight,
      closeVisible: closeBounds.width > 0 && closeBounds.height > 0,
      overflow: Math.max(panel.scrollWidth - panel.clientWidth, result.scrollWidth - result.clientWidth, empty ? empty.scrollWidth - empty.clientWidth : 0),
      hiddenControl: keyControls.some(control => {
        const rect = control.getBoundingClientRect();
        return !rect.width || !rect.height || rect.left < 0 || rect.right > innerWidth + 1;
      }),
      active: document.activeElement === input,
    };
  });
  const image = `${name}-${state}.png`;
  await page.screenshot({ path: path.join(output, image), animations: 'disabled' });
  const controls = page.locator(`${dialog} :is(.global-search-heading button, [data-search-load-fallback], .global-search-loading-actions button, [data-search-empty-actions] a)`);
  const reachable = await controls.evaluateAll(elements => elements.every(control => {
    control.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    const { left, right, top, bottom } = control.getBoundingClientRect();
    const atCenter = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return control.contains(atCenter);
  }));
  const failed = layout.overflow > 1 || layout.closeWidth < 44 || layout.closeHeight < 44 || !layout.closeVisible || layout.hiddenControl || !layout.active || !reachable;
  layout.reachable = reachable;
  findings.push({ name, state, image, ...layout, passed: !failed });
  if (failed) console.error(`FAIL ${name} ${state}: ${JSON.stringify(layout)}`);
}

async function check({ locale, width, height, theme = 'light', cold = false, zoom = false }) {
  const name = `${locale}-${width}x${height}-${theme}${cold ? '-cold' : ''}${zoom ? '-zoom-200' : ''}`;
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width <= 390,
    reducedMotion: 'reduce', colorScheme: theme, serviceWorkers: 'block',
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
  });
  const initialScripts = new Set();
  let phase = 'initial';
  let releaseScripts;
  const scriptReleased = new Promise(resolve => { releaseScripts = resolve; });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== origin.origin || request.method() !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.endsWith('.mp4')) return route.abort('blockedbyclient');
    if (cold && request.resourceType() === 'script' && url.pathname.startsWith('/_next/static/')) {
      if (phase === 'initial') initialScripts.add(url.pathname);
      if (phase === 'hold' && !initialScripts.has(url.pathname)) {
        await scriptReleased;
        return route.abort('failed');
      }
      if (phase === 'fail' && !initialScripts.has(url.pathname)) return route.abort('failed');
    }
    await route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    await assertDocumentResponse(await page.goto(new URL(`${prefix}/`, origin).href, { waitUntil: 'networkidle' }));
    if (zoom) await page.addStyleTag({ content: 'body { zoom: 2; }' });
    if (cold) phase = 'hold';
    await page.locator('.global-search-toggle').click();
    await page.locator(`${dialog}[open]`).waitFor();
    if (cold) {
      await page.locator(fallback).waitFor();
      await page.locator('#global-search-results[aria-busy="true"]').waitFor({ state: 'attached' });
      await page.locator(input).fill('Bitcoin');
      await inspect(page, name, 'loading');
      phase = 'fail';
      releaseScripts();
      await page.locator('.global-search-loading-actions button').waitFor();
      assert.equal(new URL(await page.locator(fallback).getAttribute('href'), origin).searchParams.get('q'), 'Bitcoin');
      await inspect(page, name, 'failed');
      phase = 'retry';
      await page.locator('.global-search-loading-actions button').click();
      await page.locator(options).first().waitFor();
      assert.equal(await page.locator(input).inputValue(), 'Bitcoin');
    }
    await page.locator(input).fill('Bitcoin');
    await page.locator(options).first().waitFor();
    await inspect(page, name, 'results');
    await page.locator(input).fill('oseynotfound0123456789'.repeat(7));
    await page.locator(`${dialog} [data-search-empty-actions]`).waitFor();
    await inspect(page, name, 'empty');
    await page.keyboard.press('Escape');
    await page.locator(`${dialog}[open]`).waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.global-search-toggle').evaluate(button => document.activeElement === button), true);
    assert.deepEqual(errors, [], `${name}: no uncaught browser errors`);
    if (findings.filter(row => row.name === name).every(row => row.passed)) console.log(`PASS ${name}`);
  } finally {
    if (phase === 'hold') releaseScripts();
    await context.close();
  }
}

try {
  for (const locale of locales) {
    await check({ locale, width: 1440, height: 900 });
    await check({ locale, width: 320, height: 420, theme: 'dark' });
  }
  await check({ locale: 'ko', width: 1440, height: 900, cold: true });
  await check({ locale: 'es', width: 320, height: 260, theme: 'dark', cold: true });
  await check({ locale: 'vi', width: 720, height: 900, zoom: true });
  const failures = findings.filter(row => !row.passed).length;
  console.log(`${findings.length - failures}/${findings.length} search states passed`);
  assert.equal(failures, 0, 'All search states retain their layout and focus');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(findings, null, 2) + '\n');
  const figures = findings.map(row => `<figure><figcaption>${row.name} · ${row.state}${row.passed ? '' : ' · FAIL'}</figcaption><a href="${row.image}"><img src="${row.image}" alt="${row.name} ${row.state}" loading="lazy"></a></figure>`);
  await fs.writeFile(path.join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OSEY search states</title><style>body{font:16px system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:24px}figure{margin:0}img{display:block;width:100%;margin-top:6px;border:1px solid #888}</style><h1>OSEY search states</h1><main>${figures.join('')}</main></html>`);
}
