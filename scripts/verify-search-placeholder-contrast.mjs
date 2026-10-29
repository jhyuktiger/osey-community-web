import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { LOCALES, localePath } from '../src/i18n/locales.ts';

// Removing the authored search placeholder rule must fail the dark-theme cases.
// Measure the rendered pseudo-element against its composited ancestor backgrounds;
// no stylesheet injection, source matching, or production color constants are used.
const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:7603').replace(/\/$/, '');
assertLocalThemeFixture(base);
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || `test-results/academy-entry-refinement/task3/${engine}`);
const locales = (process.env.TEST_LOCALES || LOCALES.join(',')).split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const themes = (process.env.TEST_THEMES || 'light,dark').split(',');
const pattern = process.env.TEST_CASE_PATTERN ? new RegExp(process.env.TEST_CASE_PATTERN) : null;
assert.ok(locales.every(locale => LOCALES.includes(locale)));
assert.ok(widths.every(width => Number.isInteger(width) && width > 0));
assert.ok(themes.every(theme => ['light', 'dark'].includes(theme)));
const surfaces = [
  { name: 'home', route: '/', selector: '#home-search' },
  { name: 'guides', route: '/guides', selector: '#guide-search' },
  { name: 'FAQ', route: '/support', selector: '#faq-search' },
  { name: 'Academy', route: '/academy', selector: '#academy-search' },
  { name: 'integrated-dialog', route: '/', selector: '#global-search-input', dialog: true },
];
const report = { base, engine, results: [], measurements: [], errors: [], blocked: [], limits: ['Loopback browser viewport emulation; no physical device, clipboard, mail, media playback, or external service interaction.'] };
await fs.mkdir(output, { recursive: true });
let browser;

async function measure(input) {
  return input.evaluate(element => {
    const style = getComputedStyle(element), placeholder = getComputedStyle(element, '::placeholder');
    const rgba = color => {
      const match = color.match(/^rgba?\(([^)]+)\)$/);
      if (!match) throw new Error(`Unsupported computed color: ${color}`);
      const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
      if (parts.length === 3) parts.push(1);
      return parts;
    };
    const composite = (front, back) => front.slice(0, 3).map((channel, i) => channel * front[3] + back[i] * (1 - front[3]));
    const ancestors = [];
    for (let current = element; current; current = current.parentElement) ancestors.unshift(current);
    let background = [255, 255, 255];
    for (const ancestor of ancestors) {
      const computed = getComputedStyle(ancestor);
      if (computed.backgroundImage !== 'none' || Number(computed.opacity) !== 1) throw new Error('Contrast measurement requires solid backgrounds and opaque input ancestors');
      background = composite(rgba(computed.backgroundColor), background);
    }
    const foreground = rgba(placeholder.color);
    foreground[3] *= Number(placeholder.opacity);
    const effectiveForeground = composite(foreground, background);
    const luminance = rgb => rgb.map(channel => channel / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4).reduce((sum, channel, i) => sum + channel * [.2126, .7152, .0722][i], 0);
    const l1 = luminance(effectiveForeground), l2 = luminance(background);
    const labels = [...(element.labels || [])].map(label => label.textContent.trim()).join(' ');
    return {
      placeholder: element.placeholder, placeholderColor: placeholder.color, placeholderOpacity: Number(placeholder.opacity),
      background, effectiveForeground, contrast: (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05),
      value: element.value, disabled: element.disabled, name: element.getAttribute('aria-label') || labels,
      fontSize: style.fontSize, placeholderFontSize: placeholder.fontSize, valueColor: style.color,
      focus: { outline: style.outline, outlineOffset: style.outlineOffset, boxShadow: style.boxShadow },
    };
  });
}

async function check(locale, width, theme, surface) {
  const name = `${locale} ${width} ${theme} ${surface.name}`;
  if (pattern && !pattern.test(name)) return;
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false });
  let page, failure;
  try {
    await protectThemeFixture(context);
    await context.addInitScript(theme => { localStorage.setItem('odyssey-concept-theme', theme); }, theme);
    // This later route is deliberately stricter than the shared theme fixture:
    // only same-origin loopback GET/HEAD assets and documents may leave the page.
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      const reason = !['GET', 'HEAD'].includes(request.method()) ? 'mutation'
        : /\/api(?:\/|$)/i.test(url.pathname) || /cloudflareinsights|google-analytics|googletagmanager|\/cdn-cgi\/rum/i.test(url.hostname + url.pathname) ? 'API-or-telemetry'
        : url.origin !== origin || request.resourceType() === 'media' || /\.pdf$/i.test(url.pathname) ? 'external-or-media' : null;
      if (!reason) return route.continue();
      report.blocked.push({ case: name, method: request.method(), url: url.href, reason });
      return route.abort('blockedbyclient');
    });
    page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => report.errors.push({ case: name, message: error.stack }));
    page.on('response', response => { if (new URL(response.url()).origin === origin && response.status() >= 400) report.errors.push({ case: name, url: response.url(), status: response.status() }); });
    await assertDocumentResponse(await navigateDocument(page, base + localePath(surface.route, locale), { waitUntil: 'networkidle' }), surface.route);
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 5000 });
    if (surface.dialog) {
      await page.locator('.global-search-toggle').click();
      await page.locator('#global-search-dialog[open]').waitFor();
    }
    const input = page.locator(surface.selector);
    await input.waitFor();
    await page.waitForFunction(selector => !document.querySelector(selector)?.disabled, surface.selector);
    const entry = await measure(input);
    report.measurements.push({ case: name, state: 'empty', ...entry });
    // Record screenshot and measurements before assertions so the original RED is retained.
    if (process.env.TEST_SCREENSHOTS !== '0' && (locale === 'ko' || entry.contrast < 4.5)) {
      await input.screenshot({ path: path.join(output, `${name.replaceAll(' ', '-')}.png`), animations: 'disabled' });
    }
    assert.ok(entry.placeholder && entry.name, 'Search retains its hint and accessible name');
    assert.equal(entry.value, '');
    assert.equal(entry.disabled, false);
    assert.equal(entry.placeholderFontSize, entry.fontSize, 'Hint retains the input text size');
    assert.ok(entry.contrast >= 4.5, `${surface.selector}: placeholder contrast ${entry.contrast.toFixed(4)}:1 is below 4.5:1 (${entry.placeholderColor}, background ${entry.background.join(', ')})`);
    assert.equal(entry.placeholderOpacity, 1, 'Search hint remains fully opaque');
    await input.fill('node');
    assert.equal(await input.inputValue(), 'node', 'Typing preserves the exact query');
    assert.equal(await input.evaluate(element => document.activeElement === element), true, 'Typing retains input focus');
    const typed = await measure(input);
    assert.equal(typed.valueColor, entry.valueColor, 'Placeholder styling does not alter entered text');
    assert.equal(typed.fontSize, entry.fontSize);
    assert.equal(typed.name, entry.name);
    await input.fill('');
    const cleared = await measure(input);
    assert.ok(cleared.contrast >= 4.5, 'Clearing restores a readable hint while focused');
    report.measurements.push({ case: name, state: 'cleared-focused', ...cleared });
    if (surface.dialog) {
      await pressKey(page, 'Escape');
      assert.equal(await page.locator('#global-search-dialog').evaluate(element => element.open), false);
      assert.equal(await page.locator('.global-search-toggle').evaluate(element => document.activeElement === element), true, 'Dialog dismissal restores opener focus');
    }
  } catch (error) { failure = error; }
  finally {
    try { if (page && !page.isClosed()) await waitForDocumentRequests(page); } catch (error) { failure ||= error; }
    try { await context.close(); } catch (error) { failure ||= error; }
    report.results.push({ name, status: failure ? 'FAIL' : 'PASS', ...(failure ? { message: failure.stack } : {}) });
    if (failure) process.exitCode = 1;
    console.log(`${failure ? 'FAIL' : 'PASS'} ${name}${failure ? ': ' + failure.message : ''}`);
  }
}

try {
  browser = await launchBrowser();
  report.browser = { engine: browser.browserType().name(), version: browser.version() };
  for (const locale of locales) for (const width of locale === 'ko' ? widths : widths.filter(value => value === 390)) for (const theme of themes) for (const surface of surfaces) await check(locale, width, theme, surface);
  assert.ok(report.results.length > 0, 'At least one case must execute');
  assert.deepEqual(report.errors, [], 'No browser runtime or local HTTP errors');
  assert.deepEqual(report.blocked.filter(item => item.reason !== 'external-or-media'), [], 'No API, telemetry, or mutation attempts');
} catch (error) { report.errors.push({ message: error.stack }); process.exitCode = 1; }
finally {
  if (browser) await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ checks: report.results.length, passed: report.results.filter(result => result.status === 'PASS').length, failed: report.results.filter(result => result.status === 'FAIL').length, errors: report.errors.length }));
}
