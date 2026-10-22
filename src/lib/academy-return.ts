import { lessons } from '../data/academy.ts';
import { getPublishedVideos } from './academy-videos.ts';
import { getLearningTopicForContent } from '../i18n/topic-learning.ts';

const lessonIds = new Set(lessons.map(lesson => lesson.id));
const publishedVideoLessons = new Map(getPublishedVideos(lessons).map(video => [video.key, video.lessonId]));
const categories = new Set(lessons.map(lesson => lesson.category));
export const ACADEMY_LIST_POSITION_KEY = 'odyssey-osey-academy-list-position-v1';

function isAcademyRoute(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 4096 &&
    /^\/academy(?:\?[^#\\\u0000-\u001f\u007f]*)?$/.test(value);
}

/** Keep the exact Academy pathname; never decode or normalize another route. */
export function getAcademyReturnTarget(value: string | null): string {
  if (!isAcademyRoute(value)) return '/academy';
  const input = new URLSearchParams(value.split('?').slice(1).join('?'));
  const params = new URLSearchParams();
  const q = (input.get('q') || '').slice(0, 160);
  if (q) params.set('q', q);
  const category = input.get('category');
  if (category && categories.has(category)) params.set('category', category);
  const query = params.toString();
  return `/academy${query ? `?${query}` : ''}`;
}

export function academyListReturnTarget(state: { q: string; category: string }): string {
  return getAcademyReturnTarget(`/academy?${new URLSearchParams(state)}`);
}

export type AcademyLessonIntent = 'page' | 'reading';

export function academyResultHref(id: string, returnTo: string | null, intent: AcademyLessonIntent = 'page', learning?: string | null, videoKey?: string): string {
  if (!lessonIds.has(id)) return '/academy';
  const params = new URLSearchParams();
  if (returnTo !== null) params.set('from', getAcademyReturnTarget(returnTo));
  const topic = getLearningTopicForContent(learning, 'lesson', id);
  if (topic) params.set('learning', topic);
  const query = params.toString();
  const video = videoKey ? getPublishedVideos(lessons).find(item => item.key === videoKey && item.lessonId === id) : undefined;
  const fragment = intent === 'reading' ? '#lesson-summary' : video ? `#video-${video.episodeLabel}` : '';
  return `/academy/${id}${query ? `?${query}` : ''}${fragment}`;
}

export type AcademyListPosition = { id: string; videoKey?: string; target: string; scrollY: number; offset: number };

export function parseAcademyListPosition(raw: string | null): AcademyListPosition | null {
  if (!raw || raw.length > 4096) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return null;
    const { id, videoKey, target, scrollY, offset } = value as Record<string, unknown>;
    if (typeof id !== 'string' || !lessonIds.has(id) || !isAcademyRoute(target) ||
      (videoKey !== undefined && (typeof videoKey !== 'string' || publishedVideoLessons.get(videoKey) !== id)) ||
      typeof scrollY !== 'number' || !Number.isFinite(scrollY) || scrollY < 0 || scrollY > 100000 ||
      typeof offset !== 'number' || !Number.isFinite(offset) || Math.abs(offset) > 10000) return null;
    return { id, ...(typeof videoKey === 'string' ? { videoKey } : {}), target: getAcademyReturnTarget(target), scrollY, offset };
  } catch { return null; }
}

let memoryPosition: AcademyListPosition | null = null;
let memoryOnly = false;
let requestedPosition: AcademyListPosition | null = null;
// Continuation permission exists only after a real in-tab lesson-link navigation.
const continuedLessonIds = new Set<string>();

/** A new list entry must not inherit an older guide or video origin. */
export function clearAcademyListPosition() {
  memoryPosition = null;
  requestedPosition = null;
  continuedLessonIds.clear();
  try {
    window.sessionStorage.removeItem(ACADEMY_LIST_POSITION_KEY);
    memoryOnly = false;
  } catch { memoryOnly = true; }
}

export function rememberAcademyListPosition(value: AcademyListPosition) {
  requestedPosition = null;
  continuedLessonIds.clear();
  const position = parseAcademyListPosition(JSON.stringify({
    id: value.id, ...(value.videoKey !== undefined ? { videoKey: value.videoKey } : {}), target: value.target,
    scrollY: Math.max(0, Math.min(100000, value.scrollY)),
    offset: Math.max(-10000, Math.min(10000, value.offset)),
  }));
  if (!position) return;
  memoryPosition = position;
  try {
    window.sessionStorage.setItem(ACADEMY_LIST_POSITION_KEY, JSON.stringify(position));
    memoryOnly = false;
  } catch { memoryOnly = true; }
}

function savedAcademyListPosition() {
  let position = memoryPosition;
  if (!memoryOnly) {
    try { position = parseAcademyListPosition(window.sessionStorage.getItem(ACADEMY_LIST_POSITION_KEY)); }
    catch { /* Keep the in-memory position when browser storage is unavailable. */ }
  }
  return position;
}

function isOriginOrContinuation(position: AcademyListPosition) {
  const currentId = window.location.pathname.match(/^\/academy\/(\d{2})$/)?.[1];
  return currentId === position.id || (currentId !== undefined && continuedLessonIds.has(currentId));
}

/** Carry the original list position only along genuine lesson links in this tab. */
export function continueAcademyListRestore(id: string, from: string | null) {
  if (!lessonIds.has(id) || !isAcademyRoute(from)) return;
  const position = savedAcademyListPosition();
  if (position?.target === getAcademyReturnTarget(from) && isOriginOrContinuation(position)) continuedLessonIds.add(id);
}

/** Only an explicit return from the origin or its same-tab continuation restores. */
export function requestAcademyListRestore(from: string | null) {
  requestedPosition = null;
  if (!isAcademyRoute(from)) return false;
  const position = savedAcademyListPosition();
  if (position?.target === getAcademyReturnTarget(from) && isOriginOrContinuation(position)) requestedPosition = position;
  return requestedPosition !== null;
}

export function takeAcademyListRestore(target: string): AcademyListPosition | null {
  const position = requestedPosition;
  requestedPosition = null;
  return position?.target === getAcademyReturnTarget(target) ? position : null;
}
