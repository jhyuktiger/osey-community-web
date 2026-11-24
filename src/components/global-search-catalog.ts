import { bitcoinStudyGuides, bitcoinAllSources } from '@/data/bitcoin-study';
import { faqs, guides } from '@/data/content';
import { lessons } from '@/data/academy';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { createSearchIndex, searchContent, relatedSearches } from '@/lib/global-search';

// Keep every full-content dependency behind the same on-demand boundary,
// including the inquiry helpers used by the empty-results actions.
export { SearchPreview } from './search-preview';
export { SearchEmptyActions } from './search-empty-actions';
export { SearchRelatedTopics } from './search-related-topics';
export { isStandaloneSearchResult } from '@/lib/global-search';

const index = createSearchIndex({ guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides });
export const search = (query: string, limit: number | null = null) => searchContent(index, query, limit);
export const related = (query: string) => relatedSearches(index, query);
