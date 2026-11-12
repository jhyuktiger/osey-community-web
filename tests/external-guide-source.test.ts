import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';
import type { Guide } from '../src/data/content.ts';
import { guideSourcePages } from '../src/data/guide-source-pages.ts';
import { sourcePublicationCopy } from '../src/i18n/source-publication.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const catalog: Guide[] = JSON.parse(readFileSync(path.join(root, 'src/data/guides.json'), 'utf8'));
type GuidePage = (props: { params: Promise<{ id: string }> }) => Promise<ReactElement>;

async function renderGuideSource(id: string, locale: SiteLocale) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return new Proxy({}, { get: (_target, key) => String(key) });
    if (cache.has(file)) return cache.get(file)!;
    const source = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(source) : translateData(JSON.parse(source), locale, dictionary)) as Record<string, unknown>;
    const relative = path.relative(root, file);
    const translated = relative.startsWith('src/i18n/') ? source : translateSource(source, { locale, file: relative, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (dependency: string) => {
      // Router context only: render the real page, source wrapper and links.
      if (dependency === 'next/navigation') return {
        usePathname: () => `${prefix}/guides/${id}`, useSearchParams: () => new URLSearchParams(),
        useRouter: () => ({ push: () => { throw new Error('SSR cannot initiate navigation'); } }),
        notFound: () => { throw new Error(`Unexpected unpublished guide ${id}`); },
      };
      if (!dependency.startsWith('@/') && !dependency.startsWith('.')) return require(dependency);
      const target = dependency.startsWith('@/') ? path.join(root, 'src', dependency.slice(2)) : path.resolve(path.dirname(file), dependency);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real guide dependency ${dependency}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Page = load(path.join(root, 'src/app/guides/[id]/page.tsx')).default as GuidePage;
  const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id }) }));
  const footer = html.match(/<aside\b[^>]*id="guide-source"[\s\S]*?<\/aside>/u)?.[0];
  assert.ok(footer, `${locale}: ${id} retains its source footer`);
  return footer;
}

test('each guide declares a supported source type and external-only material has no V5 citation', () => {
  for (const guide of catalog) {
    assert.ok(guide.sourceType === undefined || guide.sourceType === 'presentation' || guide.sourceType === 'external', guide.id);
    if (guide.sourceType !== 'external') continue;
    assert.equal(guideSourcePages[guide.id], null, `${guide.id}: unrelated slides are not source evidence`);
    assert.ok(guide.links?.length, `${guide.id}: external material retains public source links`);
  }
});

for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
  test(`${locale}: StockFi source footer renders its own evidence without unrelated V5 or headquarters PDFs`, async () => {
    const stockfi = catalog.find(guide => guide.id === 'stockfi-overview');
    assert.ok(stockfi, 'StockFi is a published guide');
    assert.equal(stockfi.sourceType, 'external');
    assert.ok(stockfi.links?.some(link => link.url.startsWith('https://stockfi.notion.site/')), 'the supplied official document remains reachable');
    const footer = await renderGuideSource(stockfi.id, locale);
    assert.doesNotMatch(footer, /href="[^"<>]*(?:odyssey-v5|headquarters-qa)[^"<>]*"/u, locale);
    assert.doesNotMatch(footer, /data-private-pdf/u, locale);
    for (const link of stockfi.links ?? []) assert.ok(footer.includes(`href="${link.url.replaceAll('&', '&amp;')}"`), `${locale}: ${link.url}`);
    if (locale !== 'ko') assert.doesNotMatch(footer.replace(/<[^>]*>/gu, ''), /[가-힣]/u, locale);
  });
}

test('presentation guides keep attribution and available notices without withdrawn PDF links', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const footer = await renderGuideSource('node-basics', locale);
    assert.ok(footer.includes(sourcePublicationCopy(locale).pdfUnavailable), locale);
    assert.match(footer, /V5[^<]*39/u, locale);
    assert.doesNotMatch(footer, /href="[^"]*\.pdf(?:#|")/u, locale);
    assert.match(footer, /href="\/sources\/odyssey-node-benefits-postponement-notice\.jpg"/u, locale);
  }
  const general = await renderGuideSource('reading-sources', 'ko');
  assert.ok(general.includes(sourcePublicationCopy('ko').pdfUnavailable));
  assert.match(general, /V5\(55쪽\)/u);
  assert.doesNotMatch(general, /href="[^"]*\.pdf(?:#|")/u);
});
