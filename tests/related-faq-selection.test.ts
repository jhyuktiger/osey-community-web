import assert from 'node:assert/strict';
import test from 'node:test';
import { faqs, getRelatedFaqs } from '../src/data/faq-catalog.ts';

const selected: Record<string, string[]> = {
  '01': ['qa-project-structure', 'qa-faq-01-02', 'qa-faq-02-01'],
  '02': ['qa-faq-04-02', 'qa-faq-04-03', 'qa-faq-04-07'],
  '03': ['qa-ods-supply-schedule', 'qa-faq-05-02', 'qa-faq-06-02'],
  '04': ['qa-faq-07-01', 'qa-staking-principal-release', 'qa-reward-withdrawal'],
  '05': ['qa-node-price-supply', 'qa-node-benefit-comparison', 'qa-faq-09-07'],
  '06': ['qa-faq-08-01', 'qa-faq-08-02', 'qa-faq-05-10'],
  '07': ['qa-faq-04-01', 'qa-faq-04-02', 'qa-project-structure'],
  '08': ['qa-faq-10-06', 'qa-faq-10-01', 'qa-faq-10-02'],
};

test('each lesson offers three questions selected for its actual curriculum', () => {
  for (const [lessonId, ids] of Object.entries(selected)) {
    const result = getRelatedFaqs({ lessonId });
    assert.deepEqual(result.map(item => item.id), ids, lessonId);
    assert.ok(result.every(item => item.sources.length && item.lessons.includes(lessonId) && faqs.includes(item)));
  }
});

test('guide-only selection keeps existing featured and source order', () => {
  for (const guideId of new Set(faqs.map(item => item.related))) {
    const expected = faqs.filter(item => item.sources.length && item.related === guideId)
      .sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, 3);
    assert.deepEqual(getRelatedFaqs({ guideId }), expected, guideId);
  }
});

test('curated selection retains bounds, eligible fallback, catalog order and unknown-context behavior', () => {
  const before = faqs.map(item => item.id);
  for (const [lessonId, ids] of Object.entries(selected)) {
    assert.deepEqual(getRelatedFaqs({ lessonId }, 1).map(item => item.id), ids.slice(0, 1));
    const expanded = getRelatedFaqs({ lessonId }, 99);
    assert.deepEqual(expanded.slice(0, 3).map(item => item.id), ids);
    assert.ok(expanded.length <= 5 && new Set(expanded.map(item => item.id)).size === expanded.length);
    assert.ok(expanded.every(item => item.sources.length && item.lessons.includes(lessonId)));
    assert.deepEqual(getRelatedFaqs({ lessonId }, 0), []);
    assert.deepEqual(getRelatedFaqs({ lessonId }, -1), []);
  }
  assert.deepEqual(faqs.map(item => item.id), before);
  assert.deepEqual(getRelatedFaqs({}), []);
  assert.deepEqual(getRelatedFaqs({ lessonId: '99' }), []);
  assert.deepEqual(getRelatedFaqs({ guideId: 'node-basics', lessonId: '99' }), getRelatedFaqs({ guideId: 'node-basics' }));
});
