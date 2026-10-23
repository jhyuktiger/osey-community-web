import { isReadingLessonId, normalizeReadingProgress, READING_LESSON_IDS, type ReadingLessonId } from './reading-progress.ts';

export const ACADEMY_RESUME_KEY = 'odyssey-osey-academy-resume-v1';
export type AcademyResumeSelection = {
  mode: 'start' | 'resume' | 'next' | 'complete';
  primaryId: ReadingLessonId | null;
  sequentialId: ReadingLessonId | null;
};

export function parseAcademyResume(raw: string | null): ReadingLessonId | null {
  return isReadingLessonId(raw) ? raw : null;
}

export function selectNextUnreadLesson(currentId: string, readIds: readonly string[]): ReadingLessonId | null {
  if (!isReadingLessonId(currentId)) return null;
  const current = READING_LESSON_IDS.indexOf(currentId);
  const read = normalizeReadingProgress(readIds);
  const remaining = [...READING_LESSON_IDS.slice(current + 1), ...READING_LESSON_IDS.slice(0, current)];
  return remaining.find(id => !read.includes(id)) ?? null;
}

export function selectAcademyResume(lastVisitedId: unknown, readIds: readonly string[]): AcademyResumeSelection {
  const read = normalizeReadingProgress(readIds);
  const firstUnread = READING_LESSON_IDS.find(id => !read.includes(id));
  if (!firstUnread) return { mode: 'complete', primaryId: null, sequentialId: null };
  if (isReadingLessonId(lastVisitedId) && !read.includes(lastVisitedId)) {
    return { mode: 'resume', primaryId: lastVisitedId, sequentialId: firstUnread === lastVisitedId ? null : firstUnread };
  }
  if (read.length) return { mode: 'next', primaryId: firstUnread, sequentialId: null };
  return { mode: 'start', primaryId: '01', sequentialId: null };
}
