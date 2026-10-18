import guides from '../data/guides.json' with { type: 'json' };

export const GUIDE_READING_POSITION_KEY = 'odyssey-osey-guide-position-v1';
export type ReadingPosition = { guideId: string; updatedAt: string; section: string; ratio: number };
const memory = new Map<string, ReadingPosition>();
// A denied write must not resurrect a cleared position if storage later returns.
const cleared = new Set<string>();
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
      result.set(guideId, { guideId, updatedAt, section, ratio: clamp(ratio) });
    }
    return [...result.values()];
  } catch { return []; }
}

export function locateReadingPosition(sections: readonly { id: string; top: number; height: number }[], line: number) {
  const current = sections.findLast(section => section.top <= line);
  return current ? { section: current.id, ratio: clamp((line - current.top) / Math.max(1, current.height)) } : null;
}

export function readReadingPosition(guideId: string): { position?: ReadingPosition; persistent: boolean } {
  try {
    const position = parseReadingPositions(window.localStorage.getItem(GUIDE_READING_POSITION_KEY)).find(item => item.guideId === guideId);
    return { position: cleared.has(guideId) ? undefined : memory.get(guideId) || position, persistent: true };
  } catch { return { position: memory.get(guideId), persistent: false }; }
}

export function saveReadingPosition(position: ReadingPosition): boolean {
  const normalized = parseReadingPositions(JSON.stringify([position]))[0];
  if (!normalized) return false;
  cleared.delete(position.guideId);
  memory.set(position.guideId, normalized);
  try {
    const existing = parseReadingPositions(window.localStorage.getItem(GUIDE_READING_POSITION_KEY));
    window.localStorage.setItem(GUIDE_READING_POSITION_KEY, JSON.stringify([...existing.filter(item => item.guideId !== position.guideId), normalized]));
    return true;
  } catch { return false; }
}

/** Forget this guide alone, including the current tab's storage-denied fallback. */
export function clearReadingPosition(guideId: string): boolean {
  memory.delete(guideId);
  cleared.add(guideId);
  try {
    const existing = parseReadingPositions(window.localStorage.getItem(GUIDE_READING_POSITION_KEY));
    window.localStorage.setItem(GUIDE_READING_POSITION_KEY, JSON.stringify(existing.filter(item => item.guideId !== guideId)));
    return true;
  } catch { return false; }
}
