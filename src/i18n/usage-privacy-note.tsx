import Link from '@/i18n/document-link';
import { analyticsCopy } from './analytics-copy';
import { localePath, type SiteLocale } from './locales';

export function UsagePrivacyNote({ locale, className, compact = false }: { locale: SiteLocale; className?: string; compact?: boolean }) {
  return <p className={className} lang={locale} data-usage-privacy={compact ? 'summary' : 'full'}>{compact ? analyticsCopy[locale].footerSummary : analyticsCopy[locale].footerNote}</p>;
}

export function AnalyticsSettingsLink({ locale }: { locale: SiteLocale }) {
  return <Link href={localePath('/analytics', locale)}>{analyticsCopy[locale].footerLink}</Link>;
}
