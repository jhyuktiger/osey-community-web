import { questionSearchTopic, searchTopicIds } from '../i18n/search-intents.ts';
import { matchesQuery } from './search.ts';

/** Reorder eligible answers only, preserving document order within both tiers. */
export function prioritizeFaqSearchResults<T extends { id: string; q: string; aliases: readonly string[]; legacyIds?: readonly string[] }>(results: readonly T[], query: string): T[] {
  if (!query.trim()) return [...results];
  const topic = questionSearchTopic(query);
  const intended: readonly string[] = topic ? searchTopicIds[topic] : [];
  const direct: T[] = [];
  const incidental: T[] = [];
  for (const faq of results) {
    const isDirect = matchesQuery(faq.q, query) || faq.aliases.some(alias => matchesQuery(alias, query)) ||
      intended.includes(faq.id) || faq.legacyIds?.some(id => intended.includes(id));
    (isDirect ? direct : incidental).push(faq);
  }
  return [...direct, ...incidental];
}
