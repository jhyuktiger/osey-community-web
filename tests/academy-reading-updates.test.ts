import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons, type Lesson } from '../src/data/academy.ts';
import { academyLessonSearchText } from '../src/lib/academy-search.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';

// A new reading update must be discoverable without attributing it to an old video.
const update = {
  id: 'stockfi-update', title: 'StockFi: 미국 주식 토큰화',
  text: 'BNB Chain의 주식 토큰과 MEMECOIN을 구분합니다.',
  guideId: 'stockfi-overview', publishedAt: '2026-11-06',
};
const original = lessons.find(lesson => lesson.id === '08')!;
const current = { ...original, readingUpdates: [update] } as Lesson & { readingUpdates: typeof update[] };

test('Academy searches visible reading updates without indexing source IDs or dates', () => {
  const copy = academyLessonSearchText(current, getPublishedVideos([current]));
  assert.ok(copy.includes(update.title));
  assert.ok(copy.includes(update.text));
  assert.ok(!copy.includes(update.guideId));
  assert.ok(!copy.includes(update.publishedAt));
});

test('global search treats an added reading update as reading, with no old video affordance', () => {
  const index = createSearchIndex({ guides: [], lessons: [current], faqs: [] });
  const result = searchContent(index, 'StockFi');
  assert.equal(result.length, 1);
  assert.equal(result[0].title, update.title);
  assert.equal(result[0].href, '/academy/08#stockfi-update');
  assert.equal(result[0].readingHref, result[0].href);
  assert.equal(result[0].videoHref, undefined);
  assert.equal(result[0].videoEpisode, undefined);
  assert.deepEqual(searchContent(index, 'EP.08').map(item => item.href), ['/academy/08#video-08']);
});
