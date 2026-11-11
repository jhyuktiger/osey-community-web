import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(base).hostname), 'Settings fixtures run only on loopback');
const locales = process.env.TEST_LOCALES?.split(',') || ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/analytics-settings');
const titles = { ko: '분석 설정', en: 'Analytics settings', 'zh-CN': '分析设置', ja: 'アクセス解析の設定', es: 'Configuración de analítica', id: 'Pengaturan analitik', vi: 'Cài đặt phân tích' };
const width = Number(process.env.TEST_WIDTH || 320);
const preferenceSections = [
  { heading: 'analytics-preference-heading', attribute: 'data-ga4-preference' },
  { heading: 'presence-preference-heading', attribute: 'data-presence-preference' },
];
const browser = await launchBrowser();
const errors = [], external = [], results = [];
await fs.mkdir(output, { recursive: true });

async function fixture(locale, options = {}) {
  const presence = [];
  const context = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: !options.noScript });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== new URL(base).origin) { external.push(url.href); return route.abort(); }
    // UI fixtures never write into the site's production or local counters.
    if (url.pathname === '/api/presence') {
      presence.push(route.request().method());
      return route.fulfill({ json: { available: true, active: 2, windowSeconds: 300 } });
    }
    if (url.pathname === '/api/usage') return route.fulfill({ status: 204 });
    return route.continue();
  });
  await context.addInitScript(({ dnt, gpc, blocked }) => {
    if (dnt) Object.defineProperty(navigator, 'doNotTrack', { value: dnt, configurable: true });
    if (gpc) Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    if (blocked) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Denied', 'SecurityError'); } });
  }, options);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const href = `${locale === 'ko' ? '' : '/' + locale}/analytics`;
  await page.goto(base + href, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: titles[locale], exact: true }).waitFor();
  return { context, page, href, presence };
}

function status(page, kind) {
  return page.locator(`[${preferenceSections[kind].attribute}]`);
}

function buttons(page, kind) {
  return page.locator(`[aria-labelledby="${preferenceSections[kind].heading}"] button`);
}

async function waitState(page, kind, expected) {
  await status(page, kind).and(page.locator(`[${preferenceSections[kind].attribute}="${expected}"]`)).waitFor();
}

try {
  for (const locale of locales) {
    const f = await fixture(locale);
    try {
      for (const kind of [0, 1]) {
        await waitState(f.page, kind, 'disabled');
        assert.equal(await buttons(f.page, kind).count(), 2);
      }
      assert.deepEqual(f.presence, [], 'Fresh settings do not start presence');
      await buttons(f.page, 0).first().focus();
      await f.page.keyboard.press('Enter');
      await waitState(f.page, 0, 'enabled');
      await waitState(f.page, 1, 'disabled');
      assert.deepEqual(f.presence, [], 'Enabling GA4 does not enable presence');
      const second = await f.context.newPage();
      await second.goto(base + f.href, { waitUntil: 'networkidle' });
      await waitState(second, 0, 'enabled');
      await buttons(second, 0).last().click();
      await waitState(f.page, 0, 'disabled');
      await buttons(second, 1).first().click();
      await waitState(f.page, 1, 'enabled');
      assert.equal(await buttons(f.page, 1).first().getAttribute('aria-pressed'), 'true');
      await waitState(second, 0, 'disabled');
      await buttons(second, 1).last().click();
      await waitState(f.page, 1, 'disabled');
      await second.close();
      assert.ok(await f.page.locator('.site-footer a').evaluateAll((links, href) => links.some(link => link.getAttribute('href') === href), f.href), 'Footer link preserves the selected locale');
      for (const theme of ['light', 'dark']) {
        await f.page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
        // Theme tokens animate together; audit the settled theme, not an
        // intermediate mix of light backgrounds and dark foregrounds.
        await f.page.waitForTimeout(350);
        assert.equal(await f.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `${locale}/${theme}: no horizontal overflow at ${width}px`);
        const accessibility = await new AxeBuilder({ page: f.page }).include('article').analyze();
        assert.deepEqual(accessibility.violations.filter(item => ['serious', 'critical'].includes(item.impact)).map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })), [], `${locale}/${theme}: serious accessibility issues`);
        await f.page.screenshot({ path: path.join(output, `${locale}-${theme}-${width}.png`), fullPage: true });
      }
      results.push({ locale, preference: 'independent, persistent and cross-tab', keyboard: 'Enter', themes: ['light', 'dark'], width });
    } finally { await f.context.close(); }
  }
  for (const [options, want] of [[{ dnt: '1' }, 'signal'], [{ dnt: 'yes' }, 'signal'], [{ gpc: true }, 'signal'], [{ blocked: true }, 'unavailable']]) {
    const f = await fixture(locales[0], options);
    try {
      for (const kind of [0, 1]) await waitState(f.page, kind, want);
      for (const button of await f.page.locator('article button').all()) assert.equal(await button.isDisabled(), true);
      assert.deepEqual(f.presence, []);
      results.push({ options, state: want, buttons: 'disabled' });
    } finally { await f.context.close(); }
  }
  const f = await fixture(locales[0], { noScript: true });
  try {
    for (const kind of [0, 1]) assert.equal(await status(f.page, kind).count(), 1, 'Both settings are rendered on the server');
    assert.ok((await f.page.locator('article noscript').first().innerText()).length > 20, 'No-JavaScript fallback explains browser privacy controls');
    results.push({ noScript: 'disclosure and fallback available' });
  } finally { await f.context.close(); }
  assert.deepEqual(errors, []);
  assert.deepEqual(external.filter(url => /google-analytics|googletagmanager/.test(url)), [], 'Settings pages never load GA4');
  console.log(`PASS analytics settings: ${results.length} cases; no app errors or Google SDK requests`);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors, external }, null, 2) + '\n');
}
