import type { FaqBrowseState } from './faq-browse-state.ts';

function boundedQuestion(value: unknown): string | null {
  if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/.test(value)) return null;
  // A URL is not allowed to split the final UTF-16 surrogate pair.
  const query = value.trim().slice(0, 160).replace(/[\uD800-\uDBFF]$/, '');
  return query || null;
}

/** One question parameter is accepted; duplicate/oversized input is not a handoff. */
export function faqSearchQuery(search: string): string | null {
  if (search.length > 4096) return null;
  const values = new URLSearchParams(search).getAll('faq_q');
  return values.length === 1 ? boundedQuestion(values[0]) : null;
}

export function faqSearchHref(value: unknown): string | null {
  const query = boundedQuestion(value);
  return query ? `/support?${new URLSearchParams({ faq_q: query })}#faq` : null;
}

/** Empty global searches can explicitly enter every FAQ without a new filter. */
export function faqBrowseAll(search: string): boolean {
  if (search.length > 4096) return false;
  const params = new URLSearchParams(search);
  return !params.has('faq_q') && params.getAll('faq_view').length === 1 && search.replace(/^\?/, '').split('&').includes('faq_view=all');
}

/** The URL question identifies the entry; later local edits belong to that entry. */
export function faqSearchHandoff(query: string | null, saved: FaqBrowseState | null, fallback: FaqBrowseState, browseAll = false): FaqBrowseState {
  if (browseAll) return saved?.handoffView === 'all' ? saved : { query: '', category: '전체', openIds: [], originId: null, hashId: null, view: 'all', handoffView: 'all' };
  if (saved && (query === null || saved.handoffQuery === query)) return saved;
  return query === null ? fallback : { ...fallback, query, openIds: [], originId: null, hashId: null, view: 'all', handoffQuery: query };
}
