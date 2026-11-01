import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const kinds = ['source-check', 'term-help', 'node-comparison', 'staking-period', 'academy-learning', 'search-inquiry', 'language-device'];

async function fixture(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return new Proxy({}, { get: (_target, key) => String(key) });
    if (cache.has(file)) return cache.get(file)!;
    assert.ok(existsSync(file), `Tutorial surface exists: ${path.relative(root, file)}`);
    const body = readFileSync(file, 'utf8');
    if (file.endsWith('.json')) return (locale === 'ko' ? JSON.parse(body) : translateData(JSON.parse(body), locale, dictionary)) as Record<string, unknown>;
    const relative = path.relative(root, file);
    const source = relative.startsWith('src/i18n/') ? body : translateSource(body, { locale, file: relative, dictionary });
    const { code } = transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, require: (id: string) => {
      if (id === 'next/navigation') return { usePathname: () => locale === 'ko' ? '/support' : `/${locale}/support` };
      if (id === 'next/link') return { __esModule: true, default: ({ children, ...props }: Record<string, unknown>) => createElement('a', props, children as never) };
      if (id === 'next/image') return { __esModule: true, default: (props: Record<string, unknown>) => createElement('img', props) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve actual tutorial dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return load;
}

test('the usage library initially offers seven distinct manual launchers without mounting media or Academy episode labels', async () => {
  const load = await fixture();
  const Library = load(path.join(root, 'src/components/site-help-video-library.tsx')).SiteHelpVideoLibrary as ComponentType;
  const html = renderToStaticMarkup(createElement(Library));
  assert.match(html, /id="site-help-videos"[^>]*tabindex="-1"/);
  assert.deepEqual([...html.matchAll(/data-help-video-kind="([^"]+)"/g)].map(match => match[1]), kinds);
  assert.equal((html.match(/aria-haspopup="dialog"/g) || []).length, 7);
  assert.equal(new Set([...html.matchAll(/aria-controls="([^"]+)"/g)].map(match => match[1])).size, 7);
  assert.equal((html.match(/data-help-video-dialog/g) || []).length, 7);
  assert.doesNotMatch(html, /<video\b|<iframe\b|\bsrc="[^"]+\.mp4|EP\.0[1-7]/);
});

test('usage library shows localized source-check and node-comparison audio with honest Korean fallback for the other five recordings', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const load = await fixture(locale);
    const Library = load(path.join(root, 'src/components/site-help-video-library.tsx')).SiteHelpVideoLibrary as ComponentType<{ locale: SiteLocale }>;
    const html = renderToStaticMarkup(createElement(Library, { locale }));
    assert.equal((html.match(/data-media-language="ko"/g) || []).length, locale === 'ko' ? 7 : locale === 'ja' ? 6 : 5, locale);
    assert.equal((html.match(/data-media-kind="video"/g) || []).length, 7, locale);
    const launchers = new Map([...html.matchAll(/<button\b[^>]*data-help-video-kind="([^"]+)"[^>]*>[\s\S]*?<\/button>/g)].map(match => [match[1], match[0]]));
    assert.equal(launchers.size, 7, locale);
    assert.match(launchers.get('source-check')!, new RegExp(`data-media-language="${locale}"`), locale);
    assert.match(launchers.get('node-comparison')!, new RegExp(`data-media-language="${locale === 'ja' ? 'ko' : locale}"`), locale);
    for (const kind of kinds.filter(kind => kind !== 'source-check' && kind !== 'node-comparison')) assert.match(launchers.get(kind)!, /data-media-language="ko"/, `${locale} ${kind}`);
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, locale);
  }
});

test('existing walkthrough and wallet launchers retain their original titles without mounting or preloading media', async () => {
  const load = await fixture();
  const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as ComponentType<{ kind: string }>;
  for (const [kind, title] of [['walkthrough', '사이트 이용 방법'], ['wallet-safety', '지갑을 연결하기 전에 확인하세요']]) {
    const html = renderToStaticMarkup(createElement(Help, { kind }));
    assert.ok(html.includes(title));
    assert.match(html, new RegExp(`data-help-video-kind="${kind}"`));
    assert.doesNotMatch(html, /<video\b|<iframe\b|\.mp4/);
    assert.equal((html.match(/data-help-video-dialog/g) || []).length, 1);
  }
});

test('site entry launchers describe their actual language recording and poster before loading any video', async () => {
  const titles = { ko: ['사이트 이용 방법', '사이트 이용법'], en: ['Check sources and original documents', 'Check sources and original documents'], 'zh-CN': ['查看来源与原始文档', '查看来源与原始文档'], ja: ['出典と原文を確認する', '出典と原文を確認する'], es: ['Consultar fuentes y documentos originales', 'Consultar fuentes y documentos originales'], id: ['Periksa sumber dan dokumen asli', 'Periksa sumber dan dokumen asli'], vi: ['Kiểm tra nguồn và tài liệu gốc', 'Kiểm tra nguồn và tài liệu gốc'] };
  const durations = { ko: '0:22', en: '0:22', 'zh-CN': '0:22', ja: '0:24', es: '0:23', id: '0:23', vi: '0:20' };
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const load = await fixture(locale);
    const components = load(path.join(root, 'src/components/site-help-video.tsx'));
    const Help = components.SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale; children?: ReactNode }>;
    const Launcher = components.SiteHelpVideoLauncher as ComponentType<{ thumbnail: boolean }>;
    for (const thumbnail of [false, true]) {
      const html = renderToStaticMarkup(createElement(Help, { kind: 'entry', locale }, createElement(Launcher, { thumbnail })));
      assert.match(html, new RegExp(`data-help-video-kind="${locale === 'ko' ? 'walkthrough' : 'source-check'}"`), locale);
      assert.ok(html.includes(titles[locale][Number(thumbnail)]), locale);
      assert.ok(html.includes(durations[locale]), locale);
      assert.match(html, new RegExp(`data-media-language="${locale}"`), locale);
      if (thumbnail) assert.ok(html.includes(locale === 'ko' ? '/media/site-walkthrough-v1.webp' : `/media/usage-source-check-${locale}-v2.webp`), locale);
      assert.doesNotMatch(html, /<video\b|<iframe\b|\.mp4/);
      assert.equal((html.match(/data-help-video-dialog/g) || []).length, 1);
    }
  }
});
