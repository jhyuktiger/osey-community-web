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
      src: '/media/usage-source-check-ko-v1.mp4',
      poster: '/media/usage-source-check-ko-v1.webp',
      durationSeconds: 23,
      sourceLanguage: 'ko',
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
      src: '/media/usage-node-comparison-ko-v1.mp4',
      poster: '/media/usage-node-comparison-ko-v1.webp',
      durationSeconds: 23,
      sourceLanguage: 'ko',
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
