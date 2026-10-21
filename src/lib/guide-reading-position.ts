import guides from '../data/guides.json' with { type: 'json' };

export const GUIDE_READING_POSITION_KEY = 'odyssey-osey-guide-position-v1';
export const GUIDE_READING_POSITION_EVENT = 'odyssey:guide-reading-position-change';
export type ReadingPosition = { guideId: string; updatedAt: string; section: string; ratio: number };
const memory = new Map<string, ReadingPosition>();
// A denied write must not resurrect a cleared position if storage later returns.
const cleared = new Set<string>();
let pendingWrite = false;
let failedWriteBaseline: string | null | undefined;
let observedRaw: string | null | undefined;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Rebuild only public, current records; never retain arbitrary stored properties. */
export function parseReadingPositions(raw: string | null): ReadingPosition[] {
  try {
    const values: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(values)) return [];
    const result = new Map<string, ReadingPosition>();
    for (const value of values) {
      if (!value || typeof value !== 'object') continue;
      const { guideId, updatedAt, section, ratio } = value;
      const guide = guides.find(item => item.id === guideId);
      if (!guide || guide.updatedAt !== updatedAt || typeof ratio !== 'number' || !Number.isFinite(ratio)) continue;
      const ids = guide.sections.map((_, index) => `section-${index + 1}`);
      if (!ids.includes(section)) continue;
      // The persisted order records recency; a duplicate's final valid entry wins.
      result.delete(guideId);
      result.set(guideId, { guideId, updatedAt, section, ratio: clamp(ratio) });
    }
    return [...result.values()];
  } catch { return []; }
}

/** Use the existing save order, without interpreting a section offset as completion. */
export function latestReadingPosition(raw: string | null): ReadingPosition | undefined {
  return parseReadingPositions(raw).at(-1);
}

export function locateReadingPosition(sections: readonly { id: string; top: number; height: number }[], line: number) {
  const current = sections.findLast(section => section.top <= line);
  return current ? { section: current.id, ratio: clamp((line - current.top) / Math.max(1, current.height)) } : null;
}

/** Reconcile successful writes with current storage so another tab can remove a cue. */
export function readReadingPositions(): { positions: ReadingPosition[]; persistent: boolean } {
  try {
    const raw = window.localStorage.getItem(GUIDE_READING_POSITION_KEY);
    // Do not let an older queued event discard a denied save. An actually changed
    // record, including an external clear, replaces that fallback.
    if (pendingWrite && failedWriteBaseline !== undefined && raw !== failedWriteBaseline) {
      pendingWrite = false;
      cleared.clear();
    }
    const current = new Map(parseReadingPositions(raw).map(position => [position.guideId, position]));
    if (pendingWrite) {
      for (const [id, position] of memory) { current.delete(id); current.set(id, position); }
      for (const id of cleared) current.delete(id);
    }
    memory.clear();
    for (const [id, position] of current) memory.set(id, position);
    observedRaw = raw;
    return { positions: [...memory.values()], persistent: true };
  } catch {
    observedRaw = undefined;
    return { positions: [...memory.values()], persistent: false };
  }
}

export function readReadingPosition(guideId: string): { position?: ReadingPosition; persistent: boolean } {
  const { positions, persistent } = readReadingPositions();
  return { position: positions.find(item => item.guideId === guideId), persistent };
}

function persistReadingPositions(): boolean {
  try {
    window.localStorage.setItem(GUIDE_READING_POSITION_KEY, JSON.stringify([...memory.values()]));
    pendingWrite = false;
    failedWriteBaseline = undefined;
    cleared.clear();
    return true;
  } catch {
    pendingWrite = true;
    failedWriteBaseline = observedRaw;
    return false;
  } finally {
    // localStorage's native event only reaches other tabs.
    if (typeof window !== 'undefined') window.dispatchEvent?.(new Event(GUIDE_READING_POSITION_EVENT));
  }
}

export function saveReadingPosition(position: ReadingPosition): boolean {
  const normalized = parseReadingPositions(JSON.stringify([position]))[0];
  if (!normalized) return false;
  readReadingPositions();
  cleared.delete(position.guideId);
  memory.delete(position.guideId);
  memory.set(position.guideId, normalized);
  return persistReadingPositions();
}

/** Forget this guide alone, including the current tab's storage-denied fallback. */
export function clearReadingPosition(guideId: string): boolean {
  readReadingPositions();
  memory.delete(guideId);
  cleared.add(guideId);
  return persistReadingPositions();
}
