import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
type State = { lastVisitedId: string | null; context?: unknown; readIds: string[]; storageAvailable?: boolean };

async function renderLibrary(state: State, locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
    if (cache.has(file)) return cache.get(file)!;
    const body = readFileSync(file, 'utf8');
    const relative = path.relative(root, file);
    const source = relative.startsWith('src/i18n/') ? body : translateSource(body, { locale, file: relative, dictionary });
    const { code } = transformSync(source, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module.exports);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, require: (id: string) => {
      // Supply the store snapshot; real persistence and storage failures are
      // covered by academy-resume-storage and reading-progress-storage tests.
      if (id === './use-academy-resume') return { useAcademyResume: () => state };
      if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: state.readIds, storageAvailable: state.storageAvailable ?? true }) };
      if (id === 'next/navigation') return { useSearchParams: () => new URLSearchParams() };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, prefetch, onNavigate, ...props }: Record<string, unknown>) => createElement('a', props, children as ReactNode) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? path.join(root, 'src', id.slice(2)) : path.resolve(path.dirname(file), id);
      const resolved = [target, `${target}.tsx`, `${target}.ts`].find(candidate => existsSync(candidate));
      assert.ok(resolved, `Resolve actual Academy dependency ${id}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Library = load(path.join(root, 'src/components/academy-library.tsx')).AcademyLibrary as ComponentType;
  return renderToStaticMarkup(createElement(Library));
}

test('a recent topic guide never labels its unvisited anchor lesson as recent in any locale', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    for (const storageAvailable of [true, false]) {
      const state = { lastVisitedId: '05', context: { id: '05', topic: 'nodes', guideId: 'node-conditions' }, readIds: [], storageAvailable };
      const html = await renderLibrary(state, locale);
      assert.doesNotMatch(html, /data-resume-lesson=|id="lesson-resume-/, `${locale}, storage ${storageAvailable}`);
      assert.match(html, /aria-valuenow="0"/);
      assert.doesNotMatch(html, /class="lesson-read-badge"/);
      assert.deepEqual(state.readIds, []);
    }
  }
});

test('actual unread lesson visits retain their recent badge while read lessons and fresh state do not', async () => {
  for (const context of [null, { id: '05', topic: 'nodes' }, { id: '05', topic: 'overview' }]) {
    const html = await renderLibrary({ lastVisitedId: '05', context, readIds: [] });
    assert.match(html, /data-lesson-id="05" data-resume-lesson="05"/);
    assert.match(html, /id="lesson-resume-05"/);
    assert.equal((html.match(/data-resume-lesson=/g) || []).length, 1);
  }
  for (const state of [{ lastVisitedId: null, readIds: [] }, { lastVisitedId: '05', readIds: ['05'] }]) {
    assert.doesNotMatch(await renderLibrary(state), /data-resume-lesson=|id="lesson-resume-/);
  }
});

test('invalid or mismatched guide context falls back to the safe recent lesson', async () => {
  for (const context of [
    { id: '04', topic: 'staking', guideId: 'staking-terms' },
    { id: '05', topic: 'nodes', guideId: 'staking-terms' },
    { id: '05', topic: 'nodes', guideId: '//example.com' },
    { id: '05', topic: 'nodes', guideId: 'node-conditions', href: '/guides/node-conditions' },
  ]) {
    const html = await renderLibrary({ lastVisitedId: '05', context, readIds: [] });
    assert.match(html, /data-lesson-id="05" data-resume-lesson="05"/);
  }
});
