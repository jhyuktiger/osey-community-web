import type { SiteLocale } from './locales';
import { faqCountLabel, guideCountSummaryParts, guideFilterNote, guideRecoveryCountLabel, resultCountLabel, viewResultsLabel } from './search-count-labels';
import { searchExpansionLabels } from './search-expansion-labels';

type CountProps = { locale: SiteLocale; count: number };

export function SearchWindowCount({ locale, count, total }: CountProps & { total: number }) {
  return searchExpansionLabels[locale].shown(count, total);
}

export function SearchMoreLabel({ locale }: { locale: SiteLocale }) { return searchExpansionLabels[locale].more; }
export function SearchAllResultsLabel({ locale }: { locale: SiteLocale }) { return searchExpansionLabels[locale].all; }

export function ViewResultsLabel({ locale, count }: CountProps) {
  return viewResultsLabel(locale, count);
}

export function ResultCount({ locale, count, top = false }: CountProps & { top?: boolean }) {
  return resultCountLabel(locale, count, top);
}

export function FaqCount({ locale, count }: CountProps) {
  return faqCountLabel(locale, count);
}

export function GuideCountSummary({ locale, count, total }: CountProps & { total: number }) {
  const parts = guideCountSummaryParts(locale, count, total);
  return <>{parts.before}<strong>{parts.count}</strong>{parts.after}<span>{parts.total}</span></>;
}

export function GuideFilterNote({ locale, total }: { locale: SiteLocale; total: number }) {
  return guideFilterNote(locale, total);
}

export function GuideRecoveryCount({ locale, count }: CountProps) {
  return guideRecoveryCountLabel(locale, count);
}
