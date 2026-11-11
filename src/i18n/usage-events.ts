import { LOCALES, type SiteLocale } from './locales.ts';

// This shared module is deliberately outside the localization source transform.
// These are public catalog identifiers, never URLs or visitor-provided labels.
export const usageLessonIds = ['01', '02', '03', '04', '05', '06', '07', '08'] as const;
export const usageGuideIds = ['botchain-carypact', 'project-overview', 'oneai-overview', 'wallet-check', 'signup-guide', 'node-basics', 'node-purchase', 'staking-terms', 'staking-howto', 'rewards-and-withdrawals', 'update-check', 'market-connection', 'issuance-supply', 'computing-power', 'return-pool', 'vip-rewards', 'reward-weights', 'node-conditions', 'reading-sources', 'stockfi-overview', 'global-meeting-2026-11-10'] as const;
export const usageTopicIds = ['overview', 'nodes', 'ods', 'staking', 'rewards', 'oneai'] as const;
export const usageVideoIds = ['lgdE_U85d4I', 'ZnJChR1Oc10', 'mBJbeowHO_I', '6fuUSlkWnpc', 'lq0XpqfWpg4', 'DM4ZV21jXyM', 'W0BkfjaXuj8', 'j_dO-7a8OSY', 'XwOawZVuo9o'] as const;
export const usageRoutes: readonly string[] = ['/', '/about', '/start', '/academy', '/nodes', '/staking', '/guides', '/support', '/dashboard', '/search', '/share/osey', ...usageLessonIds.map(id => `/academy/${id}`), ...usageGuideIds.map(id => `/guides/${id}`)];
export const usageEventNames = ['page_view', 'learning_topic', 'learning_link', 'youtube_open', 'video_start', 'video_complete', 'next_lesson', 'read_mark', 'inquiry_open', 'source_compare_open'] as const;
export type UsageEventName = typeof usageEventNames[number];
export type UsageEvent = { event: UsageEventName; target: string; locale: SiteLocale };
const contains = (values: readonly string[], value: unknown): value is string => typeof value === 'string' && values.includes(value);

export function usageRoute(pathname: string): { target: string; locale: SiteLocale } | null {
  const parts = pathname.split('/');
  const locale = LOCALES.find(item => item !== 'ko' && item === parts[1]) ?? 'ko';
  const target = locale === 'ko' ? pathname : '/' + parts.slice(2).join('/');
  return contains(usageRoutes, target) ? { target, locale } : null;
}

export function isUsageEvent(value: unknown): value is UsageEvent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).sort().join(',') !== 'event,locale,target' || !contains(LOCALES, record.locale) || !contains(usageEventNames, record.event) || typeof record.target !== 'string') return false;
  switch (record.event) {
    case 'page_view': return contains(usageRoutes, record.target);
    case 'learning_topic': return contains(usageTopicIds, record.target);
    case 'learning_link': {
      const [topic, kind, id, extra] = record.target.split(':');
      return extra === undefined && contains(usageTopicIds, topic) && (kind === 'lesson' ? contains(usageLessonIds, id) : kind === 'guide' && contains(usageGuideIds, id));
    }
    case 'youtube_open': case 'video_start': case 'video_complete': return contains(usageVideoIds, record.target);
    case 'next_lesson': case 'read_mark': return contains(usageLessonIds, record.target);
    case 'inquiry_open': return record.target === 'form' || record.target === 'email';
    case 'source_compare_open': return record.target === 'node-benefits-2026-11';
    default: return false;
  }
}
