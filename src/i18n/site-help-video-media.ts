import type { SiteLocale } from './locales';

export type SiteHelpVideoKind = 'walkthrough' | 'wallet-safety';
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
};

export function getSiteHelpVideoMedia(
  kind: SiteHelpVideoKind,
  locale: SiteLocale,
  catalog: SiteHelpVideoCatalog = siteHelpVideoMedia,
): SiteHelpVideoMedia {
  return catalog[kind][locale] ?? catalog[kind].ko;
}
