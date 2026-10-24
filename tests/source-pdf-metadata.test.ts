import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sourcePdfCue, sourcePdfSizeLabel } from '../src/i18n/source-pdf-labels.ts';

const manifest = JSON.parse(await readFile(new URL('../src/data/resource-previews.json', import.meta.url), 'utf8'));
const approvedHashes: Record<string, string> = {
  'odyssey-v5': '066279b84102c8a54f03a60a18e3de86bd64a2cb8725f65a6a7c205847c9a7a2',
  'account-guide': 'd3343e65d364aeecb6a040961d888dfcfa5f9cebca9131af3f46fdc3a1c5f5c3',
};
assert.equal(manifest.length, 2);
for (const resource of manifest) {
  test(`${resource.id}: source bytes and approved hash match the actual PDF`, async () => {
    const file = new URL(`../public${resource.source.href}`, import.meta.url);
    assert.equal(resource.source.sha256, approvedHashes[resource.id]);
    assert.equal(resource.source.bytes, (await stat(file)).size);
    assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), resource.source.sha256);
    assert.notEqual(resource.source.bytes, resource.preview.bytes);
  });
}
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
