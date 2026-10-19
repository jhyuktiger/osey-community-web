import type { MetadataRoute } from 'next';
import { LOCALES, localePath, languageAlternates } from '../i18n/locales.ts';
import { indexablePaths, PRIMARY_SITE_URL } from '../lib/indexing-policy.ts';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePaths().flatMap(pathname => LOCALES.map(locale => ({ url: `${PRIMARY_SITE_URL}${localePath(pathname, locale)}`, alternates: { languages: languageAlternates(pathname) } })));
}
