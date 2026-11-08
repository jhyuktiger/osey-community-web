import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const locales: SiteLocale[] = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'];
const root = path.resolve(import.meta.dirname, '..');

async function libraryMetadata(locale: SiteLocale, count: number) {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const file = 'src/app/guides/page.tsx';
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const source = translateSource(readFileSync(path.join(root, file), 'utf8'), { locale, file, dictionary });
  const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as { metadata: { description: string } } };
  const labels = source.includes('guide-catalog-labels') ? await import('../src/i18n/guide-catalog-labels.ts') : {};
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id === '@/data/content') return { guides: Array.from({ length: count }, (_, i) => ({ id: String(i) })) };
    if (id === '@/i18n/guide-catalog-labels') return labels;
    if (id === '@/lib/indexing-policy') return { indexingMetadata: () => ({}) };
    if (id === '@/data/resources') return { sourceResources: [] };
    if (id.startsWith('@/') || id.endsWith('.css') || id === 'next/link') return {};
    return require(id);
  } });
  return module.exports.metadata.description;
}

test('library metadata follows a changed published catalog in every generated language', async () => {
  // A changed fixture size proves that this is not merely replacing 19 with 20.
  for (const locale of locales) {
    const description = await libraryMetadata(locale, 21);
    assert.match(description, /21/u, `${locale} must use the real catalog quantity`);
    assert.doesNotMatch(description, /19/u);
    assert.equal(/[가-힣]/u.test(description), locale === 'ko', `${locale} metadata keeps its own language`);
  }
});

test('home catalog labels keep whole localized quantities and singular/plural words', async () => {
  const { guideCatalogLinkLabel } = await import('../src/i18n/guide-catalog-labels.ts');
  for (const locale of locales) for (const count of [1, 20, 21]) {
    const label = guideCatalogLinkLabel(locale, count);
    assert.match(label, new RegExp(String(count)));
    assert.doesNotMatch(label, /19/u);
    assert.equal(/[가-힣]/u.test(label), locale === 'ko');
  }
  assert.equal(guideCatalogLinkLabel('en', 1), 'View 1 guide');
  assert.equal(guideCatalogLinkLabel('en', 21), 'View all 21 guides');
  assert.equal(guideCatalogLinkLabel('es', 1), 'Ver 1 guía');
  assert.equal(guideCatalogLinkLabel('es', 21), 'Ver las 21 guías');
});
