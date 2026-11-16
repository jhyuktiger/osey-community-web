import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { faqs, resolveFaq } from '../src/data/faq-catalog.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { translateData } from '../scripts/localize-source.mjs';
import type { Guide } from '../src/data/content.ts';

const guides: Guide[] = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const historicalFaqs = JSON.parse(readFileSync(new URL('../src/data/headquarters-faqs.json', import.meta.url), 'utf8'));
const sourceHref = '/sources/odyssey-notice-005-bot-distribution-global-2026-11-08.png';
const firstBatchCutoff = '11월 15일까지 노드 청약을 완료한 사용자가 1차 지급 대상입니다.';
const pendingCycles = '표 이후 집계·지급 주기는 본사 확인 후 안내합니다.';
const expectedRows = [
  { subscriptionStart: null, subscriptionEnd: '2026-11-15', distributedAt: '2026-11-16', rewardsFrom: '2026-11-17' },
  { subscriptionStart: '2026-11-16', subscriptionEnd: '2026-11-20', distributedAt: '2026-11-21', rewardsFrom: '2026-11-22' },
  { subscriptionStart: '2026-11-21', subscriptionEnd: '2026-11-25', distributedAt: '2026-11-26', rewardsFrom: '2026-11-27' },
  { subscriptionStart: '2026-11-26', subscriptionEnd: '2026-11-30', distributedAt: '2026-12-01', rewardsFrom: '2026-12-02' },
  { subscriptionStart: '2026-12-01', subscriptionEnd: '2026-12-05', distributedAt: '2026-12-06', rewardsFrom: '2026-12-07' },
  { subscriptionStart: '2026-12-06', subscriptionEnd: '2026-12-10', distributedAt: '2026-12-11', rewardsFrom: '2026-12-12' },
];
type Row = { subscriptionStart: string | null; subscriptionEnd: string; distributedAt: string; rewardsFrom: string };
type LocalizedCatalog = { guides: Guide[]; faqs: typeof faqs; schedule: { rows: readonly Row[] } };
const data = await import('../src/data/bot-computing-schedule.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return null;
});

test('published BOT schedule distinguishes the November 16 update from the six dates and earlier PNG', () => {
  assert.ok(data, 'notice 005 provides a public schedule');
  const schedule = data.botComputingSchedule;
  assert.equal(schedule.noticeId, 'ODYSSEY[2026]005');
  assert.equal(schedule.publishedAt, '2026-11-08');
  assert.equal(schedule.firstBatchPublishedAt, '2026-11-16');
  assert.equal(schedule.sourceHref, sourceHref);
  assert.deepEqual(schedule.rows.map((row: Row) => ({ ...row })), expectedRows);
  assert.doesNotMatch(JSON.stringify(schedule.rows), /2026-12-(?:1[3-9]|2\d|3[01])/u, 'no dates are extrapolated after the final published reward date');
  const source = new URL(`../public${sourceHref}`, import.meta.url);
  assert.ok(existsSync(source), 'the revised notice original is publicly available');
  const sourceBytes = readFileSync(source);
  assert.deepEqual([...sourceBytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'the linked original is PNG, not a renamed JPEG');
  assert.equal(createHash('sha256').update(sourceBytes).digest('hex'), 'c49cac27d5b75b16a4d360f60589d8a0ffe99e703a9fac9858705881a6461d29', 'the supplied original is kept byte-for-byte');
});

// Readers must see the dated update without losing the older document's
// separate ODS, referral, account-display, and registration explanations.
test('current benefit-start answer leads with the first batch notice and preserves the October source history', () => {
  const current = resolveFaq('qa-node-benefit-start')!;
  const historical = historicalFaqs.find((item: { id: string }) => item.id === current.id);
  assert.equal(current.status, 'document');
  assert.equal(historical.status, 'planned');
  assert.match(current.a, /ODYSSEY 글로벌 운영부.*2026년 11월 16일/u);
  assert.ok(current.a.includes(firstBatchCutoff));
  assert.match(current.a, /11월 15일까지[\s\S]*11월 16일 일괄 지급[\s\S]*11월 17일부터/u);
  assert.match(current.a, /BOT 컴퓨팅 파워/u);
  assert.match(current.a, /보상/u);
  assert.ok(current.detail?.includes(pendingCycles), 'the answer leaves the unconfirmed post-table cadence pending');
  const authoredNotice = [current.a, current.detail?.split('2026년 10월 본사 Q&A의 기존 설명:')[0] || ''].join(' ');
  assert.doesNotMatch(authoredNotice, /11월\s*15일 이전|첫 구간에 포함되는지는 본사 확인 중/u, 'the superseded cutoff is omitted from the current answer');
  assert.doesNotMatch(authoredNotice, /(?:5일\s*단위|매\s*5일|5일마다|매주\s*(?:5일|월요일)|매\s*월요일)/u, 'no promised five-day or Monday recurrence');
  assert.ok(current.detail?.includes(historical.a), 'October planning explanation remains identified as history');
  assert.ok(current.detail?.includes(historical.detail), 'ODS and other original facts remain available');
  assert.deepEqual(current.sourceIds, ['hq-06-05', 'hq-06-07', 'hq-09-06']);
  assert.equal(faqs.length, 90);
});

// Search consumes authored descriptions, sections, and aliases; the shared UI
// table alone cannot make a newly announced schedule discoverable.
test('schedule searches reach the existing guide and benefit-start answer without new catalog identities', () => {
  const index = createSearchIndex({ guides, lessons: [], faqs });
  for (const query of ['BOT 지급 일정', 'BOT 연산력', 'BOT 컴퓨팅 파워', '수익 배분 일정', '11월 15일', '11월 16일', '11월 17일']) {
    const found = searchContent(index, query, null);
    assert.ok(found.find(item => item.href === '/guides/computing-power')?.description.includes(firstBatchCutoff), query);
    assert.ok(found.find(item => item.href === '/support#qa-node-benefit-start')?.description.includes(firstBatchCutoff), query);
  }
  assert.equal(guides.length, 20);
  assert.ok(data);
  for (const id of data.botComputingScheduleGuideIds) assert.equal(guides.find(guide => guide.id === id)!.updatedAt, '2026-11-16', id);
  assert.match(guides.find(guide => guide.id === 'computing-power')!.source, /제002호[\s\S]*2026\.10\.16/u);
});

// A missing dictionary entry aborts deployment of that language, even when the
// Korean page and the manually translated schedule component are complete.
test('the seven-language catalog can translate the new schedule explanation and FAQ overlay', () => {
  assert.ok(data);
  const answer = resolveFaq('qa-node-benefit-start')!.a;
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const original: LocalizedCatalog = { guides, faqs, schedule: data.botComputingSchedule };
    const translated: LocalizedCatalog = translateData(original, locale, dictionary) as LocalizedCatalog;
    const affectedGuides = translated.guides.filter((guide: Guide) => data.botComputingScheduleGuideIds.some(id => id === guide.id));
    const affectedFaq = translated.faqs.find((faq: { id: string }) => faq.id === 'qa-node-benefit-start');
    assert.doesNotMatch(JSON.stringify({ affectedGuides, affectedFaq, schedule: translated.schedule }), /[가-힣]/u, locale);
    assert.ok(affectedFaq, locale);
    assert.equal(affectedFaq.a, dictionary[answer], locale);
    const index = createSearchIndex({ guides: affectedGuides, lessons: [], faqs: [affectedFaq] });
    for (const id of ['guide-computing-power', 'qa-node-benefit-start']) {
      assert.ok(index.find(item => item.id === id)?.description.includes(dictionary[firstBatchCutoff]), `${locale}: ${id}`);
    }
    assert.equal(translated.schedule.rows[0].subscriptionEnd, '2026-11-15');
    assert.equal(translated.schedule.rows[0].distributedAt, '2026-11-16');
    assert.equal(translated.schedule.rows[0].rewardsFrom, '2026-11-17');
  }
});
