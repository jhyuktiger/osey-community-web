'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { ACADEMY_FRAGMENT_EVENT } from '../lib/academy-lesson-navigation';
import { academyRecentVideoServerSnapshot, createAcademyRecentVideoStore } from '../lib/academy-recent-video';

// i18n modules stay shared when localized source is generated. One store keeps
// tab-only history available even when a locale change mounts another UI clone.
let store: ReturnType<typeof createAcademyRecentVideoStore> | undefined;
function browserStore() { return store ??= createAcademyRecentVideoStore(window); }
function subscribe(listener: () => void) { return browserStore().subscribe(listener); }
function getSnapshot() { return browserStore().getSnapshot(); }
function getServerSnapshot() { return academyRecentVideoServerSnapshot; }

export function useAcademyRecentVideo() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useRecordAcademyRecentVideo(id: string, pathname: string) {
  useEffect(() => {
    const update = () => browserStore().recordCurrentVideo(id, window.location.pathname, window.location.hash);
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    // Next accepts same-page search links without a native hashchange. The
    // reading entry coordinator emits this only after that URL has settled.
    window.addEventListener(ACADEMY_FRAGMENT_EVENT, update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
      window.removeEventListener(ACADEMY_FRAGMENT_EVENT, update);
    };
  }, [id, pathname]);
}
