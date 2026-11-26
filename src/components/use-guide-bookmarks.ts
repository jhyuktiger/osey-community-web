'use client';

import { useSyncExternalStore } from 'react';
import { GUIDE_BOOKMARKS_KEY, isGuideBookmarkId, parseGuideBookmarks, toggleGuideBookmark } from '@/lib/guide-bookmarks';

type BookmarkSnapshot = { savedIds: readonly string[]; storageAvailable: boolean };
const serverSnapshot: BookmarkSnapshot = { savedIds: [], storageAvailable: true };
let snapshot = serverSnapshot;
let initialized = false;
let failedWriteBaseline: string | null | undefined;
const listeners = new Set<() => void>();

function updateSnapshot(savedIds: readonly string[], storageAvailable: boolean) {
  if (snapshot.storageAvailable === storageAvailable &&
    snapshot.savedIds.length === savedIds.length &&
    snapshot.savedIds.every((id, index) => id === savedIds[index])) return;
  snapshot = { savedIds, storageAvailable };
  listeners.forEach(listener => listener());
}

function refreshFromStorage() {
  try {
    const raw = window.localStorage.getItem(GUIDE_BOOKMARKS_KEY);
    // An older queued event must not discard an unpersisted save. A genuinely
    // changed record (including a clear) still reconciles from the other tab.
    if (!snapshot.storageAvailable && failedWriteBaseline !== undefined && raw === failedWriteBaseline) return;
    failedWriteBaseline = undefined;
    updateSnapshot(parseGuideBookmarks(raw), true);
  } catch {
    updateSnapshot(snapshot.savedIds, false);
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== GUIDE_BOOKMARKS_KEY && event.key !== null) return;
  try {
    if (event.storageArea !== window.localStorage) return;
    // Queued events can predate a newer write in this tab; read current storage.
    refreshFromStorage();
  } catch {
    updateSnapshot(snapshot.savedIds, false);
  }
}

function subscribe(listener: () => void) {
  const firstSubscriber = listeners.size === 0;
  listeners.add(listener);
  if (firstSubscriber) window.addEventListener('storage', onStorage);
  // Reconcile changes missed while another route had no subscribers. The
  // baseline check preserves failed-write memory when storage is unchanged.
  if (!initialized || firstSubscriber || snapshot.storageAvailable) refreshFromStorage();
  initialized = true;
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

function toggleSaved(id: string) {
  if (!isGuideBookmarkId(id)) return;
  let savedIds = snapshot.savedIds;
  let storage: Storage | undefined;
  let observedRaw: string | null | undefined;
  try {
    storage = window.localStorage;
    if (snapshot.storageAvailable) {
      observedRaw = storage.getItem(GUIDE_BOOKMARKS_KEY);
      savedIds = parseGuideBookmarks(observedRaw);
    }
  } catch {
    storage = undefined;
  }
  const next = toggleGuideBookmark(savedIds, id);
  try {
    if (!storage) throw new Error('Guide bookmark storage unavailable');
    storage.setItem(GUIDE_BOOKMARKS_KEY, JSON.stringify(next));
    failedWriteBaseline = undefined;
    updateSnapshot(next, true);
  } catch {
    if (observedRaw !== undefined) failedWriteBaseline = observedRaw;
    updateSnapshot(next, false);
  }
}

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return serverSnapshot; }

export function useGuideBookmarks() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { ...state, toggleSaved };
}
