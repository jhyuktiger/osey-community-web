import type { Lesson } from '../data/academy.ts';
import type { MediaLanguage } from '../i18n/media-language';
import { youtubeVideoId } from './safety.ts';

/** Publication order is separate from stable reading IDs and stored progress. */
export function getPublishedLessons(lessons: readonly Lesson[]): Lesson[] {
  return lessons.filter(lesson => Number.isSafeInteger(lesson.videoEpisode) && (lesson.videoEpisode ?? 0) > 0
    && !!lesson.youtubeUrl && !!youtubeVideoId(lesson.youtubeUrl))
    .sort((a, b) => a.videoEpisode! - b.videoEpisode!);
}

export type PublishedVideo = {
  key: string;
  lessonId: string;
  episodeLabel: string;
  videoEpisode: number;
  title: string;
  shortTitle?: string;
  durationSeconds?: number;
  youtubeUrl: string;
  aspect: 'portrait' | 'landscape';
  originalLanguage?: MediaLanguage;
  href: string;
  summary?: string;
};

/** A guide may have several public videos without creating another reading record. */
export function getPublishedVideos(lessons: readonly Lesson[]): PublishedVideo[] {
  const videos: PublishedVideo[] = [];
  const keys = new Set<string>();
  for (const lesson of getPublishedLessons(lessons)) {
    const episodeLabel = String(lesson.videoEpisode).padStart(2, '0');
    videos.push({
      key: lesson.id, lessonId: lesson.id, episodeLabel, videoEpisode: lesson.videoEpisode!,
      title: lesson.videoTitle || `${lesson.title} | EP.${episodeLabel}`, youtubeUrl: lesson.youtubeUrl!,
      ...(lesson.videoShortTitle ? { shortTitle: lesson.videoShortTitle } : {}),
      ...(lesson.videoDurationSeconds ? { durationSeconds: lesson.videoDurationSeconds } : {}),
      aspect: lesson.videoAspect || 'landscape', originalLanguage: lesson.videoOriginalLanguage,
      href: `/academy/${lesson.id}`,
    });
    keys.add(lesson.id);
    for (const supplement of lesson.supplementaryVideos || []) {
      const suffix = supplement.episodeLabel.match(/^\d{2}-([1-9]\d*)$/)?.[1];
      if (!suffix || supplement.episodeLabel !== `${episodeLabel}-${suffix}` ||
        supplement.key !== `${lesson.id}-${suffix}` || keys.has(supplement.key) ||
        supplement.videoEpisode !== lesson.videoEpisode || !youtubeVideoId(supplement.youtubeUrl)) continue;
      videos.push({ ...supplement, lessonId: lesson.id, href: `/academy/${lesson.id}#video-${supplement.episodeLabel}` });
      keys.add(supplement.key);
    }
  }
  return videos.sort((a, b) => a.videoEpisode - b.videoEpisode ||
    Number(a.episodeLabel.split('-')[1] || 0) - Number(b.episodeLabel.split('-')[1] || 0));
}

export function getPublishedVideoNeighbors(lessons: readonly Lesson[], key: string): { previous: PublishedVideo | null; next: PublishedVideo | null } {
  const videos = getPublishedVideos(lessons);
  const index = videos.findIndex(video => video.key === key);
  return index < 0 ? { previous: null, next: null } : {
    previous: videos[index - 1] ?? null,
    next: videos[index + 1] ?? null,
  };
}

export function getVideoNeighbors(lessons: readonly Lesson[], id: string): { previous: Lesson | null; next: Lesson | null } {
  const videos = getPublishedLessons(lessons);
  const index = videos.findIndex(lesson => lesson.id === id);
  return index < 0 ? { previous: null, next: null } : {
    previous: videos[index - 1] ?? null,
    next: videos[index + 1] ?? null,
  };
}
