import type { SiteLocale } from './locales';
import { quantityText, readingTimeText, type QuantityKind } from './quantity-labels';

export function QuantityLabel({ locale, kind, count }: { locale: SiteLocale; kind: QuantityKind; count: number }) {
  return quantityText(locale, kind, count);
}

export function ReadingTimeLabel({ locale, count }: { locale: SiteLocale; count: number }) {
  return readingTimeText(locale, count);
}
