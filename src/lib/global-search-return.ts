import { externalHistoryData } from './history-state.ts';
export const SEARCH_RETURN_KEY = 'odysseySearchReturnV1';
export type SearchReturn = { url: string; query: string; selectedId: string; scroll: number };
/** Browser history is untrusted; accept only the exact origin and a current result. */
export function parseSearchReturn(value: unknown, url: string, ids: readonly string[]): SearchReturn | null {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
 const data = value as Record<string, unknown>;
 if (data.url !== url || typeof data.query !== 'string' || data.query.length > 160 || typeof data.selectedId !== 'string' || !ids.includes(data.selectedId) || typeof data.scroll !== 'number' || !Number.isFinite(data.scroll) || data.scroll < 0 || data.scroll > 100000) return null;
 return { url, query: data.query, selectedId: data.selectedId, scroll: data.scroll };
}
export function searchReturnState(state: unknown, snapshot: SearchReturn | null): Record<string, unknown> {
 const merged = externalHistoryData(state);
 if (snapshot) merged[SEARCH_RETURN_KEY] = snapshot; else delete merged[SEARCH_RETURN_KEY];
 return merged;
}
