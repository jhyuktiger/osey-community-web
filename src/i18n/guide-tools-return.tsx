import { ArrowUp } from 'lucide-react';
import type { SiteLocale } from './locales';

const labels: Record<SiteLocale, string> = {
  ko: '검색·필터로 돌아가기',
  en: 'Back to search and filters',
  'zh-CN': '返回搜索与筛选',
  ja: '検索・絞り込みに戻る',
  es: 'Volver a búsqueda y filtros',
  id: 'Kembali ke pencarian dan filter',
  vi: 'Quay lại tìm kiếm và bộ lọc',
};

/** A normal-flow native jump keeps the library query and every filter intact. */
export function GuideToolsReturn({ locale }: { locale: SiteLocale }) {
  return <div className="library-tools-return"><a data-guide-tools-return href="#guide-search"><ArrowUp size={16} aria-hidden="true" /><span>{labels[locale]}</span></a></div>;
}
