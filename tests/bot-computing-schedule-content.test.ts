import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { faqs, resolveFaq } from '../src/data/faq-catalog.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { translateData } from '../scripts/localize-source.mjs';
import type { Guide } from '../src/data/content.ts';

const guides: Guide[] = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const historicalFaqs = JSON.parse(readFileSync(new URL('../src/data/headquarters-faqs.json', import.meta.url), 'utf8'));
type Row = { subscriptionStart: string | null; subscriptionEnd: string; distributedAt: string; rewardsFrom: string };
type LocalizedCatalog = { guides: Guide[]; faqs: typeof faqs; schedule: { rows: readonly Row[] } };
const data = await import('../src/data/bot-computing-schedule.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return null;
});

// An exclusive first cutoff, shifted cycle boundary, or fabricated future row
// would assign one of these subscriptions to a date absent from notice 005.
test('published BOT schedule assigns boundary subscriptions to the notice dates only', () => {
  assert.ok(data, 'notice 005 provides a public schedule');
  const schedule = data.botComputingSchedule;
  assert.equal(schedule.noticeId, 'ODYSSEY[2026]005');
  assert.equal(schedule.publishedAt, '2026-11-08');
  assert.equal(schedule.sourceHref, '/sources/odyssey-notice-005-bot-computing-schedule-2026-11-08.jpg');
  const assigned = (day: string) => schedule.rows.find((row: Row) => (!row.subscriptionStart || day >= row.subscriptionStart) && day <= row.subscriptionEnd);
  for (const [subscription, distributed, rewards] of [
    ['2026-10-01', '2026-11-16', '2026-11-17'],
    ['2026-11-15', '2026-11-16', '2026-11-17'],
    ['2026-11-16', '2026-11-21', '2026-11-22'],
    ['2026-11-20', '2026-11-21', '2026-11-22'],
    ['2026-11-21', '2026-11-26', '2026-11-27'],
    ['2026-11-26', '2026-12-01', '2026-12-02'],
    ['2026-12-01', '2026-12-06', '2026-12-07'],
    ['2026-12-10', '2026-12-11', '2026-12-12'],
  ]) {
    assert.equal(assigned(subscription)?.distributedAt, distributed, subscription);
    assert.equal(assigned(subscription)?.rewardsFrom, rewards, subscription);
  }
  assert.equal(assigned('2026-12-11'), undefined, 'the source publishes no later subscription cycle');
});

// Readers must see the dated update without losing the older document's
// separate ODS, referral, account-display, and registration explanations.
test('current benefit-start answer leads with notice 005 and preserves the October source history', () => {
  const current = resolveFaq('qa-node-benefit-start')!;
  const historical = historicalFaqs.find((item: { id: string }) => item.id === current.id);
  assert.match(current.a, /2026년 11월 8일/u);
  assert.match(current.a, /11월 15일까지[\s\S]*11월 16일[\s\S]*11월 17일/u);
  assert.ok(current.detail?.includes(historical.a), 'October planning explanation remains identified as history');
  assert.ok(current.detail?.includes(historical.detail), 'ODS and other original facts remain available');
  assert.deepEqual(current.sourceIds, ['hq-06-05', 'hq-06-07', 'hq-09-06']);
  assert.equal(faqs.length, 90);
});

// Search consumes authored descriptions, sections, and aliases; the shared UI
// table alone cannot make a newly announced schedule discoverable.
test('schedule searches reach the existing guide and benefit-start answer without new catalog identities', () => {
  const index = createSearchIndex({ guides, lessons: [], faqs });
  for (const query of ['BOT 지급 일정', '11월 16일', '11월 17일']) {
    const found = searchContent(index, query, null);
    assert.ok(found.some(item => item.href === '/guides/computing-power'), query);
    assert.ok(found.some(item => item.href === '/support#qa-node-benefit-start'), query);
  }
  assert.equal(guides.length, 20);
  assert.equal(guides.find(guide => guide.id === 'computing-power')!.updatedAt, '2026-11-08');
  assert.match(guides.find(guide => guide.id === 'computing-power')!.source, /제002호[\s\S]*2026\.10\.16/u);
});

// A missing dictionary entry aborts deployment of that language, even when the
// Korean page and the manually translated schedule component are complete.
test('the seven-language catalog can translate the new schedule explanation and FAQ overlay', () => {
  assert.ok(data);
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const original: LocalizedCatalog = { guides, faqs, schedule: data.botComputingSchedule };
    const translated: LocalizedCatalog = translateData(original, locale, dictionary) as LocalizedCatalog;
    const affectedGuides = translated.guides.filter((guide: Guide) => data.botComputingScheduleGuideIds.some(id => id === guide.id));
    const affectedFaq = translated.faqs.find((faq: { id: string }) => faq.id === 'qa-node-benefit-start');
    assert.doesNotMatch(JSON.stringify({ affectedGuides, affectedFaq, schedule: translated.schedule }), /[가-힣]/u, locale);
    assert.equal(translated.schedule.rows[0].subscriptionEnd, '2026-11-15');
    assert.equal(translated.schedule.rows[0].distributedAt, '2026-11-16');
    assert.equal(translated.schedule.rows[0].rewardsFrom, '2026-11-17');
  }
});
