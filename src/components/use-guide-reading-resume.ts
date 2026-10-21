'use client';

import { useSyncExternalStore } from 'react';
import { GUIDE_READING_POSITION_EVENT, GUIDE_READING_POSITION_KEY, latestReadingPosition, readReadingPositions, type ReadingPosition } from '@/lib/guide-reading-position';

const serverSnapshot: ReadingPosition | null = null;
let snapshot: ReadingPosition | null = serverSnapshot;
const listeners = new Set<() => void>();

function refresh() {
  const next = latestReadingPosition(JSON.stringify(readReadingPositions().positions)) || null;
  if (snapshot?.guideId === next?.guideId && snapshot?.updatedAt === next?.updatedAt && snapshot?.section === next?.section && snapshot?.ratio === next?.ratio) return;
  snapshot = next;
  listeners.forEach(listener => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key !== GUIDE_READING_POSITION_KEY && event.key !== null) return;
  try { if (event.storageArea !== window.localStorage) return; }
  catch { /* The validated same-tab fallback remains available. */ }
  refresh();
}

function onVisibility() { if (document.visibilityState === 'visible') refresh(); }

function subscribe(listener: () => void) {
  const first = listeners.size === 0;
  listeners.add(listener);
  if (first) {
    window.addEventListener('storage', onStorage);
    window.addEventListener(GUIDE_READING_POSITION_EVENT, refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
  }
  refresh();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(GUIDE_READING_POSITION_EVENT, refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
    }
  };
}

/** Empty on SSR; an existing current guide position is the only discovery signal. */
export function useGuideReadingResume() {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);
}
