import type { MetadataRoute } from 'next';
import { indexablePaths, PRIMARY_SITE_URL } from '../lib/indexing-policy.ts';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return indexablePaths().map(pathname => ({ url: `${PRIMARY_SITE_URL}${pathname}` }));
}
