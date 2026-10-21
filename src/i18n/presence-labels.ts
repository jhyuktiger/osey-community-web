import type { SiteLocale } from './locales';
export const presenceLabels: Record<SiteLocale, { online: string; group: (value: string) => string; count: (value: string) => string }> = {
  ko: { online: '온라인', group: n => `${n}명 이상 둘러보는 중`, count: n => `${n}명 둘러보는 중` },
  en: { online: 'Online', group: n => `${n}+ browsing now`, count: n => `${n} browsing now` },
  'zh-CN': { online: '在线', group: n => `${n}人以上正在浏览`, count: n => `${n}人正在浏览` },
  ja: { online: 'オンライン', group: n => `${n}人以上が閲覧中`, count: n => `${n}人が閲覧中` },
  es: { online: 'En línea', group: n => `${n}+ personas explorando`, count: n => `${n} personas explorando` },
  id: { online: 'Online', group: n => `${n}+ sedang menjelajah`, count: n => `${n} sedang menjelajah` },
};
export function presenceMessage(locale: SiteLocale, active: number) {
  const labels = presenceLabels[locale];
  if (active < 10) return labels.online;
  return active < 100 ? labels.group(new Intl.NumberFormat(locale).format(10)) : labels.count(new Intl.NumberFormat(locale).format(active));
}
export function parsePresenceResponse(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const response = value as Record<string, unknown>;
  return response.available === true && response.windowSeconds === 300 && typeof response.active === 'number' && Number.isInteger(response.active) && response.active >= 0 && response.active <= 1000 ? response.active : null;
}
