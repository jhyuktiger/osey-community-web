import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { LOCALES, languageHref, type SiteLocale } from '../src/i18n/locales.ts';
import { translateData } from '../scripts/localize-source.mjs';

const dictionaries = Object.fromEntries(LOCALES.map(locale => [locale, locale === 'ko' ? {} : JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'))]));
const categoryCases = [
  { korean: '프로젝트', ids: ['01', '02'] },
  { korean: 'ODS·참여', ids: ['03', '04', '05', '06'] },
  { korean: '사업 구상', ids: ['07', '08'] },
];
const label = (locale: SiteLocale, korean: string): string => locale === 'ko' ? korean : dictionaries[locale][korean];
const prefix = (locale: SiteLocale) => locale === 'ko' ? '' : `/${locale}`;

test('language switch keeps the same Academy lesson membership for every category and seven-language direction', () => {
  for (const source of LOCALES) for (const target of LOCALES) for (const category of categoryCases) {
    const input = `${prefix(source)}/academy?${new URLSearchParams({ q: 'node & ODS', category: label(source, category.korean) })}#curriculum-title`;
    const actual = languageHref(input, target);
    const url = new URL(actual, 'https://osey.app');
    assert.equal(url.pathname, `${prefix(target)}/academy`);
    assert.equal(url.searchParams.get('category'), label(target, category.korean), `${source} → ${target}: ${category.korean}`);
    assert.equal(url.searchParams.get('q'), 'node & ODS');
    assert.equal(url.hash, '#curriculum-title');
    // The dictionaries and generated lesson data define the real catalog's
    // accepted labels. The URL must still select these independently known IDs.
    const catalog = (target === 'ko' ? lessons : translateData(lessons, target, dictionaries[target])) as typeof lessons;
    assert.deepEqual(catalog.filter((lesson: { category: string }) => lesson.category === url.searchParams.get('category')).map((lesson: { id: string }) => lesson.id), category.ids);
    assert.equal(languageHref(actual, source), input, `round trip ${source} → ${target} → ${source}`);
  }
});

test('a lesson language switch carries its filtered Academy origin and existing reading context together', () => {
  for (const source of LOCALES) for (const target of LOCALES) {
    const from = `${prefix(source)}/academy?${new URLSearchParams({ q: 'ODS', category: label(source, 'ODS·참여') })}`;
    const input = `${prefix(source)}/academy/05?${new URLSearchParams({ from, learning: 'overview' })}#lesson-summary`;
    const actual = languageHref(input, target);
    const url = new URL(actual, 'https://osey.app');
    const origin = new URL(url.searchParams.get('from')!, 'https://osey.app');
    assert.equal(url.pathname, `${prefix(target)}/academy/05`);
    assert.equal(url.searchParams.get('learning'), 'overview');
    assert.equal(url.hash, '#lesson-summary');
    assert.equal(origin.pathname, `${prefix(target)}/academy`);
    assert.equal(origin.searchParams.get('q'), 'ODS');
    assert.equal(origin.searchParams.get('category'), label(target, 'ODS·참여'));
    assert.equal(languageHref(actual, source), input);
  }
});

test('unknown, ambiguous and wrong-source categories cannot become a valid target filter', () => {
  for (const input of [
    '/academy?category=unknown',
    '/academy/../academy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC',
    '/%61cademy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC',
    '/academy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC&category=ODS%C2%B7%EC%B0%B8%EC%97%AC',
    '/academy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC&category=unknown',
    '/en/academy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC',
    '/academy?category=ODS%20and%20Participation',
    '/academy?category=__proto__',
    '/academy?category=%00ODS%C2%B7%EC%B0%B8%EC%97%AC',
    '/academy?category=%E0%A4%A',
  ]) {
    const url = new URL(languageHref(input, 'ja'), 'https://osey.app');
    assert.equal(url.searchParams.has('category'), false, input);
  }
  const guides = new URL(languageHref('/guides?q=nodes&topic=nodes&category=ODS%C2%B7%EC%B0%B8%EC%97%AC#guide-list', 'en'), 'https://osey.app');
  assert.equal(guides.searchParams.has('category'), false, 'Academy categories do not change other catalog contracts');
  assert.equal(guides.searchParams.get('topic'), 'nodes');
  assert.equal(guides.searchParams.get('q'), 'nodes');
  assert.equal(guides.hash, '#guide-list');
});

test('category preservation does not widen unsafe navigation or recursive origin boundaries', () => {
  for (const input of ['//evil.test/academy?category=ODS%C2%B7%EC%B0%B8%EC%97%AC', '/\\evil.test/academy', '/academy\u0000?category=ODS%C2%B7%EC%B0%B8%EC%97%AC']) {
    assert.equal(languageHref(input, 'en'), '/en');
  }
  const input = '/academy/05?from=https%3A%2F%2Fevil.test%2Facademy%3Fcategory%3DProject&learning=unknown#lesson-summary';
  assert.equal(languageHref(input, 'en'), '/en/academy/05#lesson-summary');
  const nested = '/academy/05?' + new URLSearchParams({ from: '/academy?' + new URLSearchParams({ category: 'ODS·참여', from: '/academy?category=프로젝트' }) });
  const target = new URL(languageHref(nested, 'en'), 'https://osey.app');
  const origin = new URL(target.searchParams.get('from')!, 'https://osey.app');
  assert.equal(origin.searchParams.get('category'), 'ODS and Participation');
  assert.equal(origin.searchParams.has('from'), false, 'the existing one-level origin limit remains');
});
