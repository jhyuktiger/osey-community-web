import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

const topic = {
  id: 'btc-topic-utxo-and-privacy', slug: 'utxo-and-privacy', group: 'technology',
  title: 'UTXO와 프라이버시', summary: '주소 재사용과 입력 병합의 관계를 살펴봅니다.',
  sections: [{ heading: '함께 쓰인 입력', paragraphs: ['입력을 함께 사용하는 병합은 서로 다른 기록을 연결할 수 있습니다.'] }],
  example: '서로 다른 출처의 기록을 합칠 때 공개되는 연결 관계를 생각해 봅니다.',
  checks: ['주소는 신원과 연결될 수 있습니다.'], sourceIds: [], related: [],
};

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
