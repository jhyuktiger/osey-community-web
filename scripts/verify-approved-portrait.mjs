import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { assertDocumentResponse, launchBrowser, navigateDocument } from './browser-engine.mjs';
const provenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json'));
const homeProvenance = JSON.parse(await fs.readFile('assets/brand/osey-home-academy-v3-provenance.json'));
const gestureProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-gesture-v1-provenance.json'));
const previousProvenance = JSON.parse(await fs.readFile('assets/brand/osey-white-shirt-open-provenance.json'));
const bitcoinProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-bitcoin-v1-provenance.json'));
const bitcoinFreshProvenance = JSON.parse(await fs.readFile('assets/brand/osey-academy-bitcoin-v2-provenance.json'));
const hash = data => createHash('sha256').update(data).digest('hex');
assert.equal(homeProvenance.sha256, '76a2573933ca952fbeaef7d0c512eac9f767836b4ef1156f9e7a0a58ac57fb44', 'Approved native home image master');
assert.deepEqual(homeProvenance.outputs.map(entry => entry.file), ['public/brand/osey-home-academy-v3.webp', 'public/brand/static/osey-home-academy-v3-640.webp', 'public/brand/static/osey-home-academy-v3-1086.webp']);
for (const approved of [previousProvenance, gestureProvenance, provenance, bitcoinProvenance, bitcoinFreshProvenance, homeProvenance]) {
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
for (const privateInput of [provenance.reference, provenance.prompt, provenance.insert, provenance.alternateInsert, bitcoinProvenance.reference, bitcoinProvenance.prompt, bitcoinFreshProvenance.reference, bitcoinFreshProvenance.prompt, homeProvenance.reference, homeProvenance.insert, homeProvenance.prompt, homeProvenance.motion.prompt, homeProvenance.motion.original]) {
  const bytes = await fs.readFile(privateInput.file);
  assert.equal(hash(bytes), privateInput.sha256);
  assert.equal(bytes.length, privateInput.bytes);
  if (privateInput.width && !/\.(?:mp4|gif)$/i.test(privateInput.file)) {
    const meta = await sharp(bytes).metadata();
    assert.equal(meta.width, privateInput.width);
    assert.equal(meta.height, privateInput.height);
  }
}
const gif = homeProvenance.motion.gif;
let gifPresent = false;
try {
  await fs.access(gif.file);
  gifPresent = true;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (gifPresent) {
  const bytes = await fs.readFile(gif.file);
  assert.equal(hash(bytes), gif.sha256);
  assert.equal(bytes.length, gif.bytes);
}
const motion = homeProvenance.motion.output;
assert.equal(motion.file, 'public/brand/osey-home-academy-v3-loop.mp4');
// Preparation independently inspected this exact silent H.264/yuv420p MP4.
// Freeze its bytes so release verification needs no media CLI or ignored GIF.
const motionBytes = await fs.readFile(motion.file);
const approvedMotionHash = '2e993e2fa102b3e5004d9a858e3ddb7d2229c9384a253d68261de62803ac985e';
assert.equal(hash(motionBytes), approvedMotionHash, 'Public loop retains the independently inspected bytes');
assert.equal(motionBytes.length, 843405);
assert.equal(motion.sha256, approvedMotionHash);
assert.equal(motion.bytes, 843405);
assert.deepEqual({ codec: motion.codec, pixelFormat: motion.pixelFormat, width: motion.width, height: motion.height, fps: motion.fps, frames: motion.frames, duration: motion.duration, audioStreams: motion.audioStreams, streamCount: motion.streamCount },
  { codec: 'h264', pixelFormat: 'yuv420p', width: 1088, height: 682, fps: '24/1', frames: 240, duration: 10, audioStreams: 0, streamCount: 1 }, 'Prepared public loop metadata contract');
console.log('PASS approved native home still and silent H.264 loop; retained Academy/Bitcoin/history source bytes, optimized hashes and proportional dimensions');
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
    const activeProvenance = route === '/' ? homeProvenance : provenance;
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
      const selected = activeProvenance.outputs.find(entry => new URL(currentSrc).pathname === entry.file.replace(/^public/, ''));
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
      assert.equal(decoded.height, Math.round(activeProvenance.height * decoded.width / activeProvenance.width));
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
        await failureContext.route(url => activeProvenance.outputs.some(entry => url.pathname === entry.file.replace(/^public/, '')), request => {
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
