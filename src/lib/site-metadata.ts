import type { Metadata } from 'next';

// Reuse the approved source unchanged, including for crawlers without WebP support.
export const brandShareImage = {
  url: '/brand/osey-brand.png',
  width: 1254,
  height: 1254,
  type: 'image/png',
  alt: 'OSEY 브랜드 이미지',
};

export const sharedOpenGraph = {
  siteName: 'ODYSSEY × OSEY',
  locale: 'ko_KR',
  type: 'website',
  url: './',
  images: [brandShareImage],
} satisfies NonNullable<Metadata['openGraph']>;
