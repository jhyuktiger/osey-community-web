import type { SiteLocale } from './locales';

const numberLocales: Record<SiteLocale, string> = {
  ko: 'ko-KR', en: 'en-US', 'zh-CN': 'zh-CN', ja: 'ja-JP', es: 'es-ES', id: 'id-ID', vi: 'vi-VN',
};

/** Decimal megabytes describe the original PDF, never its preview image. */
export function sourcePdfSizeLabel(locale: SiteLocale, bytes: unknown): string | null {
  if (typeof bytes !== 'number' || !Number.isSafeInteger(bytes) || bytes <= 0) return null;
  return `${new Intl.NumberFormat(numberLocales[locale], {
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  }).format(bytes / 1_000_000)} MB`;
}

export function sourcePdfCue(locale: SiteLocale, bytes: unknown, includeFormat = true): string {
  const size = sourcePdfSizeLabel(locale, bytes);
  return [includeFormat ? 'PDF' : null, size].filter(Boolean).join(' · ');
}
