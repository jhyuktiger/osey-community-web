import guides from '../data/guides.json' with { type: 'json' };

export const GUIDE_BOOKMARKS_KEY = 'odyssey-osey-saved-guides-v1';
const guideIds = guides.map(guide => guide.id);
const publishedIds = new Set(guideIds);

export function isGuideBookmarkId(value: unknown): value is string {
  return typeof value === 'string' && publishedIds.has(value);
}

/** Saved data contains only published guide IDs, in their stable library order. */
export function normalizeGuideBookmarks(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set(value.filter(isGuideBookmarkId));
  return guideIds.filter(id => ids.has(id));
}

export function parseGuideBookmarks(raw: string | null): string[] {
  if (!raw) return [];
  try {
    return normalizeGuideBookmarks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function toggleGuideBookmark(value: readonly string[], id: string): string[] {
  const ids = normalizeGuideBookmarks(value);
  if (!isGuideBookmarkId(id)) return ids;
  return ids.includes(id) ? ids.filter(savedId => savedId !== id) : normalizeGuideBookmarks([...ids, id]);
}
