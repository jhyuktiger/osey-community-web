import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { translateSource } from '../scripts/localize-source.mjs';
import { lessons } from '../src/data/academy.ts';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');

// Render the authored page and its real children. Only Next's ambient router
// context is supplied; storage hooks keep their real server snapshots.
async function academyMarkup(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  const load = (file: string): Record<string, unknown> => {
    if (cache.has(file)) return cache.get(file)!.exports;
    const source = readFileSync(path.join(root, file), 'utf8');
    const translated = file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module);
    vm.runInNewContext(code, { URL, URLSearchParams, setTimeout, clearTimeout, console, process, module, exports: module.exports, require: (id: string) => {
      if (id.endsWith('.css')) return {};
      if (id === 'next/navigation') return {
        useSearchParams: () => new URLSearchParams(),
        useRouter: () => ({ push: () => { throw new Error('SSR cannot initiate navigation'); } }),
        usePathname: () => locale === 'ko' ? '/academy' : `/${locale}/academy`,
      };
      if (id.startsWith('@/') || id.startsWith('.')) {
        const target = id.startsWith('@/') ? `src/${id.slice(2)}` : path.posix.normalize(path.posix.join(path.posix.dirname(file), id));
        const resolved = [target, `${target}.ts`, `${target}.tsx`].find(candidate => existsSync(path.join(root, candidate)));
        assert.ok(resolved, `Resolve ${id} from ${file}`);
        if (resolved.endsWith('.json')) return JSON.parse(readFileSync(path.join(root, resolved), 'utf8'));
        return load(resolved);
      }
      return require(id);
    } });
    return module.exports;
  };
  return renderToStaticMarkup(createElement(load('src/app/academy/page.tsx').default as ComponentType));
}

// Moving videos above reading, or omitting either list from the server output,
// prevents a newcomer from starting with the complete reading library.
test('Academy server output offers all reading guides before the complete publication list', async () => {
  const html = await academyMarkup();
  const reading = html.indexOf('id="curriculum-title"');
  const videos = html.indexOf('id="academy-published-videos-title"');
  assert.ok(reading >= 0 && videos >= 0, 'both native hash destinations are server rendered');
  assert.ok(reading < videos, 'reading guides precede published videos');
  assert.equal((html.match(/data-lesson-id=/g) || []).length, 8);
  assert.equal((html.match(/data-video-key=/g) || []).length, 9);
  const rowTopics = [...html.matchAll(/<p class="lesson-category">([^<]+)<\/p>/g)].map(row => row[1]);
  assert.deepEqual(rowTopics, lessons.map(lesson => lesson.category), 'Each row shows its topic under the shared learning guide heading');
});

// Missing medium labels make the entry choices indistinguishable from a count;
// a route/query destination would also break native in-page/filter continuity.
test('each generated locale offers clearly named reading and video native entry choices', async () => {
  const cases = [
    ['ko', '글로 배우기', '영상 보기'],
    ['en', 'Learn by reading', 'Watch videos'],
    ['zh-CN', '阅读学习', '观看视频'],
    ['ja', '文章で学ぶ', '動画を見る'],
    ['es', 'Aprender leyendo', 'Ver vídeos'],
    ['id', 'Belajar lewat bacaan', 'Tonton video'],
    ['vi', 'Học qua bài viết', 'Xem video'],
  ] as const;
  for (const [locale, readingLabel, videoLabel] of cases) {
    const html = await academyMarkup(locale);
    const nav = html.match(/<nav\b[^>]*data-academy-browse[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav, `${locale}: native entry navigation`);
    const anchors = [...nav.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
    assert.equal(anchors.length, 2);
    assert.deepEqual(anchors.map(anchor => anchor[1]), ['#curriculum-title', '#academy-published-videos-title']);
    assert.ok(anchors[0][2].includes(readingLabel), `${locale}: reading action is explicit`);
    assert.ok(anchors[1][2].includes(videoLabel), `${locale}: video action is explicit`);
    assert.match(anchors[0][2], /8/);
    assert.match(anchors[1][2], /9/);
    if (locale !== 'ko') assert.doesNotMatch(nav, /[가-힣]/);
    assert.ok(html.includes('id="curriculum-title"') && html.includes('id="academy-published-videos-title"'));
  }
});
