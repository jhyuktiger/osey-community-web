import type { SiteLocale } from '@/i18n/locales';
import { headquartersCitation, sourcePublicationCopy } from '@/i18n/source-publication';

export function PrivatePdfNote({ locale }: { locale: SiteLocale }) {
  return <p data-private-pdf>{sourcePublicationCopy(locale).pdfUnavailable}</p>;
}

export function HeadquartersPdfCitation({ locale, pages }: { locale: SiteLocale; pages: string }) {
  return <p>{headquartersCitation(locale, pages)}</p>;
}
