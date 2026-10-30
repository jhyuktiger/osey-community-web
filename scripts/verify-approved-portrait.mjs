import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json'));
const gestureProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json'));
const previousProvenance = JSON.parse(await fs.readFile('assets/brand/osey-white-shirt-open-provenance.json'));
const bitcoinProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-bitcoin-v1-provenance.json'));
const bitcoinFreshProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-bitcoin-v2-provenance.json'));
const hash = data => createHash('sha256').update(data).digest('hex');
for (const approved of [previousProvenance, gestureProvenance, provenance, bitcoinProvenance, bitcoinFreshProvenance]) {
  const original = await fs.readFile(approved.privateOriginal);
  assert.equal(hash(original), approved.sha256);
  const originalMetadata = await sharp(original).metadata();
  assert.equal(originalMetadata.width, approved.width);
  assert.equal(originalMetadata.height, approved.height);
  for (const entry of approved.outputs) {
    const bytes = await fs.readFile(entry.file);
    assert.equal(hash(bytes), entry.sha256);
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.width, entry.width);
    assert.equal(meta.height, entry.height);
    assert.equal(meta.height, Math.round(approved.height * meta.width / approved.width), 'Proportional full canvas with integer pixel rounding');
  }
}
for (const privateInput of [provenance.reference, provenance.prompt, provenance.insert, provenance.alternateInsert, bitcoinProvenance.reference, bitcoinProvenance.prompt, bitcoinFreshProvenance.reference, bitcoinFreshProvenance.prompt]) {
  const bytes = await fs.readFile(privateInput.file);
  assert.equal(hash(bytes), privateInput.sha256);
  assert.equal(bytes.length, privateInput.bytes);
  if (privateInput.width) {
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.width, privateInput.width);
    assert.equal(meta.height, privateInput.height);
  }
}
console.log('PASS active gesture/reference/prompt and retained portrait source bytes, optimized hashes and proportional dimensions');
if (process.argv.includes('--assets-only')) process.exit(0);
const browser = await launchBrowser();
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = process.env.TEST_SCREENSHOT_DIR || 'test-results/academy-gesture/portrait';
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
      await assertDocumentResponse(await navigateDocument(page, `${base}${route}`, { waitUntil: 'networkidle' }), route);
      const selector = route === '/' ? '.feature-image' : '.academy-brand-visual';
      const frame = page.locator(selector);
      const image = frame.locator('img');
      assert.equal(await image.count(), 1);
      assert.equal(await page.getByAltText('한 손을 펼쳐 학습을 안내하는 오세이', { exact: true }).count(), 1);
      await image.evaluate(element => element.decode());
      const currentSrc = await image.evaluate(element => element.currentSrc);
      const selected = provenance.outputs.find(entry => new URL(currentSrc).pathname === entry.file.replace(/^public/, ''));
      assert.ok(selected, `Exact approved static image source: ${currentSrc}`);
      const response = await context.request.get(currentSrc);
      assert.equal(response.status(), 200);
      assert.equal(hash(await response.body()), selected.sha256, 'Browser-selected public asset bytes match provenance');
      // A srcset descriptor can density-correct naturalWidth. Decode the selected
      // resource without srcset to check its true dimensions, including rounding.
      const decoded = await image.evaluate(async element => {
        const selected = new Image();
        selected.src = element.currentSrc;
        await selected.decode();
        return { width: selected.naturalWidth, height: selected.naturalHeight };
      });
      assert.equal(decoded.width, selected.width);
      assert.equal(decoded.height, Math.round(provenance.height * decoded.width / provenance.width));
      assert.equal(await image.getAttribute('alt'), '한 손을 펼쳐 학습을 안내하는 오세이');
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
        await failureContext.route(/osey-academy-guide-seal-v2/, request => {
          intercepted.push(request.request().url());
          return request.abort();
        });
        const failurePage = await failureContext.newPage();
        await assertDocumentResponse(await navigateDocument(failurePage, `${base}${route}`, { waitUntil: 'networkidle' }), route);
        const failureFrame = failurePage.locator(selector);
        const failureImage = failureFrame.locator('img');
        await failurePage.waitForFunction(selector => document.querySelector(`${selector} img`)?.getAttribute('src')?.includes('osey-brand.webp'), selector);
        await failureImage.evaluate(element => element.decode());
        assert.ok(intercepted.length > 0, 'Actual gesture request aborted before safe fallback');
        const after = await geometry(failureFrame);
        measurements.push({ route, width, theme: colorScheme, before, after, selected, decoded, intercepted });
        await fs.writeFile(`${output}/measurements.json`, JSON.stringify(measurements, null, 2) + '\n');
        for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(before[key] - after[key]) <= 1, `Stable fallback document frame ${key}`);
        assert.equal(await failureImage.getAttribute('alt'), '따뜻한 아이보리 바탕의 OSEY 브랜드 이미지');
        await failureFrame.screenshot({ path: `${output}/${route === '/' ? 'home' : 'academy'}-${width}-${colorScheme}-fallback.png` });
      } finally { await failureContext.close(); }
    } finally { await context.close(); }
  }
  console.log('PASS approved gesture and safe fallback: both routes, 320/390/1440, light/dark, reserved document frame, no overflow');
} finally { await browser.close(); }
