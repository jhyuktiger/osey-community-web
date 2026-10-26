import type { SiteLocale } from './locales';
export const presenceLabels: Record<SiteLocale, { together: string; group: (value: string) => string; count: (value: string) => string }> = {
  ko: { together: '지금 다른 방문자도 둘러보고 있어요', group: n => `${n}명 이상 둘러보는 중`, count: n => `${n}명 둘러보는 중` },
  en: { together: 'Others are browsing this site too', group: n => `${n}+ browsing now`, count: n => `${n} browsing now` },
  'zh-CN': { together: '其他访客也在浏览这个网站', group: n => `${n}人以上正在浏览`, count: n => `${n}人正在浏览` },
  ja: { together: 'ほかの方もこのサイトを閲覧中', group: n => `${n}人以上が閲覧中`, count: n => `${n}人が閲覧中` },
  es: { together: 'Más personas están viendo el sitio', group: n => `${n}+ personas explorando`, count: n => `${n} personas explorando` },
  id: { together: 'Pengunjung lain juga menjelajah', group: n => `${n}+ sedang menjelajah`, count: n => `${n} sedang menjelajah` },
  vi: { together: 'Các khách khác cũng đang xem trang này', group: n => `${n}+ người đang xem`, count: n => `${n} người đang xem` },
};
export function presenceMessage(locale: SiteLocale, active: number) {
  const labels = presenceLabels[locale];
  if (active < 2) return null;
  if (active < 10) return labels.together;
  return active < 100 ? labels.group(new Intl.NumberFormat(locale).format(10)) : labels.count(new Intl.NumberFormat(locale).format(active));
}
export function parsePresenceResponse(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const response = value as Record<string, unknown>;
  return response.available === true && response.windowSeconds === 300 && typeof response.active === 'number' && Number.isInteger(response.active) && response.active >= 0 && response.active <= 1000 ? response.active : null;
}
