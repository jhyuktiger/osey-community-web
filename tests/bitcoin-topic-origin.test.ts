import assert from 'node:assert/strict';
import test from 'node:test';
import { bitcoinLessonConnections } from '../src/data/bitcoin-lesson-connections.ts';
import { bitcoinTopicHref, bitcoinTopicReturn, translateBitcoinTopicOrigin } from '../src/i18n/bitcoin-topic-origin.ts';

const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;
const prefix = (locale: typeof locales[number]) => locale === 'ko' ? '' : `/${locale}`;
const basic = '/academy/bitcoin/wallets-and-keys';
const topic = '/academy/bitcoin/topics/utxo-and-privacy';
const withOrigin = (path: string, from: string, hash = '#topic-summary') => `${path}?${new URLSearchParams({ from })}${hash}`;
const returned = (href: string) => { const url = new URL(href, 'https://osey.app'); return bitcoinTopicReturn(url.pathname, url.search, url.hash); };

test('every published basic-topic pairing has a reloadable explicit return to its own continuation', () => {
  for (const locale of locales) for (const [id, topics] of Object.entries(bitcoinLessonConnections)) for (const slug of topics) {
    const lessonSlug = id.slice(4), path = `${prefix(locale)}/academy/bitcoin/${lessonSlug}`;
    const href = bitcoinTopicHref(locale, lessonSlug, slug);
    assert.equal(href, withOrigin(`${prefix(locale)}/academy/bitcoin/topics/${slug}`, `${path}#bitcoin-continue`));
    assert.deepEqual(returned(href), { target: `${path}#bitcoin-continue`, href, lessonSlug, topicSlug: slug });
  }
});

test('a validated original search survives basic to topic to continuation, including accepted same-article fragments', () => {
  for (const locale of locales) for (const hash of ['#bitcoin-summary', '#bitcoin-answer', '#bitcoin-continue']) {
    const path = prefix(locale) + basic, from = `${prefix(locale)}/search?q=%EB%85%B8%EB%93%9C+%26+keys&shown=48`;
    const source = `${path}?${new URLSearchParams({ from })}${hash}`;
    const href = bitcoinTopicHref(locale, 'wallets-and-keys', 'utxo-and-privacy', source);
    const expectedBasic = `${path}?${new URLSearchParams({ from })}#bitcoin-continue`;
    assert.equal(returned(href)?.target, expectedBasic, `${locale} ${hash}`);
    const back = new URL(returned(href)!.target, 'https://osey.app');
    assert.equal(back.searchParams.get('from'), from);
  }
});

test('plain, search, unmapped and cross-locale topic entries never invent a basic return', () => {
  for (const href of [topic, `${topic}#topic-summary`, withOrigin(topic, '/search?q=keys'),
    withOrigin(topic, '/academy/bitcoin/money-and-trust#bitcoin-continue'),
    withOrigin(topic, '/en' + basic + '#bitcoin-continue'),
    withOrigin('/en' + topic, basic + '#bitcoin-continue'),
    withOrigin(topic, '/academy/bitcoin/not-published#bitcoin-continue'),
    withOrigin('/academy/bitcoin/topics/not-published', basic + '#bitcoin-continue'),
  ]) assert.equal(returned(href), null, href);
  assert.equal(bitcoinTopicHref('ko', 'money-and-trust', 'utxo-and-privacy'), topic + '#topic-summary');
});

test('literal validation rejects redirects, path aliases, query aliases, overrides and excessive origin nesting', () => {
  const source = basic + '#bitcoin-continue';
  const valid = withOrigin(topic, source);
  for (const href of [
    withOrigin(topic, '//evil.example' + source), withOrigin(topic, 'https://osey.app' + source),
    withOrigin(topic, basic.replace('wallets-and-keys', '%77allets-and-keys') + '#bitcoin-continue'),
    withOrigin(topic, '/academy/bitcoin%2Fwallets-and-keys#bitcoin-continue'),
    withOrigin(topic, '/academy/../academy/bitcoin/wallets-and-keys#bitcoin-continue'),
    valid.replace('?from=', '?%66rom='), valid.replace('#topic-summary', '&from=%2Fsearch#topic-summary'),
    valid.replace('#topic-summary', '&%66rom=%2Fsearch#topic-summary'), valid.replace('#topic-summary', '&q=x#topic-summary'),
    withOrigin(topic, basic + '?%66rom=%2Fsearch#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch&from=%2Fsearch#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fen%2Fsearch#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%3Ffrom%3D%252Fsearch#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%3Fq%3Da%26q%3Db#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%3F%2571%3Dx#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%3Fshown%3D25#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch&q=x#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%23bad#bitcoin-continue'),
    withOrigin(topic, basic + '?from=%2Fsearch%3Fq%3D' + 'x'.repeat(161) + '#bitcoin-continue'),
    withOrigin(topic, basic + '#bitcoin-summary'), valid.replace('#topic-summary', '#other'),
    valid.replace('topics/', 'topics%2F'), valid.replace('?from=', '?from=%'),
  ]) assert.equal(returned(href), null, href);
  assert.equal(bitcoinTopicReturn(topic, new URL(valid, 'https://osey.app').search, '#topic-summary', 'en', 'utxo-and-privacy'), null);
  assert.equal(bitcoinTopicReturn(topic, new URL(valid, 'https://osey.app').search, '#topic-summary', 'ko', 'money-history'), null);
});

test('invalid source URLs cannot be laundered into the generated nested search origin', () => {
  for (const current of [
    '/en' + basic + '?from=%2Fen%2Fsearch#bitcoin-summary',
    '/academy/bitcoin/money-and-trust?from=%2Fsearch#bitcoin-summary',
    basic + '?from=%2Fsearch&from=%2Fsearch#bitcoin-summary',
    basic + '?%66rom=%2Fsearch#bitcoin-summary', basic + '?from=%2Fsearch#other',
    basic + '?from=%2Fsearch%3Ffrom%3D%252Fsearch#bitcoin-summary',
  ]) assert.equal(bitcoinTopicHref('ko', 'wallets-and-keys', 'utxo-and-privacy', current), withOrigin(topic, basic + '#bitcoin-continue'), current);
});

test('all language pairs translate the topic, exact basic and original search without extra recursion', () => {
  for (const source of locales) for (const target of locales) {
    const from = `${prefix(source)}/search?q=%EB%85%B8%EB%93%9C+%26+keys&shown=48`;
    const currentBasic = `${prefix(source)}${basic}?${new URLSearchParams({ from })}#bitcoin-answer`;
    const current = bitcoinTopicHref(source, 'wallets-and-keys', 'utxo-and-privacy', currentBasic);
    const translated = translateBitcoinTopicOrigin(current, target)!;
    const translatedBasic = `${prefix(target)}${basic}?${new URLSearchParams({ from: `${prefix(target)}/search?q=%EB%85%B8%EB%93%9C+%26+keys&shown=48` })}#bitcoin-continue`;
    assert.equal(translated, withOrigin(`${prefix(target)}${topic}`, translatedBasic), `${source} → ${target}`);
    assert.equal(translateBitcoinTopicOrigin(translated, source), current);
  }
  assert.equal(translateBitcoinTopicOrigin(withOrigin(topic, '/search?q=keys'), 'en'), null);
});
