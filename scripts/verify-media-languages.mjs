import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/media-languages');
const allLocales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const locales = (process.env.TEST_LOCALES || allLocales.join(',')).split(',').map(value => value.trim());
const widths = (process.env.TEST_WIDTHS || '320,390,1440').split(',').map(Number);
assert.ok(locales.length && locales.every(locale => allLocales.includes(locale)), 'TEST_LOCALES contains supported editions');
assert.ok(widths.length && widths.every(width => Number.isInteger(width) && width >= 320), 'TEST_WIDTHS contains viewport widths of at least 320px');

// Expectations describe the supplied media, independently of the UI's page edition.
// The V5 deck contains some English; the account guide and published EP01/EP02 are Korean.
const sources = [
  { id: 'odyssey-v5', href: '/sources/odyssey-v5.pdf', language: 'ko-en', pages: 55 },
  { id: 'account-guide', href: '/sources/account-guide.pdf', language: 'ko', pages: 13 },
];
const wording = {
  ko: { video: '영상: 한국어', ko: '원문: 한국어', 'ko-en': '원문: 한국어 · 일부 영어' },
  en: { video: 'Video: Korean', ko: 'Original: Korean', 'ko-en': 'Original: Korean · some English' },
  'zh-CN': { video: '视频：韩语', ko: '原文：韩语', 'ko-en': '原文：韩语 · 部分英语' },
  ja: { video: '動画：韓国語', ko: '原文：韓国語', 'ko-en': '原文：韓国語 · 一部英語' },
  es: { video: 'Vídeo: coreano', ko: 'Original: coreano', 'ko-en': 'Original: coreano · partes en inglés' },
  id: { video: 'Video: Korea', ko: 'Asli: Korea', 'ko-en': 'Asli: Korea · sebagian Inggris' },
  vi: { video: 'Video: tiếng Hàn', ko: 'Bản gốc: tiếng Hàn', 'ko-en': 'Bản gốc: tiếng Hàn · một phần tiếng Anh' },
};
const videoUrl = 'https://www.youtube.com/watch?v=lgdE_U85d4I';
const embedUrl = 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I';
const readingKey = 'odyssey-osey-reading-progress-v1';
const results = [], measurements = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

const routeFor = (locale, route = '') => `${locale === 'ko' ? '' : '/' + locale}${route}` || '/';
const languageLabel = (scope, kind, language) => scope.locator(`[data-media-kind="${kind}"][data-media-language="${language}"]`);

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try {
    await run();
    results.push({ name, status: 'PASS' });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: 'FAIL', message: error.stack });
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

async function runMatrix(cases, run) {
  let next = 0;
  // Independent contexts keep the full locale/viewport matrix bounded without
  // shortening the shared request-settling deadlines.
  await Promise.all(Array.from({ length: Math.min(2, cases.length) }, async () => {
    while (next < cases.length) await run(cases[next++]);
  }));
}

async function fixture(width, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled });
  context.setDefaultTimeout(5000);
  // This substitutes only third-party transport. It does not test live playback,
  // audio, captions or dubbing, and leaves local documents/assets and settling real.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) {
      errors.push({ url: response.url(), status: response.status() });
    }
  });
  return { context, page };
}

async function go(page, locale, route) {
  const destination = routeFor(locale, route);
  await assertDocumentResponse(await navigateDocument(page, base + destination, { waitUntil: 'networkidle' }), destination);
  assert.equal(await page.locator('html').getAttribute('lang'), locale, 'Document edition remains separate from media language');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, `${destination}: no horizontal overflow`);
}

async function verifyLabel(scope, locale, kind, language) {
  const label = languageLabel(scope, kind, language);
  assert.equal(await label.count(), 1, 'Each media item exposes its own original language once');
  assert.equal(await label.isVisible(), true, 'The source language is visible before opening media');
  assert.equal((await label.innerText()).trim(), wording[locale][kind === 'video' ? 'video' : language]);
  const bounds = await label.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, right: rect.right, width: rect.width, height: rect.height, viewport: innerWidth };
  });
  assert.ok(bounds.width > 0 && bounds.height > 0 && bounds.x >= -1 && bounds.right <= bounds.viewport + 1, 'The language label reflows without clipping');
  return label;
}

async function accessibleText(control) {
  return control.evaluate(element => {
    const references = attribute => (element.getAttribute(attribute) || '').split(/\s+/).filter(Boolean)
      .map(id => document.getElementById(id)?.textContent || '').join(' ');
    const name = references('aria-labelledby') || element.getAttribute('aria-label') || element.getAttribute('title') || element.textContent || '';
    return `${name} ${references('aria-describedby')}`.replace(/\s+/g, ' ').trim();
  });
}

async function verifyDescription(control, expected) {
  const description = await control.evaluate(element => (element.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean)
    .map(id => document.getElementById(id)?.textContent || '').join(' ').replace(/\s+/g, ' ').trim());
  assert.ok(description.includes(expected), 'The control describes its actual media language for assistive technology');
}

async function verifyExternal(control, href) {
  assert.equal(await control.getAttribute('href'), href, 'Original media destination is preserved');
  assert.equal(await control.getAttribute('target'), '_blank');
  assert.match(await control.getAttribute('rel'), /\bnoopener\b/);
  assert.match(await control.getAttribute('rel'), /\bnoreferrer\b/);
}

async function capture(page, scope, locale, width, name) {
  await scope.scrollIntoViewIfNeeded();
  for (const image of await scope.locator('img').all()) {
    if (!await image.isVisible()) continue;
    // A large resource list can extend past the viewport. Trigger each lazy
    // image separately, then verify its real pixels before capturing the list.
    await image.scrollIntoViewIfNeeded();
    const element = await image.elementHandle();
    try {
      await page.waitForFunction(image => image.complete && image.naturalWidth > 0, element, { timeout: 5000 });
      await image.evaluate(image => Promise.race([
        image.decode(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Screenshot image did not decode within 5000ms')), 5000)),
      ]));
    } finally { await element.dispose(); }
  }
  await scope.scrollIntoViewIfNeeded();
  await scope.screenshot({ path: path.join(output, `${locale}-${width}-${name}.png`) });
}

async function verifyVideo(page, locale, width, screenshots = true) {
  const iframe = page.locator('.youtube-player iframe');
  assert.equal(await iframe.count(), 1, 'Published EP01 embeds immediately without a launch gate');
  assert.equal(await iframe.getAttribute('src'), embedUrl);
  const section = iframe.locator('xpath=ancestor::section[1]');
  const label = await verifyLabel(section, locale, 'video', 'ko');
  const placement = await label.evaluate(element => {
    const frame = document.querySelector('.youtube-player iframe').getBoundingClientRect();
    return { labelBottom: element.getBoundingClientRect().bottom, frameTop: frame.top };
  });
  assert.ok(placement.labelBottom <= placement.frameTop, 'Language is available before the embedded player');
  const external = section.locator(`a[href="${videoUrl}"]`);
  await verifyExternal(external, videoUrl);
  await verifyDescription(external, wording[locale].video);
  await verifyDescription(iframe, wording[locale].video);
  assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'), false);
  assert.equal((await iframe.getAttribute('allow') || '').split(';').some(value => value.trim() === 'autoplay'), false);
  const box = await iframe.boundingBox();
  assert.ok(Math.abs(box.width / box.height - 9 / 16) < 0.02, 'The original portrait presentation is preserved');
  measurements.push({ locale, width, media: 'EP01', ...placement, widthPixels: box.width, heightPixels: box.height });
  assert.equal(await page.locator('a[href="#lesson-summary"]').count(), 1, 'The native summary shortcut remains available');
  if (screenshots) await capture(page, section, locale, width, 'ep01');
}

async function verifyResources(page, locale, width, { lightbox = false, screenshots = true, javaScriptEnabled = true } = {}) {
  const list = page.locator('.source-preview-list');
  assert.equal(await page.locator('.source-preview').count(), 2, 'Both supplied PDF items remain separate');
  assert.equal(await page.locator('dialog[open]').count(), 0, 'Language is shown while the original and preview remain unopened');
  for (const source of sources) {
    const card = page.locator('.source-preview').filter({ has: page.locator(`.source-preview-action[href="${source.href}"]`) });
    const label = await verifyLabel(card, locale, 'document', source.language);
    assert.equal(await label.getAttribute('id'), `${source.id}-language`, 'Controls share a stable language description for the correct resource');
    const original = card.locator('.source-preview-action');
    const cover = card.locator('.source-preview-cover-link');
    await verifyExternal(original, source.href);
    await verifyExternal(cover, source.href);
    await verifyDescription(original, wording[locale][source.language]);
    await verifyDescription(cover, wording[locale][source.language]);
    if (javaScriptEnabled) {
      const opener = card.locator('.source-preview-enlarge');
      await opener.waitFor({ state: 'visible' });
      await verifyDescription(opener, wording[locale][source.language]);
      if (lightbox) {
        await opener.focus();
        await pressKey(page, 'Enter');
        const dialog = page.locator('#resource-lightbox');
        await dialog.waitFor({ state: 'visible' });
        assert.equal(await dialog.evaluate(element => element.matches(':modal')), true);
        const modalLabel = await verifyLabel(dialog, locale, 'document', source.language);
        const modalLink = dialog.locator(`a[href="${source.href}"]`);
        await verifyExternal(modalLink, source.href);
        assert.ok((await dialog.locator('#resource-lightbox-kind').innerText()).includes(String(source.pages)), 'Preview retains the correct page count');
        assert.ok((await modalLabel.innerText()).includes(wording[locale][source.language]), 'Enlarging preserves the source language, independently of edition');
        assert.ok(await dialog.evaluate(element => element.contains(document.activeElement)), 'Keyboard opening places focus inside the preview');
        await pressKey(page, 'Escape');
        await dialog.waitFor({ state: 'hidden' });
        // Native close() hides the dialog before the queued close event and
        // React effect cleanup restore scrolling and the original opener.
        const openerElement = await opener.elementHandle();
        try {
          await page.waitForFunction(element => document.body.style.overflow === '' && document.activeElement === element, openerElement, { timeout: 5000 });
        } finally { await openerElement.dispose(); }
        assert.equal(await opener.evaluate(element => element === document.activeElement), true, 'Closing restores the exact media opener');
        assert.equal(await page.evaluate(() => document.body.style.overflow), '', 'Closing releases background scrolling');
      }
    }
  }
  if (screenshots) await capture(page, list, locale, width, 'resources');
}

try {
  await runMatrix(locales.flatMap(locale => widths.map(width => ({ locale, width }))), async ({ locale, width }) => {
    await check(`${locale} ${width}: published media states the actual source language before opening`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '');
        const hero = page.locator('.hero-feature');
        await verifyLabel(hero, locale, 'video', 'ko');
        assert.equal(await hero.getAttribute('href'), routeFor(locale, '/academy/01'));
        assert.ok((await accessibleText(hero)).includes(wording[locale].video), 'The featured lesson exposes its language alongside its accessible name');
        await capture(page, hero, locale, width, 'home');

        await go(page, locale, '/academy');
        const row = page.locator('[data-lesson-id="01"]');
        await verifyLabel(row, locale, 'video', 'ko');
        const lessonLink = row.locator('.lesson-link');
        assert.ok((await accessibleText(lessonLink)).includes(wording[locale].video), 'Academy exposes language before selecting EP01');
        assert.equal(await lessonLink.getAttribute('href').then(value => new URL(value, base).pathname), routeFor(locale, '/academy/01'));
        assert.equal(await page.locator('[data-lesson-id]:not([data-lesson-id="01"]):not([data-lesson-id="05"]):not([data-lesson-id="03"]):not([data-lesson-id="04"]):not([data-lesson-id="06"]) [data-media-kind="video"]').count(), 0, 'Unpublished videos are not assigned a language badge');

        await go(page, locale, '/academy/01');
        await verifyVideo(page, locale, width);
        assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), null, 'Viewing the media information never marks learning read');

        await go(page, locale, '/academy/02');
        assert.equal(await page.locator('iframe').count(), 0, 'Unpublished lesson has no invented player');
        assert.equal(await page.locator('[data-media-kind="video"]').count(), 0, 'Unpublished lesson has no invented video language');
        assert.equal(await page.locator('#lesson-summary').count(), 1, 'Its available learning summary is preserved');

        await go(page, locale, '/support#resources-title');
        await verifyResources(page, locale, width, { lightbox: width === widths[0] });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  });

  await runMatrix(locales.filter(value => value === 'ko' || value === 'es').flatMap(locale => widths.filter(value => value === 390 || value === 1440).map(width => ({ locale, width }))), async ({ locale, width }) => {
    await check(`${locale} ${width}: direct PDF actions identify the correct original before leaving`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const route of ['/about', '/start', '/guides/signup-guide', '/nodes', '/staking', '/guides/node-basics']) {
          await go(page, locale, route);
          const links = page.locator('main a[href^="/sources/"][href*=".pdf"]');
          assert.ok(await links.count() > 0, `${route}: existing direct PDF links remain available`);
          for (const link of await links.all()) {
            const href = await link.getAttribute('href');
            const source = sources.find(item => item.href === href.split('#')[0]);
            assert.ok(source, `${route}: the action still opens a supplied PDF`);
            await verifyExternal(link, href);
            assert.ok((await accessibleText(link)).includes(wording[locale][source.language]), `${route}: the direct action names its actual source language`);
            await verifyLabel(link, locale, 'document', source.language);
          }
        }
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  });

  for (const locale of locales.filter(value => value === 'ko' || value === 'es')) {
    await check(`${locale} 320: media language and original actions work without JavaScript`, async () => {
      const { context, page } = await fixture(320, false);
      try {
        await go(page, locale, '');
        await verifyLabel(page.locator('.hero-feature'), locale, 'video', 'ko');
        await go(page, locale, '/academy/01');
        await verifyVideo(page, locale, 320, false);
        await go(page, locale, '/support#resources-title');
        await verifyResources(page, locale, 320, { screenshots: false, javaScriptEnabled: false });
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  await check('media language flows have no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, results, measurements, errors }, null, 2) + '\n');
}
