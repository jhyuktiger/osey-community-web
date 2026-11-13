import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { lessons } from '../src/data/academy.ts';
import type { Guide } from '../src/data/content.ts';
import { academyLessonSearchText } from '../src/lib/academy-search.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { filterGuides } from '../src/lib/guide-filters.ts';
import { matchesQuery } from '../src/lib/search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';
import { translateData, translateSource } from '../scripts/localize-source.mjs';

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, '..');
const guides: Guide[] = JSON.parse(readFileSync(path.join(root, 'src/data/guides.json'), 'utf8'));
const filters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false } as const;
const index = createSearchIndex({ guides, lessons, faqs: [] });
const stockfiResults = (query: string) => searchContent(index, query, null).filter(item => item.id === 'guide-stockfi-overview' || item.id === 'lesson-08-stockfi-update');

test('StockFi Korean spelling and spacing variants find the same guide and added Academy reading', () => {
  const videos = getPublishedVideos(lessons);
  for (const query of ['StockFi', 'stockfi', 'STOCKFI', 'Stock Fi', '스톡파이', '스톡 파이', '미국 주식', '미국주식', '미국   주식']) {
    assert.deepEqual(lessons.filter(lesson => matchesQuery(academyLessonSearchText(lesson, videos), query)).map(lesson => lesson.id), ['08'], query);
    assert.deepEqual(stockfiResults(query).map(item => item.id).sort(), ['guide-stockfi-overview', 'lesson-08-stockfi-update'], query);
    assert.ok(filterGuides(guides, { ...filters, q: query }, null).some(guide => guide.id === 'stockfi-overview'), query);
  }
});

test('the StockFi trading-hours question finds the guide and its plain-language explanation', () => {
  const query = 'StockFi 24시간 거래';
  const [guide] = stockfiResults(query);
  assert.equal(guide?.id, 'guide-stockfi-overview');
  assert.ok(guide.sources?.some(source => source.includes('실제 체결 가격이 달라질 수 있습니다')));
  assert.ok(filterGuides(guides, { ...filters, q: query }, null).some(item => item.id === 'stockfi-overview'));
});

test('added aliases keep unknown qualifiers and episode intent strict and never manufacture body excerpts', () => {
  for (const query of ['스톡파이 zzz-unmatched', '미국주식 99999', 'StockFi 99999', 'StockFi EP.08']) {
    assert.deepEqual(stockfiResults(query), [], query);
    assert.deepEqual(filterGuides(guides, { ...filters, q: query }, null), [], query);
  }
  assert.deepEqual(searchContent(index, 'EP.08').map(item => item.href), ['/academy/08#video-08']);
  assert.deepEqual(filterGuides(guides, { ...filters, q: '미국주식', topic: 'nodes' }, null), []);
  for (const result of stockfiResults('미국주식')) {
    assert.equal(createSearchPreview(result, '미국주식'), null, `${result.id}: an alias is not a visible body sentence`);
    assert.ok(!result.sources?.some(source => source.includes('미국주식')));
  }
  assert.deepEqual(searchContent(index, '스톡파이 updatedAt'), []);
});

async function localizedModules(locale: string) {
  const { loadBindings, transformSync } = require('next/dist/build/swc');
  await loadBindings();
  const dictionary = locale === 'ko' ? {} : JSON.parse(readFileSync(path.join(root, `src/i18n/messages/${locale}.json`), 'utf8'));
  const cache = new Map<string, { exports: Record<string, any> }>();
  const load = (file: string): Record<string, any> => {
    if (cache.has(file)) return cache.get(file)!.exports;
    const body = readFileSync(path.join(root, file), 'utf8');
    if (file.endsWith('.json')) return locale === 'ko' ? JSON.parse(body) : translateData(JSON.parse(body), locale, dictionary) as Record<string, any>;
    const source = file.startsWith('src/i18n/') ? body : translateSource(body, { locale, file, dictionary });
    const { code } = transformSync(source, { filename: file, jsc: { parser: { syntax: 'typescript', tsx: file.endsWith('.tsx') }, target: 'es2022', transform: { react: { runtime: 'automatic' } } }, module: { type: 'commonjs' } });
    const module = { exports: {} as Record<string, any> };
    cache.set(file, module);
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, Intl, process, require: (id: string) => {
      if (!id.startsWith('@/') && !id.startsWith('.')) return require(id);
      const target = id.startsWith('@/') ? `src/${id.slice(2)}` : path.posix.normalize(path.posix.join(path.posix.dirname(file), id));
      const resolved = [target, `${target}.ts`, `${target}.tsx`].find(candidate => existsSync(path.join(root, candidate)));
      assert.ok(resolved, `Resolve ${id} from ${file}`);
      return load(resolved);
    } });
    return module.exports;
  };
  return { load, dictionary };
}

test('all seven real locale compilers keep StockFi aliases aligned across Academy, library and global search', async () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const { load, dictionary } = await localizedModules(locale);
    const { lessons: currentLessons } = load('src/data/academy.ts');
    const currentGuides = load('src/data/guides.json');
    const { academyLessonSearchText: academyText } = load('src/lib/academy-search.ts');
    const { getPublishedVideos: published } = load('src/lib/academy-videos.ts');
    const { matchesQuery: matches } = load('src/lib/search.ts');
    const { createSearchIndex: buildIndex, searchContent: search } = load('src/lib/global-search.ts');
    const { filterGuides: filter } = load('src/lib/guide-filters.ts');
    const currentIndex = buildIndex({ guides: currentGuides, lessons: currentLessons, faqs: [] });
    const compactAlias = locale === 'ko' ? '미국주식' : dictionary['미국주식'];
    assert.ok(compactAlias, `${locale}: localized alias exists`);
    for (const query of ['StockFi', compactAlias]) {
      const ids = Array.from(currentLessons.filter((lesson: any) => matches(academyText(lesson, published(currentLessons)), query)), (lesson: any) => lesson.id);
      assert.ok(ids.includes('08'), `${locale}: Academy ${query}`);
      if (query === 'StockFi' || locale === 'ko') assert.deepEqual(ids, ['08'], `${locale}: specific StockFi query`);
      const results = Array.from(search(currentIndex, query, null) as any[]).filter((item: any) => ['guide-stockfi-overview', 'lesson-08-stockfi-update'].includes(item.id));
      assert.deepEqual(results.map((item: any) => item.id).sort(), ['guide-stockfi-overview', 'lesson-08-stockfi-update'], `${locale}: global ${query}`);
      const prefix = locale === 'ko' ? '' : `/${locale}`;
      assert.equal(results.find((item: any) => item.id === 'lesson-08-stockfi-update')!.href, `${prefix}/academy/08#stockfi-update`);
      assert.ok(Array.from(filter(currentGuides, { ...filters, q: query }, null) as any[]).some((guide: any) => guide.id === 'stockfi-overview'));
      assert.equal(search(currentIndex, `${query} 99999`, null).length, 0, `${locale}: no broad intent bypass`);
    }
  }
});
