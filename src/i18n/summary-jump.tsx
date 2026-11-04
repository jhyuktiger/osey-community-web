import { ArrowDown } from 'lucide-react';
import type { SiteLocale } from './locales';
import styles from './summary-jump.module.css';

const labels: Record<SiteLocale, string> = {
  ko: '학습 요약 바로 읽기',
  en: 'Read the translated summary',
  'zh-CN': '阅读翻译后的学习摘要',
  ja: '翻訳された学習要約を読む',
  es: 'Leer el resumen traducido',
  id: 'Baca ringkasan terjemahan',
  vi: 'Đọc bản tóm tắt đã dịch',
};

export function SummaryJump({ locale, videoFragment }: { locale: SiteLocale; videoFragment?: string }) {
  return <a className={styles.link} href="#lesson-summary" lang={locale} data-academy-summary-video={videoFragment}>
    {labels[locale]}<ArrowDown size={16} aria-hidden="true" />
  </a>;
}
