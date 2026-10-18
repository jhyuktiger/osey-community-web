import faqs from '../data/faqs.json' with { type: 'json' };

export const FAQ_BROWSE_STATE_KEY = 'odysseyFaqBrowseV1';
export type FaqBrowseState = { query: string; category: string; openIds: string[]; originId: string | null; hashId: string | null };
const categories = new Set(['전체', ...faqs.map(faq => faq.group)]);
const ids = new Set(faqs.map((_, index) => `faq-${index + 1}`));

/** Rebuild FAQ-only data; history is browser-controlled input, never a trusted object. */
export function parseFaqBrowseState(value: unknown): FaqBrowseState | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { query, category, openIds, originId, hashId } = value as Record<string, unknown>;
  if (typeof query !== 'string' || typeof category !== 'string' || !Array.isArray(openIds)) return null;
  const open = [...new Set(openIds.filter((id): id is string => typeof id === 'string' && ids.has(id)))];
  return {
    query: query.slice(0, 160),
    category: categories.has(category) ? category : '전체',
    openIds: open,
    originId: typeof originId === 'string' && ids.has(originId) ? originId : null,
    hashId: typeof hashId === 'string' && ids.has(hashId) ? hashId : null,
  };
}
