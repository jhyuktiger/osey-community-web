'use client';

import { useSyncExternalStore } from 'react';
import { ACADEMY_RESUME_KEY, parseAcademyResume } from '@/lib/academy-resume';
import { isReadingLessonId, type ReadingLessonId } from '@/lib/reading-progress';

type ResumeSnapshot = { lastVisitedId: ReadingLessonId | null; storageAvailable: boolean };
const serverSnapshot: ResumeSnapshot = { lastVisitedId: null, storageAvailable: true };
let snapshot = serverSnapshot;
let initialized = false;
let failedWriteBaseline: string | null | undefined;
const listeners = new Set<() => void>();

function updateSnapshot(lastVisitedId: ReadingLessonId | null, storageAvailable: boolean) {
  if (snapshot.lastVisitedId === lastVisitedId && snapshot.storageAvailable === storageAvailable) return;
  snapshot = { lastVisitedId, storageAvailable };
  listeners.forEach(listener => listener());
}

function refreshFromStorage() {
  try {
    const raw = window.localStorage.getItem(ACADEMY_RESUME_KEY);
    // Preserve a newer in-memory visit when an older queued event is delivered.
    if (!snapshot.storageAvailable && failedWriteBaseline !== undefined && raw === failedWriteBaseline) return;
    failedWriteBaseline = undefined;
    updateSnapshot(parseAcademyResume(raw), true);
  } catch {
    updateSnapshot(snapshot.lastVisitedId, false);
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== ACADEMY_RESUME_KEY && event.key !== null) return;
  try {
    if (event.storageArea !== window.localStorage) return;
    // A delayed event can describe an older visit than the current stored ID.
    refreshFromStorage();
  } catch {
    updateSnapshot(snapshot.lastVisitedId, false);
  }
}

function subscribe(listener: () => void) {
  const firstSubscriber = listeners.size === 0;
  listeners.add(listener);
  if (firstSubscriber) window.addEventListener('storage', onStorage);
  // A failed visit write remains useful during navigation in this tab.
  if (!initialized || snapshot.storageAvailable) refreshFromStorage();
  initialized = true;
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

function recordVisit(id: string) {
  if (!isReadingLessonId(id)) return;
  initialized = true;
  let observedRaw: string | null | undefined;
  try {
    const storage = window.localStorage;
    observedRaw = storage.getItem(ACADEMY_RESUME_KEY);
    storage.setItem(ACADEMY_RESUME_KEY, id);
    failedWriteBaseline = undefined;
    updateSnapshot(id, true);
  } catch {
    if (observedRaw !== undefined) failedWriteBaseline = observedRaw;
    updateSnapshot(id, false);
  }
}

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return serverSnapshot; }

export function useAcademyResume() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { ...state, recordVisit };
}
