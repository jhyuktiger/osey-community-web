import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { bitcoinAllSources, bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';
import { questionSearchTopic, relatedSearchTopics } from '../src/i18n/search-intents.ts';
import { createSearchIndex, relatedSearches, searchContent, type SearchResult } from '../src/lib/global-search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';
import { matchesQuery } from '../src/lib/search.ts';
import { foreignLocales, translateData, translateSource } from '../scripts/localize-source.mjs';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const content = { guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides };
const index = createSearchIndex(content);
const cases = [
  {
    name: 'first reading', id: 'page-start', href: '/start',
    questions: ['처음에는 뭘 보면 되나요', '처음에 무엇부터 읽으면 될까요', '처음은 뭘 먼저 보면 돼요', '뭐부터 읽으면 되나요', '무엇을 먼저 보면 될까요'],
  },
  {
    name: 'Bitcoin fee variation', id: 'btc-transactions-and-fees', href: '/academy/bitcoin/transactions-and-fees#bitcoin-summary',
    questions: ['비트코인 수수료는 왜 달라요', '비트코인 거래 수수료가 왜 달라지나요', '비트코인 송금 수수료는 왜 다른가요', 'BTC 수수료가 왜 달라요', '비트코인 수수료율은 왜 달라지나요'],
  },
  {
    name: 'node purchase necessity', id: 'guide-signup-guide', href: '/guides/signup-guide',
    questions: ['노드는 꼭 사야 하나요', '노드를 반드시 구매해야 하나요', '노드 꼭 사야 돼요', '노드 구매가 필수인가요', '노드 구매는 필수예요'],
  },
  {
    name: 'staking early exit', id: 'qa-staking-principal-release', href: '/support#qa-staking-principal-release',
    questions: ['스테이킹 중간에 해지할 수 있나요', '스테이킹을 만기 전에 해지할 수 있나요', '스테이킹은 도중에 해제할 수 있어요', '스테이킹 중도 해지가 가능한가요', '스테이킹 조기 해지는 가능해요'],
  },
] as const;

// Removing a bounded intent must lose the real source, rather than broadening literal AND matching.
for (const item of cases) test(`audited ${item.name} questions and nearby wording reach the actual authored catalog`, () => {
  for (const question of item.questions) for (const query of [question, `  ${question.replaceAll(' ', '  ')}？！  `]) {
    const overlay = searchContent(index, query), fullPage = searchContent(index, query, null);
    assert.equal(overlay.find(result => result.id === item.id)?.href, item.href, query);
    assert.deepEqual(overlay, fullPage.slice(0, 24), 'overlay and full search share the ranked result prefix');
    assert.deepEqual(relatedSearches(index, query), [], 'successful intent does not replace the query');
    for (const result of fullPage) {
      const authored = index.find(source => source.id === result.id)!;
      assert.ok(authored, query);
      assert.deepEqual({ ...result, href: authored.href }, authored, 'intent routes preserve authored answers, metadata and excerpts');
    }
  }
});

test('node necessity prioritizes participation distinctions before node-product comparison', () => {
  for (const query of cases[2].questions) {
    assert.equal(searchContent(index, query)[0]?.href, '/guides/signup-guide', query);
  }
});

test('new question matching never drops unknown words, mixed intents, numeric or negative conditions', () => {
  for (const { questions: [question] } of cases) {
    for (const query of [
      `${question} zzzz`, `zzzz ${question}`, `${question} 99999`, `${question} ９９９９９`, `${question} EP99`,
      `아니 ${question}`, `not ${question}`, `${question} 아닌가요`, `${question} not`, `${question} 그리고 노드가 뭐예요`,
    ]) {
      assert.equal(questionSearchTopic(query), undefined, query);
      const results = searchContent(index, query);
      assert.ok(results.every(result => matchesQuery(`${result.title} ${result.description} ${result.text}`, query)), `${query}: only literal AND matches`);
      if (query.includes('zzzz') || /99999|９９９９９|EP99/u.test(query)) assert.deepEqual(results, [], query);
      if (/아니|\bnot\b|99999|９９９９９|EP99/u.test(query)) assert.deepEqual(relatedSearches(index, query), [], query);
    }
  }
  for (const query of ['비트코인 가격은 왜 달라요', '노드 수수료는 왜 달라요', '정기예금 중간에 해지할 수 있나요', '처음에는 파스타를 뭘 보면 되나요']) {
    assert.equal(questionSearchTopic(query), undefined, query);
    assert.ok(searchContent(index, query).every(result => matchesQuery(`${result.title} ${result.description} ${result.text}`, query)), query);
  }
});

test('known topics still offer concrete re-search actions when more elaborate wording has no literal match', () => {
  for (const [query, expected] of [
    ['처음 읽을 자료를 찾고 싶어요', 'page-start'],
    ['비트코인 거래 수수료 차이가 궁금해요', 'btc-transactions-and-fees'],
    ['노드 구매가 꼭 필요한지 알려주세요', 'guide-signup-guide'],
    ['스테이킹 중도 해지 조건이 궁금해요', 'qa-staking-principal-release'],
  ]) {
    assert.deepEqual(searchContent(index, query), [], query);
    const choices = relatedSearches(index, query);
    assert.ok(choices.length > 0 && choices.length <= 3, query);
    assert.ok(choices.some(choice => choice.id === expected), query);
    for (const choice of choices) {
      assert.notEqual(choice.query, query, 'recovery is a distinct explicit search');
      assert.ok(index.some(item => item.id === choice.id && item.title === choice.title));
      assert.ok(searchContent(index, choice.query).some(item => item.id === choice.id), choice.title);
    }
  }
  assert.ok(!relatedSearchTopics('비트코인 수수료와 노드 zzzz').includes('bitcoinFees'), 'mixed topics do not become an exclusive Bitcoin-fee recovery');
});

test('audited intent routing retains source excerpts, dated conditions, exact episodes and Bitcoin reading order', () => {
  const node = searchContent(index, cases[2].questions[0]).find(item => item.id === 'guide-signup-guide')!;
  assert.ok(node, 'node necessity reaches the existing participation distinctions');
  assert.ok(node.sources?.some(source => source.includes('계정 생성, 유효 계정 활성화와 노드 구매는 서로 다른 항목')));
  const exit = searchContent(index, cases[3].questions[0]).find(item => item.id === 'qa-staking-principal-release')!;
  assert.ok(exit.sources?.some(source => source.includes('2026년 10월')));
  const preview = createSearchPreview(exit, '만기 전에');
  assert.ok(preview);
  assert.ok(exit.sources?.some(source => source.includes(preview.text)), 'preview stays an authored source excerpt');
  assert.deepEqual(searchContent(index, 'EP05-1').map(item => item.id), ['video-06-1']);
  assert.deepEqual(searchContent(index, '비트코인 5편').map(item => item.id), ['btc-transactions-and-fees']);
  const question = cases[0].questions[0];
  assert.deepEqual(searchContent(index, question + ' '.repeat(160) + '99999'), searchContent(index, question), 'existing 160-character bound is unchanged');
});

test('all seven languages reach the same real destinations without changing translated content', async () => {
  const native = {
    en: ['what should I read first', 'why do bitcoin fees vary', 'do I have to buy a node', 'can I end staking early'],
    'zh-CN': ['应该先看什么', '比特币手续费为什么不同', '必须购买节点吗', '质押可以提前解除吗'],
    ja: ['最初に何を読めばいいですか', 'ビットコインの手数料はなぜ変わりますか', 'ノードを購入する必要がありますか', 'ステーキングを途中で解約できますか'],
    es: ['qué debo leer primero', 'por qué cambian las comisiones de bitcoin', 'tengo que comprar un nodo', 'puedo cancelar el staking antes de tiempo'],
    id: ['apa yang harus saya baca terlebih dahulu', 'mengapa biaya transaksi bitcoin berubah', 'apakah saya harus membeli node', 'bisakah staking dihentikan sebelum waktunya'],
    vi: ['tôi nên đọc gì trước', 'tại sao phí bitcoin thay đổi', 'tôi có bắt buộc mua node không', 'có thể kết thúc staking sớm không'],
  };
  const directory = await mkdtemp(join(tmpdir(), 'osey-audited-questions-'));
  const files = [
    'src/lib/global-search.ts', 'src/lib/academy-search.ts', 'src/lib/search.ts', 'src/lib/academy-videos.ts', 'src/lib/safety.ts',
    'src/data/stockfi.ts', 'src/data/beginner-learning-summary.ts', 'src/data/node-learning-summary.ts', 'src/data/glossary.ts', 'src/data/bitcoin-academy.ts', 'src/data/site-help-videos.ts',
    'src/i18n/search-intents.ts', 'src/i18n/search-normalization.ts', 'src/i18n/site-help-entry.ts', 'src/i18n/osey-game.ts', 'src/i18n/moonlight-search.ts', 'src/i18n/dubai-summit.ts', 'src/i18n/site-help-current-guide.ts',
  ];
  try {
    for (const locale of foreignLocales) {
      const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
      for (const file of files) {
        const target = join(directory, locale, file); await mkdir(dirname(target), { recursive: true });
        const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
        await writeFile(target, file.startsWith('src/i18n/') ? source : translateSource(source, { locale, file, dictionary }));
      }
      const model = await import(pathToFileURL(join(directory, locale, 'src/lib/global-search.ts')).href);
      const localized = model.createSearchIndex(translateData(content, locale, dictionary));
      for (const [position, query] of native[locale as keyof typeof native].entries()) {
        const results: SearchResult[] = model.searchContent(localized, query);
        assert.equal(results.find(item => item.id === cases[position].id)?.href, `/${locale}${cases[position].href}`, `${locale}: ${query}`);
        assert.ok(results.every(item => !/[가-힣]/u.test(item.title)), locale);
        assert.deepEqual(model.searchContent(localized, query + ' 99999'), [], `${locale}: strict numeric condition`);
        assert.deepEqual(model.searchContent(localized, 'zzzz ' + query), [], `${locale}: strict prefix condition`);
      }
    }
  } finally { await rm(directory, { recursive: true, force: true }); }
});
