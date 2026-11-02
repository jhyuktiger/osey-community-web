import { isReadingLessonId, normalizeReadingProgress, READING_LESSON_IDS, type ReadingLessonId } from './reading-progress.ts';
import { academyResultHref } from './academy-return.ts';
import { getLearningPathContext, getLearningTopicForContent, getTopicLearningPath, type LearningPathContext, type LearningTopic } from './learning-path-context.ts';

export const ACADEMY_RESUME_KEY = 'odyssey-osey-academy-resume-v1';
export const ACADEMY_RESUME_CONTEXT_KEY = 'odyssey-osey-academy-resume-context-v1';
export type AcademyResumeContext = { id: ReadingLessonId; topic: LearningTopic; guideId?: string };
export type AcademyResumeSelection = {
  mode: 'start' | 'resume' | 'next' | 'complete' | 'path-complete';
  primaryId: ReadingLessonId | null;
  sequentialId: ReadingLessonId | null;
  topic?: LearningTopic;
  href?: string;
};

export type HomeAcademyContinuation = {
  selection: AcademyResumeSelection;
  href: string;
  path: LearningPathContext | null;
} & ({ kind: 'lesson'; id: ReadingLessonId } | { kind: 'guide'; id: string } | { kind: 'checklist' | 'library'; id: null });

export function parseAcademyResume(raw: string | null): ReadingLessonId | null {
  return isReadingLessonId(raw) ? raw : null;
}

function matchingContext(value: unknown, lastId: unknown): AcademyResumeContext | null {
  if (!isReadingLessonId(lastId) || !value || typeof value !== 'object' || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  if ((keys.length !== 2 && keys.length !== 3) || !keys.includes('id') || !keys.includes('topic') || keys.some(key => !['id', 'topic', 'guideId'].includes(key))) return null;
  const { id, topic, guideId } = value as Record<string, unknown>;
  if (id !== lastId || typeof topic !== 'string') return null;
  const known = getLearningTopicForContent(topic, 'lesson', lastId);
  if (!known) return null;
  if (keys.includes('guideId')) {
    if (typeof guideId !== 'string' || getLearningTopicForContent(known, 'guide', guideId) !== known) return null;
    return { id: lastId, topic: known, guideId };
  }
  return { id: lastId, topic: known };
}

export function parseAcademyResumeContext(raw: string | null, lastId: unknown): AcademyResumeContext | null {
  if (!raw || raw.length > 128) return null;
  // Only allowlisted reference fields are supported; duplicate JSON keys must not silently
  // override an earlier ID or topic when JSON.parse resolves them.
  if (raw.match(/"id"\s*:/g)?.length !== 1 || raw.match(/"topic"\s*:/g)?.length !== 1) return null;
  if ((raw.match(/"guideId"\s*:/g)?.length ?? 0) > 1) return null;
  try { return matchingContext(JSON.parse(raw), lastId); }
  catch { return null; }
}

export function academyVisitContext(id: string, current: string): AcademyResumeContext | null {
  if (!isReadingLessonId(id)) return null;
  const context = getLearningPathContext(current, 'lesson', id);
  return context ? { id, topic: context.topic } : null;
}

export function academyGuideVisitContext(id: string, current: string): AcademyResumeContext | null {
  const context = getLearningPathContext(current, 'guide', id);
  if (!context) return null;
  const anchor = getTopicLearningPath(context.topic).find(step => step.kind === 'lesson');
  return anchor && isReadingLessonId(anchor.id) ? { id: anchor.id, topic: context.topic, guideId: id } : null;
}

export function selectNextUnreadLesson(currentId: string, readIds: readonly string[]): ReadingLessonId | null {
  if (!isReadingLessonId(currentId)) return null;
  const current = READING_LESSON_IDS.indexOf(currentId);
  const read = normalizeReadingProgress(readIds);
  const remaining = [...READING_LESSON_IDS.slice(current + 1), ...READING_LESSON_IDS.slice(0, current)];
  return remaining.find(id => !read.includes(id)) ?? null;
}

export function selectAcademyResume(lastVisitedId: unknown, readIds: readonly string[], savedContext?: unknown): AcademyResumeSelection {
  const read = normalizeReadingProgress(readIds);
  const context = matchingContext(savedContext, lastVisitedId);
  if (context) {
    if (context.guideId) return {
      mode: 'resume', primaryId: null, sequentialId: null, topic: context.topic,
      href: `/guides/${context.guideId}?learning=${context.topic}`,
    };
    const href = academyResultHref(context.id, null, 'reading', context.topic);
    const pathContext = getLearningPathContext(href, 'lesson', context.id);
    if (pathContext) {
      const selected = { sequentialId: null, topic: context.topic };
      if (!read.includes(context.id)) return { ...selected, mode: 'resume', primaryId: context.id, href };
      const path = getTopicLearningPath(context.topic);
      const remaining = [...path.slice(pathContext.index + 1), ...path.slice(0, pathContext.index)];
      const next = remaining.find(step => step.kind === 'guide' || !read.includes(step.id as ReadingLessonId));
      if (!next) return { ...selected, mode: 'path-complete', primaryId: null, href: pathContext.finishHref };
      if (next.kind === 'lesson' && isReadingLessonId(next.id)) {
        return { ...selected, mode: 'next', primaryId: next.id, href: academyResultHref(next.id, null, 'reading', context.topic) };
      }
      if (pathContext.next?.kind === 'guide') return { ...selected, mode: 'next', primaryId: null, href: pathContext.next.href };
    }
  }
  const firstUnread = READING_LESSON_IDS.find(id => !read.includes(id));
  if (!firstUnread) return { mode: 'complete', primaryId: null, sequentialId: null };
  if (isReadingLessonId(lastVisitedId) && !read.includes(lastVisitedId)) {
    return { mode: 'resume', primaryId: lastVisitedId, sequentialId: firstUnread === lastVisitedId ? null : firstUnread };
  }
  if (read.length) return { mode: 'next', primaryId: firstUnread, sequentialId: null };
  return { mode: 'start', primaryId: '01', sequentialId: null };
}

/** Both home reading actions use Academy's validated selection and route intent. */
export function selectHomeAcademyContinuation(lastVisitedId: unknown, readIds: readonly string[], savedContext?: unknown): HomeAcademyContinuation {
  const selection = selectAcademyResume(lastVisitedId, readIds, savedContext);
  if (selection.mode === 'complete') return { selection, kind: 'library', id: null, href: '/academy', path: null };
  if (selection.mode === 'path-complete') {
    return { selection, kind: 'checklist', id: null, href: selection.href!, path: null };
  }
  if (selection.primaryId) {
    const id = selection.primaryId;
    const href = selection.href ?? academyResultHref(id, null, 'reading', selection.mode === 'start' ? 'overview' : null);
    return { selection, kind: 'lesson', id, href, path: getLearningPathContext(href, 'lesson', id) };
  }
  // A topic guide comes only from the allowlisted selector; identify its actual
  // destination instead of guessing from the last lesson or reading IDs.
  for (const step of getTopicLearningPath(selection.topic!)) {
    const path = step.kind === 'guide' && selection.href ? getLearningPathContext(selection.href, 'guide', step.id) : null;
    if (path) return { selection, kind: 'guide', id: step.id, href: selection.href!, path };
  }
  return { selection, kind: 'library', id: null, href: '/academy', path: null };
}
