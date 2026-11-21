import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { beginnerLearningSummaries } from '../src/data/beginner-learning-summary.ts';
import { nodeLearningSummary } from '../src/data/node-learning-summary.ts';
import { glossary } from '../src/data/glossary.ts';
import * as search from '../src/lib/global-search.ts';
import { parseSearchReturn } from '../src/lib/global-search-return.ts';
import { translateData, translateSource } from '../scripts/localize-source.mjs';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
const index = search.createSearchIndex({ guides, lessons, faqs });

// Deleting bounded complete-question recognition must fail these assertions.
test('plain Korean questions reach explanatory sources and keep subscription and node costs separate', () => {
  const nodes = search.searchContent(index, '노드가 뭐야');
  assert.ok(nodes.some(item => item.id === 'lesson-05'));
  assert.ok(nodes.some(item => item.id === 'guide-node-basics'));
  const costs = search.searchContent(index, '가입 비용');
  for (const id of ['guide-signup-guide', 'guide-oneai-overview', 'guide-node-basics']) assert.ok(costs.some(item => item.id === id), id);
  assert.ok(search.searchContent(index, 'OneAI로 뭘 할 수 있어').some(item => item.id === 'lesson-02'));
  assert.ok(search.searchContent(index, 'DAO가 뭐야').some(item => item.id === 'guide-node-conditions'));
});

// Removing a complete polite/native question must stop its explanatory topic results.
test('bounded polite and everyday questions reach the correct explanatory topics', () => {
  const cases = [
    [['오디세이가 뭐예요', '오디세이가 뭔가요', '오디세이가 무엇인가요', '오디세이란 무엇인가요', 'ODYSSEY가 뭐예요', "what's odyssey", '请问ODYSSEY是什么', 'ODYSSEYとは何でしょうか', 'qué es el proyecto odyssey', 'apa yang dimaksud dengan odyssey'], ['lesson-01', 'guide-project-overview']],
    [['노드가 뭐예요', '노드가 무엇인가요', '노드란 무엇인가요', "what's a node", '请问节点是什么', 'ノードとは何でしょうか', 'qué significa nodo', 'apa yang dimaksud dengan node'], ['lesson-05', 'guide-node-basics']],
    [['가입 비용은 얼마예요', '가입비가 얼마인가요'], ['guide-signup-guide', 'guide-oneai-overview']],
    [['OneAI는 뭐예요', 'OneAI가 뭔가요', 'OneAI로 뭘 할 수 있나요'], ['lesson-02', 'guide-oneai-overview']],
    [['지갑이 뭐예요', '지갑이 뭔가요'], ['guide-wallet-check']],
    [['스테이킹이 뭐예요', '스테이킹이 뭔가요'], ['lesson-04', 'guide-staking-terms']],
    [['DAO가 뭐예요', 'DAO가 뭔가요'], ['guide-node-conditions']],
    [['권익이 뭐예요', '권익이 뭔가요', '권리가 뭐예요', '권리가 뭔가요'], ['guide-node-conditions']],
  ] as const;
  for (const [queries, ids] of cases) {
    for (const query of queries) {
      const results = search.searchContent(index, query);
      for (const id of ids) assert.ok(results.some(item => item.id === id), `${query}: ${id}`);
    }
  }
  for (const query of ['  오디세이가   뭐예요？！  ', '  WHAT\'S   A NODE?  ', '¿QUÉ SIGNIFICA NODO?']) {
    const id = query.includes('오디세이') ? 'lesson-01' : 'lesson-05';
    assert.ok(search.searchContent(index, query).some(item => item.id === id), query);
  }
});

test('polite question expansion keeps every additional qualifier strict', () => {
  for (const question of ['오디세이가 뭐예요', '노드가 뭐예요', "what's a node", '请问节点是什么', 'ノードとは何でしょうか', 'qué significa nodo', 'apa yang dimaksud dengan node']) {
    for (const suffix of [' zzzz', ' 99999', ' ９９９９９', ' EP99', ' EP05-2', ' 제99편', ' 아니다', ' not', ' ではない', ' bukan']) {
      const query = question + suffix;
      assert.deepEqual(search.searchContent(index, query), [], query);
    }
  }
  for (const query of ['오디세이가 아닌가요', '노드가 아닌가요', "what's not a node", '请问节点不是什么', 'ノードではないでしょうか', 'qué no significa nodo', 'apa yang bukan node']) {
    assert.deepEqual(search.searchContent(index, query), [], query);
  }
});

test('plain benefit questions retain legacy rights search and reject added conditions', () => {
  const questions = ['혜택과 권리가 뭐예요', '혜택과 권리는 뭔가요', '혜택과 권리 뜻', '노드 혜택이 뭐예요', '노드 혜택이 뭔가요', '노드 혜택 뜻'];
  for (const question of [...questions, '권익이 뭐예요', '권익 뜻']) {
    assert.ok(search.searchContent(index, question).some(item => item.id === 'guide-node-conditions'), question);
  }
  for (const question of questions) {
    for (const suffix of [' 99999', ' zzzz', ' 아닌가요', ' EP99']) {
      assert.deepEqual(search.searchContent(index, question + suffix), [], question + suffix);
      if (suffix !== ' zzzz') assert.deepEqual(search.relatedSearches(index, question + suffix), []);
    }
  }
});

test('inflected Korean negatives suppress recovery without changing the failed input', () => {
  for (const query of ['오디세이가 아닌가요', '노드가 아닌가요', '노드 아님 zzzz']) {
    const results = search.searchContent(index, query);
    assert.deepEqual(results, [], query);
    assert.deepEqual(search.relatedSearches(index, query), [], query);
    assert.equal(parseSearchReturn({ url: '/', query, selectedId: 'lesson-05', scroll: 0 }, '/', results), null);
  }
});

test('short actual summaries, examples, scope and glossary definitions enrich existing IDs only', () => {
  for (const [id, summary] of [['01', beginnerLearningSummaries['01']!], ['02', beginnerLearningSummaries['02']!], ['05', nodeLearningSummary], ['07', beginnerLearningSummaries['07']!], ['08', beginnerLearningSummaries['08']!]] as const) {
    assert.ok(summary, `${id}: a plain summary is available to search`);
    const result = index.find(item => item.id === `lesson-${id}`)!;
    const authored = [summary.title, summary.answer, summary.example, summary.scope, ...('detailNotes' in summary ? summary.detailNotes || [] : [])].filter((text): text is string => typeof text === 'string' && text.length > 0);
    for (const text of authored) {
      assert.ok(result.sources?.includes(text), `${id}: ${text}`);
      assert.ok(search.searchContent(index, text).some(item => item.id === result.id));
    }
    assert.equal(index.filter(item => item.id === result.id).length, 1);
  }
  for (const definition of [glossary.dao.definition, glossary.rights.definition]) {
    for (const id of ['page-nodes', 'lesson-05']) {
      assert.ok(index.find(item => item.id === id)?.sources?.includes(definition));
      assert.ok(search.searchContent(index, definition).some(item => item.id === id));
    }
  }
});

test('complete questions never drop unknown, numeric, episode, part or negative qualifiers', () => {
  for (const query of ['노드가 뭐야 zzzz', '노드가 뭐야 99999', '노드가 뭐야 EP99', '노드가 뭐야 EP05-2', '가입 비용 99999', '노드가 뭐야 아니다', 'what is not a node', 'what is a node 99999', 'qué no es un nodo', '节点不是啥', 'ノードではない']) {
    assert.deepEqual(search.searchContent(index, query), [], query);
  }
  assert.deepEqual(search.searchContent(index, 'EP05-1').map(item => item.id), ['video-06-1']);
  assert.ok(search.searchContent(index, '').every(item => item.kind === '페이지'));
  assert.deepEqual(search.searchContent(index, '노드가 뭐야' + ' '.repeat(160) + '99999').map(item => item.id), search.searchContent(index, '노드가 뭐야').map(item => item.id));
});

test('safe related topics are new searches while the original result and restoration stay empty', () => {
  assert.equal(typeof search.relatedSearches, 'function');
  const query = '노드 zzzz';
  assert.deepEqual(search.searchContent(index, query), []);
  const choices = search.relatedSearches(index, query);
  assert.ok(choices.length > 0 && choices.length <= 3);
  for (const choice of choices) {
    assert.ok(search.searchContent(index, choice.query).length > 0);
    assert.equal(parseSearchReturn({ url: '/', query, selectedId: choice.id, scroll: 0 }, '/', []), null);
  }
  for (const blocked of ['zzzz', '노드 EP99', '노드 제99편', '노드 EP05-2', '노드 99999', '노드 ９９９９９', '노드 아니다', 'not a node zzzz', '노드']) assert.deepEqual(search.relatedSearches(index, blocked), [], blocked);
});

test('native plain questions find actual localized sources in all six translated indexes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'osey-question-search-'));
  const sources = ['src/lib/global-search.ts', 'src/lib/academy-search.ts', 'src/data/stockfi.ts', 'src/lib/search.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts', 'src/data/beginner-learning-summary.ts', 'src/data/node-learning-summary.ts', 'src/data/glossary.ts', 'src/data/bitcoin-academy.ts', 'src/data/site-help-videos.ts'];
  const questions = {
    en: ['what is a node?', 'how much does it cost to join?', 'what can OneAI do?', "what's Odyssey?", "what's a node?"],
    'zh-CN': ['节点是什么？', '加入需要多少钱？', 'OneAI能做什么？', '请问ODYSSEY是什么？', '请问节点是什么？'],
    ja: ['ノードとは何ですか？', '参加費用はいくらですか？', 'OneAIで何ができますか？', 'ODYSSEYとは何でしょうか？', 'ノードとは何でしょうか？'],
    es: ['¿Qué es un nodo?', '¿Cuánto cuesta unirse?', '¿Qué puede hacer OneAI?', '¿Qué es el proyecto Odyssey?', '¿Qué significa nodo?'],
    id: ['apa itu node?', 'berapa biaya bergabung?', 'apa yang bisa dilakukan OneAI?', 'apa yang dimaksud dengan Odyssey?', 'apa yang dimaksud dengan node?'],
    vi: ['node là gì?', 'chi phí tham gia là bao nhiêu?', 'OneAI làm được gì?', 'dự án Odyssey là gì?', 'node la gi?'],
  };
  try {
    for (const [locale, queries] of Object.entries(questions)) {
      const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
      for (const file of [...sources, 'src/i18n/search-intents.ts', 'src/i18n/search-normalization.ts', 'src/i18n/site-help-entry.ts', 'src/i18n/osey-game.ts', 'src/i18n/moonlight-search.ts', 'src/i18n/dubai-summit.ts', 'src/i18n/site-help-current-guide.ts']) {
        const target = join(directory, locale, file);
        await mkdir(dirname(target), { recursive: true });
        const source = readFileSync(file, 'utf8');
        await writeFile(target, file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary }));
      }
      const model = await import(pathToFileURL(join(directory, locale, 'src/lib/global-search.ts')).href);
      const localized = model.createSearchIndex(translateData({ guides, lessons, faqs }, locale, dictionary));
      for (const [position, query] of queries.entries()) {
        const results = model.searchContent(localized, query);
        const id = ['lesson-05', 'guide-oneai-overview', 'lesson-02', 'lesson-01', 'lesson-05'][position];
        assert.ok(results.some((item: search.SearchResult) => item.id === id), `${locale}: ${query}`);
        assert.ok(results.every((item: search.SearchResult) => item.href.startsWith(`/${locale}/`)), locale);
        assert.ok(results.every((item: search.SearchResult) => !/[가-힣]/.test(item.title)), locale);
      }
      assert.deepEqual(model.searchContent(localized, queries[0] + ' 99999'), []);
      if (locale === 'vi') {
        for (const query of ['ODS là gì?', 'ODS la gi?']) assert.ok(model.searchContent(localized, query).some((item: search.SearchResult) => item.id === 'lesson-03'), query);
        for (const query of ['staking là gì?', 'staking la gi?']) assert.ok(model.searchContent(localized, query).some((item: search.SearchResult) => item.id === 'lesson-04'), query);
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
