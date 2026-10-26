import type { SiteLocale } from './locales.ts';

export const learningTopicIds = ['overview', 'nodes', 'ods', 'staking', 'rewards', 'oneai'] as const;
export type LearningTopic = typeof learningTopicIds[number];
export type LearningReference = { kind: 'lesson' | 'guide'; id: string };
export type LearningPathStep = LearningReference & { href: string };
export type LearningPathContext = {
  topic: LearningTopic; index: number; total: number; returnHref: string; finishHref: string;
  previous: LearningPathStep | null; next: LearningPathStep | null;
};

// Fixed references keep translated titles and global library/video order independent.
const topicPaths: Record<LearningTopic, readonly LearningReference[]> = {
  overview: [{ kind: 'lesson', id: '01' }, { kind: 'lesson', id: '02' }, { kind: 'lesson', id: '05' }],
  nodes: [{ kind: 'lesson', id: '05' }, { kind: 'guide', id: 'node-basics' }, { kind: 'guide', id: 'node-conditions' }],
  ods: [{ kind: 'lesson', id: '03' }, { kind: 'guide', id: 'issuance-supply' }, { kind: 'guide', id: 'computing-power' }],
  staking: [{ kind: 'lesson', id: '04' }, { kind: 'guide', id: 'staking-terms' }, { kind: 'guide', id: 'staking-howto' }],
  rewards: [{ kind: 'lesson', id: '06' }, { kind: 'guide', id: 'vip-rewards' }, { kind: 'guide', id: 'reward-weights' }],
  oneai: [{ kind: 'lesson', id: '02' }, { kind: 'guide', id: 'oneai-overview' }, { kind: 'guide', id: 'signup-guide' }],
};

function knownTopic(value: string | null | undefined): LearningTopic | null {
  return learningTopicIds.find(topic => topic === value) ?? null;
}

export function getTopicLearningPath(topic: string): readonly LearningReference[] {
  return topicPaths[knownTopic(topic) ?? 'overview'];
}

function localUrl(current: string): URL | null {
  if (!current.startsWith('/') || current.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(current) || /%(?![\da-f]{2})/i.test(current)) return null;
  try {
    const url = new URL(current, 'https://osey.app');
    // URL parsing normalizes dot segments; those were never canonical route input.
    const inputPath = current.split(/[?#]/, 1)[0];
    return url.origin === 'https://osey.app' && url.pathname === inputPath ? url : null;
  } catch { return null; }
}

function route(url: URL): { prefix: string; locale: SiteLocale; path: string } {
  // Locale prefixes are deliberately fixed, like the seven supported static exports.
  const match = url.pathname.match(/^\/(en|zh-CN|ja|es|id|vi)(?=\/|$)/);
  const prefix = match?.[0] ?? '';
  const path = (url.pathname.slice(prefix.length) || '/').replace(/\/$/, '') || '/';
  return { prefix, locale: (match?.[1] ?? 'ko') as SiteLocale, path };
}

function singleTopic(url: URL, key: 'topic' | 'learning'): LearningTopic | null {
  const values = url.searchParams.getAll(key);
  return values.length === 1 ? knownTopic(values[0]) : null;
}

export function getLearningTopicFromUrl(current: string): LearningTopic | null {
  const url = localUrl(current);
  return url && route(url).path === '/start' ? singleTopic(url, 'topic') : null;
}

export function getLearningTopicForContent(topic: string | null | undefined, kind: LearningReference['kind'], id: string): LearningTopic | null {
  const known = knownTopic(topic);
  return known && topicPaths[known].some(item => item.kind === kind && item.id === id) ? known : null;
}

export function learningTopicSelectionHref(current: string, topic: string): string | null {
  const url = localUrl(current);
  const known = knownTopic(topic);
  if (!url || !known || route(url).path !== '/start') return null;
  return `${route(url).prefix}/start?topic=${known}#learning-interests`;
}

function stepHref(reference: LearningReference, topic: LearningTopic, prefix: string): string {
  const path = reference.kind === 'lesson' ? `/academy/${reference.id}` : `/guides/${reference.id}`;
  return `${prefix}${path}?learning=${topic}${reference.kind === 'lesson' ? '#lesson-summary' : ''}`;
}

export function topicLearningContentHref(topic: string, reference: LearningReference, locale: SiteLocale): string | null {
  const known = getLearningTopicForContent(topic, reference.kind, reference.id);
  if (!known || !['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'].includes(locale)) return null;
  return stepHref(reference, known, locale === 'ko' ? '' : `/${locale}`);
}

export function getLearningPathContext(current: string, kind: LearningReference['kind'], id: string, locale?: SiteLocale): LearningPathContext | null {
  const url = localUrl(current);
  if (!url) return null;
  const currentRoute = route(url);
  const expectedPath = kind === 'lesson' ? `/academy/${id}` : `/guides/${id}`;
  if (currentRoute.path !== expectedPath || (locale && currentRoute.locale !== locale)) return null;
  const topic = getLearningTopicForContent(singleTopic(url, 'learning'), kind, id);
  if (!topic) return null;
  const references = topicPaths[topic];
  const index = references.findIndex(item => item.kind === kind && item.id === id);
  const step = (reference: LearningReference | undefined): LearningPathStep | null => reference ? { ...reference, href: stepHref(reference, topic, currentRoute.prefix) } : null;
  return {
    topic, index, total: references.length,
    returnHref: `${currentRoute.prefix}/start?topic=${topic}#learning-interests`,
    finishHref: topic === 'overview' ? `${currentRoute.prefix}/start#participation-checklist` : `${currentRoute.prefix}/start?topic=${topic}#learning-interests`,
    previous: step(references[index - 1]), next: step(references[index + 1]),
  };
}

/** Used only by language switching; existing library-return validation stays separate. */
export function hasLearningPathContext(current: string): boolean {
  const url = localUrl(current);
  if (!url) return false;
  const match = route(url).path.match(/^\/(academy|guides)\/([^/]+)$/);
  return Boolean(match && getLearningPathContext(current, match[1] === 'academy' ? 'lesson' : 'guide', match[2]));
}
