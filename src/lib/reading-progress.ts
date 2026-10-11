export const READING_PROGRESS_KEY = 'odyssey-osey-reading-progress-v1';
export const READING_LESSON_IDS = ['01', '02', '03', '04', '05', '06', '07', '08'] as const;
export type ReadingLessonId = (typeof READING_LESSON_IDS)[number];

export function isReadingLessonId(value: unknown): value is ReadingLessonId {
  return typeof value === 'string' && READING_LESSON_IDS.some(id => id === value);
}

/** Unknown or duplicate entries never contribute to the Academy reading count. */
export function normalizeReadingProgress(value: unknown): ReadingLessonId[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(value.filter(isReadingLessonId));
  return READING_LESSON_IDS.filter(id => ids.has(id));
}

export function parseReadingProgress(raw: string | null): ReadingLessonId[] {
  if (!raw) return [];
  try {
    return normalizeReadingProgress(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function toggleReadingProgress(value: readonly string[], id: string): ReadingLessonId[] {
  const ids = normalizeReadingProgress(value);
  if (!isReadingLessonId(id)) return ids;
  return ids.includes(id) ? ids.filter(value => value !== id) : normalizeReadingProgress([...ids, id]);
}
