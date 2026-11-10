import assert from 'node:assert/strict';
import test from 'node:test';
import { bitcoinLessonConnections } from '../src/data/bitcoin-lesson-connections.ts';
import { bitcoinTopicConnections } from '../src/data/bitcoin-topic-connections.ts';
import catalogue from '../src/data/bitcoin-study-guides.json' with { type: 'json' };
import { bitcoinRelatedTopicHref as relatedHref, bitcoinTopicHref, bitcoinTopicReturn, translateBitcoinTopicOrigin } from '../src/i18n/bitcoin-topic-origin.ts';
import { languageHref } from '../src/i18n/locales.ts';

const locales = ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi'] as const;
const prefix = (locale: typeof locales[number]) => locale === 'ko' ? '' : `/${locale}`;
const basic = '/academy/bitcoin/wallets-and-keys';
const topic = '/academy/bitcoin/topics/utxo-and-privacy';
const withOrigin = (path: string, from: string, hash = '#topic-summary') => `${path}?${new URLSearchParams({ from })}${hash}`;
const returned = (href: string) => { const url = new URL(href, 'https://osey.app'); return bitcoinTopicReturn(url.pathname, url.search, url.hash); };
const withTrail = (path: string, from: string, via: readonly string[]) => `${path}?${new URLSearchParams({ from, via: via.join(',') })}#topic-summary`;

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

test('a published related-topic trail returns to the original basic lesson beyond its direct topic mapping', () => {
  const from = '/academy/bitcoin/money-and-trust?from=%2Fsearch%3Fq%3Dmoney%26shown%3D48#bitcoin-continue';
  const href = withTrail('/academy/bitcoin/topics/utxo-and-privacy', from, ['bitcoin-origins', 'cryptography-and-consensus']);
  assert.deepEqual(returned(href), { target: from, href, lessonSlug: 'money-and-trust', topicSlug: 'utxo-and-privacy' });
});

test('related navigation preserves the original lesson and search across successive legitimate topics', () => {
  const from = '/academy/bitcoin/money-and-trust?from=%2Fsearch%3Fq%3Dmoney%26shown%3D48#bitcoin-continue';
  const history = withOrigin('/academy/bitcoin/topics/money-history', from);
  const origins = relatedHref('ko', 'money-history', 'bitcoin-origins', history);
  assert.equal(origins, withOrigin('/academy/bitcoin/topics/bitcoin-origins', from));
  const crypto = relatedHref('ko', 'bitcoin-origins', 'cryptography-and-consensus', origins);
  assert.equal(crypto, withTrail('/academy/bitcoin/topics/cryptography-and-consensus', from, ['bitcoin-origins']));
  const utxo = relatedHref('ko', 'cryptography-and-consensus', 'utxo-and-privacy', crypto);
  assert.equal(utxo, withTrail('/academy/bitcoin/topics/utxo-and-privacy', from, ['bitcoin-origins', 'cryptography-and-consensus']));
  assert.equal(returned(utxo)?.target, from);
});

test('related-topic loops collapse to a bounded valid trail and retain the original basic return', () => {
  const from = '/academy/bitcoin/money-and-trust#bitcoin-continue';
  const myths = withTrail('/academy/bitcoin/topics/myths-and-limits', from, ['bitcoin-origins', 'cryptography-and-consensus', 'utxo-and-privacy', 'charts-and-data']);
  const backToCrypto = relatedHref('ko', 'myths-and-limits', 'cryptography-and-consensus', myths);
  assert.equal(backToCrypto, withTrail('/academy/bitcoin/topics/cryptography-and-consensus', from, ['bitcoin-origins']));
  assert.equal(returned(backToCrypto)?.target, from);
  const economicRole = withTrail('/academy/bitcoin/topics/economic-role', from, ['money-history']);
  assert.equal(relatedHref('ko', 'economic-role', 'money-history', economicRole), withOrigin('/academy/bitcoin/topics/money-history', from));
});

test('related-topic entries with absent, forged, stale, cross-locale or unrelated context keep the normal destination', () => {
  const destination = '/academy/bitcoin/topics/cryptography-and-consensus';
  const valid = withOrigin('/academy/bitcoin/topics/bitcoin-origins', '/academy/bitcoin/money-and-trust#bitcoin-continue');
  for (const current of [undefined, '/academy/bitcoin/topics/bitcoin-origins',
    withOrigin('/academy/bitcoin/topics/bitcoin-origins', '/search?q=money'),
    withOrigin('/academy/bitcoin/topics/bitcoin-origins', '/academy/bitcoin/wallets-and-keys#bitcoin-continue'),
    '/en' + valid, valid.replace('#topic-summary', '#other'),
  ]) assert.equal(relatedHref('ko', 'bitcoin-origins', 'cryptography-and-consensus', current), destination, current ?? 'no origin');
  assert.equal(relatedHref('ko', 'money-history', 'cryptography-and-consensus', valid), destination);
  assert.equal(relatedHref('ko', 'bitcoin-origins', 'custody-and-backups', valid), '/academy/bitcoin/topics/custody-and-backups');
});

test('topic trails reject forged first mappings, unrelated edges, duplicates and literal query or fragment aliases', () => {
  const from = '/academy/bitcoin/money-and-trust#bitcoin-continue';
  const crypto = '/academy/bitcoin/topics/cryptography-and-consensus';
  const valid = withTrail(crypto, from, ['bitcoin-origins']);
  const longTrail = Array.from({ length: 19 }, () => 'bitcoin-origins');
  for (const href of [
    withOrigin(crypto, from),
    withTrail(crypto, from, []), withTrail(crypto, from, ['money-history']),
    withTrail(crypto, from, ['bitcoin-origins', 'utxo-and-privacy']),
    withTrail(crypto, from, ['bitcoin-origins', 'cryptography-and-consensus']),
    withTrail(crypto, from, ['bitcoin-origins', 'upgrades-and-scaling', 'bitcoin-origins']),
    withTrail(crypto, from, ['not-published']), withTrail(crypto, from, longTrail),
    withTrail('/academy/bitcoin/topics/bitcoin-origins', from, ['money-history']),
    withTrail(crypto, '//evil.example' + from, ['bitcoin-origins']),
    withTrail(crypto, 'https://osey.app' + from, ['bitcoin-origins']),
    withTrail(crypto, '/en' + from, ['bitcoin-origins']),
    withTrail(crypto, '/academy/bitcoin/wallets-and-keys#bitcoin-continue', ['bitcoin-origins']),
    valid.replace('&via=', '&%76ia='), valid.replace('&via=', '&via=x&via='),
    valid.replace('&via=', '&from=x&via='), valid.replace('&via=', '&extra=x&via='),
    `${crypto}?via=bitcoin-origins&${new URLSearchParams({ from })}#topic-summary`,
    valid.replace('&via=bitcoin-origins', '&via=%62itcoin-origins'),
    valid.replace('#topic-summary', '#%74opic-summary'), valid.replace('#topic-summary', '#topic-summary#other'),
  ]) assert.equal(returned(href), null, href);
});

test('all language pairs preserve a graph-validated trail and translate both original return paths', () => {
  for (const source of locales) for (const target of locales) {
    const from = `${prefix(source)}/academy/bitcoin/money-and-trust?${new URLSearchParams({ from: `${prefix(source)}/search?q=money&shown=48` })}#bitcoin-continue`;
    const current = withTrail(`${prefix(source)}/academy/bitcoin/topics/utxo-and-privacy`, from, ['bitcoin-origins', 'cryptography-and-consensus']);
    const translatedFrom = `${prefix(target)}/academy/bitcoin/money-and-trust?${new URLSearchParams({ from: `${prefix(target)}/search?q=money&shown=48` })}#bitcoin-continue`;
    const expected = withTrail(`${prefix(target)}/academy/bitcoin/topics/utxo-and-privacy`, translatedFrom, ['bitcoin-origins', 'cryptography-and-consensus']);
    assert.equal(translateBitcoinTopicOrigin(current, target), expected, `${source} → ${target}`);
    assert.equal(languageHref(current, target), expected, `${source} → ${target} language menu`);
    assert.equal(returned(expected)?.target, translatedFrom);
  }
});

test('the small browser validation graph matches every published related-topic edge in the catalogue', () => {
  assert.deepEqual(bitcoinTopicConnections, Object.fromEntries(catalogue.map(guide => [guide.slug, guide.related])));
  for (const destinations of Object.values(bitcoinTopicConnections)) for (const destination of destinations)
    assert.ok(catalogue.some(guide => guide.slug === destination), `${destination} must be a published topic`);
});

test('each reachable published edge preserves a basic origin while every unrelated edge drops it in all locales', () => {
  // Discover paths from the real catalogue, independently of the browser validation graph.
  for (const locale of locales) for (const [id, firstTopics] of Object.entries(bitcoinLessonConnections)) {
    const from = `${prefix(locale)}/academy/bitcoin/${id.slice(4)}#bitcoin-continue`;
    const known = new Map(firstTopics.map(slug => [slug, withOrigin(`${prefix(locale)}/academy/bitcoin/topics/${slug}`, from)]));
    const pending = [...firstTopics];
    for (let index = 0; index < pending.length; index++) {
      const slug = pending[index], current = known.get(slug)!;
      const guide = catalogue.find(item => item.slug === slug)!;
      for (const candidate of catalogue) {
        const href = relatedHref(locale, slug, candidate.slug, current);
        const allowed = guide.related.includes(candidate.slug);
        assert.equal(returned(href)?.target ?? null, allowed ? from : null, `${locale} ${id}: ${slug} → ${candidate.slug}`);
        if (allowed && !known.has(candidate.slug)) {
          known.set(candidate.slug, href);
          pending.push(candidate.slug);
        }
      }
    }
  }
});
