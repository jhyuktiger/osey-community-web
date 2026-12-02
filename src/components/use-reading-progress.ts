'use client';

import { useSyncExternalStore } from 'react';
import {
  isReadingLessonId,
  normalizeReadingProgress,
  parseReadingProgress,
  READING_PROGRESS_KEY,
  toggleReadingProgress,
  type ReadingLessonId,
} from '@/lib/reading-progress';

type ReadingSnapshot = {
  readIds: readonly ReadingLessonId[];
  storageAvailable: boolean;
};

const serverSnapshot: ReadingSnapshot = { readIds: [], storageAvailable: true };
let snapshot = serverSnapshot;
let initialized = false;
let failedWriteBaseline: string | null | undefined;
const listeners = new Set<() => void>();

function updateSnapshot(readIds: readonly ReadingLessonId[], storageAvailable: boolean) {
  if (snapshot.storageAvailable === storageAvailable &&
    snapshot.readIds.length === readIds.length &&
    snapshot.readIds.every((id, index) => id === readIds[index])) return;
  snapshot = { readIds, storageAvailable };
  listeners.forEach(listener => listener());
}

function refreshFromStorage() {
  try {
    const raw = window.localStorage.getItem(READING_PROGRESS_KEY);
    // A queued event for unchanged storage must not erase an unpersisted check.
    if (!snapshot.storageAvailable && failedWriteBaseline !== undefined && raw === failedWriteBaseline) return;
    failedWriteBaseline = undefined;
    updateSnapshot(parseReadingProgress(raw), true);
  } catch {
    updateSnapshot(snapshot.readIds, false);
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== READING_PROGRESS_KEY && event.key !== null) return;
  try {
    if (event.storageArea !== window.localStorage) return;
    // A queued event may predate a newer write made in this tab.
    refreshFromStorage();
  } catch {
    updateSnapshot(snapshot.readIds, false);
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

function changeRead(id: string, mark: boolean) {
  if (!isReadingLessonId(id)) return;
  let readIds = snapshot.readIds;
  let storage: Storage | undefined;
  let observedRaw: string | null | undefined;
  try {
    storage = window.localStorage;
    // Merge with the latest persisted progress if a second tab changed it.
    // If persistence failed, the in-memory state remains the source of truth.
    if (snapshot.storageAvailable) {
      observedRaw = storage.getItem(READING_PROGRESS_KEY);
      readIds = parseReadingProgress(observedRaw);
    }
  } catch {
    storage = undefined;
  }
  const next = mark ? normalizeReadingProgress([...readIds, id]) : toggleReadingProgress(readIds, id);
  try {
    if (!storage) throw new Error('Reading progress storage unavailable');
    storage.setItem(READING_PROGRESS_KEY, JSON.stringify(next));
    failedWriteBaseline = undefined;
    updateSnapshot(next, true);
  } catch {
    if (observedRaw !== undefined) failedWriteBaseline = observedRaw;
    updateSnapshot(next, false);
  }
}

function toggleRead(id: string) { changeRead(id, false); }
function markRead(id: string) { changeRead(id, true); }

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return serverSnapshot; }

export function useReadingProgress() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { ...state, toggleRead, markRead };
}
