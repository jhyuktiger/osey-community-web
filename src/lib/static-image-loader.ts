import type { ImageLoaderProps } from 'next/image';

// Keep every approved original. Only the large portrait needs prebuilt sizes.
export default function staticImageLoader({ src, width }: ImageLoaderProps) {
  if (src === '/brand/osey-white-shirt-open.webp') {
    return `/brand/static/osey-white-shirt-open-${width <= 640 ? 640 : 1086}.webp`;
  }
  return src;
}
