import type { MetadataRoute } from 'next';
import { isPublicIndexingEnabled, PRIMARY_SITE_URL } from '../lib/indexing-policy.ts';
export const dynamic = 'force-static';
export default function robots(): MetadataRoute.Robots {
  const enabled = isPublicIndexingEnabled();
  return { rules: [
    { userAgent: ['kakaotalk-scrap', 'facebookexternalhit', 'Twitterbot'], allow: '/' },
    enabled ? { userAgent: '*', allow: '/' } : { userAgent: '*', disallow: '/' },
  ], ...(enabled ? { sitemap: `${PRIMARY_SITE_URL}/sitemap.xml` } : {}) };
}
