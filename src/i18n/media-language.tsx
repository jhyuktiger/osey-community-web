import type { SiteLocale } from './locales';
import styles from './media-language.module.css';

// The source language is verified against the media, independent of page locale.
export type MediaLanguage = 'ko' | 'ko-en';
type MediaKind = 'video' | 'document';
const labels: Record<SiteLocale, { video: string; document: string; languages: Record<MediaLanguage, string> }> = {
  ko: { video: '영상: ', document: '원문: ', languages: { ko: '한국어', 'ko-en': '한국어 · 일부 영어' } },
  en: { video: 'Video: ', document: 'Original: ', languages: { ko: 'Korean', 'ko-en': 'Korean · some English' } },
  'zh-CN': { video: '视频：', document: '原文：', languages: { ko: '韩语', 'ko-en': '韩语 · 部分英语' } },
  ja: { video: '動画：', document: '原文：', languages: { ko: '韓国語', 'ko-en': '韓国語 · 一部英語' } },
  es: { video: 'Vídeo: ', document: 'Original: ', languages: { ko: 'coreano', 'ko-en': 'coreano · partes en inglés' } },
  id: { video: 'Video: ', document: 'Asli: ', languages: { ko: 'Korea', 'ko-en': 'Korea · sebagian Inggris' } },
  vi: { video: 'Video: ', document: 'Bản gốc: ', languages: { ko: 'tiếng Hàn', 'ko-en': 'tiếng Hàn · một phần tiếng Anh' } },
};

export function MediaLanguageLabel({ locale, sourceLanguage, kind = 'document', id, className = '' }: {
  locale: SiteLocale; sourceLanguage: MediaLanguage; kind?: MediaKind; id?: string; className?: string;
}) {
  const text = labels[locale];
  return <span id={id} className={`${styles.label} ${className}`} data-media-language={sourceLanguage} data-media-kind={kind} lang={locale}>{text[kind]}{text.languages[sourceLanguage]}</span>;
}
