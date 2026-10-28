import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { assertDocumentResponse, launchBrowser, navigateDocument, pressKey, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/discovery-ep01/source-summary');
const sources = JSON.parse(await fs.readFile(new URL('../src/data/resource-previews.json', import.meta.url), 'utf8'));
const guides = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const results = [], errors = [], assets = [];
const coverGeometry = new Map();
await fs.mkdir(output, { recursive: true });

async function check(name, run) {
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.message}`); process.exitCode = 1; }
}

await check('summary derivatives are small and the original previews retain their published bytes', async () => {
  for (const source of sources) {
    const original = await fs.readFile(new URL(`../public${source.preview.src}`, import.meta.url));
    assert.equal(createHash('sha256').update(original).digest('hex'), source.preview.sha256);
    const src = `/previews/${source.id}-summary.webp`;
    const derived = await fs.readFile(new URL(`../public${src}`, import.meta.url));
    const { width, height } = await sharp(derived).metadata();
    assert.equal(Math.max(width, height), 128);
    assert.ok(Math.abs(width / height - source.preview.width / source.preview.height) < .01, 'Full page proportions remain intact');
    assets.push({ src, width, height, bytes: derived.length, originalBytes: original.length });
  }
  assert.ok(assets.reduce((sum, item) => sum + item.bytes, 0) < assets.reduce((sum, item) => sum + item.originalBytes, 0) / 10, 'At least 90% fewer encoded bytes for the tiny covers');
});

const browser = await launchBrowser();
async function withPage(viewport, theme, run, failImages = false) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => errors.push(error.message));
  await context.addInitScript(value => localStorage.setItem('odyssey-concept-theme', value), theme);
  if (failImages) await page.route('**/previews/*-summary.webp', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'Image unavailable' }));
  try {
    await assertDocumentResponse(await navigateDocument(page, `${base}/`, { waitUntil: 'load' }), '/');
    const summary = page.getByRole('group', { name: '학습 자료 둘러보기', exact: true });
    await summary.scrollIntoViewIfNeeded();
    await run(page, summary);
    await waitForDocumentRequests(page);
  } finally { await context.close(); }
}

try {
  for (const theme of ['light', 'dark']) {
    for (const width of [320, 390, 1440]) {
      await check(`visible source count, document covers and original destinations at ${width}px ${theme}`, async () => {
        await withPage({ width, height: 900 }, theme, async (page, summary) => {
          const sourceLink = summary.getByRole('link', { name: `제공된 원문 자료 ${sources.length}개 보기`, exact: true });
          assert.equal((await sourceLink.innerText()).replace(/\s+/g, ' ').trim(), `원문 자료 ${sources.length}개`);
          assert.equal(await sourceLink.getAttribute('href'), '/support#resources-title');
          assert.equal(await summary.getByRole('link', { name: `가이드 ${guides.length}개`, exact: true }).getAttribute('href'), '/guides');
          assert.equal(await summary.getByRole('link', { name: '학습 요약 8편', exact: true }).getAttribute('href'), '/academy');
          assert.equal(await summary.locator('a').count(), 3);
          const images = summary.locator('img');
          assert.equal(await images.count(), sources.length);
          for (const [index, asset] of assets.entries()) {
            const image = images.nth(index);
            await image.evaluate(element => element.decode());
            const imageState = await image.evaluate(element => ({
              src: new URL(element.currentSrc).pathname, width: element.naturalWidth, height: element.naturalHeight,
              fit: getComputedStyle(element).objectFit,
              frameRadius: getComputedStyle(element.parentElement.parentElement).borderRadius,
            }));
            assert.deepEqual({ src: imageState.src, width: imageState.width, height: imageState.height }, { src: asset.src, width: asset.width, height: asset.height });
            assert.equal(imageState.fit, 'contain');
            assert.ok(parseFloat(imageState.frameRadius) <= 4, 'Document corners replace overlapping circles');
          }
          const geometry = await summary.evaluate(element => ({
            box: element.getBoundingClientRect().toJSON(),
            covers: [...element.querySelectorAll('[data-orientation]')].filter(item => item.tagName === 'SPAN').map(item => item.getBoundingClientRect().toJSON()),
            links: [...element.querySelectorAll('a')].map(item => item.getBoundingClientRect().toJSON()),
            overflow: document.documentElement.scrollWidth > innerWidth,
          }));
          assert.equal(geometry.overflow, false);
          assert.ok(geometry.box.x >= 0 && geometry.box.right <= width + 1);
          assert.equal(geometry.covers.length, sources.length);
          assert.ok(geometry.covers.every((box, index) => index === 0 || geometry.covers[index - 1].right < box.left), 'All document covers remain separately visible');
          assert.ok(geometry.links.every(box => box.width >= 44 && box.height >= 44), 'Every summary destination keeps a touch target');
          coverGeometry.set(`${width}-${theme}`, geometry.covers.map(({ width, height }) => ({ width, height })));
          await summary.screenshot({ path: path.join(output, `source-summary-${width}-${theme}.png`) });
        });
      });
    }
  }
  await check('source count link works by keyboard and retains full resource previews', async () => {
    await withPage({ width: 390, height: 844 }, 'light', async (page, summary) => {
      const sourceLink = summary.getByRole('link', { name: `제공된 원문 자료 ${sources.length}개 보기`, exact: true });
      await sourceLink.focus();
      await pressKey(page, 'Enter');
      await page.waitForURL(`${base}/support#resources-title`);
      await page.waitForFunction(() => document.activeElement?.id === 'resources-title');
      const fullPreviews = page.locator('.support-resources .source-preview img');
      await fullPreviews.evaluateAll(images => Promise.all(images.map(image => image.decode())));
      const previewImages = await fullPreviews.evaluateAll(images => images.map(image => ({
        src: new URL(image.currentSrc, location.href).pathname,
        width: image.naturalWidth,
        height: image.naturalHeight,
      })));
      for (const source of sources) {
        assert.deepEqual(previewImages.filter(image => image.src === source.preview.src), [{
          src: source.preview.src, width: source.preview.width, height: source.preview.height,
        }], 'Resources retain their full first-page previews');
        assert.equal(await page.locator(`a.source-preview-action[href="${source.source.href}"]`).count(), 1, 'Original PDFs remain directly accessible');
      }
    });
  });
  await check('failed tiny images keep document geometry, visible count and working link', async () => {
    await withPage({ width: 320, height: 844 }, 'dark', async (page, summary) => {
      await page.waitForFunction(count => document.querySelectorAll('[aria-label="학습 자료 둘러보기"] .source-preview-fallback').length === count, sources.length);
      assert.equal(await summary.locator('img').count(), 0);
      assert.equal(await summary.locator('.source-preview-fallback svg').count(), sources.length);
      assert.equal(await summary.getByRole('link', { name: `제공된 원문 자료 ${sources.length}개 보기`, exact: true }).getAttribute('href'), '/support#resources-title');
      const boxes = await summary.locator('span[data-orientation]').evaluateAll(elements => elements.map(element => {
        const { width, height } = element.getBoundingClientRect();
        return { width, height };
      }));
      assert.deepEqual(boxes, coverGeometry.get('320-dark'), 'Image failure retains the reserved cover geometry');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      await summary.screenshot({ path: path.join(output, 'source-summary-fallback-320-dark.png') });
    }, true);
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify({ base, results, errors, assets }, null, 2) + '\n');
}
