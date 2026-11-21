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
import { siteHelpCurrentGuideLabels } from '../src/i18n/site-help-current-guide.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
const expectations = [
  { locale: 'ko', korean: '영상: 한국어', own: '영상: 한국어', first: '/academy/01#video-01', recent: '/academy/06#video-05-1', latest: '/academy/08#video-08' },
  { locale: 'en', korean: 'Video: Korean', own: 'Video: English', first: '/en/academy/01#video-01', recent: '/en/academy/06#video-05-1', latest: '/en/academy/08#video-08' },
  { locale: 'zh-CN', korean: '视频：韩语', own: '视频：简体中文', first: '/zh-CN/academy/01#video-01', recent: '/zh-CN/academy/06#video-05-1', latest: '/zh-CN/academy/08#video-08' },
  { locale: 'ja', korean: '動画：韓国語', own: '動画：日本語', first: '/ja/academy/01#video-01', recent: '/ja/academy/06#video-05-1', latest: '/ja/academy/08#video-08' },
  { locale: 'es', korean: 'Vídeo: coreano', own: 'Vídeo: español', first: '/es/academy/01#video-01', recent: '/es/academy/06#video-05-1', latest: '/es/academy/08#video-08' },
  { locale: 'id', korean: 'Video: Korea', own: 'Video: Indonesia', first: '/id/academy/01#video-01', recent: '/id/academy/06#video-05-1', latest: '/id/academy/08#video-08' },
  { locale: 'vi', korean: 'Video: tiếng Hàn', own: 'Video: tiếng Việt', first: '/vi/academy/01#video-01', recent: '/vi/academy/06#video-05-1', latest: '/vi/academy/08#video-08' },
] as const;

// Render the actual localized components. Only browser-owned state is supplied:
// an open dialog and the persisted recent video cannot be reached through SSR.
async function fixture(locale: SiteLocale, { openDialog = false, recentVideoKey = null as string | null } = {}) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, Record<string, unknown>>();
  let stateIndex = 0;
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    assert.ok(existsSync(file), `Resolve real component dependency ${path.relative(root, file)}`);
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
        return { ...react, useState: (initial: unknown) => react.useState(openDialog && stateIndex++ === 0 ? true : initial) };
      }
      if (id === '@/i18n/use-academy-recent-video') return { useAcademyRecentVideo: () => ({ videoKey: recentVideoKey, storageAvailable: true }) };
      if (id === 'next/navigation') return { usePathname: () => locale === 'ko' ? '/' : `/${locale}`, useSearchParams: () => new URLSearchParams() };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, onNavigate: _onNavigate, prefetch: _prefetch, ...props }: Record<string, unknown>) => createElement('a', props, children as ReactNode) };
      if (id === 'next/image') return { __esModule: true, default: (props: Record<string, unknown>) => createElement('img', props) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve real component dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return load;
}

function assertAccessibleAudio(html: string, language: string, text: string) {
  const stack: { tag: string; hidden: boolean }[] = [];
  let labels = 0;
  for (const match of html.matchAll(/<\/?([a-zA-Z][\w:-]*)\b[^>]*>/g)) {
    const [element, tag] = match;
    if (element.startsWith('</')) {
      const index = stack.findLastIndex(item => item.tag === tag);
      if (index >= 0) stack.length = index;
      continue;
    }
    const hidden = /aria-hidden="true"|\bclass="[^"]*\bsr-only\b/.test(element);
    if (element.includes('data-media-language=')) {
      labels++;
      assert.equal(stack.some(item => item.hidden) || hidden, false, 'The audio cue must remain visible and exposed to screen readers');
      assert.ok(element.includes(`data-media-language="${language}"`), element);
      assert.ok(element.includes('data-media-kind="video"'), element);
      assert.equal(html.slice(match.index! + element.length).split('</span>')[0], text);
    }
    if (!element.endsWith('/>') && !/^(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(tag)) stack.push({ tag, hidden });
  }
  assert.equal(labels, 1, 'Each shortcut has exactly one source-audio cue');
}

test('first, recent and latest Academy shortcuts disclose Korean audio before following their existing video destinations in all seven locales', async () => {
  for (const expected of expectations) {
    const load = await fixture(expected.locale, { recentVideoKey: '06-1' });
    const shortcuts = load(path.join(root, 'src/components/academy-video-shortcuts.tsx'));
    const latest = load(path.join(root, 'src/components/latest-academy-video-link.tsx'));
    for (const [component, href] of [
      [shortcuts.AcademyFirstVideoLink, expected.first],
      [shortcuts.AcademyRecentVideoLink, expected.recent],
      [latest.LatestAcademyVideoLink, expected.latest],
    ] as const) {
      const html = renderToStaticMarkup(createElement(component as ComponentType));
      assert.ok(html.includes(`href="${href}"`), `${expected.locale}: ${html}`);
      assertAccessibleAudio(html, 'ko', expected.korean);
    }
  }
});

test('usage continuations disclose localized audio only when opening a recording, and identify current guides', async () => {
  for (const expected of expectations) {
    for (const [kind, selector, language, text] of [
      ['source-check', 'data-help-video-next', expected.locale, expected.own],
      ['term-help', 'data-help-video-previous', expected.locale, expected.own],
    ] as const) {
      const load = await fixture(expected.locale, { openDialog: true });
      const Help = load(path.join(root, 'src/components/site-help-video.tsx')).SiteHelpVideo as ComponentType<{ kind: string; locale: SiteLocale }>;
      const html = renderToStaticMarkup(createElement(Help, { kind, locale: expected.locale }));
      const button = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].find(match => match[0].includes(selector))?.[0];
      assert.ok(button, `${expected.locale}: ${selector}`);
      if (kind === 'term-help') {
        assert.doesNotMatch(button, /data-media-language=/, 'A current written guide does not claim an audio recording');
        assert.ok(button.includes(siteHelpCurrentGuideLabels[expected.locale].previous));
      } else assertAccessibleAudio(button, language, text);
    }
  }
});
