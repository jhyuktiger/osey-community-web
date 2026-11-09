import { normalizeQuery } from '../lib/search.ts';

/** Shared recognition stays outside the source translation compiler. */
export function isBitcoinGuideQuery(query: string): boolean {
  const normalized = normalizeQuery(query.slice(0, 160));
  return /(?:비트코인|比特币|比特幣|ビットコイン)|(?:^| )(?:bitcoins?|btc)(?: |$)/u.test(normalized);
}
