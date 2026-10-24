import type { SiteLocale } from '@/i18n/locales';
import { sourcePdfCue } from '@/i18n/source-pdf-labels';

// A component boundary lets the static locale compiler select the number locale.
export function SourcePdfCue({ locale, bytes, includeFormat = true }: {
  locale: SiteLocale; bytes?: number; includeFormat?: boolean;
}) {
  return sourcePdfCue(locale, bytes, includeFormat);
}
