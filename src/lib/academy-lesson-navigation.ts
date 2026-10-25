import { lessons } from '../data/academy.ts';
import { getPublishedVideos } from './academy-videos.ts';

export type AcademyLessonNavigation = { mode: 'video' | 'reading'; videoKey: string | null };
export const ACADEMY_FRAGMENT_EVENT = 'odyssey:academy-fragment';

/** Fragments select only this guide's videos; reading keeps its own sequence. */
export function getAcademyLessonNavigation(
  id: string,
  fragment: string,
  inLearningPath: boolean,
  previousVideoKey?: string | null,
): AcademyLessonNavigation {
  const videos = getPublishedVideos(lessons).filter(video => video.lessonId === id);
  const selected = videos.find(video => fragment === `#video-${video.episodeLabel}`);
  const summary = fragment === '#lesson-summary';
  const remembered = summary ? videos.find(video => video.key === previousVideoKey) : undefined;
  const active = selected ?? remembered ?? videos[0];
  return {
    mode: !active || summary || (!selected && inLearningPath) ? 'reading' : 'video',
    videoKey: active?.key ?? null,
  };
}
