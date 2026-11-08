import type { Lesson, LessonReadingUpdate } from '../data/academy.ts';
import { beginnerLearningSummaries } from '../data/beginner-learning-summary.ts';
import { nodeLearningSummary } from '../data/node-learning-summary.ts';
import { glossary } from '../data/glossary.ts';
import type { PublishedVideo } from './academy-videos.ts';

/** Shared matching copy for an update and its exact reading destination. */
export function readingUpdateSearchText(update: LessonReadingUpdate): string {
  return [update.title, update.text, ...(update.aliases || [])].join(' ');
}

/** Search authored teaching copy and aliases, keeping reading IDs unchanged. */
export function academyLessonSearchText(lesson: Lesson, videos: readonly PublishedVideo[]): string {
  const summary = lesson.id === '05' ? nodeLearningSummary : beginnerLearningSummaries[lesson.id];
  // Keep an explicit copy allowlist: unrelated data and quiz distractors must
  // never become teaching text merely because the data model gains a field.
  const introduction = summary ? [
    summary.title, summary.answer,
    ...('roles' in summary ? summary.roles || [] : []),
    summary.example, summary.scope,
    ...('detailNotes' in summary ? summary.detailNotes || [] : []),
    ...(lesson.id === '05' ? [glossary.dao.definition, glossary.rights.definition] : []),
    ...(summary.aliases || []),
  ] : [];
  return [
    lesson.title, lesson.subtitle, lesson.videoTitle || '',
    ...videos.filter(video => video.lessonId === lesson.id).flatMap(video => [video.title, video.summary || '']),
    ...lesson.points, lesson.summary, ...introduction,
    ...(lesson.readingUpdates || []).map(readingUpdateSearchText),
  ].filter((text): text is string => typeof text === 'string' && text.length > 0).join(' ');
}
