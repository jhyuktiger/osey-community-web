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

  function mergePendingReads(persisted: ReturnType<typeof parseBitcoinProgress>) {
    // A newer persisted record wins over stale reads and visits. Only known
    // local additions can merge safely without resurrecting a removed read.
    const baseline = failedWriteBaseline === undefined ? undefined : parseBitcoinProgress(failedWriteBaseline);
    const additions = baseline ? snapshot.readIds.filter(id => !baseline.readIds.includes(id) && !persisted.readIds.includes(id)) : [];
    return { progress: { readIds: [...persisted.readIds, ...additions], lastVisitedId: persisted.lastVisitedId }, pending: additions.length > 0 };
  }

  function refresh() {
    try {
      const raw = getStorage().getItem(BITCOIN_PROGRESS_KEY);
      // Remounts and queued events must not replace a failed write with its
      // unchanged persisted baseline. A genuinely changed value can still sync.
      if (!snapshot.storageAvailable) {
        if (raw === failedWriteBaseline) return;
        const merged = mergePendingReads(parseBitcoinProgress(raw));
        // Reading cannot persist pending additions. Keep their latest baseline
        // and temporary-state note until a later explicit mutation succeeds.
        failedWriteBaseline = merged.pending ? raw : undefined;
        update(merged.progress, !merged.pending);
        return;
      }
      failedWriteBaseline = undefined;
      update(parseBitcoinProgress(raw), true);
    } catch { update(snapshot, false); }
  }

  function change(id: string, kind: 'toggle-read' | 'mark-read' | 'visit') {
    if (!isBitcoinLessonId(id)) return;
    let current: ProgressValue = snapshot;
    let storage: ProgressStorage | undefined;
    let observedRaw: string | null | undefined;
    try {
      storage = getStorage();
      observedRaw = storage.getItem(BITCOIN_PROGRESS_KEY);
      const persisted = parseBitcoinProgress(observedRaw);
      if (snapshot.storageAvailable) current = persisted;
      else if (observedRaw !== failedWriteBaseline) current = mergePendingReads(persisted).progress;
    } catch { storage = undefined; }
    const next = kind === 'visit'
      ? { readIds: current.readIds, lastVisitedId: id }
      : { readIds: current.readIds.includes(id)
        ? kind === 'toggle-read' ? current.readIds.filter(value => value !== id) : current.readIds
        : [...current.readIds, id], lastVisitedId: current.lastVisitedId };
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
    toggleRead: (id: string) => change(id, 'toggle-read'),
    markRead: (id: string) => change(id, 'mark-read'),
    visit: (id: string) => change(id, 'visit'),
  };
}
