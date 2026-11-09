import { lessons } from '../data/academy.ts';
import { getPublishedVideos } from './academy-videos.ts';
import { externalHistoryData } from './history-state.ts';
import type { LearningPathContext, LearningPathStep, LearningTopic } from './learning-path-context.ts';
import { localePath, type SiteLocale } from '../i18n/locales.ts';

export type AcademyLessonNavigation = { mode: 'video' | 'reading'; videoKey: string | null };
export const ACADEMY_FRAGMENT_EVENT = 'odyssey:academy-fragment';
export const ACADEMY_SUMMARY_SOURCE_KEY = 'odysseyAcademySummaryV1';
export type AcademySummarySource = { url: string; lessonId: string; videoFragment: string };
export type AcademyReadingContinuation = { topic: LearningTopic | null; next: LearningPathStep | null; finishHref: string };

/** Reading signposts use the selected path; publication order belongs to video navigation. */
export function getAcademyReadingContinuation(
  id: string,
  navigation: AcademyLessonNavigation,
  context: LearningPathContext | null,
  locale: SiteLocale = 'ko',
): AcademyReadingContinuation | null {
  const index = lessons.findIndex(lesson => lesson.id === id);
  if (navigation.mode !== 'reading' || index < 0) return null;
  if (context) return { topic: context.topic, next: context.next, finishHref: context.finishHref };
  const next = lessons[index + 1];
  return {
    topic: null,
    next: next ? { kind: 'lesson', id: next.id, href: `${localePath(`/academy/${next.id}`, locale)}#lesson-summary` } : null,
    finishHref: `${localePath('/start', locale)}#participation-checklist`,
  };
}

/** A saved source belongs only to this exact summary history entry and lesson. */
export function parseAcademySummarySource(value: unknown, id: string, url: string): AcademySummarySource | null {
  if (!value || typeof value !== 'object' || Array.isArray(value) || url.length > 4096 || /[\\\u0000-\u001f\u007f]/.test(url)) return null;
  const data = value as Record<string, unknown>;
  const [route, fragment, extra] = url.split('#');
  const parts = route.split('?')[0].split(/\//);
  const path = parts.length === 3 ? parts.slice(1) : parts.length === 4 && ['en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(parts[1]) ? parts.slice(2) : [];
  if (fragment !== 'lesson-summary' || extra !== undefined || path[0] !== 'academy' || path[1] !== id || data.url !== url || data.lessonId !== id) return null;
  const video = getPublishedVideos(lessons).find(item => item.lessonId === id && data.videoFragment === `#video-${item.episodeLabel}`);
  return video ? { url, lessonId: id, videoFragment: `#video-${video.episodeLabel}` } : null;
}

export function academySummaryHistoryState(state: unknown, source: AcademySummarySource): Record<string, unknown> {
  return { ...externalHistoryData(state), [ACADEMY_SUMMARY_SOURCE_KEY]: source };
}

/** Fragments select only this guide's videos; reading keeps its own sequence. */
export function getAcademyLessonNavigation(
  id: string,
  fragment: string,
  inLearningPath: boolean,
  previousVideoKey?: string | null,
  summaryVideoFragment?: unknown,
): AcademyLessonNavigation {
  const videos = getPublishedVideos(lessons).filter(video => video.lessonId === id);
  const selected = videos.find(video => fragment === `#video-${video.episodeLabel}`);
  const summary = fragment === '#lesson-summary';
  const clicked = summary ? videos.find(video => summaryVideoFragment === `#video-${video.episodeLabel}`) : undefined;
  const remembered = summary ? videos.find(video => video.key === previousVideoKey) : undefined;
  const active = selected ?? clicked ?? remembered ?? videos[0];
  return {
    mode: !active || summary || (!selected && inLearningPath) ? 'reading' : 'video',
    videoKey: active?.key ?? null,
  };
}
