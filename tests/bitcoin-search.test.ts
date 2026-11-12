import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { bitcoinLessons, type BitcoinLesson, type BitcoinResource } from '../src/data/bitcoin-academy.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
const legacyContent = { guides, lessons, faqs };
const bitcoinLesson: BitcoinLesson = {
  id: 'btc-test-keys', slug: 'test-keys', title: '비트코인 키 보관',
  summary: '공개키와 개인키를 구분합니다.', minutes: 4,
  sections: [{ heading: '서명과 소유', paragraphs: ['개인키는 거래에 서명하는 데 사용합니다.'] }],
  example: '민지는 새 지갑의 복구 구문을 오프라인에 보관합니다.',
  check: {
    question: '공개 주소와 복구 구문 중 무엇을 공유할 수 있나요? 자가점검질문표식',
    options: ['공개 주소', '잘못된선택지표식 확정 이자 보장'], correct: 0,
    explanation: '숨겨진정답설명표식은 선택한 뒤에만 표시합니다.',
  },
  sourceIds: ['bitcoin-test-source'],
};
const bitcoinResource: BitcoinResource = {
  id: 'bitcoin-test-source', title: '키 관리 원문', publisher: '공개자료발행처',
  url: 'https://bitcoin.org/en/secure-your-wallet', description: '안전한 복구 사본을 보관하는 방법을 설명합니다.',
  kind: 'official', checkedAt: '2026-10-30', rightsNote: '이 사이트는 원문 전체를 복제하지 않고 링크를 제공합니다.',
};

test('Bitcoin reading results use a separate identity and course without inventing a video', () => {
  const index = createSearchIndex({ ...legacyContent, bitcoinLessons: [bitcoinLesson] });
  const result = searchContent(index, '비트코인 키 보관').find(item => item.id === 'btc-test-keys');
  assert.ok(result, 'the optional Bitcoin catalogue must be searchable');
  assert.equal(result.kind, 'Academy');
  assert.equal(result.courseLabel, '비트코인 기초');
  assert.equal(result.href, '/academy/bitcoin/test-keys#bitcoin-summary');
  assert.equal(result.readingHref, '/academy/bitcoin/test-keys#bitcoin-summary');
  assert.equal(result.videoHref, undefined);
  assert.equal(result.videoEpisode, undefined);
  assert.equal(result.videoEpisodeLabel, undefined);
});

test('Bitcoin part numbers follow the authored reading order while standalone and explicit episodes keep their video meaning', () => {
  const index = createSearchIndex({ ...legacyContent, bitcoinLessons });
  for (const [position, lesson] of bitcoinLessons.entries()) {
    for (const query of [`비트코인 ${position + 1}편`, `비트코인 기초 제${position + 1}편`]) {
      const results = searchContent(index, query);
      assert.deepEqual(results.map(item => item.id), [lesson.id], query);
      assert.equal(results[0].href, `/academy/bitcoin/${lesson.slug}#bitcoin-summary`);
      assert.equal(results[0].videoHref, undefined);
      assert.equal(results[0].videoEpisodeLabel, undefined);
    }
  }
  for (const query of ['비트코인 0편', '비트코인 9편', '비트코인 1편 2편', '비트코인 EP1', '비트코인 episode 1', '비트코인 第1集', '비트코인 5-1편', '비트코인 1편 99999', '비트코인 1편 지갑']) {
    assert.deepEqual(searchContent(index, query), [], query);
  }
  assert.deepEqual(searchContent(index, '1편').map(item => item.href), ['/academy/01#video-01']);
  assert.deepEqual(searchContent(index, '5-1편').map(item => item.href), ['/academy/06#video-05-1']);
  const source = '비트코인 백서는 중앙의 금융기관을 거치지 않고 전자적으로 가치를 주고받는 방법을 제안했습니다.';
  const first = searchContent(index, '비트코인 1편 백서')[0];
  assert.equal(first.id, bitcoinLessons[0].id);
  assert.equal(createSearchPreview(first, '비트코인 1편 백서')?.text, source);
});

test('the Moonlight Beach homepage title and beach aliases reach its existing standalone route', () => {
  const index = createSearchIndex(legacyContent);
  for (const query of ['달빛별모래', '해변', '밤바다', 'Moonlight Beach']) {
    const result = searchContent(index, query).find(item => item.id === 'page-moonlight');
    assert.ok(result, query);
    assert.equal(result.title, '달빛별모래');
    assert.equal(result.href, '/sea');
  }
  assert.equal(index.filter(item => item.id === 'page-moonlight').length, 1);
  assert.deepEqual(searchContent(index, '달빛별모래 99999'), []);
});

test('Bitcoin examples produce reading excerpts without leaking quiz distractors or answers into search', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [], bitcoinLessons: [bitcoinLesson] });
  for (const query of ['서명과 소유', '민지 오프라인']) {
    const result = searchContent(index, query).find(item => item.id === 'btc-test-keys');
    assert.ok(result, query);
    assert.equal(result.href, '/academy/bitcoin/test-keys#bitcoin-summary');
  }
  const result = searchContent(index, '민지 오프라인')[0];
  assert.equal(createSearchPreview(result, '민지 오프라인')?.text, bitcoinLesson.example);
  assert.deepEqual(searchContent(index, '숨겨진정답설명표식'), []);
  assert.deepEqual(searchContent(index, '자가점검질문표식'), []);
  assert.deepEqual(searchContent(index, '잘못된선택지표식'), []);
  assert.ok(index.every(item => !(item.sources || []).some(source => source.includes('잘못된선택지표식'))));
  assert.deepEqual(searchContent(index, 'bitcoin-test-source'), [], 'internal source IDs are not visible learning text');
});

test('adding Bitcoin leaves stable ODYSSEY results and explicit episode destinations intact', () => {
  const oldIndex = createSearchIndex(legacyContent);
  const index = createSearchIndex({ ...legacyContent, bitcoinLessons: [bitcoinLesson] });
  const oldIds = new Set(oldIndex.map(item => item.id));
  assert.deepEqual(index.filter(item => oldIds.has(item.id)), oldIndex);
  for (const query of ['EP.01', 'EP.02', 'EP.05-1', 'EP.06', 'EP.08', '현금 수익률', 'OSEY 안내자']) {
    assert.deepEqual(searchContent(index, query), searchContent(oldIndex, query), query);
  }
  assert.deepEqual(searchContent(index, 'EP2 비트코인'), []);
});

test('an omitted Bitcoin catalogue preserves pure search fixtures and the existing result cap', () => {
  assert.deepEqual(createSearchIndex({ ...legacyContent, bitcoinLessons: [] }), createSearchIndex(legacyContent));
  const bitcoinLessons: BitcoinLesson[] = Array.from({ length: 30 }, (_, position) => ({
    ...bitcoinLesson, id: `btc-test-${position}`, slug: `test-${position}`, title: `비트코인 키 보관 ${position}`,
  }));
  const results = searchContent(createSearchIndex({ guides: [], lessons: [], faqs: [], bitcoinLessons }), '비트코인 키 보관');
  assert.equal(results.length, 24);
  assert.equal(new Set(results.map(item => item.id)).size, 24);
});

test('public Bitcoin source metadata links back to its reading lesson and separate resource page', () => {
  const index = createSearchIndex({
    guides: [], lessons: [], faqs: [], bitcoinLessons: [bitcoinLesson], bitcoinResources: [bitcoinResource],
  });
  const results = searchContent(index, '공개자료발행처');
  assert.equal(results.find(item => item.id === 'btc-test-keys')?.href, '/academy/bitcoin/test-keys#bitcoin-summary');
  assert.equal(results.find(item => item.id === 'page-bitcoin-resources')?.href, '/academy/bitcoin/resources');
  assert.ok(searchContent(index, '').some(item => item.id === 'page-bitcoin' && item.href === '/academy/bitcoin'));
  assert.equal(new Set(index.map(item => item.id)).size, index.length);
  assert.deepEqual(searchContent(index, 'bitcoin-test-source'), [], 'source lookup identifiers never become learning excerpts');
});
