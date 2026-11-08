import type { SiteLocale } from './locales';
const labels: Record<SiteLocale, string> = {
  ko: '검색 결과로 돌아가기',
  en: 'Back to search results',
  'zh-CN': '返回搜索结果',
  ja: '検索結果に戻る',
  es: 'Volver a los resultados de búsqueda',
  id: 'Kembali ke hasil pencarian',
  vi: 'Quay lại kết quả tìm kiếm',
};
export function SearchReturnLabel({ locale }: { locale: SiteLocale }) { return labels[locale]; }
