import type { Lesson } from '../data/academy.ts';
import { youtubeVideoId } from './safety.ts';

/** Publication order is separate from stable reading IDs and stored progress. */
export function getPublishedLessons(lessons: readonly Lesson[]): Lesson[] {
  return lessons.filter(lesson => Number.isSafeInteger(lesson.videoEpisode) && (lesson.videoEpisode ?? 0) > 0
    && !!lesson.youtubeUrl && !!youtubeVideoId(lesson.youtubeUrl))
    .sort((a, b) => a.videoEpisode! - b.videoEpisode!);
}

export function getVideoNeighbors(lessons: readonly Lesson[], id: string): { previous: Lesson | null; next: Lesson | null } {
  const videos = getPublishedLessons(lessons);
  const index = videos.findIndex(lesson => lesson.id === id);
  return index < 0 ? { previous: null, next: null } : {
    previous: videos[index - 1] ?? null,
    next: videos[index + 1] ?? null,
  };
}
