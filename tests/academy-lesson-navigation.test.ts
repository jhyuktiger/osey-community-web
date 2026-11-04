import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { getAcademyLessonNavigation } from '../src/lib/academy-lesson-navigation.ts';
import { getPublishedVideoNeighbors } from '../src/lib/academy-videos.ts';
import { academyResultHref } from '../src/lib/academy-return.ts';
import { getLearningPathContext } from '../src/lib/learning-path-context.ts';

test('the active video fragment keeps the footer in publication order through the same-guide supplement', () => {
  const journey = [
    ['01', '#video-01', '01', '/academy/05#video-02'],
    ['05', '#video-02', '05', '/academy/03#video-03'],
    ['03', '#video-03', '03', '/academy/04#video-04'],
    ['04', '#video-04', '04', '/academy/06#video-05'],
    ['06', '#video-05', '06', '/academy/06#video-05-1'],
    ['06', '#video-05-1', '06-1', '/academy/02#video-06'],
    ['02', '#video-06', '02', '/academy/07#video-07'],
    ['07', '#video-07', '07', '/academy/08#video-08'],
  ];
  for (const [id, fragment, key, nextHref] of journey) {
    const state = getAcademyLessonNavigation(id, fragment, false);
    assert.deepEqual(state, { mode: 'video', videoKey: key });
    const { next } = getPublishedVideoNeighbors(lessons, state.videoKey!);
    assert.ok(next);
    assert.equal(academyResultHref(next.lessonId, null, 'page', null, next.key), nextHref);
  }
  const terminal = getAcademyLessonNavigation('08', '#video-08', false);
  assert.deepEqual(terminal, { mode: 'video', videoKey: '08' });
  assert.equal(getPublishedVideoNeighbors(lessons, terminal.videoKey!).next, null);
});

test('a real video fragment overrides a valid overview or specialist reading path', () => {
  for (const [id, fragment, topic] of [['05', '#video-02', 'overview'], ['06', '#video-05-1', 'rewards']]) {
    const context = getLearningPathContext(`/academy/${id}?learning=${topic}`, 'lesson', id);
    assert.ok(context);
    assert.equal(getAcademyLessonNavigation(id, fragment, Boolean(context)).mode, 'video');
    assert.equal(getAcademyLessonNavigation(id, '', Boolean(context)).mode, 'reading');
    assert.equal(getAcademyLessonNavigation(id, '#lesson-summary', Boolean(context)).mode, 'reading');
  }
});

test('summary returns to its same-guide player while empty and unrelated fragments reset to the primary', () => {
  assert.deepEqual(getAcademyLessonNavigation('06', '#lesson-summary', false, '06-1'), { mode: 'reading', videoKey: '06-1' });
  assert.deepEqual(getAcademyLessonNavigation('06', '#lesson-summary', false), { mode: 'reading', videoKey: '06' });
  for (const fragment of ['', '#unknown', '#video-06', '#video-05-1-extra', '#video-%30%35-1']) {
    assert.deepEqual(getAcademyLessonNavigation('06', fragment, false, '06-1'), { mode: 'video', videoKey: '06' });
  }
  assert.deepEqual(getAcademyLessonNavigation('03', '#lesson-summary', false, '06-1'), { mode: 'reading', videoKey: '03' });
  assert.deepEqual(getAcademyLessonNavigation('03', '#video-05-1', false), { mode: 'video', videoKey: '03' });
});

test('history can select both same-page video fragments without retaining the later supplement', () => {
  const supplement = getAcademyLessonNavigation('06', '#video-05-1', false);
  const primary = getAcademyLessonNavigation('06', '#video-05', false, supplement.videoKey);
  assert.deepEqual(primary, { mode: 'video', videoKey: '06' });
  assert.deepEqual(getAcademyLessonNavigation('06', '#video-05-1', false, primary.videoKey), supplement);
});

test('a summary jump remembers the clicked player even when manual scrolling leaves the other video in the URL', () => {
  for (const inLearningPath of [false, true]) {
    const primary = getAcademyLessonNavigation('06', '#video-05', inLearningPath);
    const supplementSummary = getAcademyLessonNavigation('06', '#lesson-summary', inLearningPath, primary.videoKey, '#video-05-1');
    assert.deepEqual(supplementSummary, { mode: 'reading', videoKey: '06-1' });
    assert.deepEqual(getAcademyLessonNavigation('06', '#lesson-summary', inLearningPath, supplementSummary.videoKey), supplementSummary);

    const supplement = getAcademyLessonNavigation('06', '#video-05-1', inLearningPath);
    const primarySummary = getAcademyLessonNavigation('06', '#lesson-summary', inLearningPath, supplement.videoKey, '#video-05');
    assert.deepEqual(primarySummary, { mode: 'reading', videoKey: '06' });
    assert.deepEqual(getAcademyLessonNavigation('06', '#video-05-1', inLearningPath, primarySummary.videoKey), supplement);
  }
});

test('summary source intent accepts only an exact published player from the current lesson', () => {
  for (const source of ['#video-06', '#video-05-1-extra', '#video-%30%35-1', '06-1', '', null, {}, { videoKey: '06-1' }]) {
    assert.deepEqual(getAcademyLessonNavigation('06', '#lesson-summary', false, '06', source), { mode: 'reading', videoKey: '06' });
  }
  assert.deepEqual(getAcademyLessonNavigation('03', '#lesson-summary', false, '03', '#video-05-1'), { mode: 'reading', videoKey: '03' });
  assert.deepEqual(getAcademyLessonNavigation('06', '#video-05', false, '06-1', '#video-05-1'), { mode: 'video', videoKey: '06' });
  assert.deepEqual(getAcademyLessonNavigation('unknown', '#lesson-summary', false, null, '#video-05-1'), { mode: 'reading', videoKey: null });
});

test('unrelated fragments keep guide08 on its own video and unknown guides remain reading-only', () => {
  assert.deepEqual(getAcademyLessonNavigation('08', '#video-07', false, '07'), { mode: 'video', videoKey: '08' });
  assert.deepEqual(getAcademyLessonNavigation('unknown', '#video-08', false, '08'), { mode: 'reading', videoKey: null });
});
