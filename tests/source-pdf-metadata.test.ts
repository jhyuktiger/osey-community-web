import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { sourcePdfCue, sourcePdfSizeLabel } from '../src/i18n/source-pdf-labels.ts';

const manifest = JSON.parse(await readFile(new URL('../src/data/resource-previews.json', import.meta.url), 'utf8'));
const approvedHashes: Record<string, string> = {
  'odyssey-v5': '066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2',
  'account-guide': 'd3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3',
  'headquarters-qa': 'f9dd88a4a356dd38359b38412d8ae7d7b66691a45167c22f9eac0071627b3df2',
};
test('the resource library retains both original PDFs and includes the headquarters Q&A', () => {
  assert.deepEqual(manifest.map((resource: { id: string }) => resource.id).sort(), ['account-guide', 'headquarters-qa', 'odyssey-v5']);
});
for (const resource of manifest) {
  test(`${resource.id}: source bytes and approved hash match the actual PDF`, async () => {
    const file = new URL(`../public${resource.source.href}`, import.meta.url);
    assert.equal(resource.source.sha256, approvedHashes[resource.id]);
    assert.equal(resource.source.bytes, (await stat(file)).size);
    assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), resource.source.sha256);
    assert.notEqual(resource.source.bytes, resource.preview.bytes);
  });
}
test('headquarters Q&A metadata and its compact first-page preview match the supplied original', async () => {
  const resource = manifest.find((item: { id: string }) => item.id === 'headquarters-qa');
  assert.ok(resource, 'headquarters source is registered');
  assert.equal(resource.source.pageCount, 20);
  assert.equal(resource.source.bytes, 2_974_535);
  assert.deepEqual(resource.source.firstPageSizePoints, [595.276, 841.89]);
  const preview = await readFile(new URL(`../public${resource.preview.src}`, import.meta.url));
  assert.equal(preview.length, resource.preview.bytes);
  assert.equal(createHash('sha256').update(preview).digest('hex'), resource.preview.sha256);
  const sharp = (await import('sharp')).default;
  const actual = await sharp(preview).metadata();
  assert.equal(actual.format, 'webp');
  assert.equal(actual.width, resource.preview.width);
  assert.equal(actual.height, resource.preview.height);
  assert.ok(actual.width! <= 680 && actual.height! <= 960, 'preview stays compact');
});
test('the headquarters document has a small full-page derivative for the home library summary', async () => {
  const file = new URL('../public/previews/headquarters-qa-summary.webp', import.meta.url);
  assert.ok(existsSync(file), 'home summary needs its small headquarters cover');
  const bytes = await readFile(file);
  const sharp = (await import('sharp')).default;
  const image = await sharp(bytes).metadata();
  assert.equal(image.format, 'webp');
  assert.equal(image.height, 128);
  assert.equal(image.width, 91);
  assert.ok(bytes.length < 8_000, 'tiny cover avoids loading the full preview on home');
});
test('decimal MB retains a decimal digit and uses each locale number convention', () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja'] as const) {
    assert.equal(sourcePdfSizeLabel(locale, 11_200_000), '11.2 MB');
    assert.equal(sourcePdfSizeLabel(locale, 5_000_000), '5.0 MB');
  }
  for (const locale of ['es', 'id'] as const) {
    assert.equal(sourcePdfSizeLabel(locale, 11_200_000), '11,2 MB');
    assert.equal(sourcePdfSizeLabel(locale, 5_000_000), '5,0 MB');
  }
});
test('unknown or invalid source size retains an honest PDF-only fallback', () => {
  for (const bytes of [undefined, null, 0, -1, NaN, Infinity, '44262', 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(sourcePdfSizeLabel('en', bytes), null);
    assert.equal(sourcePdfCue('en', bytes), 'PDF');
    assert.equal(sourcePdfCue('en', bytes, false), '');
  }
  assert.equal(sourcePdfCue('en', 5_000_000), 'PDF · 5.0 MB');
  assert.equal(sourcePdfCue('es', 5_000_000, false), '5,0 MB');
});
