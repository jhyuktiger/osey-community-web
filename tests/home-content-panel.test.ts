import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { academyResultHref } from '../src/lib/academy-return.ts';
import { selectHomeAcademyContinuation } from '../src/lib/academy-resume.ts';

const require = createRequire(import.meta.url);
const published = getPublishedVideos(lessons);
async function fixture({ last = null, read = [], context = null, videoKey = null }: { last?: string | null; read?: string[]; context?: unknown; videoKey?: string | null } = {}) {
  const swc = require('next/dist/build/swc'); await swc.loadBindings();
  const cache = new Map<string, Record<string, unknown>>();
  const load = (file: string): Record<string, unknown> => {
    if (cache.has(file)) return cache.get(file)!;
    const source = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    const { code } = swc.transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, unknown> }; cache.set(file, module.exports);
    vm.runInNewContext(code, { module, exports: module.exports, require: (id: string) => {
      if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_, key) => key }) };
      if (id === '@/data/academy') return { lessons };
      if (id === '@/lib/academy-videos') return { getPublishedVideos };
      if (id === '@/lib/academy-resume') return { selectHomeAcademyContinuation };
      if (id === './use-academy-resume') return { useAcademyResume: () => ({ lastVisitedId: last, context }) };
      if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: read }) };
      if (id === '@/i18n/use-academy-recent-video') return { useAcademyRecentVideo: () => ({ videoKey, storageAvailable: true }) };
      if (id === '@/i18n/home-content-panel') return load('src/i18n/home-content-panel.tsx');
      if (id === '@/i18n/academy-resume-label') return { AcademyResumeLabel: ({ children }: { children: ReactNode }) => children };
      if (id === '@/i18n/academy-time-labels') return { AcademyVideoDuration: () => null };
      if (id === '@/i18n/media-language') return { MediaLanguageLabel: ({ sourceLanguage }: { sourceLanguage: string }) => createElement('span', { 'data-media-language': sourceLanguage }) };
      if (id === './academy-lesson-link') return { AcademyLessonLink: ({ id, videoKey, children, className }: { id: string; videoKey: string; children: ReactNode; className: string }) => createElement('a', { href: academyResultHref(id, null, 'page', null, videoKey), className }, children) };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, ...props }: { children: ReactNode }) => createElement('a', props, children) };
      if (!id.startsWith('.') && !id.startsWith('@/')) return require(id);
      throw new Error('Unexpected real view dependency: ' + id);
    } });
    return module.exports;
  };
  return (file: string, name: string, props = {}) => renderToStaticMarkup(createElement(load(file)[name] as ComponentType<Record<string, unknown>>, props));
}

test('Home recent video is absent for missing/invalid records and never duplicates the latest release', async () => {
  for (const key of [null, 'invalid', published.at(-1)!.key]) {
    const render = await fixture({ videoKey: key });
    assert.equal(render('src/components/academy-video-shortcuts.tsx', 'AcademyRecentVideoLink', { home: true }), '', String(key));
  }
  const render = await fixture({ videoKey: published.at(-1)!.key });
  assert.match(render('src/components/academy-video-shortcuts.tsx', 'AcademyRecentVideoLink'), /data-recent-video-shortcut/, 'Academy default keeps its existing recent-video action');
});

test('an older opened video remains a closed optional action with its exact video destination and source language', async () => {
  const video = published[1], render = await fixture({ videoKey: video.key });
  const html = render('src/components/academy-video-shortcuts.tsx', 'AcademyRecentVideoLink', { home: true });
  assert.match(html, /<details /); assert.doesNotMatch(html, /<details[^>]*\sopen/);
  assert.match(html, /최근 본 영상/); assert.ok(html.includes(`data-recent-video-shortcut="${video.key}"`));
  assert.ok(html.includes(academyResultHref(video.lessonId, null, 'page', null, video.key)));
  assert.ok(html.includes(`data-media-language="${video.originalLanguage}"`));
});

test('Home reading presentation keeps first-visit, exact resume, topic guide and completed-path destinations distinct', async () => {
  const first = await fixture(); assert.equal(first('src/components/home-recent-learning.tsx', 'HomeRecentLearning', { home: true }), '');
  const resume = await fixture({ last: '05' }); const active = resume('src/components/home-recent-learning.tsx', 'HomeRecentLearning', { home: true });
  assert.ok(active.includes('href="/academy/05#lesson-summary"')); assert.match(active, /이어 읽기/); assert.ok(active.includes(lessons.find(item => item.id === '05')!.title));
  const guide = await fixture({ last: '05', read: ['05'], context: { id: '05', topic: 'nodes' } });
  const next = guide('src/components/home-recent-learning.tsx', 'HomeRecentLearning', { home: true, guideTitles: { 'node-basics': '노드 알아보기' } });
  assert.ok(next.includes('href="/guides/node-basics?learning=nodes"')); assert.match(next, /노드 · 2\/3/); assert.match(next, /노드 알아보기/);
  const finished = await fixture({ last: '05', read: ['01', '02', '05'], context: { id: '05', topic: 'overview' } });
  const checklist = finished('src/components/home-recent-learning.tsx', 'HomeRecentLearning', { home: true });
  assert.ok(checklist.includes('href="/start#participation-checklist"')); assert.match(checklist, /참여 전 확인 목록 읽기/);
  const all = await fixture({ read: lessons.map(item => item.id) }); const library = all('src/components/home-recent-learning.tsx', 'HomeRecentLearning', { home: true });
  assert.ok(library.includes('href="/academy"')); assert.match(library, /학습 완료/);
});

test('panel and recent-video labels cover all seven languages without showing Korean on foreign pages', async () => {
  const render = await fixture();
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const html = render('src/i18n/home-content-panel.tsx', 'HomeContentPanel', { locale, reading: null, recentVideo: null, latestVideo: null, stockFi: null });
    const recent = render('src/i18n/home-content-panel.tsx', 'HomeRecentVideoLabel', { locale });
    assert.ok(html.includes('data-home-updates')); assert.ok(recent.length);
    if (locale !== 'ko') { assert.doesNotMatch(html, /[가-힣]/); assert.doesNotMatch(recent, /[가-힣]/); }
  }
});
