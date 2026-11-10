import { bitcoinLessonConnections } from '../data/bitcoin-lesson-connections.ts';
import { exactSearchURL, searchOriginDetail } from './search-origin.ts';
import type { SiteLocale } from './locales';

export type BitcoinTopicReturn = { target: string; href: string; lessonSlug: string; topicSlug: string };

const prefix = (locale: SiteLocale) => locale === 'ko' ? '' : `/${locale}`;
const basicPath = (locale: SiteLocale, slug: string) => `${prefix(locale)}/academy/bitcoin/${slug}`;
const topicPath = (locale: SiteLocale, slug: string) => `${prefix(locale)}/academy/bitcoin/topics/${slug}`;
const linked = (lessonSlug: string, topicSlug: string) => Object.hasOwn(bitcoinLessonConnections, `btc-${lessonSlug}`)
  && bitcoinLessonConnections[`btc-${lessonSlug}`].includes(topicSlug);
const fromQuery = (from: string) => '?' + new URLSearchParams({ from });

function publication(pathname: string, topic: boolean): { locale: SiteLocale; slug: string } | null {
  const match = pathname.match(topic
    ? /^\/(?:(en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/topics\/([a-z0-9-]+)$/u
    : /^\/(?:(en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/([a-z0-9-]+)$/u);
  return match ? { locale: (match[1] || 'ko') as SiteLocale, slug: match[2] } : null;
}

/** Query names stay literal: parsed aliases and repeated from values are not origins. */
function literalFrom(search: string): string | null {
  const match = search.match(/^\?from=([^&]*)$/u);
  if (!match) return null;
  try { return decodeURIComponent(match[1].replace(/\+/gu, ' ')); } catch { return null; }
}

function exactURL(value: string): URL | null {
  const url = exactSearchURL(value);
  return url && value === url.pathname + url.search + url.hash ? url : null;
}

/** One mapped basic source, optionally retaining one original validated search source. */
function basicOrigin(value: string, locale: SiteLocale, topicSlug: string): { target: string; lessonSlug: string } | null {
  const url = exactURL(value);
  const basic = url && publication(url.pathname, false);
  if (!url || !basic || basic.locale !== locale || !linked(basic.slug, topicSlug) || url.hash !== '#bitcoin-continue') return null;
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

/** Only the literal current topic and a real mapped source can replace its normal list return. */
export function bitcoinTopicReturn(pathname: string, search: string, hash: string, expectedLocale?: SiteLocale, expectedTopicSlug?: string): BitcoinTopicReturn | null {
  const url = exactURL(pathname + search + hash);
  const topic = url && publication(url.pathname, true);
  if (!url || url.pathname !== pathname || url.search !== search || url.hash !== hash || !topic || hash !== '#topic-summary'
    || expectedLocale && expectedLocale !== topic.locale || expectedTopicSlug && expectedTopicSlug !== topic.slug) return null;
  const from = literalFrom(search);
  const basic = from === null ? null : basicOrigin(from, topic.locale, topic.slug);
  return basic ? { target: basic.target, href: pathname + fromQuery(basic.target) + hash, lessonSlug: basic.lessonSlug, topicSlug: topic.slug } : null;
}

/** Complete translated topic URL, or null when languageHref should use its normal fallback. */
export function translateBitcoinTopicOrigin(current: string, targetLocale: SiteLocale): string | null {
  const url = exactURL(current);
  const origin = url && bitcoinTopicReturn(url.pathname, url.search, url.hash);
  if (!origin) return null;
  const basic = exactURL(origin.target)!;
  const search = basic.search ? searchOriginDetail(basic.pathname, basic.search, basic.hash) : null;
  const source = search ? exactURL(search.target) : null;
  const translatedBasic = basicPath(targetLocale, origin.lessonSlug)
    + (source ? fromQuery(`${prefix(targetLocale)}/search${source.search}`) : '') + '#bitcoin-continue';
  return topicPath(targetLocale, origin.topicSlug) + fromQuery(translatedBasic) + url!.hash;
}
