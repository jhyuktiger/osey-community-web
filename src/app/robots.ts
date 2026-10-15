import type { MetadataRoute } from 'next';
export default function robots(): MetadataRoute.Robots {
  return { rules: [
    { userAgent: ['kakaotalk-scrap', 'facebookexternalhit', 'Twitterbot'], allow: '/' },
    { userAgent: '*', disallow: '/' },
  ] };
}
