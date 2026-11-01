import assert from 'node:assert/strict';
import test from 'node:test';
import * as helpData from '../src/data/site-help-videos.ts';
import {
  getSiteHelpVideoEntryKind,
  getSiteHelpVideoMedia,
  siteHelpVideoMedia,
  type SiteHelpVideoCatalog,
} from '../src/i18n/site-help-video-media.ts';

const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;

test('site entry retains the Korean overview and selects the supplied recording for each other page language', () => {
  const before = structuredClone(siteHelpVideoMedia);
  const expected = ['walkthrough', 'source-check', 'source-check', 'source-check', 'source-check', 'source-check', 'source-check'];
  for (const [index, locale] of locales.entries()) assert.equal(getSiteHelpVideoEntryKind(locale), expected[index], locale);
  assert.deepEqual(siteHelpVideoMedia, before);
});

test('a future overview recording in the exact page language takes priority over the source-check entry', () => {
  const overview = { src: '/media/test-only-overview-en.mp4', poster: '/media/test-only-overview-en.webp', durationSeconds: 29, sourceLanguage: 'en' } as const;
  const catalog: SiteHelpVideoCatalog = { ...siteHelpVideoMedia, walkthrough: { ...siteHelpVideoMedia.walkthrough, en: overview } };
  const before = structuredClone(catalog);
  assert.equal(getSiteHelpVideoEntryKind('en', catalog), 'walkthrough');
  assert.equal(getSiteHelpVideoEntryKind('es', catalog), 'source-check', 'another language overview cannot replace a supplied exact-language recording');
  assert.equal(getSiteHelpVideoEntryKind('ko', catalog), 'walkthrough');
  assert.deepEqual(catalog, before);
  assert.equal(getSiteHelpVideoEntryKind('en'), 'source-check', 'an injected catalog cannot mutate production selection');
});

test('site entry falls back to the existing Korean overview when neither topic has a recording in the page language', () => {
  const catalog: SiteHelpVideoCatalog = { ...siteHelpVideoMedia, 'source-check': { ko: siteHelpVideoMedia['source-check'].ko } };
  const before = structuredClone(catalog);
  for (const locale of locales) assert.equal(getSiteHelpVideoEntryKind(locale, catalog), 'walkthrough', locale);
  assert.deepEqual(catalog, before);
});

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


const usageKinds = ['source-check', 'term-help', 'node-comparison', 'staking-period', 'academy-learning', 'search-inquiry', 'language-device'] as const;

test('site usage order is separate from lecture episodes and contains the seven received feature clips', () => {
  assert.deepEqual(helpData.siteHelpVideoSeries, usageKinds);
  assert.equal(new Set(helpData.siteHelpVideoSeries).size, 7);
  assert.equal(helpData.siteHelpVideoSeries[0], 'source-check');
  assert.equal(helpData.siteHelpVideoSeries.at(-1), 'language-device');
  assert.ok(!helpData.siteHelpVideoSeries.includes('walkthrough' as never));
  assert.ok(!helpData.siteHelpVideoSeries.includes('wallet-safety' as never));
});

test('source-check selects each received language recording with its matching poster, duration and actual audio label', () => {
  const durations = [23, 22, 22, 24, 23, 23, 20];
  const sources = new Set<string>();
  const posters = new Set<string>();
  for (const [index, locale] of locales.entries()) {
    const media = getSiteHelpVideoMedia('source-check', locale);
    assert.deepEqual(media, {
      src: `/media/usage-source-check-${locale}-v2.mp4`,
      poster: `/media/usage-source-check-${locale}-v2.webp`,
      durationSeconds: durations[index],
      sourceLanguage: locale,
    });
    assert.equal(media, siteHelpVideoMedia['source-check'][locale]);
    sources.add(media.src);
    posters.add(media.poster);
  }
  assert.equal(sources.size, 7);
  assert.equal(posters.size, 7);
});

test('node comparison selects each corrected recording including the Japanese v3 with its own poster and audio label', () => {
  const durations = [25, 25, 26, 29, 26, 28, 24];
  for (const [index, locale] of locales.entries()) {
    const version = locale === 'ja' ? 'v3' : 'v2';
    assert.deepEqual(getSiteHelpVideoMedia('node-comparison', locale), {
      src: `/media/usage-node-comparison-${locale}-${version}.mp4`,
      poster: `/media/usage-node-comparison-${locale}-${version}.jpg`,
      durationSeconds: durations[index],
      sourceLanguage: locale,
    });
  }
});

test('the five remaining usage features select their supplied recording, poster, duration and audio label in each page language', () => {
  const durations = {
    'term-help': [20, 20, 18, 21, 20, 19, 18],
    'staking-period': [23, 24, 23, 26, 24, 25, 22],
    'academy-learning': [22, 21, 21, 24, 21, 24, 21],
    'search-inquiry': [24, 22, 24, 26, 25, 26, 22],
    'language-device': [22, 22, 22, 24, 22, 23, 22],
  };
  const urls = new Set<string>();
  for (const kind of Object.keys(durations) as (keyof typeof durations)[]) {
    for (const [index, locale] of locales.entries()) {
      const media = getSiteHelpVideoMedia(kind, locale);
      assert.deepEqual(media, {
        src: `/media/usage-${kind}-${locale}-v2.mp4`,
        poster: `/media/usage-${kind}-${locale}-v2.jpg`,
        durationSeconds: durations[kind][index],
        sourceLanguage: locale,
      });
      assert.equal(media, siteHelpVideoMedia[kind][locale]);
      urls.add(media.src);
    }
    assert.doesNotMatch(helpData.helpVideos[kind].title, /EP\.?[0-9]/i);
    assert.ok(helpData.helpVideos[kind].description.trim());
  }
  assert.equal(urls.size, 35);
  assert.equal(helpData.helpVideos['source-check'].guideHref, '/guides/reading-sources#section-1');
  assert.equal(helpData.helpVideos['term-help'].guideHref, '/about#ecosystem');
  assert.equal(helpData.helpVideos['node-comparison'].guideHref, '/nodes#node-selection-title');
  assert.equal(helpData.helpVideos['staking-period'].guideHref, '/staking#staking-selection-title');
  assert.equal(helpData.helpVideos['academy-learning'].guideHref, '/academy#curriculum-title');
  assert.equal(helpData.helpVideos['search-inquiry'].guideHref, '/search');
  assert.equal(helpData.helpVideos['language-device'].guideHref, '/start');
});

test('an updated language recording of one usage feature cannot replace another feature or mutate production selection', () => {
  const localized = {
    src: '/media/test-only-terms-ja.mp4', poster: '/media/test-only-terms-ja.webp',
    durationSeconds: 27, sourceLanguage: 'ja',
  } as const;
  const catalog: SiteHelpVideoCatalog = {
    ...siteHelpVideoMedia,
    'term-help': { ...siteHelpVideoMedia['term-help'], ja: localized },
  };
  assert.equal(getSiteHelpVideoMedia('term-help', 'ja', catalog), localized);
  assert.equal(getSiteHelpVideoMedia('term-help', 'en', catalog), siteHelpVideoMedia['term-help'].en);
  assert.equal(getSiteHelpVideoMedia('source-check', 'ja', catalog), siteHelpVideoMedia['source-check'].ja);
  assert.equal(getSiteHelpVideoMedia('term-help', 'ja'), siteHelpVideoMedia['term-help'].ja);
});
