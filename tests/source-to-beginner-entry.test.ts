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
import { filterGuides } from '../src/lib/guide-filters.ts';
import type { Guide } from '../src/data/content.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type GuidePage = (props: { params: Promise<{ id: string }> }) => Promise<ReactElement>;

async function guideFixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const prefix = locale === 'ko' ? '' : `/${locale}`;
  const cache = new Map<string, Record<string, unknown>>();
  let pathname = `${prefix}/guides/reading-sources`;
  let search = new URLSearchParams();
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
    vm.runInNewContext(code, { URL, URLSearchParams, process, module, exports: module.exports, require: (id: string) => {
      // Only the router environment is supplied; the page, data, links and
      // reading/return navigation render their actual production components.
      if (id === 'next/navigation') return {
        usePathname: () => pathname, useSearchParams: () => search,
        useRouter: () => ({ push: () => { throw new Error('SSR cannot initiate navigation'); } }),
        notFound: () => { throw new Error('Unexpected missing guide'); },
      };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real guide dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Page = load(path.join(root, 'src/app/guides/[id]/page.tsx')).default as GuidePage;
  return async (id = 'reading-sources', query = '') => {
    pathname = `${prefix}/guides/${id}`;
    search = new URLSearchParams(query);
    return renderToStaticMarkup(await Page({ params: Promise.resolve({ id }) }));
  };
}

function section(html: string, index: number) {
  const match = html.match(new RegExp(`<section\\b[^>]*id="section-${index}"[^>]*>[\\s\\S]*?<\\/section>`));
  assert.ok(match, `The guide keeps reading section ${index}`);
  return match[0];
}

test('the source guide offers one direct beginner action immediately after its finding-guides explanation in all seven languages', async () => {
  // Catches a missing entry, an entry inserted into the wrong section, an
  // ordinary 01→02→03 entry, or a lost/duplicated generated locale prefix.
  for (const [locale, href, label] of [
    ['ko', '/academy/01?learning=overview#lesson-summary', '입문 3편 시작하기'],
    ['en', '/en/academy/01?learning=overview#lesson-summary', 'Start the 3 readings'],
    ['zh-CN', '/zh-CN/academy/01?learning=overview#lesson-summary', '开始阅读3篇入门指南'],
    ['ja', '/ja/academy/01?learning=overview#lesson-summary', '入門3編を読み始める'],
    ['es', '/es/academy/01?learning=overview#lesson-summary', 'Empezar las 3 lecturas'],
    ['id', '/id/academy/01?learning=overview#lesson-summary', 'Mulai 3 bacaan pengantar'],
    ['vi', '/vi/academy/01?learning=overview#lesson-summary', 'Bắt đầu 3 bài nhập môn'],
  ] as const) {
    const render = await guideFixture(locale);
    const html = await render();
    const finding = section(html, 2);
    const links = finding.match(/<a\b[^>]*>[\s\S]*?<\/a>/g) ?? [];
    assert.equal(links.length, 1, `${locale}: the explanation has one clear next action`);
    assert.ok(links[0].includes(`href="${href}"`), `${locale}: enter the overview sequence at the lesson summary`);
    assert.ok(links[0].includes(label), `${locale}: reuse the existing native beginner label`);
    assert.match(finding, /<\/p><p\b[^>]*><a\b/, `${locale}: the action follows the existing explanatory paragraph`);
    assert.equal((html.match(new RegExp(`href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g')) ?? []).length, 1);
    for (const index of [1, 3, 4, 5]) assert.ok(!section(html, index).includes(`href="${href}"`));
    if (locale !== 'ko') assert.doesNotMatch(finding, /[가-힣]/);
  }
});

test('the new beginner action is limited to the source guide and preserves existing list-return and related-guide links', async () => {
  const render = await guideFixture();
  const guides = JSON.parse(readFileSync(path.join(root, 'src/data/guides.json'), 'utf8')) as { id: string }[];
  for (const guide of guides.filter(item => item.id !== 'reading-sources')) {
    assert.ok(!(await render(guide.id)).includes('href="/academy/01?learning=overview#lesson-summary"'), guide.id);
  }
  const html = await render('reading-sources', 'from=%2Fguides%3Fq%3Dsources%26view%3Dgrid');
  assert.equal((html.match(/href="\/guides\?q=sources&amp;view=grid"/g) ?? []).length, 2);
  assert.ok(html.includes('href="/guides/update-check?from=%2Fguides%3Fq%3Dsources%26view%3Dgrid"'));
  assert.ok(section(html, 2).includes('href="/academy/01?learning=overview#lesson-summary"'));
});

test('the source guide distinguishes and links guide-only browsing and full-site search in every language', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const render = await guideFixture(locale);
    const html = await render();
    const search = section(html, 3);
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    for (const href of [`${prefix}/guides`, `${prefix}/search`]) {
      assert.ok(search.includes(`href="${href}"`), `${locale}: the described search destination is actionable`);
    }
    assert.doesNotMatch(html, /href="[^"]*(?:odyssey-v5|account-guide|headquarters-qa)[^"]*\.pdf(?:[?#][^"]*)?"/u,
      `${locale}: finding the privacy notice never reopens withdrawn originals`);
    if (locale !== 'ko') assert.doesNotMatch(search, /[가-힣]/u);
  }
});

test('the source guide revision and first source table include its linked November schedule', async () => {
  const render = await guideFixture();
  const html = await render();
  const revision = html.match(/class="guide-meta"[\s\S]*?<time dateTime="([\d-]+)"/u)?.[1];
  assert.ok(revision && revision >= '2026-11-08', 'the revision cannot predate the linked notice');
  assert.match(section(html, 1), /ODYSSEY\[2026\]005[\s\S]*?2026\.11\.08/u,
    'the source table identifies the same document as the existing footer link');
});

test('private PDF and download questions find the source guide through the guide library in all languages', () => {
  const raw: Guide[] = JSON.parse(readFileSync(path.join(root, 'src/data/guides.json'), 'utf8'));
  for (const [locale, queries] of [
    ['ko', ['PDF 비공개', 'PDF 다운로드', '원문 PDF']],
    ['en', ['private PDF', 'PDF download', 'original PDF']],
    ['zh-CN', ['PDF 未公开', 'PDF 下载', '原始 PDF']],
    ['ja', ['PDF 非公開', 'PDF ダウンロード', 'PDF 原文']],
    ['es', ['PDF privado', 'descargar PDF', 'PDF original']],
    ['id', ['PDF tidak publik', 'unduh PDF', 'PDF asli']],
    ['vi', ['PDF không công khai', 'tải PDF', 'PDF gốc']],
  ] as const) {
    const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
    const catalog = locale === 'ko' ? raw : translateData(raw, locale, dictionary) as Guide[];
    for (const q of queries) {
      const result = filterGuides(catalog, { q, stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false }, null);
      assert.ok(result.some(item => item.id === 'reading-sources'), `${locale}: ${q} leads to the privacy explanation`);
    }
  }
});
