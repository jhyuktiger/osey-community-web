import { loadDocumentLink } from './helpers/document-link.ts';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateSource } from '../scripts/localize-source.mjs';
import * as filters from '../src/lib/guide-filters.ts';
import * as discovery from '../src/i18n/guide-discovery.ts';
import * as returns from '../src/lib/guide-return.ts';
import * as faq from '../src/lib/faq-search-query.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const file = 'src/components/guide-library.tsx';
const source = readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf8');
const guides = JSON.parse(readFileSync(fileURLToPath(new URL('../src/data/guides.json', import.meta.url)), 'utf8'));
const react = require('react');
const nothing = new Proxy({}, { get: () => () => null });

async function renderLibrary(q: string, locale: SiteLocale = 'ko', saved = false, storageAvailable = true) {
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(fileURLToPath(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url)), 'utf8'));
  const { loadBindings, transform } = require('next/dist/build/swc');
  await loadBindings();
  const translated = translateSource(source, { locale, file, dictionary });
  const { code } = await transform(translated, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
  const module = { exports: {} as { GuideLibrary: ComponentType } };
  // Keep the library's real filtering, conditional rendering and links. Only
  // substitute the initialized browser state and unrelated child widgets for SSR.
  vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
    if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => key }) };
    if (id === 'react') return { ...react, useState: (initial: unknown) => react.useState(initial && typeof initial === 'object' && 'q' in initial ? { ...initial, q, saved } : initial) };
    if (id === '@/i18n/document-link') return loadDocumentLink();
    if (id === 'next/navigation') return { useSearchParams: () => new URLSearchParams() };
    if (id === '@/data/content') return { guides, stages: { all: '전체 단계' }, topics: { all: '전체 주제' } };
    if (id === '@/lib/guide-filters') return filters;
    if (id === '@/i18n/guide-discovery') return discovery;
    if (id === '@/lib/guide-return') return returns;
    if (id === '@/lib/faq-search-query') return faq;
    if (id === '@/components/use-guide-bookmarks') return { useGuideBookmarks: () => ({ savedIds: [], storageAvailable }) };
    if (id === '@/components/use-guide-reading-resume') return { useGuideReadingResume: () => null };
    if (id.startsWith('@/')) return nothing;
    return require(id);
  } });
  return renderToStaticMarkup(createElement(module.exports.GuideLibrary));
}

test('a Bitcoin query offers the separate learning route even when the saved-guide filter is empty', async () => {
  for (const saved of [false, true]) {
    const html = await renderLibrary('비트코인 기초', 'ko', saved);
    assert.match(html, /href="\/academy\/bitcoin"/, 'The useful learning destination is available above an empty guide catalog');
    assert.doesNotMatch(html, /data-guide-id="btc-/, 'Bitcoin lessons are never made into bookmarkable guide records');
    assert.match(html, /id="guide-search"[^>]*value="비트코인 기초"/, 'The contextual route leaves the original query in place');
  }
  assert.doesNotMatch(await renderLibrary('노드'), /href="\/academy\/bitcoin"/, 'Unrelated queries do not get the contextual route');
});

test('the contextual Bitcoin route follows the source compiler in all six translated libraries', async () => {
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const html = await renderLibrary('Bitcoin basics', locale);
    assert.match(html, new RegExp(`href="/${locale}/academy/bitcoin"`), locale);
    assert.doesNotMatch(html, /href="\/academy\/bitcoin"/, `${locale} keeps its language on navigation`);
  }
});

test('bookmark storage feedback remains available when filter controls are collapsed', async () => {
  for (const storageAvailable of [true, false]) {
    // This fixture omits the filter-panel subtree. A failure warning confined
    // to that panel cannot inform readers while mobile filters are collapsed.
    const html = await renderLibrary('', 'ko', false, storageAvailable);
    const status = html.match(/<div\b[^>]*data-guide-storage-status[^>]*>([\s\S]*?)<\/div>/);
    assert.ok(status, 'The results retain an always-mounted bookmark storage status');
    assert.match(status[0], /role="status"/);
    assert.doesNotMatch(status[0], /\b(?:hidden|aria-hidden)=/);
    if (storageAvailable) {
      assert.equal(status[1], '', 'Healthy storage adds no notice or paragraph margins');
    } else {
      assert.match(status[1], /브라우저 저장이 제한되어 이번 방문 동안만 유지됩니다\./);
    }
  }
});
