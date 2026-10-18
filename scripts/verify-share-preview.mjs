import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';
import { indexablePaths, PRIMARY_SITE_URL } from '../src/lib/indexing-policy.ts';

const gesture = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json'));
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const site = new URL(process.env.TEST_SITE_URL || base);
const approvedIndexPaths = indexablePaths(PRIMARY_SITE_URL, process.env.TEST_SITE_INDEXING || 'disabled');
const imagePath = '/brand/osey-academy-ivory-v2.jpg';
const expectedImage = new URL(imagePath, site).href;
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'screenshots/share-preview');
const browser = await launchBrowser();
const results = [], errors = [];
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); }
}
async function decoded(image) {
  await image.evaluate(async element => { await element.decode(); if (!element.naturalWidth) throw new Error('Image has no decoded pixels'); });
}
try {
  await check('social bots retain access while general crawling follows the selected indexing mode', async () => {
    const context = await browser.newContext({ userAgent: 'facebookexternalhit/1.1; kakaotalk-scrap/1.0' });
    try {
      const response = await context.request.get(`${base}/robots.txt`);
      assert.equal(response.status(), 200);
      const groups = (await response.text()).split(/\n\s*\n/).map(text => text.split('\n').filter(line => !line.trim().startsWith('#')));
      const agents = group => group.filter(line => /^user-agent:/i.test(line)).map(line => line.split(':').slice(1).join(':').trim().toLowerCase());
      for (const bot of ['kakaotalk-scrap', 'facebookexternalhit', 'twitterbot']) {
        const matches = groups.filter(group => agents(group).includes(bot));
        assert.ok(matches.length, `${bot} needs an explicit social preview allow group`);
        assert.ok(matches.every(group => group.some(line => /^allow:\s*\/$/i.test(line)) && !group.some(line => /^disallow:\s*\/$/i.test(line))));
      }
      const directive = approvedIndexPaths.length ? /^allow:\s*\/$/i : /^disallow:\s*\/$/i;
      assert.ok(groups.some(group => agents(group).includes('*') && group.some(line => directive.test(line))), 'General crawling follows the approved indexing mode');
      const entry = await context.request.get(`${base}/share/osey`);
      assert.equal(entry.status(), 200);
      assert.equal(new URL(entry.url()).pathname, '/share/osey', 'Fresh entry must not redirect to an old cached URL');
    } finally { await context.close(); }
  });
  await check('crawler HTML has the approved absolute OSEY image on home Academy lesson and guide', async () => {
    for (const userAgent of ['kakaotalk-scrap/1.0', 'facebookexternalhit/1.1; kakaotalk-scrap/1.0; +https://devtalk.kakao.com/t/scrap/33984', 'Twitterbot/1.0', 'facebookexternalhit/1.1']) {
      const context = await browser.newContext({ javaScriptEnabled: false, userAgent });
      try {
        const page = await context.newPage();
        for (const route of ['/', '/share/osey', '/academy', '/academy/01', '/guides/node-basics']) {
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
          assert.equal(await value('og:image:type'), 'image/jpeg');
          assert.equal(new URL(await value('og:url')).href, new URL(route, site).href);
          assert.equal(await value('og:type'), route.startsWith('/guides/') ? 'article' : 'website');
          assert.ok((await value('og:title')).includes((await page.title()).split(' | ')[0]));
          const description = await page.locator('head meta[name="description"]').getAttribute('content');
          // General pages retain the root layout's approved social disclaimer;
          // guides provide their own article description. They need not match SEO copy.
          const expectedDescription = route.startsWith('/guides/') ? description : 'ODYSSEY 관련 자료를 정리해 프로젝트 이해를 돕습니다. 프로젝트 운영사나 관련 회사를 대변하지 않습니다.';
          assert.equal(await value('og:description'), expectedDescription);
          assert.equal(await page.locator('head meta[name="twitter:image"]').getAttribute('content'), expectedImage);
          assert.equal(await page.locator('head meta[name="twitter:card"]').getAttribute('content'), 'summary');
          assert.equal(await page.locator('head meta[name="robots"]').getAttribute('content'), approvedIndexPaths.includes(route) ? 'index, follow' : 'noindex, nofollow');
        }
      } finally { await context.close(); }
    }
  });

  await check('shared JPEG is publicly fetchable and identical to the supplied source', async () => {
    const context = await browser.newContext({ userAgent: 'kakaotalk-scrap/1.0' });
    try {
      const response = await context.request.get(expectedImage);
      assert.equal(response.status(), 200);
      assert.match(response.headers()['content-type'], /^image\/jpeg/);
      const bytes = await response.body();
      const original = await fs.readFile(new URL(`../public${imagePath}`, import.meta.url));
      const hash = data => createHash('sha256').update(data).digest('hex');
      assert.equal(hash(bytes), hash(original));
      assert.equal(bytes.subarray(0, 3).toString('hex'), 'ffd8ff');
      assert.ok(bytes.length < 5 * 1024 * 1024);
    } finally { await context.close(); }
  });

  await check('Academy decodes the approved portrait at mobile and desktop widths', async () => {
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      try {
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        await assertDocumentResponse(await page.goto(`${base}/academy`, { waitUntil: 'networkidle' }));
        const image = page.locator('.academy-brand-visual img');
        await decoded(image);
        assert.match(await image.evaluate(element => element.currentSrc), /osey-academy-guide-gesture-v1/);
        const selectedDimensions = await image.evaluate(async element => {
          const selected = new Image();
          selected.src = element.currentSrc;
          await selected.decode();
          return { width: selected.naturalWidth, height: selected.naturalHeight };
        });
        assert.equal(selectedDimensions.height, Math.round(gesture.height * selectedDimensions.width / gesture.width), 'Proportional approved gesture including integer pixel rounding');
        assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
        await page.screenshot({ path: `${output}/academy-${width}.png`, fullPage: width === 390 });
        if (width === 390) await page.screenshot({ path: `${output}/academy-mobile-viewport.png` });
        if (width === 1440) await page.locator('.academy-brand-visual').screenshot({ path: `${output}/academy-brand-image.png` });
      } finally { await context.close(); }
    }
  });

  await check('failed Academy portrait uses the safe OSEY logo without changing the reserved frame', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
    try {
      let release;
      const gate = new Promise(resolve => { release = resolve; });
      const intercepted = [];
      await context.route(/osey-academy-guide-gesture-v1/, async route => { intercepted.push(route.request().url()); await gate; await route.abort('failed'); });
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/academy`, { waitUntil: 'domcontentloaded' });
      const frame = page.locator('.academy-brand-visual');
      const measure = () => frame.evaluate(element => { const rect = element.getBoundingClientRect(); return { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height }; });
      const before = await measure();
      release();
      const image = frame.locator('img');
      await page.waitForFunction(() => document.querySelector('.academy-brand-visual img')?.getAttribute('src')?.includes('osey-brand.webp'), undefined, { timeout: 5000 });
      await decoded(image);
      const after = await measure();
      assert.ok(intercepted.length > 0, 'Actual gesture request was aborted');
      for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[key] - after[key]) <= 1, `Fallback must preserve document frame ${key}`);
      assert.equal(await image.getAttribute('alt'), '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지');
      assert.equal(await frame.locator('span').count(), 0, 'Decorative captions stay off the portrait');
      assert.match(await page.locator('.academy-hero h1').innerText(), /오디세이 이야기/);
      await frame.screenshot({ path: `${output}/academy-image-retry.png` });
    } finally { await context.close(); }
  });

  await check('home keeps the approved Academy guide gesture image and one appearance', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}/share/osey`, { waitUntil: 'networkidle' });
      const portrait = page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이');
      assert.equal(await portrait.count(), 1);
      await decoded(portrait);
      assert.equal(await portrait.evaluate(element => getComputedStyle(element).objectFit), 'contain');
      assert.equal(await page.locator('.desktop-nav a[aria-current="page"]').getAttribute('href'), '/');
      await page.screenshot({ path: `${output}/home-390.png`, fullPage: true });
    } finally { await context.close(); }
  });
  await check('no unexpected runtime errors during image delivery', async () => { assert.deepEqual(errors, []); });
} finally {
  await fs.writeFile(`${output}/results.json`, JSON.stringify({ base, site: site.href, engine: browser.browserType().name(), results, errors }, null, 2));
  await browser.close();
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
