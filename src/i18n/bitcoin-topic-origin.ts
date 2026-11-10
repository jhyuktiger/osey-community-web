import { bitcoinLessonConnections } from '../data/bitcoin-lesson-connections.ts';
import { bitcoinTopicConnections } from '../data/bitcoin-topic-connections.ts';
import { exactSearchURL, searchOriginDetail } from './search-origin.ts';
import type { SiteLocale } from './locales';

export type BitcoinTopicReturn = { target: string; href: string; lessonSlug: string; topicSlug: string };

const prefix = (locale: SiteLocale) => locale === 'ko' ? '' : `/${locale}`;
const basicPath = (locale: SiteLocale, slug: string) => `${prefix(locale)}/academy/bitcoin/${slug}`;
const topicPath = (locale: SiteLocale, slug: string) => `${prefix(locale)}/academy/bitcoin/topics/${slug}`;
const linked = (lessonSlug: string, topicSlug: string) => Object.hasOwn(bitcoinLessonConnections, `btc-${lessonSlug}`)
  && bitcoinLessonConnections[`btc-${lessonSlug}`].includes(topicSlug);
const fromQuery = (from: string) => '?' + new URLSearchParams({ from });
const topicQuery = (from: string, via: readonly string[] = []) => '?' + new URLSearchParams(via.length ? { from, via: via.join(',') } : { from });
const publishedTopic = (slug: string) => Object.hasOwn(bitcoinTopicConnections, slug);
const related = (source: string, destination: string) => publishedTopic(source) && bitcoinTopicConnections[source].includes(destination);

function publication(pathname: string, topic: boolean): { locale: SiteLocale; slug: string } | null {
  const match = pathname.match(topic
    ? /^\/(?:(en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/topics\/([a-z0-9-]+)$/u
    : /^\/(?:(en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/([a-z0-9-]+)$/u);
  return match ? { locale: (match[1] || 'ko') as SiteLocale, slug: match[2] } : null;
}

/** Query names stay literal; a compact trail is the only allowed additional key. */
function literalOrigin(search: string): { from: string; via: string | null } | null {
  const match = search.match(/^\?from=([^&]*)(?:&via=([^&]*))?$/u);
  if (!match) return null;
  try {
    return { from: decodeURIComponent(match[1].replace(/\+/gu, ' ')), via: match[2] === undefined ? null : decodeURIComponent(match[2].replace(/\+/gu, ' ')) };
  } catch { return null; }
}

function exactURL(value: string): URL | null {
  const url = exactSearchURL(value);
  return url && value === url.pathname + url.search + url.hash ? url : null;
}

/** One published basic source, optionally retaining one original validated search source. */
function basicOrigin(value: string, locale: SiteLocale): { target: string; lessonSlug: string } | null {
  const url = exactURL(value);
  const basic = url && publication(url.pathname, false);
  if (!url || !basic || basic.locale !== locale || !Object.hasOwn(bitcoinLessonConnections, `btc-${basic.slug}`) || url.hash !== '#bitcoin-continue') return null;
  const search = url.search ? searchOriginDetail(url.pathname, url.search, url.hash) : null;
  if (url.search && !search) return null;
  return { target: url.pathname + (search ? fromQuery(search.target) : '') + '#bitcoin-continue', lessonSlug: basic.slug };
}

/** Generate a concrete return even before hydration; browser context only adds valid search state. */
export function bitcoinTopicHref(locale: SiteLocale, lessonSlug: string, topicSlug: string, currentBasicHref?: string | null): string {
  if (!/^[a-z0-9-]+$/u.test(topicSlug)) return `${prefix(locale)}/academy/bitcoin#bitcoin-topic-list`;
  const destination = topicPath(locale, topicSlug);
  if (!linked(lessonSlug, topicSlug)) return destination + '#topic-summary';
  const path = basicPath(locale, lessonSlug);
  const current = typeof currentBasicHref === 'string' ? exactURL(currentBasicHref) : null;
  const search = current?.pathname === path ? searchOriginDetail(current.pathname, current.search, current.hash) : null;
  const from = path + (search ? fromQuery(search.target) : '') + '#bitcoin-continue';
  return destination + fromQuery(from) + '#topic-summary';
}

/** Validate every directed edge, with no repeated topics or recursively nested topic URLs. */
function topicOrigin(pathname: string, search: string, hash: string, expectedLocale?: SiteLocale, expectedTopicSlug?: string): { origin: BitcoinTopicReturn; trail: readonly string[] } | null {
  const url = exactURL(pathname + search + hash);
  const topic = url && publication(url.pathname, true);
  if (!url || url.pathname !== pathname || url.search !== search || url.hash !== hash || !topic || !publishedTopic(topic.slug) || hash !== '#topic-summary'
    || expectedLocale && expectedLocale !== topic.locale || expectedTopicSlug && expectedTopicSlug !== topic.slug) return null;
  const query = literalOrigin(search);
  const basic = query && basicOrigin(query.from, topic.locale);
  if (!query || !basic) return null;
  const via = query.via === null ? [] : query.via.split(',');
  const trail = [...via, topic.slug];
  if (trail.length > Object.keys(bitcoinTopicConnections).length || new Set(trail).size !== trail.length
    || trail.some(slug => !publishedTopic(slug)) || !linked(basic.lessonSlug, trail[0])
    || trail.some((slug, index) => index > 0 && !related(trail[index - 1], slug))) return null;
  const href = pathname + topicQuery(basic.target, via) + hash;
  // Directly mapped topics use the established one-hop shape; trails have one exact encoding.
  if (query.via !== null && (!query.via || linked(basic.lessonSlug, topic.slug) || href !== pathname + search + hash)) return null;
  return { origin: { target: basic.target, href, lessonSlug: basic.lessonSlug, topicSlug: topic.slug }, trail };
}

/** Only a mapped source or a validated path of published related topics can replace the normal return. */
export function bitcoinTopicReturn(pathname: string, search: string, hash: string, expectedLocale?: SiteLocale, expectedTopicSlug?: string): BitcoinTopicReturn | null {
  return topicOrigin(pathname, search, hash, expectedLocale, expectedTopicSlug)?.origin ?? null;
}

/** Related cards preserve the original basic return only across an actual published edge. */
export function bitcoinRelatedTopicHref(locale: SiteLocale, currentTopicSlug: string, topicSlug: string, currentTopicHref?: string | null): string {
  if (!publishedTopic(topicSlug)) return `${prefix(locale)}/academy/bitcoin#bitcoin-topic-list`;
  const destination = topicPath(locale, topicSlug);
  const current = typeof currentTopicHref === 'string' ? exactURL(currentTopicHref) : null;
  const context = current && topicOrigin(current.pathname, current.search, current.hash, locale, currentTopicSlug);
  if (!context || !related(currentTopicSlug, topicSlug)) return destination;
  const { origin, trail } = context;
  const repeated = trail.indexOf(topicSlug);
  const via = linked(origin.lessonSlug, topicSlug) ? [] : repeated < 0 ? trail : trail.slice(0, repeated);
  const href = destination + topicQuery(origin.target, via) + '#topic-summary';
  // A long encoded search plus trail must still satisfy the shared URL size bound.
  const generated = exactURL(href);
  return generated && bitcoinTopicReturn(generated.pathname, generated.search, generated.hash, locale, topicSlug) ? href : destination;
}

/** Complete translated topic URL, or null when languageHref should use its normal fallback. */
export function translateBitcoinTopicOrigin(current: string, targetLocale: SiteLocale): string | null {
  const url = exactURL(current);
  const context = url && topicOrigin(url.pathname, url.search, url.hash);
  if (!context) return null;
  const { origin, trail } = context;
  const basic = exactURL(origin.target)!;
  const search = basic.search ? searchOriginDetail(basic.pathname, basic.search, basic.hash) : null;
  const source = search ? exactURL(search.target) : null;
  const translatedBasic = basicPath(targetLocale, origin.lessonSlug)
    + (source ? fromQuery(`${prefix(targetLocale)}/search${source.search}`) : '') + '#bitcoin-continue';
  return topicPath(targetLocale, origin.topicSlug) + topicQuery(translatedBasic, trail.slice(0, -1)) + url!.hash;
}
