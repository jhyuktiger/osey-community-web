import { bitcoinTopicBasicLinkId } from '../data/bitcoin-lesson-connections.ts';
import { exactSearchURL, searchOriginDetail } from './search-origin.ts';
import type { SiteLocale } from './locales';

const localePrefix = (locale: SiteLocale) => locale === 'ko' ? '' : `/${locale}`;
const basicPath = (locale: SiteLocale, slug: string) => `${localePrefix(locale)}/academy/bitcoin/${slug}`;
const topicPath = (locale: SiteLocale, slug: string) => `${localePrefix(locale)}/academy/bitcoin/topics/${slug}`;
const fromQuery = (from: string) => '?' + new URLSearchParams({ from });
const summaryHash = '#bitcoin-summary';
const basicHashes = new Set([summaryHash, '#bitcoin-answer', '#bitcoin-continue']);

function exactURL(value: string): URL | null {
  const url = exactSearchURL(value);
  return url && value === url.pathname + url.search + url.hash ? url : null;
}

function topicRoute(pathname: string) {
  const match = pathname.match(/^\/(?:(en|zh-CN|ja|es|id|vi)\/)?academy\/bitcoin\/topics\/([a-z0-9-]+)$/u);
  return match ? { locale: (match[1] || 'ko') as SiteLocale, slug: match[2] } : null;
}

export function bitcoinTopicBasicTargetId(pathname: string, hash: string): string | null {
  const topic = topicRoute(pathname);
  const lessonSlug = hash.match(/^#topic-basic-([a-z0-9-]+)$/u)?.[1];
  return topic && lessonSlug ? bitcoinTopicBasicLinkId(topic.slug, lessonSlug) : null;
}

/** Carry only an actual direct topic or its validated original search to the prerequisite. */
export function bitcoinTopicBasicHref(locale: SiteLocale, topicSlug: string, lessonSlug: string, currentTopicHref?: string | null): string {
  const destination = basicPath(locale, lessonSlug);
  const fallback = destination + summaryHash;
  const targetId = bitcoinTopicBasicLinkId(topicSlug, lessonSlug);
  const current = typeof currentTopicHref === 'string' ? exactURL(currentTopicHref) : null;
  if (!targetId || !current || current.pathname !== topicPath(locale, topicSlug)) return fallback;
  const search = current.search ? searchOriginDetail(current.pathname, current.search, current.hash) : null;
  if (current.search && !search) return fallback;
  const origin = current.pathname + (search ? fromQuery(search.target) : '') + '#' + targetId;
  const href = destination + fromQuery(origin) + summaryHash;
  return exactURL(href) ? href : fallback;
}

/** Validate one mapped topic with an optional, canonical same-language search source. */
export function bitcoinTopicBasicReturn(pathname: string, search: string, hash: string, expectedLocale?: SiteLocale, expectedLessonSlug?: string) {
  const href = pathname + search + hash;
  const url = exactURL(href);
  if (!url || url.pathname !== pathname || url.search !== search || url.hash !== hash || !basicHashes.has(hash)) return null;
  const from = url.searchParams.get('from');
  if (!from || search !== fromQuery(from)) return null;
  const origin = exactURL(from);
  if (!origin) return null;
  const topic = topicRoute(origin.pathname);
  const lessonSlug = pathname.match(/\/academy\/bitcoin\/([a-z0-9-]+)$/u)?.[1];
  const targetId = topic && lessonSlug && bitcoinTopicBasicLinkId(topic.slug, lessonSlug);
  if (!topic || !lessonSlug || pathname !== basicPath(topic.locale, lessonSlug)
    || !targetId || origin.hash !== '#' + targetId
    || (expectedLocale && expectedLocale !== topic.locale) || (expectedLessonSlug && expectedLessonSlug !== lessonSlug)) return null;
  const source = origin.search ? searchOriginDetail(origin.pathname, origin.search, origin.hash) : null;
  if (origin.search && (!source || origin.search !== fromQuery(source.target))) return null;
  return { href, target: from, targetId, lessonSlug, topicSlug: topic.slug, locale: topic.locale, search: source?.target ?? null };
}

export function translateBitcoinTopicBasicOrigin(current: string, locale: SiteLocale): string | null {
  const url = exactURL(current);
  if (!url) return null;
  const context = bitcoinTopicBasicReturn(url.pathname, url.search, url.hash);
  if (!context) return null;
  const search = context.search && exactURL(context.search);
  const origin = topicPath(locale, context.topicSlug)
    + (search ? fromQuery(`${localePrefix(locale)}/search${search.search}`) : '')
    + '#' + context.targetId;
  return basicPath(locale, context.lessonSlug) + fromQuery(origin) + url.hash;
}
