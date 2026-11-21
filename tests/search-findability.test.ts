import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import type { Guide } from '../src/data/content.ts';
import { helpVideos, siteHelpVideoSeries } from '../src/data/site-help-videos.ts';
import { siteHelpEntryLabels } from '../src/i18n/site-help-entry.ts';
import { filterGuides, getFilterRecoveries, type GuideFilters } from '../src/lib/guide-filters.ts';
import { createSearchIndex, searchContent, type SearchResult } from '../src/lib/global-search.ts';
import { foreignLocales, translateData, translateSource } from '../scripts/localize-source.mjs';

const guides: Guide[] = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const defaults: GuideFilters = { q: '', stage: 'all', topic: 'all', sort: 'recommended', recent: false, saved: false };
const today = Date.parse('2026-11-13T12:00:00+09:00');
const index = createSearchIndex({ guides, lessons, faqs });
// The Academy tutorial mentions introductory episode counts. Keep explicit
// episode queries strict and exercise its purpose through the final sentence.
const purposeQuery = (description: string) => description.split(/(?<=[.!?。！？])\s*/u).filter(Boolean).at(-1)!;

test('tutorial search excerpts describe current guides while previous wording remains searchable', () => {
  const library = index.find(item => item.id === 'page-site-help-videos')!;
  assert.match(library.description, /현재 화면 안내/);
  assert.match(library.sources?.join(' ') || '', /PDF는 비공개/);
  assert.match(library.sources?.join(' ') || '', /540일·720일/);
  assert.doesNotMatch(library.sources?.join(' ') || '', /영상에는 변경 전 옵션이 나옵니다/);
});

test('guide questions find the same guide destinations as global search', () => {
  for (const [q, expected] of [
    ['노드가 뭐예요', ['node-basics']],
    ['원금 언제 찾아요', ['staking-howto', 'rewards-and-withdrawals']],
  ] as const) {
    assert.deepEqual(filterGuides(guides, { ...defaults, q }, today).map(guide => guide.id), [...expected], q);
    assert.deepEqual(searchContent(index, q).filter(item => item.kind === '가이드').map(item => item.id.replace(/^guide-/, '')).sort(), [...expected].sort(), q);
  }
});

test('authored aliases remain searchable in Guides after a guide title changes', () => {
  for (const [q, expected] of [
    ['오디세이와 OneAI는 어떤 역할인가요?', ['project-overview']],
    ['보상 비율과 가중치는 어떻게 다른가요?', ['reward-weights']],
    ['오디세이는 어떤 역할을 제시하나요?', ['botchain-carypact']],
  ] as const) {
    assert.deepEqual(filterGuides(guides, { ...defaults, q }, today).map(guide => guide.id), [...expected], q);
    assert.deepEqual(searchContent(index, q).filter(item => item.kind === '가이드').map(item => item.id.replace(/^guide-/, '')).sort(), [...expected].sort(), q);
  }
});

test('historical return figures in a guide are excluded from both search surfaces', () => {
  const guide = guides.find(item => item.id === 'staking-terms')!;
  assert.equal(guide.searchScope, 'summary');
  assert.match(JSON.stringify(guide.sections), /0\.15[–~-]0\.25%/u);
  assert.doesNotMatch(JSON.stringify(index.find(item => item.id === 'guide-staking-terms')), /0\.15[–~-]0\.25%/u);
  assert.deepEqual(filterGuides([guide], { ...defaults, q: '0.15–0.25%' }, today), []);
  assert.deepEqual(filterGuides([guide], { ...defaults, q: guide.title }, today), [guide]);
});

test('question matches still obey guide filters and keep recoveries tied to the original query', () => {
  const state = { ...defaults, q: '원금 언제 찾아요', stage: 'start', topic: 'token', recent: true, saved: true };
  assert.deepEqual(filterGuides(guides, state, today, ['staking-howto', 'rewards-and-withdrawals']).map(guide => guide.id), ['staking-howto']);
  assert.deepEqual(filterGuides(guides, state, today, ['rewards-and-withdrawals']), []);
  assert.deepEqual(filterGuides(guides, state, Date.parse('2026-12-30T12:00:00+09:00'), ['staking-howto']), []);
  assert.deepEqual(getFilterRecoveries(guides, { ...state, stage: 'nodes' }, today, ['staking-howto']), [{ filter: 'stage', count: 1 }]);
  for (const suffix of [' zzzz', ' 99999', ' EP99', ' 아니다', ' not']) {
    assert.deepEqual(filterGuides(guides, { ...defaults, q: `노드가 뭐예요${suffix}` }, today), [], suffix);
    assert.deepEqual(filterGuides(guides, { ...defaults, q: `원금 언제 찾아요${suffix}` }, today), [], suffix);
  }
});

test('site tutorial titles and purposes lead to one existing library destination', () => {
  for (const q of ['사용법', '사이트 이용 영상', ...siteHelpVideoSeries.flatMap(kind => [helpVideos[kind].title, kind === 'academy-learning' ? purposeQuery(helpVideos[kind].description) : helpVideos[kind].description])]) {
    const result = searchContent(index, q).find(item => item.id === 'page-site-help-videos');
    assert.ok(result, q);
    assert.equal(result.href, '/support#site-help-videos', q);
    assert.equal(result.title, '사이트 이용 영상');
  }
  const tutorialResults = searchContent(index, '사이트 이용 영상').filter(item => item.href === '/support#site-help-videos');
  assert.equal(tutorialResults.length, 1, 'localized recordings remain one tutorial-library search entry');
  assert.deepEqual(searchContent(index, 'EP.02').map(item => item.href), ['/academy/05#video-02'], 'site tutorials do not claim Academy episode numbers');
  assert.deepEqual(searchContent(index, '사용법 99999'), [], 'tutorial matching keeps unknown qualifiers strict');
});

test('the homepage help label leads first to the video library', () => {
  const query = siteHelpEntryLabels.ko.title;
  assert.equal(searchContent(index, query)[0]?.href, '/support#site-help-videos');
  assert.deepEqual(searchContent(index, `${query} 99999`), []);
});

test('all six localized builds retain tutorial discovery and guide question intent with local destinations', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'osey-findability-search-'));
  const sources = [
    'src/lib/global-search.ts', 'src/lib/academy-search.ts', 'src/data/stockfi.ts', 'src/lib/guide-filters.ts', 'src/lib/search.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts',
    'src/data/beginner-learning-summary.ts', 'src/data/node-learning-summary.ts', 'src/data/glossary.ts',
    'src/data/bitcoin-academy.ts', 'src/data/site-help-videos.ts', 'src/i18n/search-intents.ts', 'src/i18n/search-normalization.ts', 'src/i18n/site-help-entry.ts', 'src/i18n/osey-game.ts', 'src/i18n/moonlight-search.ts', 'src/i18n/dubai-summit.ts', 'src/i18n/site-help-current-guide.ts',
  ];
  const questions = {
    en: ['what is a node', 'when can I get my principal back'],
    'zh-CN': ['节点是什么', '本金什么时候可以取出'],
    ja: ['ノードとは何ですか', '元本はいつ引き出せますか'],
    es: ['qué es un nodo', 'cuándo puedo retirar mi dinero'],
    id: ['apa itu node', 'kapan pokok bisa ditarik'],
    vi: ['node là gì', 'khi nào tôi có thể rút tiền gốc'],
  };
  try {
    for (const locale of foreignLocales) {
      const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
      for (const file of sources) {
        const target = join(directory, locale, file);
        await mkdir(dirname(target), { recursive: true });
        const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
        await writeFile(target, file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary }));
      }
      const model = await import(pathToFileURL(join(directory, locale, 'src/lib/global-search.ts')).href);
      const filters = await import(pathToFileURL(join(directory, locale, 'src/lib/guide-filters.ts')).href);
      const content = translateData({ guides, lessons, faqs }, locale, dictionary) as { guides: Guide[]; lessons: typeof lessons; faqs: typeof faqs };
      const localized: SearchResult[] = model.createSearchIndex(content);
      const homeHelpLabel = siteHelpEntryLabels[locale as keyof typeof siteHelpEntryLabels].title;
      assert.equal(model.searchContent(localized, homeHelpLabel)[0]?.href, `/${locale}/support#site-help-videos`, `${locale}: ${homeHelpLabel}`);
      for (const q of ['사이트 이용 영상', '사용법 7편을 선택한 언어의 영상으로 볼 수 있어요.', ...siteHelpVideoSeries.flatMap(kind => [helpVideos[kind].title, helpVideos[kind].description])]) {
        const query = q === helpVideos['academy-learning'].description ? purposeQuery(dictionary[q]) : dictionary[q];
        assert.ok(query, `${locale}: translated tutorial copy exists`);
        const result = (model.searchContent(localized, query) as SearchResult[]).find(item => item.id === 'page-site-help-videos');
        assert.ok(result, `${locale}: ${query}`);
        assert.equal(result.href, `/${locale}/support#site-help-videos`);
        assert.equal(result.title, dictionary['사이트 이용 영상']);
        assert.doesNotMatch([result.title, result.description, ...(result.sources || [])].join(' '), /[가-힣]/u);
      }
      for (const [position, q] of questions[locale as keyof typeof questions].entries()) {
        const found: Guide[] = filters.filterGuides(content.guides, { ...defaults, q }, today);
        for (const id of position === 0 ? ['node-basics'] : ['staking-howto', 'rewards-and-withdrawals']) {
          assert.ok(found.some(guide => guide.id === id), `${locale}: ${q}: ${id}`);
        }
        const guideIndex = localized.filter(item => item.kind === dictionary['가이드']);
        assert.deepEqual(found.map(guide => guide.id).sort(), (model.searchContent(guideIndex, q) as SearchResult[]).map(item => item.id.replace(/^guide-/, '')).sort(), `${locale}: guide/global parity before the global 24-result limit`);
        assert.deepEqual(filters.filterGuides(content.guides, { ...defaults, q: `${q} 99999` }, today), []);
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
