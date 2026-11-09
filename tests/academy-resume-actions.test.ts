import { loadDocumentLink } from './helpers/document-link.ts';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessons } from '../src/data/academy.ts';
import * as resume from '../src/lib/academy-resume.ts';
import * as returns from '../src/lib/academy-return.ts';
import * as paths from '../src/lib/learning-path-context.ts';
import * as progress from '../src/lib/reading-progress.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import * as topics from '../src/i18n/topic-learning.ts';
import { translateData, translateSource } from '../scripts/localize-source.mjs';
import { readFileSync } from 'node:fs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
type State = { lastVisitedId: string | null; context?: { id: string; topic: string } | null; readIds: string[] };

async function renderAction(name: 'AcademyResume' | 'HomeRecentLearning', state: State, locale: SiteLocale = 'ko') {
  const filename = name === 'AcademyResume' ? 'academy-resume.tsx' : 'home-recent-learning.tsx';
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(await readFile(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
  const localizedLessons = locale === 'ko' ? lessons : translateData(lessons, locale, dictionary);
  const shared = { ...paths, ...progress, lessons: localizedLessons, getPublishedVideos };
  const load = (file: string, bindings: Record<string, unknown> = {}): Record<string, unknown> => {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    const translated = file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary });
    const { code } = transformSync(translated, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: true }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    vm.runInNewContext(code, { URL, URLSearchParams, module, exports: module.exports, require: (id: string) => {
      if (Object.hasOwn(bindings, id)) return bindings[id];
      if (id === '@/i18n/document-link') return loadDocumentLink();
      if (id.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_target, key) => String(key) }) };
      if (id === '@/data/academy') return { lessons: localizedLessons };
      if (id === '@/lib/academy-return') return localizedReturns;
      if (id === '@/lib/academy-resume') return localizedResume;
      if (id === '@/i18n/home-content-panel') return load('src/i18n/home-content-panel.tsx');
      if (id === '@/i18n/academy-resume-label') return load('src/i18n/academy-resume-label.tsx', {
        './learning-path-context': paths,
        './learning-path-labels': load('src/i18n/learning-path-labels.ts'),
      });
      // Storage behavior is exercised by the real hook in academy-resume-storage.
      if (id === './use-academy-resume') return { useAcademyResume: () => ({ ...state, storageAvailable: true }) };
      if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: state.readIds }) };
      // These independent video children have their own store and browser
      // checks; this harness keeps exercising the real reading action above.
      if (id === './academy-video-shortcuts') return { AcademyFirstVideoLink: () => null, AcademyRecentVideoLink: () => null };
      return require(id);
    } });
    return module.exports;
  };
  const localizedReturns = locale === 'ko' ? returns : load('src/lib/academy-return.ts', {
    '../data/academy.ts': shared, './academy-videos.ts': shared, './learning-path-context.ts': shared,
    '../i18n/topic-learning.ts': topics,
  });
  const localizedResume = locale === 'ko' ? resume : load('src/lib/academy-resume.ts', {
    './reading-progress.ts': shared, './academy-return.ts': localizedReturns, './learning-path-context.ts': shared,
  });
  return renderToStaticMarkup(createElement(load(`src/components/${filename}`)[name] as ComponentType));
}

test('both surfaces show introductory position for the selected lesson instead of its library number', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    for (const [id, step] of [['01', '1/3'], ['02', '2/3'], ['05', '3/3']]) {
      const html = await renderAction(name, { lastVisitedId: id, context: { id, topic: 'overview' }, readIds: [] });
      assert.ok(html.includes(`처음 알아보기 · ${step}`), `${name} ${id}: ${html}`);
      assert.ok(html.includes('최근 학습 열기'));
      assert.doesNotMatch(html, new RegExp(`최근 학습 열기 · ${id}`));
      assert.ok(html.includes(lessons.find(lesson => lesson.id === id)!.title));
      assert.ok(html.includes(`href="/academy/${id}?learning=overview#lesson-summary"`));
    }
    const next = await renderAction(name, { lastVisitedId: '01', context: { id: '01', topic: 'overview' }, readIds: ['01'] });
    assert.ok(next.includes('다음 이야기 읽기'));
    assert.ok(next.includes('처음 알아보기 · 2/3'));
    assert.ok(next.includes('href="/academy/02?learning=overview#lesson-summary"'));
    const wrapped = await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'overview' }, readIds: ['05'] });
    assert.ok(wrapped.includes('처음 알아보기 · 1/3'), 'The target, rather than last visit, determines the step');
  }
});

test('legacy, malformed, mismatched and specialist contexts keep their ordinary display numbers', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    for (const context of [null, { id: '02', topic: 'overview' }, { id: '05', topic: 'unknown' }, { id: '05', topic: 'nodes' }, { id: '05', topic: 'overview', href: '/academy/05' }]) {
      const html = await renderAction(name, { lastVisitedId: '05', context, readIds: [] });
      assert.ok(html.includes('최근 학습 열기 · 05'));
      assert.doesNotMatch(html, /처음 알아보기 · [123]\/3/);
    }
  }
});

test('actual generated locale components render native context, action, selected title and exact destinations', async () => {
  const cases = [
    ['en', 'Start with the basics', 'Open recent lesson', 'Read the next story', 'Nodes: what are you buying?'],
    ['zh-CN', '从基础了解', '打开最近学习', '阅读下一篇', '购买节点，究竟买的是什么？'],
    ['ja', '基本から知る', '最近の学習を開く', '次の話を読む', 'ノードでは、何を買うの？'],
    ['es', 'Empieza por lo básico', 'Última lección', 'Leer siguiente lección', 'Nodos: ¿qué se está comprando?'],
    ['id', 'Mulai dari dasar', 'Pelajaran terakhir', 'Baca pelajaran berikutnya', 'Node: sebenarnya apa yang dibeli?'],
  ] as const;
  for (const [locale, path, recent, next, selectedTitle] of cases) {
    for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
      for (const readIds of [[], ['01', '02']]) {
        const html = await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'overview' }, readIds }, locale);
        assert.ok(html.includes(`${path} · 3/3`), `${locale} ${name}: ${html}`);
        assert.ok(html.includes(recent));
        assert.ok(html.includes(selectedTitle));
        assert.ok(html.includes(`href="/${locale}/academy/05?learning=overview#lesson-summary"`));
        assert.doesNotMatch(html, /[가-힣]/);
      }
      const nextHtml = await renderAction(name, { lastVisitedId: '01', context: { id: '01', topic: 'overview' }, readIds: ['01'] }, locale);
      assert.ok(nextHtml.includes(`${path} · 2/3`));
      assert.ok(nextHtml.includes(next));
      assert.ok(nextHtml.includes(`href="/${locale}/academy/02?learning=overview#lesson-summary"`));
      const next05 = await renderAction(name, { lastVisitedId: '02', context: { id: '02', topic: 'overview' }, readIds: ['01', '02'] }, locale);
      assert.ok(next05.includes(`${path} · 3/3`));
      assert.ok(next05.includes(next));
      assert.ok(next05.includes(selectedTitle));
      assert.ok(next05.includes(`href="/${locale}/academy/05?learning=overview#lesson-summary"`));
      const legacy = await renderAction(name, { lastVisitedId: '05', readIds: [] }, locale);
      assert.ok(legacy.includes(`href="/${locale}/academy/05#lesson-summary"`));
      assert.doesNotMatch(legacy, /data-resume-context|3\/3/);
      assert.match(legacy, /05<svg|05<\/span>/);
      const complete = await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'overview' }, readIds: ['01', '02', '05'] }, locale);
      assert.ok(complete.includes(`href="/${locale}/start#participation-checklist"`));
      assert.doesNotMatch(complete, /[가-힣]|3\/3/);
    }
  }
});

test('Home and Academy recent actions both preserve selected overview02 and choose05 after its read mark', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    const state = { lastVisitedId: '02', context: { id: '02', topic: 'overview' }, readIds: ['01'] };
    assert.match(await renderAction(name, state), /href="\/academy\/02\?learning=overview#lesson-summary"/);
    state.readIds.push('02');
    const html = await renderAction(name, state);
    assert.match(html, /href="\/academy\/05\?learning=overview#lesson-summary"/);
    assert.doesNotMatch(html, /href="\/academy\/03/);
  }
});

test('selected overview completion has its own checklist action while only eight manual marks claim8read', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    const html = await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'overview' }, readIds: ['01', '02', '05'] });
    assert.match(html, /href="\/start#participation-checklist"/);
    assert.doesNotMatch(html, /8편 읽음|href="\/academy\/03/);
  }
  assert.match(await renderAction('AcademyResume', { lastVisitedId: '08', readIds: ['01', '02', '03', '04', '05', '06', '07', '08'] }), /8편 읽음/);
});

test('fresh Academy starts the overview while both ordinary continuation actions advance to the unread story', async () => {
  assert.match(await renderAction('AcademyResume', { lastVisitedId: null, readIds: [] }), /href="\/academy\/01\?learning=overview#lesson-summary"/);
  assert.match(await renderAction('AcademyResume', { lastVisitedId: '02', readIds: ['01', '02'] }), /href="\/academy\/03#lesson-summary"/);
  assert.match(await renderAction('HomeRecentLearning', { lastVisitedId: '02', readIds: ['01', '02'] }), /href="\/academy\/03#lesson-summary"/);
});

test('a selected specialist action reaches its guide while a mismatched saved topic retains safe legacy links', async () => {
  for (const name of ['AcademyResume', 'HomeRecentLearning'] as const) {
    assert.match(await renderAction(name, { lastVisitedId: '05', context: { id: '05', topic: 'nodes' }, readIds: ['05'] }), /href="\/guides\/node-basics\?learning=nodes"/);
    const html = await renderAction(name, { lastVisitedId: '05', context: { id: '02', topic: 'overview' }, readIds: [] });
    assert.match(html, /href="\/academy\/05#lesson-summary"/);
    assert.doesNotMatch(html, /learning=/);
  }
});
