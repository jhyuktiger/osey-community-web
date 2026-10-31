import type { SiteLocale } from './locales';
import styles from './media-language.module.css';

// The source language is verified against the media, independent of page locale.
export type MediaLanguage = SiteLocale | 'ko-en';
type MediaKind = 'video' | 'document';
const labels: Record<SiteLocale, { video: string; document: string; languages: Record<MediaLanguage, string> }> = {
  ko: { video: '영상: ', document: '원문: ', languages: { en: '영어', 'zh-CN': '중국어 간체', ja: '일본어', es: '스페인어', id: '인도네시아어', vi: '베트남어', ko: '한국어', 'ko-en': '한국어 · 일부 영어' } },
  en: { video: 'Video: ', document: 'Original: ', languages: { en: 'English', 'zh-CN': 'Simplified Chinese', ja: 'Japanese', es: 'Spanish', id: 'Indonesian', vi: 'Vietnamese', ko: 'Korean', 'ko-en': 'Korean · some English' } },
  'zh-CN': { video: '视频：', document: '原文：', languages: { en: '英语', 'zh-CN': '简体中文', ja: '日语', es: '西班牙语', id: '印度尼西亚语', vi: '越南语', ko: '韩语', 'ko-en': '韩语 · 部分英语' } },
  ja: { video: '動画：', document: '原文：', languages: { en: '英語', 'zh-CN': '簡体字中国語', ja: '日本語', es: 'スペイン語', id: 'インドネシア語', vi: 'ベトナム語', ko: '韓国語', 'ko-en': '韓国語 · 一部英語' } },
  es: { video: 'Vídeo: ', document: 'Original: ', languages: { en: 'inglés', 'zh-CN': 'chino simplificado', ja: 'japonés', es: 'español', id: 'indonesio', vi: 'vietnamita', ko: 'coreano', 'ko-en': 'coreano · partes en inglés' } },
  id: { video: 'Video: ', document: 'Asli: ', languages: { en: 'Inggris', 'zh-CN': 'Mandarin Sederhana', ja: 'Jepang', es: 'Spanyol', id: 'Indonesia', vi: 'Vietnam', ko: 'Korea', 'ko-en': 'Korea · sebagian Inggris' } },
  vi: { video: 'Video: ', document: 'Bản gốc: ', languages: { en: 'tiếng Anh', 'zh-CN': 'tiếng Trung giản thể', ja: 'tiếng Nhật', es: 'tiếng Tây Ban Nha', id: 'tiếng Indonesia', vi: 'tiếng Việt', ko: 'tiếng Hàn', 'ko-en': 'tiếng Hàn · một phần tiếng Anh' } },
};

export function MediaLanguageLabel({ locale, sourceLanguage, kind = 'document', id, className = '' }: {
  locale: SiteLocale; sourceLanguage: MediaLanguage; kind?: MediaKind; id?: string; className?: string;
}) {
  const text = labels[locale];
  return <span id={id} className={`${styles.label} ${className}`} data-media-language={sourceLanguage} data-media-kind={kind} lang={locale}>{text[kind]}{text.languages[sourceLanguage]}</span>;
}
