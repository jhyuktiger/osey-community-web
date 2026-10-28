import { LOCALES, type SiteLocale } from './locales.ts';
import { usageGuideIds } from './usage-events.ts';

// Public deployment configuration. Preview and local hosts never load this tag.
export const GA4_MEASUREMENT_ID = 'G-J2MFSGQ10E';
export const GA4_ORIGIN = 'https://osey.app';
export const GA4_PREFERENCE_KEY = 'osey-ga4-preference-v1';

type VideoMetadata = { lesson_id: string; video_episode: string; video_provider: 'youtube'; video_title: string };
export const ga4VideoCatalog: Readonly<Record<string, VideoMetadata>> = {
  lgdE_U85d4I: { lesson_id: '01', video_episode: '01', video_provider: 'youtube', video_title: 'OSEY Academy EP01' },
  ZnJChR1Oc10: { lesson_id: '05', video_episode: '02', video_provider: 'youtube', video_title: 'OSEY Academy EP02' },
  mBJbeowHO_I: { lesson_id: '03', video_episode: '03', video_provider: 'youtube', video_title: 'OSEY Academy EP03' },
  '6fuUSlkWnpc': { lesson_id: '04', video_episode: '04', video_provider: 'youtube', video_title: 'OSEY Academy EP04' },
  lq0XpqfWpg4: { lesson_id: '06', video_episode: '05', video_provider: 'youtube', video_title: 'OSEY Academy EP05' },
  DM4ZV21jXyM: { lesson_id: '06', video_episode: '05-1', video_provider: 'youtube', video_title: 'OSEY Academy EP05-1' },
  W0BkfjaXuj8: { lesson_id: '02', video_episode: '06', video_provider: 'youtube', video_title: 'OSEY Academy EP06' },
  'j_dO-7a8OSY': { lesson_id: '07', video_episode: '07', video_provider: 'youtube', video_title: 'OSEY Academy EP07' },
  XwOawZVuo9o: { lesson_id: '08', video_episode: '08', video_provider: 'youtube', video_title: 'OSEY Academy EP08' },
};

const publicTitles: Readonly<Record<string, string>> = {
  '/': 'OSEY Community', '/about': 'About OSEY', '/start': 'Start learning with OSEY',
  '/academy': 'OSEY Academy', '/guides': 'OSEY Guides',
  ...Object.fromEntries(usageGuideIds.map(id => [`/guides/${id}`, `OSEY Guide: ${id}`])),
  ...Object.fromEntries(Object.values(ga4VideoCatalog).map(video => [`/academy/${video.lesson_id}`, `OSEY Academy: guide ${video.lesson_id}`])),
};
export type Ga4Route = { target: string; locale: SiteLocale; pathname: string; title: string };

/** Exact public routes; SEO noindex is independent of whether a lesson is public. */
export function ga4Route(pathname: string): Ga4Route | null {
  const parts = pathname.split('/');
  const locale = LOCALES.find(item => item !== 'ko' && item === parts[1]) ?? 'ko';
  const target = locale === 'ko' ? pathname : '/' + parts.slice(2).join('/');
  const title = Object.hasOwn(publicTitles, target) ? publicTitles[target] : undefined;
  return title ? { target, locale, pathname, title } : null;
}

/** Only source/medium/campaign tokens are retained; free-form dimensions reset. */
export function ga4Campaign(search: string): Record<string, string> {
  const query = new URLSearchParams(search);
  const fields = { campaign_source: 'utm_source', campaign_medium: 'utm_medium', campaign_name: 'utm_campaign' };
  return { campaign_id: '', campaign_term: '', campaign_content: '', ...Object.fromEntries(Object.entries(fields).map(([field, parameter]) => {
    const values = query.getAll(parameter);
    const value = values.length === 1 && /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(values[0]) ? values[0] : '';
    return [field, value];
  })) };
}

export function ga4Referrer(value: string): string {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.origin + '/' : '';
  } catch { return ''; }
}

/** Set before hydration; optional SDK initialization must explicitly enable it. */
export function ga4PrivacyBootstrap(): string {
  return `window[${JSON.stringify('ga-disable-' + GA4_MEASUREMENT_ID)}]=true;`;
}
