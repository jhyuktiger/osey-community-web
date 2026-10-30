import { bitcoinLessons } from '../data/bitcoin-academy.ts';

export const BITCOIN_PROGRESS_KEY = 'osey-academy-bitcoin-progress-v1';
export const BITCOIN_LESSON_IDS = bitcoinLessons.map(lesson => lesson.id);
export type BitcoinLessonId = (typeof bitcoinLessons)[number]['id'];
type ProgressValue = { readIds: readonly string[]; lastVisitedId: string | null };
export type BitcoinProgressSnapshot = {
  readIds: readonly BitcoinLessonId[];
  lastVisitedId: BitcoinLessonId | null;
  storageAvailable: boolean;
};
type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function isBitcoinLessonId(value: unknown): value is BitcoinLessonId {
  return typeof value === 'string' && BITCOIN_LESSON_IDS.some(id => id === value);
}

function normalize(value: unknown): Pick<BitcoinProgressSnapshot, 'readIds' | 'lastVisitedId'> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { readIds: [], lastVisitedId: null };
  const input = value as { readIds?: unknown; lastVisitedId?: unknown };
  const validIds = new Set(Array.isArray(input.readIds) ? input.readIds.filter(isBitcoinLessonId) : []);
  return {
    readIds: BITCOIN_LESSON_IDS.filter(id => validIds.has(id)),
    lastVisitedId: isBitcoinLessonId(input.lastVisitedId) ? input.lastVisitedId : null,
  };
}

export function parseBitcoinProgress(raw: string | null) {
  try { return normalize(raw ? JSON.parse(raw) : null); }
  catch { return normalize(null); }
}

export function selectBitcoinResume(value: ProgressValue): BitcoinLessonId | null {
  const progress = normalize(value);
  if (progress.lastVisitedId && !progress.readIds.includes(progress.lastVisitedId)) return progress.lastVisitedId;
  return BITCOIN_LESSON_IDS.find(id => !progress.readIds.includes(id)) ?? null;
}

/** The store never reads or writes another course's storage key. */
export function createBitcoinProgressStore(getStorage: () => ProgressStorage) {
  const serverSnapshot: BitcoinProgressSnapshot = { readIds: [], lastVisitedId: null, storageAvailable: true };
  let snapshot = serverSnapshot;
  let failedWriteBaseline: string | null | undefined;
  const listeners = new Set<() => void>();

  function update(value: ProgressValue, storageAvailable: boolean) {
    const progress = normalize(value);
    if (snapshot.storageAvailable === storageAvailable && snapshot.lastVisitedId === progress.lastVisitedId &&
      snapshot.readIds.length === progress.readIds.length && snapshot.readIds.every((id, index) => id === progress.readIds[index])) return;
    snapshot = { ...progress, storageAvailable };
    listeners.forEach(listener => listener());
  }

  function refresh() {
    try {
      const raw = getStorage().getItem(BITCOIN_PROGRESS_KEY);
      // Remounts and queued events must not replace a failed write with its
      // unchanged persisted baseline. A genuinely changed value can still sync.
      if (!snapshot.storageAvailable && (failedWriteBaseline === undefined || raw === failedWriteBaseline)) return;
      failedWriteBaseline = undefined;
      update(parseBitcoinProgress(raw), true);
    } catch { update(snapshot, false); }
  }

  function change(id: string, kind: 'read' | 'visit') {
    if (!isBitcoinLessonId(id)) return;
    let current: ProgressValue = snapshot;
    let storage: ProgressStorage | undefined;
    let observedRaw: string | null | undefined;
    try {
      storage = getStorage();
      if (snapshot.storageAvailable) {
        observedRaw = storage.getItem(BITCOIN_PROGRESS_KEY);
        current = parseBitcoinProgress(observedRaw);
      }
    } catch { storage = undefined; }
    const next = kind === 'visit'
      ? { readIds: current.readIds, lastVisitedId: id }
      : { readIds: current.readIds.includes(id) ? current.readIds.filter(value => value !== id) : [...current.readIds, id], lastVisitedId: current.lastVisitedId };
    const progress = normalize(next);
    try {
      if (!storage) throw new Error('Bitcoin progress storage unavailable');
      storage.setItem(BITCOIN_PROGRESS_KEY, JSON.stringify(progress));
      failedWriteBaseline = undefined;
      update(progress, true);
    } catch {
      if (observedRaw !== undefined) failedWriteBaseline = observedRaw;
      update(progress, false);
    }
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => serverSnapshot,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh,
    toggleRead: (id: string) => change(id, 'read'),
    visit: (id: string) => change(id, 'visit'),
  };
}
