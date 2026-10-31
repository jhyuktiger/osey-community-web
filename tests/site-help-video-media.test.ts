import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSiteHelpVideoMedia,
  siteHelpVideoMedia,
  type SiteHelpVideoCatalog,
} from '../src/i18n/site-help-video-media.ts';

const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;

test('current help clips retain their verified Korean source for every page language', () => {
  for (const locale of locales) {
    assert.deepEqual(getSiteHelpVideoMedia('walkthrough', locale), {
      src: '/media/site-walkthrough-v1.mp4',
      poster: '/media/site-walkthrough-v1.webp',
      durationSeconds: 22,
      sourceLanguage: 'ko',
    });
    assert.deepEqual(getSiteHelpVideoMedia('wallet-safety', locale), {
      src: '/media/wallet-safety-v1.mp4',
      poster: '/media/wallet-safety-v1.webp',
      durationSeconds: 20,
      sourceLanguage: 'ko',
    });
  }
});

test('an added language selects its own clip, poster, duration and source label only for that language and kind', () => {
  const english = {
    src: '/media/test-only-walkthrough-en.mp4',
    poster: '/media/test-only-walkthrough-en.webp',
    durationSeconds: 25,
    sourceLanguage: 'en',
  } as const;
  const catalog: SiteHelpVideoCatalog = {
    ...siteHelpVideoMedia,
    walkthrough: { ...siteHelpVideoMedia.walkthrough, en: english },
  };
  assert.equal(getSiteHelpVideoMedia('walkthrough', 'en', catalog), english);
  assert.equal(getSiteHelpVideoMedia('walkthrough', 'ko', catalog), siteHelpVideoMedia.walkthrough.ko);
  assert.equal(getSiteHelpVideoMedia('walkthrough', 'es', catalog), siteHelpVideoMedia.walkthrough.ko);
  assert.equal(getSiteHelpVideoMedia('wallet-safety', 'en', catalog), siteHelpVideoMedia['wallet-safety'].ko);
  assert.equal(getSiteHelpVideoMedia('walkthrough', 'en'), siteHelpVideoMedia.walkthrough.ko, 'test catalog does not mutate production entries');
});
