import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { createSearchIndex, relatedSearches, searchContent } from '../src/lib/global-search.ts';
import { questionSearchTopic, searchTopicIds } from '../src/i18n/search-intents.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });
const cases = [
  ['노드 얼마야', 'qa-node-price-supply'],
  ['노드 가격 얼마예요', 'qa-node-price-supply'],
  ['월 구독료 얼마예요', 'qa-faq-04-03'],
  ['가입은 어디서 해요', 'guide-signup-guide'],
  ['뭘 먼저 보면 돼요', 'page-start'],
  ['교육 꼭 받아야 하나요', 'qa-faq-09-07'],
  ['영상만 보고 싶어요', 'page-academy'],
] as const;

test('everyday questions reach existing sources without conflating price, duties and registration', () => {
  for (const [question, expected] of cases) {
    for (const query of [question, `  ${question}？！  `]) {
      const results = searchContent(index, query);
      assert.ok(results.some(item => item.id === expected), `${query}: ${expected}`);
      for (const item of results) {
        const source = index.find(candidate => candidate.id === item.id);
        assert.ok(source, 'every result retains an existing source identity');
        if (item.kind === 'Academy') assert.ok([source.readingHref, source.videoHref].includes(item.href), 'query intent chooses only an authored reading or video destination');
        else assert.equal(item.href, source.href, 'other source destinations remain unchanged');
        assert.deepEqual({ ...item, href: source.href }, source, 'query-derived destinations preserve all indexed content');
      }
      assert.deepEqual(relatedSearches(index, query), [], 'a successful question needs no recovery');
    }
  }
  assert.ok(!searchContent(index, '노드 가격 얼마예요').some(item => item.id === 'qa-faq-04-03'));
  assert.ok(!searchContent(index, '월 구독료 얼마예요').some(item => item.id === 'qa-node-price-supply'));
  for (const query of ['노드 가격 얼마예요', '월 구독료 얼마예요', '교육 꼭 받아야 하나요']) {
    const topic = questionSearchTopic(query)!;
    assert.ok(faqs.some(faq => searchTopicIds[topic].some(id => id === faq.id || faq.legacyIds?.includes(id))), query);
  }
});

test('a question about when node benefits start leads first to the current FAQ', () => {
  const question = '내 노드 혜택은 언제부터 받나요';
  for (const query of [question, `  ${question}？ `]) {
    assert.equal(searchContent(index, query)[0]?.href, '/support#qa-node-benefit-start');
  }
  for (const suffix of [' 99999', ' 아니다', ' EP99']) {
    assert.deepEqual(searchContent(index, question + suffix), []);
  }
});

test('everyday complete questions reject all added unknown, numeric, episode and negative conditions', () => {
  for (const [question] of cases) {
    for (const suffix of [' zzzz', ' 99999', ' ９９９９９', ' EP99', ' 제99편', ' 아니다', ' not']) {
      assert.equal(questionSearchTopic(question + suffix), undefined);
      assert.deepEqual(searchContent(index, question + suffix), [], question + suffix);
    }
  }
});

test('native everyday equivalents keep the same intent destinations across the six translations', () => {
  const questions = [
    ['how much does a node cost', '节点多少钱', 'ノードはいくらですか', 'cuánto cuesta un nodo', 'berapa harga node', 'node giá bao nhiêu'],
    ['how much is the monthly subscription', '每月订阅费是多少', '月額料金はいくらですか', 'cuánto cuesta la suscripción mensual', 'berapa biaya langganan bulanan', 'phí đăng ký hàng tháng là bao nhiêu'],
    ['where can I sign up', '在哪里注册', 'どこで登録できますか', 'dónde puedo registrarme', 'di mana saya bisa mendaftar', 'tôi có thể đăng ký ở đâu'],
    ['what should I read first', '应该先看什么', '最初に何を読めばいいですか', 'qué debo leer primero', 'apa yang harus saya baca terlebih dahulu', 'tôi nên đọc gì trước'],
    ['is training required', '必须参加培训吗', '研修への参加は必須ですか', 'es obligatorio participar en la formación', 'apakah pelatihan wajib', 'có bắt buộc tham gia đào tạo không'],
    ['I just want to watch the videos', '只想看视频', '動画だけ見たいです', 'solo quiero ver los vídeos', 'saya hanya ingin menonton video', 'tôi chỉ muốn xem video'],
  ];
  const expected = [cases[0][1], cases[2][1], cases[3][1], cases[4][1], cases[5][1], cases[6][1]];
  for (const [position, variants] of questions.entries()) {
    for (const query of variants) {
      assert.ok(searchContent(index, query).some(item => item.id === expected[position]), query);
      assert.equal(questionSearchTopic(query + ' 99999'), undefined);
      assert.deepEqual(searchContent(index, query + ' 99999'), []);
    }
  }
});
