import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const site = new URL(process.env.TEST_SITE_URL || base);
const expectedImage = new URL('/brand/osey-brand.png', site).href;
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/share-preview');
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function decoded(image) {
  await image.evaluate(async element => { await element.decode(); if (!element.naturalWidth) throw new Error('Image has no decoded pixels'); });
}
try {
  await check('crawler HTML has the approved absolute OSEY image on home Academy lesson and guide', async () => {
    for (const userAgent of ['kakaotalk-scrap/1.0', 'Twitterbot/1.0', 'facebookexternalhit/1.1']) {
      const context = await browser.newContext({ javaScriptEnabled: false, userAgent });
      try {
        const page = await context.newPage();
        for (const route of ['/', '/academy', '/academy/01', '/guides/node-basics']) {
          const response = await navigateDocument(page, `${base}${route}`, { waitUntil: 'load' });
          await assertDocumentResponse(response, route);
          const value = async property => {
            const tags = page.locator(`head meta[property="${property}"]`);
            assert.equal(await tags.count(), 1, `${route} ${property} must be present once in raw HTML head`);
            return tags.getAttribute('content');
          };
          assert.equal(await value('og:image'), expectedImage, route);
          assert.equal(await value('og:image:width'), '1254');
          assert.equal(await value('og:image:height'), '1254');
          assert.equal(await value('og:image:type'), 'image/png');
          assert.equal(new URL(await value('og:url')).href, new URL(route, site).href);
          assert.equal(await value('og:type'), route.startsWith('/guides/') ? 'article' : 'website');
          assert.ok((await value('og:title')).includes((await page.title()).split(' | ')[0]));
          const description = await page.locator('head meta[name="description"]').getAttribute('content');
          assert.equal(await value('og:description'), description);
          assert.equal(await page.locator('head meta[name="twitter:image"]').getAttribute('content'), expectedImage);
          assert.equal(await page.locator('head meta[name="twitter:card"]').getAttribute('content'), 'summary');
          assert.equal(await page.locator('head meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
        }
      } finally { await context.close(); }
    }
  });

  await check('shared PNG is publicly fetchable and identical to the approved source', async () => {
    const context = await browser.newContext({ userAgent: 'kakaotalk-scrap/1.0' });
    try {
      const response = await context.request.get(expectedImage);
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /^image\/png/);
      const bytes = await response.body();
      const original = await fs.readFile(new URL('../public/brand/osey-brand.png', import.meta.url));
      const hash = data => createHash('sha256').update(data).digest('hex');
      assert.equal(hash(bytes), hash(original));
      assert.equal(bytes.readUInt32BE(16), 1254);
      assert.equal(bytes.readUInt32BE(20), 1254);
      assert.ok(bytes.length < 5 * 1024 * 1024);
    } finally { await context.close(); }
  });

  await check('Academy directly decodes the approved WebP at mobile and desktop widths', async () => {
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await assertDocumentResponse(await page.goto(`${base}/academy`, { waitUntil: 'networkidle' }));
        const image = page.locator('.academy-brand-visual img');
        await decoded(image);
        assert.equal(new URL(await image.evaluate(element => element.currentSrc)).pathname, '/brand/osey-brand.webp');
        assert.equal(await image.getAttribute('srcset'), null, 'Already optimized tiny WebP does not need an optimizer request');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        await page.screenshot({ path: `${output}/academy-${width}.png`, fullPage: width === 390 });
      } finally { await context.close(); }
    }
  });

  await check('failed Academy WebP falls back to the same approved PNG without changing frame or labels', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
    try {
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      await context.route('**/brand/osey-brand.webp', async route => { await gate; await route.abort('failed'); });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/academy`, { waitUntil: 'domcontentloaded' });
      const frame = page.locator('.academy-brand-visual');
      const before = await frame.boundingBox();
      release();
      const image = frame.locator('img');
      await page.waitForFunction(() => document.querySelector('.academy-brand-visual img')?.getAttribute('src') === '/brand/osey-brand.png', null, { timeout: 5000 });
      await decoded(image);
      const after = await frame.boundingBox();
      assert.ok(Math.abs(before.width - after.width) <= 1 && Math.abs(before.height - after.height) <= 1);
      assert.ok(Math.abs(before.y - after.y) <= 1, 'Fallback must not shift the reserved frame');
      assert.equal(await image.getAttribute('alt'), 'OSEY 최신 제공 브랜드 이미지');
      assert.match(await frame.innerText(), /YOUR GUIDE TO ODYSSEY/);
      assert.match(await frame.innerText(), /OSEY ACADEMY/);
      await frame.screenshot({ path: `${output}/academy-png-fallback.png` });
    } finally { await context.close(); }
  });

  await check('home keeps the approved white-shirt portrait and one appearance', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base, { waitUntil: 'networkidle' });
      const portrait = page.getByAltText('흰 셔츠를 입은 안내 캐릭터 오세이');
      assert.equal(await portrait.count(), 1);
      await decoded(portrait);
      assert.equal(await portrait.evaluate(element => getComputedStyle(element).objectFit), 'contain');
      await page.screenshot({ path: `${output}/home-390.png`, fullPage: true });
    } finally { await context.close(); }
  });
  await check('no unexpected runtime errors during image delivery', async () => { assert.deepEqual(errors, []); });
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, site: site.href, engine: browser.browserType().name(), results, errors }, null, 2));
  await browser.close();
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
