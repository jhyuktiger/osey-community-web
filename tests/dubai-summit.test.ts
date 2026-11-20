import assert from 'node:assert/strict';
import test from 'node:test';
import { dubaiSummitCopy, dubaiSummitSearchContent, getDubaiSummit } from '../src/i18n/dubai-summit.ts';

const expected = {
  ko: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd228061b39ad73277667e5a?source=copy_link',
  en: 'https://global-odyssey.notion.site/ODYSSEY-Global-VIP-Node-Leaders-Summit-Dubai-Event-Highlights-Recap-415f7eb8fd2280eba43ecab944c45423?source=copy_link',
  'zh-CN': 'https://global-odyssey.notion.site/ODYSSEY-VIP-411f7eb8fd22808f852df4595fe82c80?source=copy_link',
  ja: 'https://global-odyssey.notion.site/ODYSSEY-VIP-415f7eb8fd2280959cc1c8e4ab492c63?source=copy_link',
  vi: 'https://global-odyssey.notion.site/ODYSSEY-H-i-ngh-Th-l-nh-Node-VIP-To-n-c-u-t-i-Dubai-Nh-n-l-i-nh-ng-kho-nh-kh-c-n-i-b-t-415f7eb8fd228028881bec0fe497346b?source=copy_link',
} as const;

test('the five supplied recap links retain their exact language, page ID and copy-link query', () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'vi'] as const) {
    const recap = getDubaiSummit(locale);
    assert.equal(recap.href, expected[locale], locale);
    assert.equal(recap.sourceLanguage, locale, locale);
    assert.equal(recap.isFallback, false, locale);
    const url = new URL(recap.href);
    assert.equal(url.protocol, 'https:');
    assert.equal(url.hostname, 'global-odyssey.notion.site');
    assert.equal(url.search, '?source=copy_link');
    assert.equal(url.hash, '');
    assert.equal(url.username + url.password + url.port, '');
  }
});

test('Spanish and Indonesian reuse the supplied English recap with truthful source metadata', () => {
  for (const locale of ['es', 'id'] as const) {
    const recap = getDubaiSummit(locale);
    assert.equal(recap.href, expected.en);
    assert.equal(recap.sourceLanguage, 'en');
    assert.equal(recap.isFallback, true);
    assert.equal(recap.title, dubaiSummitCopy(locale).title);
    assert.notEqual(recap.homeLabel, dubaiSummitCopy('en').homeLabel);
  }
});

test('all seven locales provide modest visible copy and discoverable event aliases without unsupported claims', () => {
  for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const) {
    const copy = dubaiSummitCopy(locale);
    for (const field of ['title', 'navigationLabel', 'homeLabel', 'description', 'linkLabel', 'newTabLabel'] as const) {
      assert.ok(copy[field].trim(), `${locale}.${field}`);
      if (locale !== 'ko') assert.doesNotMatch(copy[field], /[가-힣]/, `${locale}.${field}`);
    }
    const search = dubaiSummitSearchContent(locale);
    assert.ok(search.text.includes(copy.title));
    assert.ok(search.text.includes(copy.description));
    for (const alias of ['두바이', '서밋', 'Dubai summit', '迪拜峰会', 'ドバイ', 'hội nghị Dubai', 'cumbre Dubái', 'KTT Dubai']) {
      assert.ok(search.text.includes(alias), `${locale}: ${alias}`);
    }
    assert.deepEqual(search.sources, [copy.title, copy.description], 'source excerpts use the same visible text');
    assert.doesNotMatch(Object.values(copy).join(' '), /\d|보장|수익|상장|guarantee|profit|attendees|official launch/i);
  }
});
