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
import { getSiteHelpCurrentGuide, siteHelpCurrentGuideLabels } from '../src/i18n/site-help-current-guide.ts';
import { getSiteHelpVideoMedia } from '../src/i18n/site-help-video-media.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const kinds = ['source-check', 'term-help', 'node-comparison', 'staking-period', 'academy-learning', 'search-inquiry', 'language-device'];

async function fixture(locale: SiteLocale = 'ko', { openDialog = false, archived = false, pathname = locale === 'ko' ? '/support' : `/${locale}/support` } = {}) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, Record<string, unknown>>();
  let stateIndex = 0;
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
      if (id === 'react' && file.endsWith('/site-help-video.tsx')) {
        const react = require('react');
        return { ...react, useState: (initial: unknown) => {
          const index = stateIndex++;
          return react.useState(openDialog && index === 0 ? true : archived && index === 3 ? 'video' : initial);
        } };
      }
      if (id === 'next/navigation') return { usePathname: () => pathname };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, ...props }: Record<string, unknown>) => createElement('a', { ...props, 'data-next-link': '' }, children as never) };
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

test('usage library distinguishes current written guides from five direct localized recordings', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const load = await fixture(locale);
    const Library = load(path.join(root, 'src/components/site-help-video-library.tsx')).SiteHelpVideoLibrary as ComponentType<{ locale: SiteLocale }>;
    const html = renderToStaticMarkup(createElement(Library, { locale }));
    assert.equal((html.match(/data-media-language="ko"/g) || []).length, locale === 'ko' ? 5 : 0, locale);
    assert.equal((html.match(/data-media-kind="video"/g) || []).length, 5, locale);
    const launchers = new Map([...html.matchAll(/<button\b[^>]*data-help-video-kind="([^"]+)"[^>]*>[\s\S]*?<\/button>/g)].map(match => [match[1], match[0]]));
    assert.equal(launchers.size, 7, locale);
    assert.doesNotMatch(launchers.get('source-check')!, /data-media-language=/, locale);
    assert.doesNotMatch(launchers.get('staking-period')!, /data-media-language=/, locale);
    assert.match(launchers.get('node-comparison')!, new RegExp(`data-media-language="${locale}"`), locale);
    for (const kind of kinds.filter(kind => kind !== 'source-check' && kind !== 'staking-period')) assert.match(launchers.get(kind)!, new RegExp(`data-media-language="${locale}"`), `${locale} ${kind}`);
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

test('site entry launchers offer the same written orientation without claiming a recording or loading a poster', async () => {
  const titles = { ko: '사이트 이용법', en: 'Using this site', 'zh-CN': '网站使用指南', ja: 'サイトの使い方', es: 'Cómo usar el sitio', id: 'Panduan situs', vi: 'Hướng dẫn sử dụng' };
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const load = await fixture(locale);
    const components = load(path.join(root, 'src/components/site-help-video.tsx'));
    const Help = components.SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale; children?: ReactNode }>;
    const Launcher = components.SiteHelpVideoLauncher as ComponentType<{ thumbnail: boolean }>;
    for (const thumbnail of [false, true]) {
      const html = renderToStaticMarkup(createElement(Help, { kind: 'entry', locale }, createElement(Launcher, { thumbnail })));
      assert.match(html, new RegExp(`data-help-video-kind="${locale === 'ko' ? 'walkthrough' : 'source-check'}"`), locale);
      assert.ok(html.includes(titles[locale]), locale);
      assert.match(html, /data-help-entry-launcher/);
      assert.doesNotMatch(html, /<video\b|<iframe\b|<img\b|\.mp4|\.webp|data-media-language=|data-video-duration-seconds=/);
      assert.equal((html.match(/data-help-video-dialog/g) || []).length, 1);
      if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, locale);
    }
  }
});

test('the common first-use guide offers the same three localized destinations without claiming a video language', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const load = await fixture(locale);
    const Guide = load(path.join(root, 'src/components/site-help-entry-guide.tsx')).SiteHelpEntryGuide as ComponentType<{ locale: SiteLocale; pathname: string }>;
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    const html = renderToStaticMarkup(createElement(Guide, { locale, pathname: prefix || '/' }));
    const hrefs = [...html.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(hrefs, [`${prefix}/start#start-overview-title`, `${prefix}/academy/01?learning=overview#lesson-summary`, `${prefix}/start#participation-checklist`], locale);
    assert.equal((html.match(/data-help-entry-step=/g) || []).length, 3, locale);
    assert.doesNotMatch(html, /<video\b|<iframe\b|\.mp4|data-media-language=/, 'a written orientation is not relabeled as audio');
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, locale);

    const samePage = renderToStaticMarkup(createElement(Guide, { locale, pathname: `${prefix}/start` }));
    const samePageHrefs = [...samePage.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(samePageHrefs, ['#start-overview-title', `${prefix}/academy/01?learning=overview#lesson-summary`, '#participation-checklist'], `${locale}: section-only links retain the current query`);
    assert.equal((samePage.match(/data-next-link=/g) || []).length, 1, `${locale}: same-page anchors emit native hash changes for destination focus`);
  }
});


test('outdated source and staking recordings open current written steps before mounting archived video in every language', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const prefix = locale === 'ko' ? '' : `/${locale}`;
    for (const [kind, href] of [['source-check', '/guides/reading-sources#section-1'], ['staking-period', '/staking#staking-selection-title']]) {
      const load = await fixture(locale, { openDialog: true });
      const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale }>;
      const html = renderToStaticMarkup(createElement(Help, { kind, locale }));
      assert.match(html, /data-help-entry-view="guide"/, `${locale}: ${kind}`);
      assert.match(html, new RegExp(`data-help-current-guide="${kind}"`));
      assert.equal((html.match(/data-help-current-step=/g) ?? []).length, 3, `${locale}: ${kind}`);
      assert.ok(html.includes(`href="${prefix}${href}"`), `${locale}: ${kind} current destination`);
      assert.match(html, /data-help-video-archive/);
      assert.match(html, /data-help-video-series/);
      assert.doesNotMatch(html, /<video\b|<img\b|data-help-video-file|data-help-video-player|\.mp4/);
      const launcher = html.match(/<button\b[^>]*data-help-video-open[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
      assert.match(launcher, /lucide-book-open/);
      assert.doesNotMatch(launcher, /data-media-language=|data-video-duration-seconds=/);
      if (kind === 'staking-period') for (const days of ['360', '540', '720']) assert.ok(html.includes(days));
      if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/, `${locale}: ${kind}`);
    }
  }
});


test('explicit archived views retain the original fourteen files and display the current-guidance warning before each player', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) for (const kind of ['source-check', 'staking-period'] as const) {
    const load = await fixture(locale, { openDialog: true, archived: true });
    const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale }>;
    const html = renderToStaticMarkup(createElement(Help, { kind, locale }));
    const current = getSiteHelpCurrentGuide(kind, locale)!;
    const original = getSiteHelpVideoMedia(kind, locale);
    assert.match(html, /data-help-entry-view="video"/);
    assert.ok(html.includes(current.warning), `${locale}: ${kind} truthful warning`);
    assert.ok(html.indexOf('data-help-archive-warning') < html.indexOf('<video'), 'The warning appears before the retired guidance');
    assert.ok(html.includes(`src="${original.src}"`));
    assert.ok(html.includes(`poster="${original.poster}"`));
    assert.ok(html.includes(`href="${original.src}"`));
    assert.ok(html.includes(`data-video-duration-seconds="${original.durationSeconds}"`));
    assert.ok(html.includes(`data-media-language="${locale}"`));
    assert.ok(html.includes(siteHelpCurrentGuideLabels[locale].archiveTitle));
    assert.match(html, /data-help-current-back/);
    if (locale !== 'ko') assert.doesNotMatch(html, /[가-힣]/);
  }
});

test('current written actions on the same page remain native anchors and retain selected conditions', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) for (const [kind, route, hash] of [
    ['source-check', '/guides/reading-sources', '#section-1'],
    ['staking-period', '/staking', '#staking-selection-title'],
  ] as const) {
    const pathname = `${locale === 'ko' ? '' : `/${locale}`}${route}`;
    const load = await fixture(locale, { openDialog: true, pathname });
    const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale }>;
    const html = renderToStaticMarkup(createElement(Help, { kind, locale }));
    const action = html.match(/<a\b[^>]*data-help-current-link[^>]*>/)?.[0] ?? '';
    assert.ok(action.includes(`href="${hash}"`));
    assert.doesNotMatch(action, /data-next-link/, 'Native hash navigation retains the existing query and its destination focus');
  }
});
