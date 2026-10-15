import type { Metadata } from 'next';

// Use the user's exact approved attachment for Academy and social previews.
export const brandShareImage = {
  url: '/brand/osey-academy-ivory-v2.jpg',
  width: 1254,
  height: 1254,
  type: 'image/jpeg',
  alt: 'OSEY 브랜드 이미지',
};

export const sharedOpenGraph = {
  siteName: 'ODYSSEY × OSEY',
  locale: 'ko_KR',
  type: 'website',
  url: './',
  images: [brandShareImage],
} satisfies NonNullable<Metadata['openGraph']>;
