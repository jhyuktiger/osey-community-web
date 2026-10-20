import type { SiteLocale } from './locales';
import { quantityText, readingTimeText, sourceResourceCountLabel, type QuantityKind } from './quantity-labels';

export function SourceResourceCount({ locale, count }: { locale: SiteLocale; count: number }) {
  return sourceResourceCountLabel(locale, count);
}

export function QuantityLabel({ locale, kind, count }: { locale: SiteLocale; kind: QuantityKind; count: number }) {
  return quantityText(locale, kind, count);
}

export function ReadingTimeLabel({ locale, count }: { locale: SiteLocale; count: number }) {
  return readingTimeText(locale, count);
}
