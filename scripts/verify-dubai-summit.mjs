import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';
import { getDubaiSummit } from '../src/i18n/dubai-summit.ts';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3112').replace(/\/$/u, '');
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/dubai-summit/' + engine);
const locales = ['ko', 'en', 'zh-CN', 'ja', 'vi', 'es', 'id'];
const sourceUrls = {
  ko: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd228061b39ad73277667e5a?source=copy_link',
  en: 'https://global-odyssey.notion.site/ODYSSEY-Global-VIP-Node-Leaders-Summit-Dubai-Event-Highlights-Recap-415f7eb8fd2280eba43ecab944c45423?source=copy_link',
  'zh-CN': 'https://global-odyssey.notion.site/ODYSSEY-VIP-411f7eb8fd22808f852df4595fe82c80?source=copy_link',
  ja: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd2280959cc1c8e4ab492c63?source=copy_link',
  vi: 'https://global-odyssey.notion.site/ODYSSEY-H-i-ngh-Th-l-nh-Node-VIP-To-n-c-u-t-i-Dubai-Nh-n-l-i-nh-ng-kho-nh-kh-c-n-i-b-t-415f7eb8fd228028881bec0fe497346b?source=copy_link',
};
const fallbackBadges = { es: 'Original: inglés', id: 'Asli: Inggris' };
const results = [], errors = [], measurements = [];
const browser = await launchBrowser();
await fs.mkdir(output, { recursive: true });

function localPath(locale, route) {
  return locale === 'ko' ? route : '/' + locale + (route === '/' ? '' : route);
}

async function fixture(width, theme) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, isMobile: width <= 640, hasTouch: width <= 640,
    colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block',
    extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' },
  });
  context.setDefaultTimeout(8000);
  await context.addInitScript(theme => {
    localStorage.setItem('odyssey-concept-theme', theme);
    localStorage.setItem('osey-unlocked', '3');
    localStorage.setItem('osey-rate-seoul', '2');
    Object.defineProperty(navigator, 'doNotTrack', { configurable: true, get: () => '1' });
    Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, get: () => true });
  }, theme);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const readOnly = ['GET', 'HEAD'].includes(request.method()) && url.origin === origin;
    const excluded = /^\/(?:api|cdn-cgi)(?:\/|$)/u.test(url.pathname) || request.resourceType() === 'media';
    return readOnly && !excluded ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return { context, page };
}

async function ready(page, locale) {
  await page.locator('.global-search-toggle:not(:disabled)').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
}

async function go(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + localPath(locale, route), { waitUntil: 'domcontentloaded' }), route);
  await ready(page, locale);
}

async function fit(page, selector) {
  const geometry = await page.locator(selector).evaluate(node => {
    const box = node.getBoundingClientRect();
    return { viewport: innerWidth, documentWidth: document.documentElement.scrollWidth, left: box.left, right: box.right, client: node.clientWidth, scroll: node.scrollWidth };
  });
  assert.ok(geometry.documentWidth <= geometry.viewport + 1, 'No document overflow');
  assert.ok(geometry.left >= -1 && geometry.right <= geometry.viewport + 1, 'The recap fits the viewport');
  assert.ok(geometry.scroll <= geometry.client + 1, 'The recap text does not overflow');
  measurements.push({ url: page.url(), ...geometry });
}

async function keyboardFocus(page, link) {
  await link.scrollIntoViewIfNeeded();
  await link.focus();
  await pressKey(page, 'Tab');
  await pressKey(page, 'Shift+Tab');
  assert.equal(await link.evaluate(node => document.activeElement === node && node.matches(':focus-visible')), true, 'Recap link receives visible keyboard focus');
  const focus = await link.evaluate(node => ({ style: getComputedStyle(node).outlineStyle, width: parseFloat(getComputedStyle(node).outlineWidth) }));
  assert.notEqual(focus.style, 'none');
  assert.ok(focus.width > 0);
}

async function externalLink(link, locale) {
  const expectedLanguage = locale === 'es' || locale === 'id' ? 'en' : locale;
  assert.equal(getDubaiSummit(locale).sourceLanguage, expectedLanguage);
  assert.equal(await link.getAttribute('href'), sourceUrls[expectedLanguage], 'The source URL matches the supplied language');
  assert.equal(await link.getAttribute('target'), '_blank');
  const rel = (await link.getAttribute('rel') || '').split(/\s+/u);
  assert.ok(rel.includes('noopener') && rel.includes('noreferrer'));
}

async function homeRecap(page, locale) {
  const row = page.locator('[data-dubai-summit-home]');
  const link = row.locator('a');
  await row.waitFor();
  assert.equal(await link.count(), 1, 'Home offers one recap destination');
  await externalLink(link, locale);
  assert.equal(await row.locator('strong').innerText(), getDubaiSummit(locale).homeLabel);
  const badge = row.locator('[data-media-language]');
  assert.equal(await badge.getAttribute('data-media-language'), getDubaiSummit(locale).sourceLanguage);
  if (fallbackBadges[locale]) assert.equal(await badge.innerText(), fallbackBadges[locale]);
  await fit(page, '[data-dubai-summit-home]');
  return link;
}

async function aboutRecap(page, locale) {
  const section = page.locator('#dubai-summit[data-dubai-summit-recap]');
  await section.waitFor();
  assert.equal(await section.locator('h2').innerText(), getDubaiSummit(locale).title);
  assert.equal(await section.locator('a[href]').count(), 1, 'About offers one recap destination');
  await externalLink(section.locator('a[href]'), locale);
  const badge = section.locator('[data-media-language]');
  assert.equal(await badge.getAttribute('data-media-language'), getDubaiSummit(locale).sourceLanguage);
  if (fallbackBadges[locale]) assert.equal(await badge.innerText(), fallbackBadges[locale]);
  await fit(page, '#dubai-summit');
  return section;
}

async function assertSaved(page) {
  assert.deepEqual(await page.evaluate(() => ({
    ports: localStorage.getItem('osey-unlocked'),
    stars: localStorage.getItem('osey-rate-seoul'),
  })), { ports: '3', stars: '2' });
}

async function check(name, width, theme, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  const { context, page } = await fixture(width, theme);
  try {
    await run(page);
    await assertSaved(page);
    results.push({ name, width, theme, status: 'PASS' });
    console.log('PASS', engine, name, width, theme);
  } catch (error) {
    results.push({ name, width, theme, status: 'FAIL', error: error.stack, url: page.url() });
    console.error('FAIL', engine, name, width, theme, error.message);
    const namePart = name.replace(/[^a-z0-9-]/giu, '-');
    await page.screenshot({ path: path.join(output, namePart + '-' + width + '-' + theme + '-failure.png') });
    process.exitCode = 1;
  } finally { await context.close(); }
}

try {
  const matrix = locales.map(locale => ({ locale, width: 320, theme: 'light' }));
  for (const locale of ['ko', 'es']) {
    matrix.push({ locale, width: 320, theme: 'dark' });
    for (const theme of ['light', 'dark']) matrix.push({ locale, width: 1440, theme });
  }
  for (const { locale, width, theme } of matrix) {
    await check('layout-' + locale, width, theme, async page => {
      await go(page, locale, '/');
      await keyboardFocus(page, await homeRecap(page, locale));
      await go(page, locale, '/about');
      await aboutRecap(page, locale);
      const jump = page.locator('nav a[href="#dubai-summit"]');
      assert.equal(await jump.innerText(), getDubaiSummit(locale).navigationLabel);
      await jump.focus();
      await pressKey(page, 'Enter');
      await page.waitForFunction(() => location.hash === '#dubai-summit' && document.activeElement?.id === 'dubai-summit');
      await page.waitForFunction(() => {
        const box = document.getElementById('dubai-summit').getBoundingClientRect();
        return box.top >= document.querySelector('.site-header').getBoundingClientRect().bottom - 1 && box.top < innerHeight - 40;
      });
      await keyboardFocus(page, page.locator('#dubai-summit a[href]'));
      await fit(page, '#dubai-summit');
      await page.locator('#dubai-summit').screenshot({ path: path.join(output, locale + '-' + width + '-' + theme + '.png') });
    });
  }

  for (const width of [390, 1440]) {
    await check('header-language-round-trip', width, 'light', async page => {
      await go(page, 'ko', '/');
      await homeRecap(page, 'ko');
      for (const locale of ['en', 'zh-CN', 'ja', 'vi', 'es', 'id', 'ko']) {
        await page.locator('header [data-language-switcher] > summary').click();
        const picker = page.locator(width <= 760 ? '#language-dialog[open]' : 'header [data-language-switcher][open]');
        await picker.waitFor({ state: 'visible' });
        await picker.locator('nav a[lang="' + locale + '"]').click();
        await page.waitForURL(base + localPath(locale, '/'));
        await ready(page, locale);
        await homeRecap(page, locale);
      }
    });
    for (const [locale, query] of [['ko', '두바이'], ['en', 'Dubai']]) {
      await check('search-return-' + locale, width, 'light', async page => {
        const route = '/search?' + new URLSearchParams({ q: query });
        const url = base + localPath(locale, route);
        await go(page, locale, route);
        await page.waitForFunction(query => document.getElementById('search-page-query')?.value === query, query);
        const result = page.locator('#search-page-result-page-about');
        await result.waitFor();
        await result.scrollIntoViewIfNeeded();
        await result.focus();
        const offset = await result.evaluate(node => node.getBoundingClientRect().top);
        await pressKey(page, 'Enter');
        await page.waitForURL(value => value.pathname === localPath(locale, '/about'));
        await aboutRecap(page, locale);
        await page.goBack();
        await page.waitForURL(url);
        await page.waitForFunction(() => document.activeElement?.id === 'search-page-result-page-about');
        assert.equal(await page.locator('#search-page-query').inputValue(), query);
        assert.ok(Math.abs(await result.evaluate(node => node.getBoundingClientRect().top) - offset) < 15, 'Native Back restores the chosen result position');
      });
    }
  }
  assert.deepEqual(errors, [], 'No browser runtime errors');
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'report.json'), JSON.stringify({ base, engine, results, errors, measurements }, null, 2));
}
