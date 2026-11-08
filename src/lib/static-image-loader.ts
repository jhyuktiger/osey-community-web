import type { ImageLoaderProps } from 'next/image';

// Keep every approved original. Large guide images use prebuilt sizes.
export default function staticImageLoader({ src, width }: ImageLoaderProps) {
  if (src === '/brand/osey-home-academy-v3.webp') {
    return `/brand/static/osey-home-academy-v3-${width <= 640 ? 640 : 1086}.webp`;
  }
  if (src === '/brand/osey-academy-bitcoin-v2.webp') {
    return `/brand/static/osey-academy-bitcoin-v2-${width <= 640 ? 640 : 1086}.webp`;
  }
  if (src === '/brand/osey-academy-bitcoin-v1.webp') {
    return `/brand/static/osey-academy-bitcoin-v1-${width <= 640 ? 640 : 1086}.webp`;
  }
  if (src === '/brand/osey-academy-guide-seal-v2.webp') {
    return `/brand/static/osey-academy-guide-seal-v2-${width <= 640 ? 640 : 1086}.webp`;
  }
  if (src === '/brand/osey-white-shirt-open.webp') {
    return `/brand/static/osey-white-shirt-open-${width <= 640 ? 640 : 1086}.webp`;
  }
  if (src === '/brand/osey-academy-guide-gesture-v1.webp') {
    return `/brand/static/osey-academy-guide-gesture-v1-${width <= 640 ? 640 : 1086}.webp`;
  }
  return src;
}
