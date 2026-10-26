import test from 'node:test';
import assert from 'node:assert/strict';
import { languageHref, languageAlternates, stripLocale } from '../src/i18n/locales.ts';
import { getLearningPathContext, learningTopicSelectionHref } from '../src/i18n/learning-path-context.ts';
import { quantityText, readingTimeText, sourceResourceCountLabel } from '../src/i18n/quantity-labels.ts';
import { academyCountSummary, readingCountText } from '../src/i18n/count-labels.ts';
import { guideCountSummary, resultCountLabel } from '../src/i18n/search-count-labels.ts';
import { normalizeQuery, normalizeQueryWithOffsets, matchesQuery } from '../src/lib/search.ts';
import { questionSearchTopic, relatedSearchTopics } from '../src/i18n/search-intents.ts';
import { translateSource } from '../scripts/localize-source.mjs';
import { isUsageEvent, usageRoute } from '../src/i18n/usage-events.ts';
import { ga4Route } from '../src/i18n/ga4-config.ts';
import { languagePreferenceBootstrap } from '../src/i18n/language-preference.ts';

// A missing prefix allowlist entry would drop validated reading and return context.
test('Vietnamese switching preserves valid library, reading, video and fragment context', () => {
  const source = '/en/academy/06?from=%2Fen%2Facademy%3Fq%3Dstaking&learning=rewards#video-05-1';
  const target = languageHref(source, 'vi');
  assert.equal(target, '/vi/academy/06?from=%2Fvi%2Facademy%3Fq%3Dstaking&learning=rewards#video-05-1');
  assert.equal(stripLocale('/vi/academy/06'), '/academy/06');
  assert.equal(languageHref(target, 'ko'), '/academy/06?from=%2Facademy%3Fq%3Dstaking&learning=rewards#video-05-1');
  assert.equal(getLearningPathContext('/vi/academy/05?learning=nodes#lesson-summary', 'lesson', '05', 'vi')?.next?.href, '/vi/guides/node-basics?learning=nodes');
  assert.equal(learningTopicSelectionHref('/vi/start?topic=nodes', 'staking'), '/vi/start?topic=staking#learning-interests');
  assert.equal(languageHref('/vi/academy/05?learning=unknown&from=https%3A%2F%2Fevil.test#lesson-summary', 'vi'), '/vi/academy/05#lesson-summary');
});

test('Vietnamese generated document metadata and seven-language alternates use canonical destinations', () => {
  const translated = translateSource('function metadata(){return {openGraph:{locale:"ko_KR"}};}', { locale: 'vi', file: 'src/app/layout.tsx' });
  assert.equal(new Function(`${translated}; return metadata();`)().openGraph.locale, 'vi_VN');
  const alternates = languageAlternates('/academy/01');
  assert.equal(alternates.vi, 'https://osey.app/vi/academy/01');
  assert.equal(Object.keys(alternates).length, 8);
});

test('Vietnamese dynamic counts and reading times form complete native phrases', () => {
  assert.equal(quantityText('vi', 'months', 6), '6 tháng');
  assert.equal(readingTimeText('vi', 4), 'Khoảng 4 phút');
  assert.equal(sourceResourceCountLabel('vi', 2), '2 tài liệu gốc');
  assert.equal(academyCountSummary('vi', 8, 8), '8 bài tóm tắt · 8 video đã công bố');
  assert.equal(readingCountText('vi', 2, 8), '2/8 bài đã đọc');
  assert.equal(guideCountSummary('vi', 2, 8), 'Bài hướng dẫn: 2 / 8');
  assert.equal(resultCountLabel('vi', 2, true), '2 kết quả phù hợp nhất');
});

// Removing Vietnamese folding must break both matching and original-grapheme highlighting.
test('Vietnamese search folds accents and đ without splitting highlighted graphemes', () => {
  assert.equal(normalizeQuery('ĐIỀU KIỆN tham gia'), 'dieu kien tham gia');
  assert.equal(matchesQuery('Điều kiện tham gia', 'dieu kien'), true);
  assert.equal(matchesQuery('Điều kiện tham gia', 'điều kiện'), true);
  const original = 'Điều kiện';
  const normalized = normalizeQueryWithOffsets(original)!;
  assert.equal(normalized.text, 'dieu kien');
  assert.equal(original.slice(normalized.offsets[2].start, normalized.offsets[2].end), 'ề');
  assert.equal(matchesQuery('ノード', 'ノード'), true);
  assert.equal(matchesQuery('が', 'か'), false);
  assert.equal(matchesQuery('й', 'и'), false);
});

test('Vietnamese questions expand only complete positive intents', () => {
  for (const question of ['node là gì?', 'node la gi', 'nút mạng là gì', 'nut mang la gi']) assert.equal(questionSearchTopic(question), 'node', question);
  assert.equal(questionSearchTopic('staking là gì'), 'staking');
  assert.equal(questionSearchTopic('ODS là gì'), 'ods');
  assert.equal(questionSearchTopic('chi phí tham gia là bao nhiêu'), 'cost');
  for (const question of ['node la gi 99999', 'node la gi zzzz', 'node không phải là gì']) assert.equal(questionSearchTopic(question), undefined);
  assert.deepEqual(relatedSearchTopics('chi phi zzzz'), ['cost']);
  assert.deepEqual(relatedSearchTopics('node khong phai zzzz'), []);
});

test('Vietnamese uses the existing bounded event routes and browser language preference', () => {
  assert.deepEqual(usageRoute('/vi/academy/06'), { target: '/academy/06', locale: 'vi' });
  assert.equal(isUsageEvent({ event: 'read_mark', target: '06', locale: 'vi' }), true);
  assert.equal(isUsageEvent({ event: 'read_mark', target: '06', locale: 'vi', query: 'private' }), false);
  assert.equal(ga4Route('/vi/academy/06')?.locale, 'vi');
  assert.equal(ga4Route('/vi/nodes'), null);
  const replaced: string[] = [];
  const location = { pathname: '/', search: '', hash: '', replace: (href: string) => replaced.push(href) };
  const storage = { getItem: () => 'vi' };
  const timing = { getEntriesByType: () => [{ type: 'navigate' }] };
  new Function('location', 'localStorage', 'performance', languagePreferenceBootstrap())(location, storage, timing);
  assert.deepEqual(replaced, ['/vi']);
  location.pathname = '/vi/academy/06';
  new Function('location', 'localStorage', 'performance', languagePreferenceBootstrap())(location, storage, timing);
  assert.deepEqual(replaced, ['/vi']);
});
