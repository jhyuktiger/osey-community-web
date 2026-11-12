import { bitcoinLessons } from '../data/bitcoin-academy.ts';
import { bitcoinRecentTopic, parseBitcoinRecentTopic, type BitcoinRecentTopic } from '../i18n/bitcoin-recent-topic.ts';

export const BITCOIN_PROGRESS_KEY = 'osey-academy-bitcoin-progress-v1';
export const BITCOIN_LESSON_IDS = bitcoinLessons.map(lesson => lesson.id);
export type BitcoinLessonId = (typeof bitcoinLessons)[number]['id'];
type ProgressValue = { readIds: readonly string[]; lastVisitedId: string | null; recentTopic?: BitcoinRecentTopic };
export type BitcoinProgressSnapshot = {
  readIds: readonly BitcoinLessonId[];
  lastVisitedId: BitcoinLessonId | null;
  recentTopic?: BitcoinRecentTopic;
  storageAvailable: boolean;
};
type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function isBitcoinLessonId(value: unknown): value is BitcoinLessonId {
  return typeof value === 'string' && BITCOIN_LESSON_IDS.some(id => id === value);
}

function normalize(value: unknown): Pick<BitcoinProgressSnapshot, 'readIds' | 'lastVisitedId' | 'recentTopic'> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { readIds: [], lastVisitedId: null };
  const input = value as { readIds?: unknown; lastVisitedId?: unknown; recentTopic?: unknown };
  const validIds = new Set(Array.isArray(input.readIds) ? input.readIds.filter(isBitcoinLessonId) : []);
  const recentTopic = parseBitcoinRecentTopic(input.recentTopic);
  return {
    readIds: BITCOIN_LESSON_IDS.filter(id => validIds.has(id)),
    lastVisitedId: isBitcoinLessonId(input.lastVisitedId) ? input.lastVisitedId : null,
    ...(recentTopic ? { recentTopic } : {}),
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
    if (snapshot.storageAvailable === storageAvailable && snapshot.lastVisitedId === progress.lastVisitedId && snapshot.recentTopic?.href === progress.recentTopic?.href &&
      snapshot.readIds.length === progress.readIds.length && snapshot.readIds.every((id, index) => id === progress.readIds[index])) return;
    snapshot = { ...progress, storageAvailable };
    listeners.forEach(listener => listener());
  }

  function mergePendingProgress(persisted: ReturnType<typeof parseBitcoinProgress>) {
    // A newer persisted record wins over stale reads and visits. Only known
    // local additions and a topic unchanged by the other tab can carry over.
    const baseline = failedWriteBaseline === undefined ? undefined : parseBitcoinProgress(failedWriteBaseline);
    const additions = baseline ? snapshot.readIds.filter(id => !baseline.readIds.includes(id) && !persisted.readIds.includes(id)) : [];
    const pendingTopic = baseline && snapshot.recentTopic?.href !== baseline.recentTopic?.href &&
      persisted.recentTopic?.href === baseline.recentTopic?.href ? snapshot.recentTopic : undefined;
    return {
      progress: { ...persisted, readIds: [...persisted.readIds, ...additions], ...(pendingTopic ? { recentTopic: pendingTopic } : {}) },
      pending: additions.length > 0 || Boolean(pendingTopic),
    };
  }

  function refresh() {
    try {
      const raw = getStorage().getItem(BITCOIN_PROGRESS_KEY);
      // Remounts and queued events must not replace a failed write with its
      // unchanged persisted baseline. A genuinely changed value can still sync.
      if (!snapshot.storageAvailable) {
        if (raw === failedWriteBaseline) return;
        const merged = mergePendingProgress(parseBitcoinProgress(raw));
        // Refresh cannot save pending changes. Keep their latest baseline
        // and temporary-state note until a later explicit mutation succeeds.
        failedWriteBaseline = merged.pending ? raw : undefined;
        update(merged.progress, !merged.pending);
        return;
      }
      failedWriteBaseline = undefined;
      update(parseBitcoinProgress(raw), true);
    } catch { update(snapshot, false); }
  }

  function change(value: string, kind: 'toggle-read' | 'mark-read' | 'visit' | 'visit-topic') {
    const recentTopic = kind === 'visit-topic' ? bitcoinRecentTopic(value) : null;
    if (kind === 'visit-topic' ? !recentTopic : !isBitcoinLessonId(value)) return;
    let current: ProgressValue = snapshot;
    let storage: ProgressStorage | undefined;
    let observedRaw: string | null | undefined;
    try {
      storage = getStorage();
      observedRaw = storage.getItem(BITCOIN_PROGRESS_KEY);
      const persisted = parseBitcoinProgress(observedRaw);
      if (snapshot.storageAvailable) current = persisted;
      else if (observedRaw !== failedWriteBaseline) current = mergePendingProgress(persisted).progress;
    } catch { storage = undefined; }
    if (recentTopic && snapshot.storageAvailable && observedRaw !== undefined && current.recentTopic?.href === recentTopic.href) {
      update(current, true);
      return;
    }
    const next = recentTopic
      ? { ...current, recentTopic }
      : kind === 'visit' ? { ...current, lastVisitedId: value }
      : { ...current, readIds: current.readIds.includes(value)
        ? kind === 'toggle-read' ? current.readIds.filter(id => id !== value) : current.readIds
        : [...current.readIds, value] };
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
    visitTopic: (href: string) => change(href, 'visit-topic'),
  };
}
