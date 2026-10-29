import test from 'node:test';
import assert from 'node:assert/strict';
import { languageHref, type SiteLocale } from '../src/i18n/locales.ts';

test('the static not-found shell changes language through a working locale home', () => {
  const homes: [SiteLocale, string][] = [
    ['ko', '/'], ['en', '/en'], ['zh-CN', '/zh-CN'], ['ja', '/ja'],
    ['es', '/es'], ['id', '/id'], ['vi', '/vi'],
  ];
  for (const current of ['/_not-found', '/404', '/404/', '/en/_not-found', '/vi/404?q=missing#content']) {
    for (const [locale, home] of homes) assert.equal(languageHref(current, locale), home, `${current} → ${locale}`);
  }
});

test('not-found recovery leaves ordinary detail paths and their context intact', () => {
  assert.equal(languageHref('/guides/404?q=missing#content', 'en'), '/en/guides/404?q=missing#content');
  assert.equal(languageHref('/academy/01?q=node#lesson-summary', 'vi'), '/vi/academy/01?q=node#lesson-summary');
});
