import Link from 'next/link';
import { analyticsCopy } from './analytics-copy';
import { localePath, type SiteLocale } from './locales';

export function UsagePrivacyNote({ locale, className }: { locale: SiteLocale; className?: string }) {
  return <p className={className} lang={locale} data-usage-privacy>{analyticsCopy[locale].footerNote}</p>;
}

export function AnalyticsSettingsLink({ locale }: { locale: SiteLocale }) {
  return <Link href={localePath('/analytics', locale)}>{analyticsCopy[locale].footerLink}</Link>;
}
