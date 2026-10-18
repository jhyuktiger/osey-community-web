import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { launchBrowser } from './browser-engine.mjs';
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-white-shirt-open-provenance.json'));
const hash = data => createHash('sha256').update(data).digest('hex');
assert.equal(hash(await fs.readFile(provenance.privateOriginal)), provenance.sha256);
for (const entry of provenance.outputs) {
  const bytes = await fs.readFile(entry.file);
  assert.equal(hash(bytes), entry.sha256);
  const meta = await sharp(bytes).metadata();
  assert.equal(meta.width, entry.width);
  assert.equal(meta.height, entry.height);
  assert.ok(Math.abs(meta.width / meta.height - 1584 / 2816) < .001);
}
console.log('PASS private bytes, optimized hashes and proportional dimensions');
if (process.argv.includes('--assets-only')) process.exit(0);
const browser = await launchBrowser();
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = process.env.TEST_SCREENSHOT_DIR || 'test-results/search-saved-portrait/portrait';
await fs.mkdir(output, { recursive: true });
const measurements = [];
async function geometry(frame) {
  return frame.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const image = element.querySelector('img');
    return { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height, viewportX: rect.x, viewportY: rect.y, scrollX, scrollY, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight, currentSrc: image.currentSrc };
  });
}
try {
  for (const width of [320, 390, 1440]) for (const colorScheme of ['light', 'dark']) for (const route of ['/', '/academy']) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' });
    try {
      await context.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), colorScheme);
      const page = await context.newPage();
      await page.goto(`${base}${route}`, { waitUntil: 'networkidle' });
      const frame = page.locator(route === '/' ? '.feature-image' : '.academy-brand-visual');
      const image = frame.locator('img');
      assert.equal(await image.count(), 1);
      await image.evaluate(element => element.decode());
      assert.match(await image.evaluate(element => element.currentSrc), /osey-white-shirt-open/);
      assert.equal(await image.getAttribute('alt'), '흰 셔츠를 입은 안내 캐릭터 오세이');
      assert.equal(await image.evaluate(element => getComputedStyle(element).objectFit), 'contain');
      assert.equal(await image.evaluate(element => getComputedStyle(element).objectPosition), '50% 50%');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      const before = await geometry(frame);
      await frame.screenshot({ path: `${output}/${route === '/' ? 'home' : 'academy'}-${width}-${colorScheme}.png` });
      // WebKit can retain decoded images across reload without a network request.
      // Start the failure case with interception installed before its first load.
      const failureContext = await browser.newContext({ viewport: { width, height: 900 }, colorScheme, reducedMotion: 'reduce' });
      try {
        await failureContext.addInitScript(theme => localStorage.setItem('odyssey-concept-theme', theme), colorScheme);
        const intercepted = [];
        await failureContext.route(/osey-white-shirt-open/, request => {
          intercepted.push(request.request().url());
          return request.abort();
        });
        const failurePage = await failureContext.newPage();
        await failurePage.goto(`${base}${route}`, { waitUntil: 'networkidle' });
        const failureFrame = failurePage.locator(route === '/' ? '.feature-image' : '.academy-brand-visual');
        const failureImage = failureFrame.locator('img');
        await failurePage.waitForFunction(selector => document.querySelector(`${selector} img`)?.getAttribute('src')?.includes('osey-brand.webp'), route === '/' ? '.feature-image' : '.academy-brand-visual');
        await failureImage.evaluate(element => element.decode());
        assert.ok(intercepted.length > 0, 'Actual portrait request aborted before safe fallback');
        const after = await geometry(failureFrame);
        measurements.push({ route, width, theme: colorScheme, before, after, intercepted });
        await fs.writeFile(`${output}/measurements.json`, JSON.stringify(measurements, null, 2) + '\n');
        for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[key] - after[key]) <= 1, `Stable fallback frame ${key}`);
        assert.equal(await failureImage.getAttribute('alt'), '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지');
      } finally { await failureContext.close(); }
    } finally { await context.close(); }
  }
  console.log('PASS portrait and safe fallback: both routes, 320/390/1440, light/dark, reserved frame, no overflow');
} finally { await browser.close(); }
