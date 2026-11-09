import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { lessons } from '../src/data/academy.ts';
import { beginnerLearningSummaries } from '../src/data/beginner-learning-summary.ts';
import { nodeLearningSummary } from '../src/data/node-learning-summary.ts';
import { academyLessonSearchText } from '../src/lib/academy-search.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { translateSource } from '../scripts/localize-source.mjs';
import type { SiteLocale } from '../src/i18n/locales.ts';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;

async function libraryRenderer(locale: SiteLocale = 'ko') {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  let params = new URLSearchParams();
  const cache = new Map<string, { exports: Record<string, unknown> }>();
  const load = (file: string): Record<string, unknown> => {
    if (file.endsWith('.css')) return { __esModule: true, default: {} };
    if (file.endsWith('.json')) return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    if (cache.has(file)) return cache.get(file)!.exports;
    const body = readFileSync(path.join(root, file), 'utf8');
    const source = file.startsWith('src/i18n/') ? body : translateSource(body, { locale, file, dictionary });
    const { code } = transformSync(source, {
      filename: file,
      jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, transform: { react: { runtime: 'automatic' } }, target: 'es2022' },
      module: { type: 'commonjs' },
    });
    const module = { exports: {} as Record<string, unknown> };
    cache.set(file, module);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, require: (id: string) => {
      // Render an actual client-navigation entry with the destination query.
      // Persistence is supplied independently; matching and result links stay real.
      if (id === 'react' && file === 'src/components/academy-library.tsx') return { ...require(id), useSyncExternalStore: () => true };
      if (id === './use-reading-progress') return { useReadingProgress: () => ({ readIds: ['01'], storageAvailable: true }) };
      if (id === './use-academy-resume') return { useAcademyResume: () => ({ lastVisitedId: '05', context: null }) };
      if (id === 'next/navigation') return { useSearchParams: () => params };
      if (id === 'next/link' || id === '@/i18n/document-link') return { __esModule: true, default: ({ children, prefetch, onNavigate, ...props }: Record<string, unknown>) => createElement('a', props, children as ReactNode) };
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? `src/${id.slice(2)}` : path.posix.normalize(path.posix.join(path.posix.dirname(file), id));
      const resolved = [target, `${target}.ts`, `${target}.tsx`].find(candidate => existsSync(path.join(root, candidate)));
      assert.ok(resolved, `Resolve ${id} from ${file}`);
      return load(resolved);
    } });
    return module.exports;
  };
  const Library = load('src/components/academy-library.tsx').AcademyLibrary as ComponentType;
  return {
    text: (source: string) => locale === 'ko' ? source : dictionary[source],
    render(query: string, category = locale === 'ko' ? '전체' : dictionary['전체']) {
      params = new URLSearchParams({ q: query, category });
      const html = renderToStaticMarkup(createElement(Library));
      const ids = [...html.matchAll(/data-lesson-id="([^"]+)"/g)].map(match => match[1]);
      return { html, ids };
    },
  };
}

test('Academy searches the easy explanation that visitors read on the lesson page', async () => {
  const library = await libraryRenderer();
  for (const query of ['탐험가', '1개월', '5,000', '실물 컴퓨터']) {
    assert.deepEqual(library.render(query).ids, ['05'], query);
  }
  assert.deepEqual(library.render('외국어').ids, ['02']);
  assert.deepEqual(library.render('프로그램끼리 기능과 데이터를').ids, [], 'unrelated glossary definitions do not enter this course');
});

test('Academy keeps authored reading aliases, topic restrictions, and unknown qualifiers strict', async () => {
  const library = await libraryRenderer();
  for (const [id, summary] of Object.entries({ ...beginnerLearningSummaries, '05': nodeLearningSummary })) {
    for (const alias of summary!.aliases || []) assert.ok(library.render(alias).ids.includes(id), alias);
  }
  assert.deepEqual(library.render('탐험가', '프로젝트').ids, []);
  assert.deepEqual(library.render('외국어', 'ODS·참여').ids, []);
  assert.deepEqual(library.render('탐험가', 'ODS·참여').ids, ['05']);
  for (const query of ['탐험가 zzz-unmatched', '탐험가 99999', '외국어 zzz-unmatched', 'updatedAt', 'youtubeUrl']) {
    assert.deepEqual(library.render(query).ids, [], query);
  }
});

test('Academy teaching text excludes hidden fields and false quiz alternatives', () => {
  const node = {
    ...lessons.find(lesson => lesson.id === '05')!,
    quiz: { question: 'quiz-only-question-zzzz', choices: ['false-guarantee-zzzz'] },
    internalNote: 'unpublished-note-zzzz',
  };
  const text = academyLessonSearchText(node, getPublishedVideos(lessons));
  for (const hidden of [...node.quiz.choices, node.quiz.question, node.internalNote, node.youtubeUrl!]) {
    assert.ok(!text.includes(hidden), hidden);
  }
  assert.ok(text.includes(nodeLearningSummary.scope), 'the actual caution stays in the indexed explanation');
});

test('a StockFi search enters the added reading rather than the older video or summary', async () => {
  const library = await libraryRenderer();
  const result = library.render('StockFi');
  assert.deepEqual(result.ids, ['08']);
  assert.match(result.html, /href="\/academy\/08\?from=[^"]+#stockfi-update"/);
  assert.ok(result.html.includes('StockFi: 미국 주식과 온체인 시장'));
});

test('StockFi aliases keep the exact query and added-reading anchor in each compiled Academy library', async () => {
  for (const locale of locales) {
    const library = await libraryRenderer(locale);
    const queries = locale === 'ko' ? ['스톡파이', '스톡 파이', '미국주식', '미국 주식'] : ['StockFi', library.text('미국주식')];
    for (const alias of queries) {
      assert.ok(alias, `${locale}: an authored alias exists`);
      const exactQuery = `  ${alias}  `;
      const result = library.render(exactQuery);
      assert.ok(result.ids.includes('08'), `${locale}: ${alias}`);
      if (alias === 'StockFi' || locale === 'ko') assert.deepEqual(result.ids, ['08'], `${locale}: specific StockFi alias`);
      const href = result.html.match(/href="([^"]+#stockfi-update)"/)?.[1].replaceAll('&amp;', '&');
      assert.ok(href, `${locale}: enter the matching update, not the older summary`);
      const target = new URL(href, 'https://osey.test');
      assert.equal(target.pathname, `${locale === 'ko' ? '' : `/${locale}`}/academy/08`);
      assert.equal(new URL(target.searchParams.get('from')!, 'https://osey.test').searchParams.get('q'), exactQuery);
      assert.deepEqual(library.render(`${alias} 99999`).ids, [], `${locale}: unrelated qualifiers remain strict`);
      assert.ok(!library.render(alias, library.text('ODS·참여')).ids.includes('08'), `${locale}: existing topic restriction remains effective`);
    }
  }
});

test('all seven authored locale pipelines search translated explanations and preserve reading state and return queries', async () => {
  const bodyQueries = {
    ko: ['탐험가', '외국어'],
    en: ['Explorer one month', 'foreign-language'],
    'zh-CN': ['探索者', '外语'],
    ja: ['1か月', '外国語'],
    es: ['1 mes', 'otro idioma'],
    id: ['1 bulan', 'berbahasa asing'],
    vi: ['Explorer 1 tháng', 'tiếng nước ngoài'],
  };
  for (const locale of locales) {
    const library = await libraryRenderer(locale);
    const [nodeQuery, oneaiQuery] = bodyQueries[locale];
    assert.deepEqual(library.render(nodeQuery).ids, ['05'], `${locale}: node body`);
    assert.deepEqual(library.render(oneaiQuery).ids, ['02'], `${locale}: OneAI body`);
    assert.deepEqual(library.render(nodeQuery, library.text('프로젝트')).ids, [], `${locale}: topic remains restrictive`);
    assert.deepEqual(library.render(`${nodeQuery} 99999`).ids, [], `${locale}: unknown qualifier`);
    for (const [id, summary] of Object.entries({ ...beginnerLearningSummaries, '05': nodeLearningSummary })) {
      for (const alias of summary!.aliases || []) {
        assert.ok(library.render(library.text(alias)).ids.includes(id), `${locale}: translated authored alias ${id}`);
      }
    }

    const exactQuery = `  ${nodeQuery}  `;
    const filtered = library.render(exactQuery, library.text('ODS·참여'));
    assert.match(filtered.html, /data-resume-lesson="05"/, `${locale}: recent lesson remains visible`);
    const href = filtered.html.match(/href="([^"]+#lesson-summary)"/)?.[1].replaceAll('&amp;', '&');
    assert.ok(href, `${locale}: reading destination`);
    const target = new URL(href, 'https://osey.test');
    assert.equal(target.pathname, `${locale === 'ko' ? '' : `/${locale}`}/academy/05`);
    const from = new URL(target.searchParams.get('from')!, 'https://osey.test');
    assert.equal(from.searchParams.get('q'), exactQuery, `${locale}: exact typed query retained`);
    assert.equal(from.searchParams.get('category'), library.text('ODS·참여'));

    const all = library.render('');
    assert.deepEqual(all.ids, ['01', '02', '03', '04', '05', '06', '07', '08']);
    assert.match(all.html, /aria-valuenow="1"/, `${locale}: stored reading progress retained`);
    assert.equal((all.html.match(/class="lesson-read-badge"/g) || []).length, 1);
  }
});
