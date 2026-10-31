import assert from 'node:assert/strict';
import test from 'node:test';
import type { BitcoinResource } from '../src/data/bitcoin-academy.ts';
import type { BitcoinStudyGuide } from '../src/data/bitcoin-study.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

const topic: BitcoinStudyGuide = {
  id: 'btc-topic-utxo-and-privacy', slug: 'utxo-and-privacy', group: 'technology',
  title: 'UTXO와 프라이버시', summary: '주소 재사용과 입력 병합의 관계를 살펴봅니다.',
  sections: [{ heading: '함께 쓰인 입력', paragraphs: ['입력을 함께 사용하는 병합은 서로 다른 기록을 연결할 수 있습니다.'] }],
  example: '서로 다른 출처의 기록을 합칠 때 공개되는 연결 관계를 생각해 봅니다.',
  checks: ['주소는 신원과 연결될 수 있습니다.'], sourceIds: [], related: [],
};

const custodyTopic: BitcoinStudyGuide = {
  ...topic, id: 'btc-topic-custody-and-backups', slug: 'custody-and-backups',
  title: '기기 하나에 의존하지 않는 보관', summary: '개인키와 복구 정보를 나누어 봅니다.',
  sourceIds: ['missing-source', 'bitcoin-hd-wallets'],
  checks: ['자가점검전용표식 백업을 설명할 수 있나요?'],
};
const historyTopic: BitcoinStudyGuide = {
  ...topic, id: 'btc-topic-money-history', slug: 'money-history',
  title: '돈의 역사', summary: '현금과 은행 예금의 발행 방식을 비교합니다.',
  sourceIds: ['money-creation'],
};
const resources: BitcoinResource[] = [
  {
    id: 'bitcoin-hd-wallets', title: 'BIP 32: Hierarchical Deterministic Wallets', publisher: 'Bitcoin BIPs',
    url: 'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki',
    description: '복구 경로 원문 설명을 확인합니다.', kind: 'official', checkedAt: '2026-11-01', rightsNote: '원문 링크만 제공합니다.',
  },
  {
    id: 'money-creation', title: 'Money creation in the modern economy (2014)', publisher: 'Bank of England',
    url: 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy',
    description: '은행 대출과 예금 생성 과정을 설명합니다.', kind: 'official', checkedAt: '2026-11-01', rightsNote: '원문 링크만 제공합니다.',
  },
];

test('topic teaching is discoverable without changing beginner or video identities', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [], bitcoinStudyGuides: [topic] });
  const result = searchContent(index, '입력 병합').find(item => item.id === topic.id);
  assert.ok(result, 'the new topic body must be searchable');
  assert.equal(result.href, '/academy/bitcoin/topics/utxo-and-privacy#topic-summary');
  assert.equal(result.courseLabel, '비트코인 주제별 해설');
  assert.equal(result.videoHref, undefined);
  assert.equal(result.videoEpisode, undefined);
  assert.deepEqual(searchContent(index, 'EP.1 UTXO'), []);
});

for (const [query, expectedId, expectedHref, unrelatedId] of [
  ['BIP32', 'btc-topic-custody-and-backups', '/academy/bitcoin/topics/custody-and-backups#topic-summary', 'btc-topic-money-history'],
  ['BIP 32', 'btc-topic-custody-and-backups', '/academy/bitcoin/topics/custody-and-backups#topic-summary', 'btc-topic-money-history'],
  ['Bank of England', 'btc-topic-money-history', '/academy/bitcoin/topics/money-history#topic-summary', 'btc-topic-custody-and-backups'],
  ['복구 경로 원문 설명', 'btc-topic-custody-and-backups', '/academy/bitcoin/topics/custody-and-backups#topic-summary', 'btc-topic-money-history'],
]) {
  test(`topic source metadata finds the linked guide and resource catalogue: ${query}`, () => {
    const index = createSearchIndex({
      guides: [], lessons: [], faqs: [], bitcoinStudyGuides: [custodyTopic, historyTopic], bitcoinResources: resources,
    });
    const results = searchContent(index, query);
    assert.equal(results.find(item => item.id === expectedId)?.href, expectedHref, query);
    assert.equal(results.find(item => item.id === 'page-bitcoin-resources')?.href, '/academy/bitcoin/resources', query);
    assert.ok(!results.some(item => item.id === unrelatedId), 'only guides linked to the source match');
  });
}

test('topic source metadata becomes factual excerpt material without exposing lookup IDs or reflection prompts', () => {
  const index = createSearchIndex({
    guides: [], lessons: [], faqs: [], bitcoinStudyGuides: [custodyTopic], bitcoinResources: resources,
  });
  const result = index.find(item => item.id === custodyTopic.id);
  assert.ok(result);
  for (const sourceText of ['BIP 32: Hierarchical Deterministic Wallets', 'Bitcoin BIPs', '복구 경로 원문 설명을 확인합니다.']) {
    assert.ok(result.sources?.includes(sourceText), sourceText);
  }
  assert.ok(!result.sources?.includes('BIP32'), 'compact search aliases are not factual excerpts');
  assert.deepEqual(searchContent(index, 'bitcoin-hd-wallets'), []);
  assert.deepEqual(searchContent(index, 'missing-source'), []);
  assert.deepEqual(searchContent(index, '자가점검전용표식'), []);
  assert.deepEqual(searchContent(index, 'BIP320'), []);
  assert.deepEqual(searchContent(index, 'BIP321'), []);
  assert.equal(result.videoHref, undefined);
  assert.equal(result.videoEpisode, undefined);
  assert.deepEqual(searchContent(index, 'EP.1 BIP32'), []);
});

test('omitting optional resources still indexes topic teaching and tolerates unresolved source IDs', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [], bitcoinStudyGuides: [custodyTopic] });
  assert.equal(searchContent(index, '개인키와 복구 정보').find(item => item.id === custodyTopic.id)?.href,
    '/academy/bitcoin/topics/custody-and-backups#topic-summary');
  assert.deepEqual(searchContent(index, 'BIP32'), []);
});
