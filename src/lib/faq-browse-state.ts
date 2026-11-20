import { faqs, resolveFaq } from '../data/faq-catalog.ts';

export { FAQ_BROWSE_STATE_KEY } from '../i18n/faq-language-handoff.ts';
export type FaqBrowseState = { query: string; category: string; openIds: string[]; originId: string | null; hashId: string | null; view?: 'featured' | 'all'; handoffQuery?: string; handoffView?: 'all' };
const categories = new Set(['전체', ...faqs.map(faq => faq.group)]);

/** Rebuild FAQ-only data; history is browser-controlled input, never a trusted object. */
export function parseFaqBrowseState(value: unknown): FaqBrowseState | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { query, category, openIds, originId, hashId, view, handoffQuery, handoffView } = value as Record<string, unknown>;
  if (typeof query !== 'string' || typeof category !== 'string' || !Array.isArray(openIds)) return null;
  const open = [...new Set(openIds.slice(0, 200).filter((id): id is string => typeof id === 'string' && !!resolveFaq(id)))];
  return {
    query: query.slice(0, 160),
    category: categories.has(category) ? category : '전체',
    openIds: open,
    originId: typeof originId === 'string' && resolveFaq(originId) ? originId : null,
    hashId: typeof hashId === 'string' && resolveFaq(hashId) ? hashId : null,
    ...(typeof handoffQuery === 'string' && handoffQuery.trim() && !/[\u0000-\u001f\u007f]/.test(handoffQuery) ? { handoffQuery: handoffQuery.trim().slice(0, 160).replace(/[\uD800-\uDBFF]$/, '') } : {}),
    ...(view === 'featured' || view === 'all' ? { view } : {}),
    ...(handoffView === 'all' ? { handoffView } : {}),
  };
}
