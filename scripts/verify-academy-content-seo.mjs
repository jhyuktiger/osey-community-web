import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { launchBrowser, pressKey } from './browser-engine.mjs';

// Local exported pages only. No YouTube playback or production analytics.
const root = path.resolve('out');
const output = path.resolve('test-results/academy-content-seo');
await fs.mkdir(output, { recursive: true });
const videoSource = JSON.parse(await fs.readFile('assets/content/academy-ep01-search-metadata-source.json', 'utf8'));
const homeHtml = await fs.readFile(path.join(root, 'index.html'), 'utf8');
const homeHead = homeHtml.match(/<head>([\s\S]*?)<\/head>/)?.[1] || '';
assert.match(homeHead, /<meta name="google-site-verification" content="dc2unfQmvC8g11ahq6BH_K2CTcsBuqRFNSHVm5tfUUc"\s*\/>/, 'The exported homepage head contains the owner-provided Search Console verification token');
assert.match(homeHead, /<meta name="naver-site-verification" content="d867e985c490b1b2f1e5ffb8a98f9cf314436f3d"\s*\/>/, 'The exported homepage head contains the owner-provided Naver verification token');
if (process.argv.includes('--head-only')) {
  console.log('PASS exported homepage head: Google and Naver owner verification tags');
  process.exit(0);
}
for (const locale of ['', 'en/', 'zh-CN/', 'ja/', 'es/', 'id/']) {
  const html = await fs.readFile(path.join(root, locale, 'academy/01.html'), 'utf8');
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
  assert.equal(schemas.length, 1, `${locale || 'ko'}: the video metadata is present in server-rendered HTML`);
  const video = schemas[0];
  assert.equal(video['@type'], 'VideoObject');
  assert.equal(video.uploadDate, videoSource.publish_date);
  assert.equal(video.duration, 'PT101S');
  assert.deepEqual(video.thumbnailUrl, ['https://i.ytimg.com/vi/lgdE_U85d4I/maxresdefault.jpg']);
  assert.equal(video.embedUrl, 'https://www.youtube-nocookie.com/embed/lgdE_U85d4I');
  assert.equal(video.inLanguage, 'ko');
  assert.equal(video.contentUrl, undefined, 'No unverified media file URL');
  assert.equal(video.interactionStatistic, undefined, 'No invented view count');
  if (!locale) assert.equal(video.name, videoSource.title);
  for (const id of ['02', '03', '04', '05', '06', '07', '08']) {
    const other = await fs.readFile(path.join(root, locale, `academy/${id}.html`), 'utf8');
    assert.doesNotMatch(other, /<script type="application\/ld\+json">/, `${locale}${id}: no structured data on excluded lessons`);
  }
}
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/x-component', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const server = http.createServer(async (request, response) => {
  try {
    let file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
    assert.ok(file === root || file.startsWith(root + path.sep));
    if (file === root) file = path.join(root, 'index.html');
    else if (!path.extname(file)) file += '.html';
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    response.end(await fs.readFile(file));
  } catch { response.writeHead(404); response.end('Not found'); }
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
const base = `http://127.0.0.1:${server.address().port}`;
const results = [], pageErrors = [], telemetry = [];
let browser;
try {
  browser = await launchBrowser();
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id']) for (const width of [320, 1440]) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', extraHTTPHeaders: { DNT: '1', 'Sec-GPC': '1' }, javaScriptEnabled: width !== 1440 });
    try {
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'doNotTrack', { value: '1' });
        Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });
      });
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (/\/api\/(usage|presence)(?:\/|$)/.test(url.pathname)) { telemetry.push(url.href); await route.abort(); }
        else if (url.origin !== base || url.pathname.startsWith('/cdn-cgi/rum')) await route.abort();
        else await route.continue();
      });
      const page = await context.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      await page.goto(`${base}${prefix}/academy`, { waitUntil: 'networkidle' });
      const hubTitle = await page.title();
      assert.ok(hubTitle.includes('OSEY Academy') && !hubTitle.startsWith('OSEY Academy | ODYSSEY'), 'The hub title describes its video learning content');
      const hubDescription = await page.locator('meta[name="description"]').getAttribute('content');
      assert.match(hubDescription, /7/);
      assert.match(hubDescription, /8/);
      assert.equal(await page.locator('meta[property="og:description"]').getAttribute('content'), hubDescription);
      assert.equal(await page.locator('[data-published-videos] [data-video-key]').count(), 7);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'index, follow');
      if (locale !== 'ko') assert.doesNotMatch(`${hubTitle} ${hubDescription}`, /[가-힣]/);
      await page.goto(`${base}${prefix}/about`, { waitUntil: 'networkidle' });
      const watch = page.locator('[data-about-intro-video] a');
      assert.equal(await watch.getAttribute('href'), `${prefix}/academy/01#video-01`);
      const box = await watch.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, 'The direct video link has a usable touch target');
      await watch.focus();
      await pressKey(page, 'Enter');
      await page.waitForURL(`${base}${prefix}/academy/01#video-01`);
      await page.waitForFunction(() => document.title.includes('EP.01'));
      const lessonTitle = await page.title();
      const lessonDescription = await page.locator('meta[name="description"]').getAttribute('content');
      assert.ok(lessonTitle.includes('EP.01') && lessonTitle !== hubTitle);
      assert.ok(lessonDescription.includes('EP.01') && lessonDescription !== hubDescription);
      assert.match(lessonDescription, /41/, 'The verified 1 minute 41 second source length survives translation');
      assert.equal(await page.locator('meta[property="og:description"]').getAttribute('content'), lessonDescription);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), `https://osey.app${prefix}/academy/01`);
      assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'index, follow');
      const questions = page.locator('[data-academy-introduction-questions]');
      assert.equal(await questions.locator('h3').count(), 3, 'EP.01 answers three project-role questions');
      const sourceLinks = await questions.locator('a').evaluateAll(items => items.map(item => item.getAttribute('href')));
      assert.deepEqual(sourceLinks, [`${prefix}/guides/botchain-carypact`, `${prefix}/guides/project-overview`]);
      if (locale !== 'ko') assert.doesNotMatch(`${lessonTitle} ${lessonDescription} ${await questions.innerText()}`, /[가-힣]/);
      assert.equal(await page.locator('[data-video-duration-seconds="101"]').count(), 1);
      assert.equal(await page.locator('#video-01 iframe').count(), 1);
      const videoSchema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
      assert.equal(videoSchema.name, await page.locator('#video-01 iframe').getAttribute('title'));
      assert.ok((await page.locator('#lesson-summary').innerText()).includes(videoSchema.description), 'The translated video description matches visible summary content');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, 'Translated content fits the viewport');
      if ((locale === 'ko' || locale === 'es') && width === 320) {
        await questions.scrollIntoViewIfNeeded();
        await page.screenshot({ path: path.join(output, `${locale}-questions-320.png`) });
      }
      results.push({ locale, width, javascript: width !== 1440, status: 'PASS' });
      console.log(`PASS ${locale}/${width}: unique metadata, three sourced questions, direct video entry, server-rendered content and no overflow`);
    } finally { await context.close(); }
  }
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(telemetry, [], 'DNT/GPC QA creates no usage or presence events');
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ checkedAt: new Date().toISOString(), results, pageErrors, telemetry, externalRequestsBlocked: true, noPlayback: true }, null, 2) + '\n');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
