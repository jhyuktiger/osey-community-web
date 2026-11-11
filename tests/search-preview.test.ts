import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { createSearchIndex, searchContent, type SearchResult } from '../src/lib/global-search.ts';
import { createSearchPreview } from '../src/lib/search-preview.ts';
import { normalizeQuery } from '../src/lib/search.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });
const result = (source: string, extra = {}): SearchResult => ({ id: 'test', kind: '가이드', title: '제목', description: '설명', href: '/guides/test', text: source, sources: [source], ...extra });
function marked(preview: NonNullable<ReturnType<typeof createSearchPreview>>) { return preview.ranges.map(range => preview.text.slice(range.start, range.end)); }

test('body-only actual catalog query shows its matching original sentence and keeps result order', () => {
  assert.deepEqual(searchContent(index, '중도').map(item => item.id), ['page-site-help-videos', 'guide-staking-terms', 'guide-staking-howto', 'lesson-04', 'faq-15']);
  const preview = createSearchPreview(index.find(item => item.id === 'guide-staking-howto')!, '중도');
  assert.ok(preview);
  assert.equal(preview.text, '제7장 6번은 만기 전 중도 해지가 불가능하다고 명시합니다.');
  assert.equal(preview.leading, true);
  assert.equal(preview.trailing, true);
  assert.ok(guides.find((guide: { id: string }) => guide.id === 'staking-howto').sections.some((section: { text?: string }) => section.text?.includes(preview.text)));
  assert.deepEqual(marked(preview), ['중도']);
});

test('catalog aliases and conjunctions rank actual published node content consistently', () => {
  const expected = ['page-nodes', 'guide-node-purchase', 'guide-node-conditions', 'lesson-05', 'faq-7', 'faq-9', 'faq-10', 'faq-11', 'guide-node-basics', 'guide-computing-power', 'faq-12', 'faq-17', 'page-site-help-videos', 'guide-botchain-carypact', 'guide-oneai-overview', 'guide-signup-guide', 'guide-update-check', 'guide-market-connection', 'guide-return-pool', 'guide-reward-weights', 'guide-reading-sources', 'lesson-02', 'lesson-03', 'faq-3'];
  const all = searchContent(index, 'node', null).map(item => item.id);
  assert.deepEqual(searchContent(index, '노드', null).map(item => item.id), all);
  // Newly published body matches may enter the first batch. Preserve relative
  // ranking and discoverability of earlier content across the complete result set.
  const previous = new Set(expected);
  assert.deepEqual(all.filter(id => previous.has(id)), expected);
  assert.ok(all.includes('guide-stockfi-overview'));
  assert.deepEqual(searchContent(index, 'node').map(item => item.id), all.slice(0, 24));
  assert.deepEqual(searchContent(index, '노드 explorer').map(item => item.id), ['page-nodes', 'guide-node-basics', 'guide-node-purchase', 'lesson-05', 'guide-oneai-overview']);
  const allocation = index.find(item => item.id === 'lesson-03')!;
  const preview = createSearchPreview(allocation, '노드');
  assert.ok(preview);
  assert.equal(preview.text, '노드의 해시레이트와 개인 점유율에 따른 배분 예시');
  assert.deepEqual(marked(preview), ['노드']);
});

test('alias normalization maps English and Korean original offsets, including replacements of different lengths', () => {
  for (const [source, query, hit] of [['앞말 지갑 연결을 확인하세요.', 'wallet', '지갑'], ['앞말 WALLET 연결을 확인하세요.', '지갑', 'WALLET'], ['앞말 봇 체인 자료입니다.', 'botchain', '봇 체인'], ['앞말 컴퓨팅 파워 비율입니다.', 'hash', '컴퓨팅 파워'], ['앞말 ONE AI 설명입니다.', '원에이아이', 'ONE AI']]) {
    const preview = createSearchPreview(result(source), query);
    assert.ok(preview, query); assert.deepEqual(marked(preview), [hit]);
  }
});

test('conjunctions highlight real body tokens and do not invent metadata matches', () => {
  const preview = createSearchPreview(result('Explorer의 참여 조건과 노드 혜택을 함께 확인하세요.', { title: '노드 비교' }), 'node explorer');
  assert.ok(preview); assert.deepEqual(marked(preview), ['Explorer', '노드']);
  assert.equal(createSearchPreview(result('본문에는 관련 단어가 없습니다.', { text: '별칭전용 태그' }), '별칭전용'), null);
  assert.equal(createSearchPreview({ ...result('키워드'), sources: undefined }, '키워드'), null);
  assert.equal(createSearchPreview(result('지갑 본문', { title: '지갑 안내' }), 'wallet'), null);
  assert.equal(createSearchPreview(result('본문'), ''), null);
  assert.equal(createSearchPreview(result('본문'), '미일치'), null);
});

test('compatibility Unicode, composed characters, prices and table source context retain original text', () => {
  for (const [source, query, hit] of [['앞말 ＷＡＬＬＥＴ 확인', '지갑', 'ＷＡＬＬＥＴ'], ['앞말 지갑 확인', 'wallet', '지갑'], ['앞말 Cafe\u0301 자료', 'café', 'Cafe\u0301'], ['앞말 ﬃ 확인', 'ffi', 'ﬃ'], ['앞말 １，５００ U 기준', '1500', '１，５００']]) {
    const preview = createSearchPreview(result(source), query); assert.ok(preview, source); assert.deepEqual(marked(preview), [hit]);
  }
  const preview = createSearchPreview(index.find(item => item.id === 'guide-node-basics')!, '30000');
  assert.ok(preview); assert.match(preview.text, /2026년 10월 기준/); assert.match(preview.text, /캡틴 Captain/); assert.match(preview.text, /가격/); assert.deepEqual(marked(preview), ['30,000']);
  const vip = index.find(item => item.id === 'guide-vip-rewards')!;
  assert.equal(createSearchPreview(vip, '1500'), null, 'historical VIP thresholds stay in the guide body');
});

test('bounded excerpt centers the hit without splitting surrogates or graphemes and reports crop edges', () => {
  const source = `${'시작 👩‍💻 '.repeat(40)}중도${' 끝말 🧑🏽‍🚀'.repeat(40)}`;
  const preview = createSearchPreview(result(source), '중도'); assert.ok(preview);
  assert.ok(Array.from(preview.text).length <= 158); // At most 160 including both crop indicators.
  assert.equal(preview.leading, true); assert.equal(preview.trailing, true);
  assert.deepEqual(marked(preview), ['중도']);
  assert.ok(source.includes(preview.text));
  assert.equal(preview.text.isWellFormed(), true);
  assert.equal(/^[\u200d\ufe0f\p{M}]|[\u200d]$/u.test(preview.text), false);
  const word = createSearchPreview(result(`${'a'.repeat(400)}중도${'b'.repeat(400)}`), '중도');
  assert.ok(word); assert.ok(Array.from(word.text).length <= 160); assert.deepEqual(marked(word), ['중도']);
});

test('punctuation and malicious text remain literal, and marks are nonempty normalized source hits', () => {
  const source = '앞말 <script>alert(1)</script> 지갑 [.*+?()] 👩‍💻 원문';
  const preview = createSearchPreview(result(source), 'wallet [.*+?()]');
  assert.ok(preview); assert.equal(preview.text, source); assert.deepEqual(marked(preview), ['지갑']);
  assert.equal(createSearchPreview(result(source), '.*+?[]()'), null);
  assert.equal(createSearchPreview(result(source), '<img onerror=missing>'), null);
  for (const query of ['중도', 'node explorer', 'wallet', '해시', '1500', '스테이킹 360']) {
    const tokens = normalizeQuery(query).split(' ');
    for (const item of searchContent(index, query)) {
      const excerpt = createSearchPreview(item, query); if (!excerpt) continue;
      assert.ok(Array.from(excerpt.text).length + Number(excerpt.leading) + Number(excerpt.trailing) <= 160);
      for (const hit of marked(excerpt)) { assert.ok(hit.length); assert.ok(tokens.some(token => normalizeQuery(hit).includes(token)), `${query}: ${hit}`); }
    }
  }
});


test('short original sentence around the explanatory hit omits unrelated preceding and following sentences', () => {
  const source = '앞 문장은 일반적인 준비 안내입니다. 중도 해제와 출금 조건을 함께 확인하세요. 뒤 문장은 별도의 참고 안내입니다.';
  const preview = createSearchPreview(result(source), '중도'); assert.ok(preview);
  assert.equal(preview.text, '중도 해제와 출금 조건을 함께 확인하세요.');
  assert.equal(preview.leading, true); assert.equal(preview.trailing, true);
  assert.deepEqual(marked(preview), ['중도']);
  const alias = createSearchPreview(result('다른 안내입니다! 지갑 연결을 확인하세요? 다음 안내입니다.'), 'wallet');
  assert.ok(alias); assert.equal(alias.text, '지갑 연결을 확인하세요?'); assert.deepEqual(marked(alias), ['지갑']);
  const attached = createSearchPreview(result('앞 안내입니다. \u0301중도 해제를 확인하세요. 뒷 안내입니다.'), '중도');
  assert.ok(attached); assert.equal(attached.text.startsWith(' \u0301중도'), true, 'sentence whitespace trimming preserves complete graphemes');
});

test('sentence preference preserves numeric dates, decimal prices and table label context', () => {
  const source = '앞 문장입니다. 2026. 10. 16. 공고의 1,500.50 U 조건과 중도 해제를 확인하세요. 다음 문장입니다.';
  const preview = createSearchPreview(result(source), '중도'); assert.ok(preview);
  assert.equal(preview.text, '2026. 10. 16. 공고의 1,500.50 U 조건과 중도 해제를 확인하세요.');
  assert.deepEqual(marked(preview), ['중도']);
  const table = '등급 기준 · 1. · 개인 실적 · 1,500.50 U · 조건 · 중도 해제는 확인하세요. 다른 조건도 적용됩니다.';
  const context = createSearchPreview(result(table), '중도'); assert.ok(context);
  assert.equal(context.text, table); assert.equal(context.leading, false); assert.equal(context.trailing, false);
  const long = `${'아주 긴 안내입니다 '.repeat(30)}중도 ${'조건을 확인하세요 '.repeat(30)}. 다른 문장입니다.`;
  const fallback = createSearchPreview(result(long), '중도'); assert.ok(fallback);
  assert.ok(Array.from(fallback.text).length + Number(fallback.leading) + Number(fallback.trailing) <= 160);
  assert.deepEqual(marked(fallback), ['중도']);
});
