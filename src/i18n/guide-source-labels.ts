import { guideSourcePages } from '../data/guide-source-pages.ts';
import type { SiteLocale } from './locales';

type SourcePdfLinkProps = { resourceId: 'odyssey-v5'; label: string; page?: number };

const wholeDocumentLabels: Record<SiteLocale, string> = {
  ko: 'V5 발표자료 전체 원문 보기',
  en: 'View complete V5 presentation',
  'zh-CN': '查看完整V5演示资料',
  ja: 'V5発表資料の全文を見る',
  es: 'Ver presentación V5 completa',
  id: 'Lihat presentasi V5 lengkap',
  vi: 'Xem toàn bộ bản trình bày V5',
};

export function guideSourcePdfLinkProps(id: string, locale: SiteLocale): SourcePdfLinkProps {
  const citation = Object.hasOwn(guideSourcePages, id) ? guideSourcePages[id] : null;
  if (!citation) return { resourceId: 'odyssey-v5', label: wholeDocumentLabels[locale] };

  const pages = citation.ranges.map(({ from, to }) => from === to ? String(from) : `${from}–${to}`).join(', ');
  const singlePage = citation.ranges.length === 1 && citation.ranges[0].from === citation.ranges[0].to;
  let label: string;
  switch (locale) {
    case 'ko': label = `V5 발표자료 ${pages}쪽 보기`; break;
    case 'en': label = `View V5 presentation ${singlePage ? 'p.' : 'pp.'} ${pages}`; break;
    case 'zh-CN': label = `查看V5演示资料第${pages}页`; break;
    case 'ja': label = `V5発表資料 ${pages}ページを見る`; break;
    case 'es': label = `Ver presentación V5, ${singlePage ? 'p.' : 'pp.'} ${pages}`; break;
    case 'id': label = `Lihat presentasi V5, hlm. ${pages}`; break;
    case 'vi': label = `Xem bản trình bày V5, trang ${pages}`; break;
  }
  // The visible page caption also helps readers whose PDF viewer ignores fragments.
  return { resourceId: 'odyssey-v5', label, page: citation.ranges[0].viewerFrom };
}
