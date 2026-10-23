import { SourcePdfLink } from './source-pdf-link';
import { guideSourcePdfLinkProps } from '@/i18n/guide-source-labels';
import type { SiteLocale } from '@/i18n/locales';

// Keep this wrapper in components so the static locale compiler also localizes
// SourcePdfLink's original-language badge and new-tab announcement.
export function GuideSourcePdfLink({ id, locale }: { id: string; locale: SiteLocale }) {
  return <SourcePdfLink {...guideSourcePdfLinkProps(id, locale)} />;
}
