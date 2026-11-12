import type { SiteLocale } from './locales';

const copy = {
  ko: { pdfUnavailable: 'PDF 원문은 비공개입니다.', headquarters: '본사 Q&A · 2026년 10월 기준' },
  en: { pdfUnavailable: 'The original PDF is private.', headquarters: 'Headquarters Q&A · October 2026' },
  'zh-CN': { pdfUnavailable: '原始 PDF 未公开。', headquarters: '总部问答 · 2026 年 10 月' },
  ja: { pdfUnavailable: 'PDF原文は非公開です。', headquarters: '本部Q&A · 2026年10月時点' },
  es: { pdfUnavailable: 'El PDF original es privado.', headquarters: 'Preguntas y respuestas de la sede · octubre de 2026' },
  id: { pdfUnavailable: 'PDF asli tidak tersedia untuk umum.', headquarters: 'Tanya jawab kantor pusat · Oktober 2026' },
  vi: { pdfUnavailable: 'Tệp PDF gốc không được công khai.', headquarters: 'Hỏi đáp từ trụ sở chính · tháng 10 năm 2026' },
} satisfies Record<SiteLocale, { pdfUnavailable: string; headquarters: string }>;

export function sourcePublicationCopy(locale: SiteLocale) {
  return copy[locale];
}

export function headquartersCitation(locale: SiteLocale, pages: string) {
  const label = copy[locale].headquarters;
  switch (locale) {
    case 'ko': return `${label} · ${pages}쪽`;
    case 'zh-CN': return `${label} · 第 ${pages} 页`;
    case 'ja': return `${label} · ${pages}ページ`;
    case 'vi': return `${label} · trang ${pages}`;
    case 'id': return `${label} · hlm. ${pages}`;
    case 'en':
    case 'es': return `${label} · ${pages.includes('–') ? 'pp.' : 'p.'} ${pages}`;
  }
}
