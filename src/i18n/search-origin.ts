import { bitcoinTopicBasicLinkId } from '../data/bitcoin-lesson-connections.ts';

/** Shared, browser-free validation. Publication identities only; no translated content payload.
 * The search-return publication parity test must pass when these identities change.
 */
export type SearchDetailReturn = { target: string; href: string; resultIds: readonly string[] };
const guideIds = new Set([
  "botchain-carypact", "project-overview", "oneai-overview", "wallet-check", "signup-guide", "node-basics",
  "node-purchase", "staking-terms", "staking-howto", "rewards-and-withdrawals", "update-check",
  "market-connection", "issuance-supply", "computing-power", "return-pool", "vip-rewards", "reward-weights",
  "node-conditions", "reading-sources", "stockfi-overview",
]);
export function isPublishedGuideId(value: unknown): value is string {
  return typeof value === 'string' && guideIds.has(value);
}
const faqIds = new Set([
  "qa-project-structure", "qa-faq-01-02", "qa-faq-01-03", "qa-faq-01-04", "qa-operating-principles",
  "qa-faq-01-07", "qa-faq-01-08", "qa-faq-01-09", "qa-faq-02-01", "qa-faq-02-02", "qa-faq-02-03", "qa-faq-02-04",
  "qa-faq-02-05", "qa-faq-02-06", "qa-faq-02-07", "qa-faq-02-08", "qa-faq-02-09", "qa-faq-02-10", "qa-faq-02-11",
  "qa-faq-11-08", "qa-faq-04-01", "qa-faq-04-02", "qa-faq-04-03", "qa-faq-04-04", "qa-faq-04-05", "qa-faq-04-07",
  "qa-faq-04-08", "qa-faq-03-01", "qa-node-purchase-network-gas", "qa-faq-03-03", "qa-faq-03-04", "qa-faq-11-06",
  "qa-faq-11-07", "qa-dao-distribution", "qa-node-benefit-start", "qa-node-price-supply",
  "qa-node-benefit-comparison", "qa-faq-09-05", "qa-faq-09-07", "qa-faq-09-08", "qa-faq-09-10", "qa-faq-09-11",
  "qa-faq-09-12", "qa-ods-supply-schedule", "qa-faq-05-02", "qa-faq-05-03", "qa-faq-05-04", "qa-circuit-breaker",
  "qa-circuit-breaker-daily", "qa-faq-05-07", "qa-ods-price-mechanism-risk", "qa-ods-time-weights",
  "qa-faq-06-01", "qa-faq-06-02", "qa-faq-06-08", "qa-faq-11-02", "qa-staking-reward-funding",
  "qa-reward-withdrawal", "qa-faq-07-01", "qa-faq-07-02", "qa-staking-principal-release", "qa-faq-07-07",
  "qa-referral-network-separation", "qa-faq-05-10", "qa-faq-07-08", "qa-faq-08-01", "qa-faq-08-02",
  "qa-faq-08-03", "qa-faq-08-04", "qa-faq-08-05", "qa-faq-08-06", "qa-faq-08-07", "qa-faq-08-08", "qa-faq-10-01",
  "qa-faq-10-02", "qa-faq-10-03", "qa-faq-10-04", "qa-faq-10-05", "qa-faq-10-06", "qa-faq-11-05", "faq-3",
  "faq-5", "faq-7", "faq-8", "faq-12", "faq-16", "faq-17", "faq-18", "faq-19", "faq-20",
]);
const bitcoinSlugs = new Set([
  "money-and-trust", "what-is-bitcoin", "blocks-miners-and-nodes", "wallets-and-keys", "transactions-and-fees",
  "lightning-payments", "risks-and-scams", "reading-and-verifying",
]);
const topicSlugs = new Set([
  "money-history", "bitcoin-origins", "cryptography-and-consensus", "utxo-and-privacy", "saving-and-risk",
  "volatility-and-bias", "charts-and-data", "myths-and-limits", "energy-and-mining", "upgrades-and-scaling",
  "policy-and-institutions", "reading-books-and-research", "economic-role", "custody-and-backups",
  "lightning-in-practice", "payments-and-refunds", "merchants-and-records", "gifts-and-communities",
]);
const lessonEpisodes: Readonly<Record<string, string>> = { '01': '01', '02': '06', '03': '03', '04': '04', '05': '02', '06': '05', '07': '07', '08': '08' };

export function exactSearchURL(value: string): URL | null {
  if (value.length > 4096 || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u001f\u007f-\u009f]/u.test(value) || /%(?![\da-f]{2})/iu.test(value)) return null;
  try {
    const url = new URL(value, 'https://osey.app');
    return url.origin === 'https://osey.app' && value.split(/[?#]/u, 1)[0] === url.pathname ? url : null;
  } catch { return null; }
}
function literalEntries(search: string): [string, string][] | null {
  if (search.length > 4096 || /[\\\u0000-\u001f\u007f-\u009f]/u.test(search) || /%(?![\da-f]{2})/iu.test(search)) return null;
  const raw = search.replace(/^\?/, '');
  if (!raw) return [];
  try {
    return raw.split('&').map(entry => {
      const split = entry.indexOf('=');
      if (split < 0) throw new Error('Missing value');
      const name = entry.slice(0, split), value = decodeURIComponent(entry.slice(split + 1).replace(/\+/gu, ' '));
      if (!/^[a-z_]+$/u.test(name) || !value.isWellFormed() || /[\u0000-\u001f\u007f-\u009f]/u.test(value)) throw new Error('Invalid parameter');
      return [name, value];
    });
  } catch { return null; }
}
function route(pathname: string): { prefix: string; path: string } {
  const prefix = pathname.match(/^\/(?:en|zh-CN|ja|es|id|vi)(?=\/|$)/u)?.[0] || '';
  return { prefix, path: pathname.slice(prefix.length) || '/' };
}
/** A separate narrow contract; Academy, library and checklist validators do not change. */
export function searchOriginTarget(value: string | null, expectedPath?: string): string | null {
  if (typeof value !== 'string') return null;
  const url = exactSearchURL(value);
  if (!url || route(url.pathname).path !== '/search' || expectedPath && url.pathname !== expectedPath || url.hash) return null;
  const entries = literalEntries(url.search);
  if (!entries || entries.some(([key]) => key !== 'q' && key !== 'shown') || new Set(entries.map(([key]) => key)).size !== entries.length) return null;
  const params = new URLSearchParams(entries);
  const query = params.get('q'), shown = params.get('shown');
  if (query !== null && query.length > 160 || shown !== null && (!/^[1-9]\d{0,4}$/u.test(shown) || Number(shown) < 24 || Number(shown) % 24 !== 0)) return null;
  const canonical = new URLSearchParams();
  if (query !== null) canonical.set('q', query);
  if (shown !== null) canonical.set('shown', shown);
  return url.pathname + (canonical.size ? '?' + canonical : '');
}
function identity(pathname: string, hash: string): { hash: string; resultIds: readonly string[] } | null {
  const { path } = route(pathname);
  const resultIds = (...ids: string[]) => ids.map(id => 'search-page-result-' + id);
  const guide = path.match(/^\/guides\/([a-z0-9-]+)$/u)?.[1];
  // Guide TOC navigation never changes its original search result identity.
  if (guide && isPublishedGuideId(guide)) return { hash: '', resultIds: resultIds('guide-' + guide) };
  const lesson = path.match(/^\/academy\/(\d{2})$/u)?.[1];
  if (lesson && Object.hasOwn(lessonEpisodes, lesson)) {
    const main = 'lesson-' + lesson;
    if (!hash) return { hash, resultIds: resultIds(main) };
    if (hash === '#lesson-summary') return { hash, resultIds: resultIds(main, main + '-reading') };
    if (hash === '#video-' + lessonEpisodes[lesson]) return { hash, resultIds: resultIds(main, main + '-video') };
    if (lesson === '06' && hash === '#video-05-1') return { hash, resultIds: resultIds('video-06-1', 'video-06-1-video') };
    if (lesson === '08' && hash === '#stockfi-update') return { hash, resultIds: resultIds('lesson-08-stockfi-update', 'lesson-08-stockfi-update-reading') };
    return null;
  }
  const bitcoin = path.match(/^\/academy\/bitcoin\/([a-z0-9-]+)$/u)?.[1];
  // Quiz rereading and continuation stay within the original reading result.
  if (bitcoin && bitcoinSlugs.has(bitcoin) && ['#bitcoin-summary', '#bitcoin-answer', '#bitcoin-continue'].includes(hash)) return { hash: '#bitcoin-summary', resultIds: resultIds('btc-' + bitcoin, 'btc-' + bitcoin + '-reading') };
  const topic = path.match(/^\/academy\/bitcoin\/topics\/([a-z0-9-]+)$/u)?.[1];
  if (topic && topicSlugs.has(topic)) {
    const lesson = hash.match(/^#topic-basic-([a-z0-9-]+)$/u)?.[1];
    if (hash === '#topic-summary' || (lesson && bitcoinTopicBasicLinkId(topic, lesson))) {
      return { hash: '#topic-summary', resultIds: resultIds('btc-topic-' + topic, 'btc-topic-' + topic + '-reading') };
    }
  }
  if (path === '/support' && hash.startsWith('#') && faqIds.has(hash.slice(1))) return { hash, resultIds: resultIds(hash.slice(1)) };
  return null;
}
/** Only published search detail routes gain an origin, before their fragment. */
export function addSearchOrigin(href: string, target: string | null): string {
  const from = searchOriginTarget(target);
  const url = exactSearchURL(href);
  if (!from || !url || href !== url.pathname + url.search + url.hash || url.search || route(url.pathname).prefix !== route(from.split('?')[0]).prefix) return href;
  const detail = identity(url.pathname, url.hash);
  if (!detail || detail.hash !== url.hash) return href;
  return url.pathname + '?' + new URLSearchParams({ from }) + detail.hash;
}
/** Validate raw query names before URLSearchParams can turn aliases into from. */
export function searchOriginDetail(pathname: string, search: string, hash: string): SearchDetailReturn | null {
  if ((search && !search.startsWith('?')) || (hash && !hash.startsWith('#'))) return null;
  const url = exactSearchURL(pathname + search + hash);
  if (!url || url.pathname !== pathname || url.search !== search || url.hash !== hash) return null;
  const detail = identity(pathname, hash), entries = literalEntries(search);
  if (!detail || !entries || entries.length !== 1 || entries[0][0] !== 'from') return null;
  const target = searchOriginTarget(entries[0][1], route(pathname).prefix + '/search');
  return target ? { target, href: pathname + '?' + new URLSearchParams({ from: target }) + detail.hash, resultIds: detail.resultIds } : null;
}
