'use client';

import { useSyncExternalStore } from 'react';
import { ACADEMY_RESUME_KEY, ACADEMY_RESUME_CONTEXT_KEY, academyVisitContext, academyGuideVisitContext, parseAcademyResume, parseAcademyResumeContext, type AcademyResumeContext } from '@/lib/academy-resume';
import { isReadingLessonId, type ReadingLessonId } from '@/lib/reading-progress';

type ResumeSnapshot = { lastVisitedId: ReadingLessonId | null; context: AcademyResumeContext | null; storageAvailable: boolean };
type StoredResume = { id: string | null; context: string | null };
const serverSnapshot: ResumeSnapshot = { lastVisitedId: null, context: null, storageAvailable: true };
let snapshot = serverSnapshot;
let initialized = false;
let failedWriteBaseline: StoredResume | undefined;
const listeners = new Set<() => void>();

function updateSnapshot(lastVisitedId: ReadingLessonId | null, context: AcademyResumeContext | null, storageAvailable: boolean) {
  if (snapshot.lastVisitedId === lastVisitedId && snapshot.context?.id === context?.id &&
    snapshot.context?.topic === context?.topic && snapshot.context?.guideId === context?.guideId && snapshot.storageAvailable === storageAvailable) return;
  snapshot = { lastVisitedId, context, storageAvailable };
  listeners.forEach(listener => listener());
}

function readStored(storage: Storage): StoredResume {
  return { id: storage.getItem(ACADEMY_RESUME_KEY), context: storage.getItem(ACADEMY_RESUME_CONTEXT_KEY) };
}

function refreshFromStorage() {
  try {
    const raw = readStored(window.localStorage);
    // Preserve a newer in-memory visit when an older queued event is delivered.
    if (!snapshot.storageAvailable && failedWriteBaseline &&
      raw.id === failedWriteBaseline.id && raw.context === failedWriteBaseline.context) return;
    failedWriteBaseline = undefined;
    const id = parseAcademyResume(raw.id);
    updateSnapshot(id, parseAcademyResumeContext(raw.context, id), true);
  } catch {
    updateSnapshot(snapshot.lastVisitedId, snapshot.context, false);
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== ACADEMY_RESUME_KEY && event.key !== ACADEMY_RESUME_CONTEXT_KEY && event.key !== null) return;
  try {
    if (event.storageArea !== window.localStorage) return;
    // A delayed event can describe an older visit than the current stored ID.
    refreshFromStorage();
  } catch {
    updateSnapshot(snapshot.lastVisitedId, snapshot.context, false);
  }
}

function subscribe(listener: () => void) {
  const firstSubscriber = listeners.size === 0;
  listeners.add(listener);
  if (firstSubscriber) window.addEventListener('storage', onStorage);
  // Re-read after navigation so a cross-tab clear cannot be missed while there
  // were no listeners. The paired baseline preserves an unchanged failed write.
  if (!initialized || firstSubscriber || snapshot.storageAvailable) refreshFromStorage();
  initialized = true;
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

function recordVisit(id: string, current?: string) {
  if (!isReadingLessonId(id)) return;
  const context = current ? academyVisitContext(id, current) : null;
  storeVisit(id, context);
}

function recordGuideVisit(id: string, current: string) {
  const context = academyGuideVisitContext(id, current);
  if (context) storeVisit(context.id, context);
}

function storeVisit(id: ReadingLessonId, context: AcademyResumeContext | null) {
  initialized = true;
  let observedRaw: StoredResume | undefined;
  try {
    const storage = window.localStorage;
    observedRaw = readStored(storage);
    storage.setItem(ACADEMY_RESUME_KEY, id);
    if (context) storage.setItem(ACADEMY_RESUME_CONTEXT_KEY, JSON.stringify(context));
    else storage.removeItem(ACADEMY_RESUME_CONTEXT_KEY);
    failedWriteBaseline = undefined;
    updateSnapshot(id, context, true);
  } catch {
    // Either write may have succeeded. Compare future events with what remains
    // persisted so that a partial write cannot resurrect an older path intent.
    try { failedWriteBaseline = readStored(window.localStorage); }
    catch { failedWriteBaseline = observedRaw; }
    updateSnapshot(id, context, false);
  }
}

function getSnapshot() { return snapshot; }
function getServerSnapshot() { return serverSnapshot; }

export function useAcademyResume() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { ...state, recordVisit, recordGuideVisit };
}
