import { lessons } from '../data/academy.ts';
import { stripLocale } from '../i18n/locales.ts';
import { getPublishedVideos } from './academy-videos.ts';

export const ACADEMY_RECENT_VIDEO_KEY = 'odyssey-osey-academy-recent-video-v1';

export type AcademyRecentVideoSnapshot = { videoKey: string | null; storageAvailable: boolean };
export type AcademyRecentVideoBrowser = Pick<Window, 'localStorage' | 'addEventListener' | 'removeEventListener'>;

export const academyRecentVideoServerSnapshot: AcademyRecentVideoSnapshot = { videoKey: null, storageAvailable: true };
const videos = getPublishedVideos(lessons);

export function parseAcademyRecentVideo(raw: string | null): string | null {
  return videos.some(video => video.key === raw) ? raw : null;
}

/** Display navigation can fall back to a player; recent history needs explicit URL intent. */
export function getExplicitAcademyVideoKey(id: string, pathname: string, fragment: string): string | null {
  if (stripLocale(pathname) !== `/academy/${id}`) return null;
  return videos.find(video => video.lessonId === id && fragment === `#video-${video.episodeLabel}`)?.key ?? null;
}

export function createAcademyRecentVideoStore(browser: AcademyRecentVideoBrowser) {
  let snapshot = academyRecentVideoServerSnapshot;
  let failedWriteBaseline: { raw: string | null } | undefined;
  const listeners = new Set<() => void>();

  function update(videoKey: string | null, storageAvailable: boolean) {
    if (snapshot.videoKey === videoKey && snapshot.storageAvailable === storageAvailable) return;
    snapshot = { videoKey, storageAvailable };
    listeners.forEach(listener => listener());
  }

  function refreshFromStorage(cleared = false) {
    try {
      const raw = browser.localStorage.getItem(ACADEMY_RECENT_VIDEO_KEY);
      // Ignore stale queued notifications when the newer visit could not be
      // written. A real replacement or a storage clear supersedes tab memory.
      if (!cleared && !snapshot.storageAvailable && failedWriteBaseline?.raw === raw) return;
      failedWriteBaseline = undefined;
      update(parseAcademyRecentVideo(raw), true);
    } catch {
      update(snapshot.videoKey, false);
    }
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== ACADEMY_RECENT_VIDEO_KEY && event.key !== null) return;
    try {
      if (event.storageArea !== browser.localStorage) return;
      refreshFromStorage(event.key === null);
    } catch {
      update(snapshot.videoKey, false);
    }
  }

  function subscribe(listener: () => void) {
    const first = listeners.size === 0;
    listeners.add(listener);
    if (first) {
      browser.addEventListener('storage', onStorage);
      // Navigation may leave this store without a mounted subscriber while
      // another tab changes or clears the persisted video.
      refreshFromStorage();
    }
    return () => {
      listeners.delete(listener);
      if (!listeners.size) browser.removeEventListener('storage', onStorage);
    };
  }

  function recordCurrentVideo(id: string, pathname: string, fragment: string) {
    const videoKey = getExplicitAcademyVideoKey(id, pathname, fragment);
    if (!videoKey) return;
    let observedRaw: string | null | undefined;
    try {
      const storage = browser.localStorage;
      observedRaw = storage.getItem(ACADEMY_RECENT_VIDEO_KEY);
      if (observedRaw !== videoKey) storage.setItem(ACADEMY_RECENT_VIDEO_KEY, videoKey);
      failedWriteBaseline = undefined;
      update(videoKey, true);
    } catch {
      try { failedWriteBaseline = { raw: browser.localStorage.getItem(ACADEMY_RECENT_VIDEO_KEY) }; }
      catch { failedWriteBaseline = observedRaw === undefined ? undefined : { raw: observedRaw }; }
      update(videoKey, false);
    }
  }

  return { getSnapshot: () => snapshot, subscribe, recordCurrentVideo };
}
