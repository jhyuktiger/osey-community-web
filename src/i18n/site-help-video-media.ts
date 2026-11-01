import type { SiteLocale } from './locales';

export type SiteHelpVideoKind = 'walkthrough' | 'wallet-safety'
  | 'source-check' | 'term-help' | 'node-comparison' | 'staking-period'
  | 'academy-learning' | 'search-inquiry' | 'language-device';
export type SiteHelpVideoMedia = {
  readonly src: string;
  readonly poster: string;
  readonly durationSeconds: number;
  readonly sourceLanguage: SiteLocale;
};
export type SiteHelpVideoCatalog = Readonly<Record<SiteHelpVideoKind,
  Readonly<{ ko: SiteHelpVideoMedia } & Partial<Record<SiteLocale, SiteHelpVideoMedia>>>
>>;

// Register each verified language version here with its own poster and duration.
// Shared across static page locales: translating interface text never relabels
// an existing Korean recording as audio in the selected page language.
export const siteHelpVideoMedia: SiteHelpVideoCatalog = {
  walkthrough: {
    ko: {
      src: '/media/site-walkthrough-v1.mp4',
      poster: '/media/site-walkthrough-v1.webp',
      durationSeconds: 22,
      sourceLanguage: 'ko',
    },
  },
  'wallet-safety': {
    ko: {
      src: '/media/wallet-safety-v1.mp4',
      poster: '/media/wallet-safety-v1.webp',
      durationSeconds: 20,
      sourceLanguage: 'ko',
    },
  },
  'source-check': {
    ko: {
      src: '/media/usage-source-check-ko-v2.mp4',
      poster: '/media/usage-source-check-ko-v2.webp',
      durationSeconds: 23,
      sourceLanguage: 'ko',
    },
    en: {
      src: '/media/usage-source-check-en-v2.mp4',
      poster: '/media/usage-source-check-en-v2.webp',
      durationSeconds: 22,
      sourceLanguage: 'en',
    },
    'zh-CN': {
      src: '/media/usage-source-check-zh-CN-v2.mp4',
      poster: '/media/usage-source-check-zh-CN-v2.webp',
      durationSeconds: 22,
      sourceLanguage: 'zh-CN',
    },
    ja: {
      src: '/media/usage-source-check-ja-v2.mp4',
      poster: '/media/usage-source-check-ja-v2.webp',
      durationSeconds: 24,
      sourceLanguage: 'ja',
    },
    es: {
      src: '/media/usage-source-check-es-v2.mp4',
      poster: '/media/usage-source-check-es-v2.webp',
      durationSeconds: 23,
      sourceLanguage: 'es',
    },
    id: {
      src: '/media/usage-source-check-id-v2.mp4',
      poster: '/media/usage-source-check-id-v2.webp',
      durationSeconds: 23,
      sourceLanguage: 'id',
    },
    vi: {
      src: '/media/usage-source-check-vi-v2.mp4',
      poster: '/media/usage-source-check-vi-v2.webp',
      durationSeconds: 20,
      sourceLanguage: 'vi',
    },
  },
  'term-help': {
    ko: {
      src: '/media/usage-term-help-ko-v1.mp4',
      poster: '/media/usage-term-help-ko-v1.webp',
      durationSeconds: 20,
      sourceLanguage: 'ko',
    },
  },
  'node-comparison': {
    ko: {
      src: '/media/usage-node-comparison-ko-v2.mp4',
      poster: '/media/usage-node-comparison-ko-v2.jpg',
      durationSeconds: 25,
      sourceLanguage: 'ko',
    },
    en: {
      src: '/media/usage-node-comparison-en-v2.mp4',
      poster: '/media/usage-node-comparison-en-v2.jpg',
      durationSeconds: 25,
      sourceLanguage: 'en',
    },
    'zh-CN': {
      src: '/media/usage-node-comparison-zh-CN-v2.mp4',
      poster: '/media/usage-node-comparison-zh-CN-v2.jpg',
      durationSeconds: 26,
      sourceLanguage: 'zh-CN',
    },
    ja: {
      src: '/media/usage-node-comparison-ja-v3.mp4',
      poster: '/media/usage-node-comparison-ja-v3.jpg',
      durationSeconds: 29,
      sourceLanguage: 'ja',
    },
    es: {
      src: '/media/usage-node-comparison-es-v2.mp4',
      poster: '/media/usage-node-comparison-es-v2.jpg',
      durationSeconds: 26,
      sourceLanguage: 'es',
    },
    id: {
      src: '/media/usage-node-comparison-id-v2.mp4',
      poster: '/media/usage-node-comparison-id-v2.jpg',
      durationSeconds: 28,
      sourceLanguage: 'id',
    },
    vi: {
      src: '/media/usage-node-comparison-vi-v2.mp4',
      poster: '/media/usage-node-comparison-vi-v2.jpg',
      durationSeconds: 24,
      sourceLanguage: 'vi',
    },
  },
  'staking-period': {
    ko: {
      src: '/media/usage-staking-period-ko-v1.mp4',
      poster: '/media/usage-staking-period-ko-v1.webp',
      durationSeconds: 23,
      sourceLanguage: 'ko',
    },
  },
  'academy-learning': {
    ko: {
      src: '/media/usage-academy-learning-ko-v1.mp4',
      poster: '/media/usage-academy-learning-ko-v1.webp',
      durationSeconds: 22,
      sourceLanguage: 'ko',
    },
  },
  'search-inquiry': {
    ko: {
      src: '/media/usage-search-inquiry-ko-v1.mp4',
      poster: '/media/usage-search-inquiry-ko-v1.webp',
      durationSeconds: 24,
      sourceLanguage: 'ko',
    },
  },
  'language-device': {
    ko: {
      src: '/media/usage-language-device-ko-v1.mp4',
      poster: '/media/usage-language-device-ko-v1.webp',
      durationSeconds: 22,
      sourceLanguage: 'ko',
    },
  },
};

export function getSiteHelpVideoMedia(
  kind: SiteHelpVideoKind,
  locale: SiteLocale,
  catalog: SiteHelpVideoCatalog = siteHelpVideoMedia,
): SiteHelpVideoMedia {
  return catalog[kind][locale] ?? catalog[kind].ko;
}

/** Home and Start prefer a real recording in the visitor's page language. */
export function getSiteHelpVideoEntryKind(
  locale: SiteLocale,
  catalog: SiteHelpVideoCatalog = siteHelpVideoMedia,
): 'walkthrough' | 'source-check' {
  if (catalog.walkthrough[locale]) return 'walkthrough';
  return catalog['source-check'][locale] ? 'source-check' : 'walkthrough';
}
