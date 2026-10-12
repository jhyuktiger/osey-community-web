import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../src/data/academy.ts';
import { READING_PROGRESS_KEY, toggleReadingProgress } from '../src/lib/reading-progress.ts';
import { ACADEMY_RESUME_KEY, parseAcademyResume, selectAcademyResume } from '../src/lib/academy-resume.ts';

test('resume accepts only the exact last published lesson ID in a separate key', () => {
  assert.notEqual(ACADEMY_RESUME_KEY, READING_PROGRESS_KEY);
  assert.equal(ACADEMY_RESUME_KEY, 'odyssey-osey-academy-resume-v1');
  for (const lesson of lessons) assert.equal(parseAcademyResume(lesson.id), lesson.id);
  for (const raw of [null, '', '00', '09', '1', '01 ', ' 01', '"01"', '["01"]', '{"id":"01"}', 'undefined', 'null', 'constructor', '01'.repeat(500)]) {
    assert.equal(parseAcademyResume(raw), null, String(raw));
  }
});

test('new or invalid history preserves the first-story start', () => {
  assert.deepEqual(selectAcademyResume(null, []), { mode: 'start', primaryId: '01', sequentialId: null });
  assert.deepEqual(selectAcademyResume('09', ['unknown']), { mode: 'start', primaryId: '01', sequentialId: null });
});

test('an unread visit resumes its story and offers a different curriculum first unread', () => {
  assert.deepEqual(selectAcademyResume('05', ['01']), { mode: 'resume', primaryId: '05', sequentialId: '02' });
  assert.deepEqual(selectAcademyResume('01', []), { mode: 'resume', primaryId: '01', sequentialId: null });
  assert.deepEqual(selectAcademyResume('08', ['01', '02', '03', '04', '05', '06', '07']), { mode: 'resume', primaryId: '08', sequentialId: null });
});

test('a read last visit or legacy read-only record chooses the first unread story', () => {
  assert.deepEqual(selectAcademyResume('05', ['01', '05']), { mode: 'next', primaryId: '02', sequentialId: null });
  assert.deepEqual(selectAcademyResume(null, ['03', '01', '01', 'unknown']), { mode: 'next', primaryId: '02', sequentialId: null });
  assert.deepEqual(selectAcademyResume('invalid', ['08']), { mode: 'next', primaryId: '01', sequentialId: null });
});

test('manually undoing a read mark restores the unread last-visit resume', () => {
  const readIds = ['01', '03'];
  assert.deepEqual(selectAcademyResume('03', toggleReadingProgress(readIds, '03')), { mode: 'resume', primaryId: '03', sequentialId: '02' });
  assert.deepEqual(readIds, ['01', '03']);
});

test('all eight manual read marks produce completion without a ninth story', () => {
  assert.deepEqual(selectAcademyResume('08', ['08', '07', '06', '05', '04', '03', '02', '01', 'unknown', '01']), { mode: 'complete', primaryId: null, sequentialId: null });
  assert.deepEqual(selectAcademyResume(null, lessons.map(lesson => lesson.id)), { mode: 'complete', primaryId: null, sequentialId: null });
});
