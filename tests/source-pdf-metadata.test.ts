import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { sourcePdfCue, sourcePdfSizeLabel } from '../src/i18n/source-pdf-labels.ts';

const manifest = JSON.parse(await readFile(new URL('../src/data/resource-previews.json', import.meta.url), 'utf8'));
test('the public resource manifest excludes PDFs pending permission and their previews', () => {
  const restrictedIds = ['odyssey-v5', 'account-guide', 'headquarters-qa'];
  for (const resource of manifest) {
    assert.ok(!restrictedIds.includes(resource.id), `Restricted PDF in public manifest: ${resource.id}`);
  }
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
