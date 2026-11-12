import { bitcoinTopicConnections } from '../data/bitcoin-topic-connections.ts';
import { bitcoinTopicReturn } from './bitcoin-topic-origin.ts';
import { bitcoinTopicBasicTargetId } from './bitcoin-topic-basic-origin.ts';
import { exactSearchURL, searchOriginDetail } from './search-origin.ts';

export type BitcoinRecentTopic = { slug: string; href: string };

/** Store one published article, retaining only the existing bounded return contracts. */
export function bitcoinRecentTopic(value: unknown): BitcoinRecentTopic | null {
  if (typeof value !== 'string') return null;
  const url = exactSearchURL(value);
  if (!url || value !== url.pathname + url.search + url.hash) return null;
  const slug = url.pathname.match(/^\/(?:(?:en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/topics\/([a-z0-9-]+)$/u)?.[1];
  if (!slug || !Object.hasOwn(bitcoinTopicConnections, slug)) return null;
  const hash = bitcoinTopicBasicTargetId(url.pathname, url.hash) ? url.hash : '#topic-summary';
  const basic = bitcoinTopicReturn(url.pathname, url.search, '#topic-summary');
  const search = searchOriginDetail(url.pathname, url.search, hash);
  const href = basic?.href ?? (search ? url.pathname + '?' + new URLSearchParams({ from: search.target }) + hash : url.pathname + hash);
  return { slug, href };
}

export function parseBitcoinRecentTopic(value: unknown): BitcoinRecentTopic | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const input = value as Partial<BitcoinRecentTopic>;
  const topic = bitcoinRecentTopic(input.href);
  return topic?.slug === input.slug ? topic : null;
}
