import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../src/data/academy.ts';
import {
  READING_LESSON_IDS,
  READING_PROGRESS_KEY,
  normalizeReadingProgress,
  parseReadingProgress,
  toggleReadingProgress,
} from '../src/lib/reading-progress.ts';

test('reading progress preserves the existing key and accepts exactly the published Academy lessons', () => {
  assert.equal(READING_PROGRESS_KEY, 'odyssey-osey-reading-progress-v1');
  assert.deepEqual(READING_LESSON_IDS, lessons.map(lesson => lesson.id));
  assert.deepEqual(normalizeReadingProgress(lessons.map(lesson => lesson.id)), READING_LESSON_IDS);
  assert.deepEqual(normalizeReadingProgress(['00', '09', '1', '01 ', 1, null, {}, 'constructor', '__proto__']), []);
});

test('valid entries survive mixed, duplicate and unknown stored values in lesson order', () => {
  const raw = '["08","03","03","unknown",3,null,{"id":"04"},"01","08"]';
  assert.deepEqual(parseReadingProgress(raw), ['01', '03', '08']);
  assert.deepEqual(parseReadingProgress('["01","02"]'), ['01', '02']);
});

test('missing, malformed and non-array storage cannot mark a lesson as read', () => {
  for (const raw of [null, '', '["01"', 'undefined', 'null', 'true', '7', '"01"', '{"01":true}', '{"__proto__":["01"]}']) {
    assert.deepEqual(parseReadingProgress(raw), [], String(raw));
  }
});

test('toggling a published lesson keeps other progress and can undo the read mark', () => {
  assert.deepEqual(toggleReadingProgress(['03', '01', '01', 'unknown'], '02'), ['01', '02', '03']);
  assert.deepEqual(toggleReadingProgress(['01', '02', '03'], '02'), ['01', '03']);
  assert.deepEqual(toggleReadingProgress(['01', '03'], '09'), ['01', '03']);
  assert.deepEqual(parseReadingProgress(JSON.stringify(toggleReadingProgress(['02'], '08'))), ['02', '08']);
});
