import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { assertDocumentResponse, launchBrowser, navigateDocument, waitForDocumentRequests } from './browser-engine.mjs';

const base = (process.env.TEST_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/discovery-ep02');
const locales = (process.env.TEST_LOCALES || 'ko,en,zh-CN,ja,es,id').split(',');
const widths = (process.env.TEST_WIDTHS || '390,1440').split(',').map(Number);
const countLabels = {
  ko: '학습 요약 8편 · 영상 5편 공개', en: '8 lesson summaries · 5 videos available',
  'zh-CN': '学习摘要 8 篇 · 已发布视频 5 部', ja: '学習要約 8 編 · 動画 5 本公開',
  es: '8 resúmenes · 5 vídeos publicados', id: '8 ringkasan pelajaran · 5 video tersedia',
};
const languageLabels = {
  ko: '영상: 한국어', en: 'Video: Korean', 'zh-CN': '视频：韩语',
  ja: '動画：韓国語', es: 'Vídeo: coreano', id: 'Video: Korea',
};
// The uploaded EP.02 covers nodes, whose existing learning guide has ID 05.
// Video publication never migrates or reassigns the reader's saved guide IDs.
const guide = '/academy/05';
const embed = 'https://www.youtube-nocookie.com/embed/ZnJChR1Oc10';
const watch = 'https://www.youtube.com/watch?v=ZnJChR1Oc10';
const readingKey = 'odyssey-osey-reading-progress-v1';
const savedKey = 'odyssey-osey-saved-guides-v1';
const routeFor = (locale, route) => `${locale === 'ko' ? '' : '/' + locale}${route}`;
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();

async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.stack }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

async function fixture(width, javaScriptEnabled = true) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled,
    storageState: { cookies: [], origins: [{ origin: new URL(base).origin, localStorage: [
      { name: readingKey, value: '["01"]' }, { name: savedKey, value: '["node-basics"]' },
    ] }] },
  });
  context.setDefaultTimeout(5000);
  // Only YouTube's transport is replaced. Local rendering, routes, state and
  // request-settling remain real; these checks do not assert live playback.
  await context.route('https://www.youtube-nocookie.com/embed/*', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Player transport fixture</title><body>Player</body></html>',
  }));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push({ url: page.url(), message: error.message }));
  page.on('response', response => {
    if (new URL(response.url()).origin === new URL(base).origin && response.status() >= 400) errors.push({ url: response.url(), status: response.status() });
  });
  return { context, page };
}

async function go(page, locale, route) {
  await assertDocumentResponse(await navigateDocument(page, base + routeFor(locale, route), { waitUntil: 'networkidle' }));
  assert.equal(await page.locator('html').getAttribute('lang'), locale);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Edition does not overflow horizontally');
}

async function verifyVideo(page, locale) {
  const iframe = page.locator('.youtube-player iframe');
  assert.equal(await iframe.count(), 1, 'EP.02 immediately renders its real player');
  assert.equal(await iframe.getAttribute('src'), embed);
  assert.match(await iframe.getAttribute('title'), /EP\.02/);
  if (locale === 'ko') assert.equal(await iframe.getAttribute('title'), '노드, 도대체 뭘 사는 걸까요? | EP.02');
  assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'), false);
  assert.equal((await iframe.getAttribute('allow')).split(';').some(value => value.trim() === 'autoplay'), false);
  const label = page.locator('#video-original-language');
  assert.equal((await label.innerText()).trim(), languageLabels[locale]);
  assert.equal(await label.getAttribute('data-media-language'), 'ko');
  assert.equal(await iframe.getAttribute('aria-describedby'), 'video-original-language');
  const external = page.locator(`a[href="${watch}"]`);
  assert.equal(await external.count(), 1);
  assert.equal(await external.getAttribute('target'), '_blank');
  assert.match(await external.getAttribute('rel'), /noopener/);
  const bounds = await iframe.boundingBox();
  assert.ok(Math.abs(bounds.width / bounds.height - 9 / 16) < 0.02, 'Original portrait ratio is preserved');
  assert.equal(await page.locator('article#lesson-summary').count(), 1);
  assert.equal(await page.locator('a[href="#lesson-summary"]').count(), 1);
}

try {
  for (const locale of locales) for (const width of widths) {
    await check(`${locale} ${width}: EP02 discovery player and existing learning state`, async () => {
      const { context, page } = await fixture(width);
      try {
        await go(page, locale, '/academy');
        assert.equal((await page.locator('.academy-note').innerText()).trim(), countLabels[locale]);
        assert.equal(await page.locator('[data-lesson-id] [data-media-kind="video"]').count(), 5);
        assert.equal(await page.locator('[data-lesson-id="02"] [data-media-kind="video"]').count(), 0, 'OneAI guide remains separate from the node video');
        await page.locator('#academy-search').fill('EP.02');
        await page.waitForFunction(() => document.querySelectorAll('.lesson-list article').length === 1);
        const row = page.locator('[data-lesson-id="05"]');
        assert.equal((await row.locator('[data-media-kind="video"]').innerText()).trim(), languageLabels[locale]);
        await row.screenshot({ path: path.join(output, `${locale}-${width}-academy-row.png`) });
        await row.locator('.lesson-link').click();
        await page.waitForURL(url => url.pathname === routeFor(locale, guide));
        await verifyVideo(page, locale);
        const videoTitle = await page.locator('.youtube-player iframe').getAttribute('title');
        const button = page.locator('.reading-progress button[aria-pressed]');
        assert.equal(await button.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.evaluate(key => localStorage.getItem(key), readingKey), '["01"]', 'Loading a new video does not mark it read or reset previous progress');
        assert.equal(await page.evaluate(key => localStorage.getItem(key), savedKey), '["node-basics"]');
        await page.screenshot({ path: path.join(output, `${locale}-${width}-ep02.png`), fullPage: true });
        await button.click();
        await page.waitForFunction(key => JSON.parse(localStorage.getItem(key) || '[]').includes('05'), readingKey);
        assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), readingKey), ['01', '05']);
        assert.equal(await button.getAttribute('aria-pressed'), 'true', 'Manual learning check still works');
        await go(page, locale, '/search?q=EP.02');
        assert.equal(await page.locator(`main a[href="${routeFor(locale, guide)}"]`).count(), 1, 'Global search resolves the published episode to the correct topic guide');
        // The short query can also match an existing translated "Episode 02"
        // curriculum description. The complete video title identifies its topic.
        await go(page, locale, `/search?q=${encodeURIComponent(videoTitle)}`);
        assert.equal(await page.locator(`main a[href="${routeFor(locale, guide)}"]`).count(), 1);
        assert.equal(await page.locator(`main a[href="${routeFor(locale, '/academy/02')}"]`).count(), 0);
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  if (locales.includes('ko')) for (const width of widths) {
    await check(`ko ${width}: home and Academy EP02 shortcuts preserve the approved OSEY portrait`, async () => {
      const { context, page } = await fixture(width);
      try {
        for (const [route, linkSelector, imageSelector] of [
          ['', '[data-published-videos] li[data-video-episode="2"] a', '.hero-feature .feature-image img'],
          ['/academy', '[data-published-videos] li[data-video-episode="2"] a', '.academy-brand-visual img'],
        ]) {
          await go(page, 'ko', route || '/');
          const link = page.locator(linkSelector);
          assert.equal(await link.getAttribute('href'), guide);
          assert.equal((await link.locator('h3').innerText()).trim(), '노드, 도대체 뭘 사는 걸까요? | EP.02');
          assert.ok((await link.boundingBox()).height >= 44, 'New episode shortcut keeps a comfortable touch target');
          const image = page.locator(imageSelector);
          const approvedSource = route ? /^\/brand\/(?:static\/)?osey-academy-guide-seal-v2(?:-(?:640|1086))?\.webp$/ : /^\/brand\/(?:static\/)?osey-home-academy-v3(?:-(?:640|1086))?\.webp$/;
          assert.match(new URL(await image.getAttribute('src'), base).pathname, approvedSource, 'Each route retains its own approved portrait source');
          await image.scrollIntoViewIfNeeded();
          await page.waitForFunction(selector => {
            const image = document.querySelector(selector);
            return image?.complete && image.naturalWidth > 0;
          }, imageSelector);
          await image.screenshot({ path: path.join(output, `ko-${width}-${route ? 'academy' : 'home'}-portrait.png`) });
          await link.click();
          await page.waitForURL(url => url.pathname === guide);
          await verifyVideo(page, 'ko');
        }
      } finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  for (const locale of locales.filter(locale => locale === 'ko' || locale === 'en')) {
    await check(`${locale} 320: EP02 fallback and summary work without JavaScript`, async () => {
      const { context, page } = await fixture(320, false);
      try { await go(page, locale, guide); await verifyVideo(page, locale); }
      finally { await waitForDocumentRequests(page); await context.close(); }
    });
  }
  await check('EP02 generates no runtime or first-party transport errors', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, engine: process.env.TEST_BROWSER_ENGINE || 'chromium', locales, widths, results, errors }, null, 2) + '\n');
}
