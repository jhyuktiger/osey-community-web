import { questionSearchTopic, searchTopicIds, withLegacySearchKeywords } from '../i18n/search-intents.ts';
import type { Guide } from '../data/content.ts';
import { findQueryToken, matchesQuery, normalizeQuery, searchableSections } from './search.ts';
import { withStockfiGuideAliases } from '../data/stockfi.ts';

export type GuideFilters = {
  q: string;
  stage: string;
  topic: string;
  sort: 'recommended' | 'updated' | 'title';
  recent: boolean;
  saved: boolean;
};
export type RecoverableFilter = 'stage' | 'topic' | 'recent' | 'saved';
export const clearedFilter = { stage: 'all', topic: 'all', recent: false, saved: false } as const;

function queryRank(guide: Guide, query: string, tokens: string[], intendedIds: readonly string[]): number {
  if (intendedIds.includes(`guide-${guide.id}`)) return 0;
  const title = normalizeQuery(guide.title);
  if (title === query) return 1;
  if (tokens.every(token => findQueryToken(title, token) !== -1)) return 2;
  if ([guide.topic, ...(guide.aliases || []), ...guide.tags].some(label => normalizeQuery(label) === query)) return 3;
  if (tokens.some(token => findQueryToken(title, token) !== -1)) return 4;
  return 5;
}

export function filterGuides(catalog: readonly Guide[], state: GuideFilters, today: number | null, savedIds: readonly string[] = []): Guide[] {
  const saved = new Set(savedIds);
  const topic = questionSearchTopic(state.q);
  const intendedIds: readonly string[] = topic ? searchTopicIds[topic] : [];
  const filtered = catalog.filter(guide => {
    if (state.saved && !saved.has(guide.id)) return false;
    if (state.stage !== 'all' && guide.stage !== state.stage) return false;
    if (state.topic !== 'all' && guide.topic !== state.topic) return false;
    if (state.recent) {
      const elapsed = today === null ? NaN : today - Date.parse(`${guide.updatedAt}T00:00:00+09:00`);
      if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed > 30 * 24 * 60 * 60 * 1000) return false;
    }
    const sections = guide.searchScope === 'summary' ? '' : searchableSections(guide.sections);
    return intendedIds.includes(`guide-${guide.id}`) || matchesQuery(withLegacySearchKeywords(withStockfiGuideAliases([guide.title, ...(guide.aliases || []), guide.desc, guide.lead, ...guide.tags, sections].join(' '), guide.id), `guide-${guide.id}`), state.q);
  });
  const query = normalizeQuery(state.q.slice(0, 160));
  if (state.sort === 'recommended' && query) {
    const tokens = query.split(' ');
    const ranks = new Map(filtered.map(guide => [guide.id, queryRank(guide, query, tokens, intendedIds)]));
    // Equal relevance retains the catalog's authored learning order.
    filtered.sort((a, b) => ranks.get(a.id)! - ranks.get(b.id)!);
  }
  if (state.sort === 'updated') filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (state.sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title, 'ko'));
  return filtered;
}

// Adapted from Lucian UX/UI #092 (MIT, © 2026 Seokwoooo): https://lucianlabs.dev/uxui-prompt/#092
export function getFilterRecoveries(catalog: readonly Guide[], state: GuideFilters, today: number | null, savedIds: readonly string[] = []): { filter: RecoverableFilter; count: number }[] {
  if (filterGuides(catalog, state, today, savedIds).length > 0) return [];
  return (Object.keys(clearedFilter) as RecoverableFilter[])
    .filter(filter => state[filter] !== clearedFilter[filter])
    .map(filter => ({ filter, count: filterGuides(catalog, { ...state, [filter]: clearedFilter[filter] }, today, savedIds).length }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 2);
}
