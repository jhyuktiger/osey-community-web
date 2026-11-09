import type { SiteLocale } from './locales.ts';

// Existing catalog labels, in the same semantic order. This shared i18n file
// bypasses source localization so a language switch can read both languages.
const labels: Record<SiteLocale, readonly [string, string, string]> = {
  ko: ['프로젝트', 'ODS·참여', '사업 구상'],
  en: ['Project', 'ODS and Participation', 'Business Concept'],
  'zh-CN': ['项目', 'ODS 与参与', '业务构想'],
  ja: ['プロジェクト', 'ODS・参加', '事業構想'],
  es: ['Proyecto', 'ODS y participación', 'Propuesta de negocio'],
  id: ['Proyek', 'ODS dan partisipasi', 'Rencana bisnis'],
  vi: ['Dự án', 'ODS và tham gia', 'Ý tưởng kinh doanh'],
};

/** Only a category accepted by the source catalog may select a target filter. */
export function academyCategoryForLanguage(value: string | null, source: SiteLocale, target: SiteLocale): string | null {
  const index = value === null ? -1 : labels[source].indexOf(value);
  return index < 0 ? null : labels[target][index];
}
