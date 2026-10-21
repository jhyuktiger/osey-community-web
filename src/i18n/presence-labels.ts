import type { SiteLocale } from './locales';
export const presenceLabels: Record<SiteLocale, { together: string; count: (value: string) => string; basis: string; method: string }> = {
  ko: { together: '함께 둘러보고 있어요', count: n => `현재 ${n}명이 함께 둘러보고 있어요`, basis: '최근 5분 활동 기준', method: '최근 5분간 활동한 브라우저를 익명으로 집계합니다. 실제 인원과 차이가 있을 수 있습니다.' },
  en: { together: 'Exploring together', count: n => `${n} exploring together now`, basis: 'Active in the last 5 min', method: 'Anonymous browser activity over the last 5 minutes. This may differ from the number of people.' },
  'zh-CN': { together: '一起探索', count: n => `当前有 ${n} 位访客在浏览`, basis: '最近5分钟内活跃', method: '匿名统计最近5分钟内活跃的浏览器，可能与实际人数不同。' },
  ja: { together: '一緒に見てみましょう', count: n => `現在 ${n} 人が閲覧中`, basis: '過去5分間のアクティビティ', method: '過去5分間に利用されたブラウザーを匿名で集計しています。実際の人数と異なる場合があります。' },
  es: { together: 'Exploramos juntos', count: n => `${n} explorando ahora`, basis: 'Actividad de los últimos 5 min', method: 'Actividad anónima de navegadores en los últimos 5 minutos. Puede diferir del número de personas.' },
  id: { together: 'Menjelajah bersama', count: n => `${n} sedang menjelajah`, basis: 'Aktif dalam 5 menit terakhir', method: 'Aktivitas browser anonim dalam 5 menit terakhir. Jumlahnya bisa berbeda dari jumlah orang.' },
};
export function presenceMessage(locale: SiteLocale, active: number) {
  return active >= 100 ? presenceLabels[locale].count(new Intl.NumberFormat(locale).format(active)) : presenceLabels[locale].together;
}
export function parsePresenceResponse(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const response = value as Record<string, unknown>;
  return response.available === true && response.windowSeconds === 300 && typeof response.active === 'number' && Number.isInteger(response.active) && response.active >= 0 && response.active <= 1000 ? response.active : null;
}
