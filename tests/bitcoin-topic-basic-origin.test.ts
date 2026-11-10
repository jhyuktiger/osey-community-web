import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES, languageHref } from '../src/i18n/locales.ts';
import { searchOriginDetail } from '../src/i18n/search-origin.ts';

const topic = '/academy/bitcoin/topics/charts-and-data';
const basic = '/academy/bitcoin/reading-and-verifying';
const prerequisite = '#topic-basic-reading-and-verifying';
const search = '/search?q=charts&shown=48';
const from = (target: string) => '?' + new URLSearchParams({ from: target });
const address = (value: string) => new URL(value, 'https://osey.app');
const prefix = (locale: string) => locale === 'ko' ? '' : '/' + locale;

test('search return still points to the original result after resuming at the mapped prerequisite', () => {
  const resumed = address(topic + from(search) + prerequisite);
  const result = searchOriginDetail(resumed.pathname, resumed.search, resumed.hash);
  assert.equal(result?.href, topic + from(search) + '#topic-summary');
  assert.equal(result?.target, search);
  assert.ok(result?.resultIds.includes('search-page-result-btc-topic-charts-and-data'));
  for (const invalid of ['#topic-basic-wallets-and-keys', '#topic-basic-%72eading-and-verifying', '#topic-section-1']) {
    assert.equal(searchOriginDetail(resumed.pathname, resumed.search, invalid), null, invalid);
  }
});

test('changing the basic lesson language translates both the topic and its one search origin', () => {
  for (const sourceLocale of LOCALES) for (const targetLocale of LOCALES) {
    const source = prefix(sourceLocale);
    const target = prefix(targetLocale);
    const detour = source + basic + from(source + topic + from(source + search) + prerequisite) + '#bitcoin-summary';
    const expected = target + basic + from(target + topic + from(target + search) + prerequisite) + '#bitcoin-summary';
    assert.equal(languageHref(detour, targetLocale), expected, sourceLocale + ' → ' + targetLocale);
  }
});

test('only a direct or search topic can link a mapped prerequisite back to its own source', async () => {
  const { bitcoinTopicBasicHref, bitcoinTopicBasicReturn } = await import('../src/i18n/bitcoin-topic-basic-origin.ts');
  const plain = basic + '#bitcoin-summary';
  for (const [entry, restored] of [
    [topic, topic + prerequisite],
    [topic + '#topic-section-2', topic + prerequisite],
    [topic + from(search) + '#topic-summary', topic + from(search) + prerequisite],
    [topic + from(search) + prerequisite, topic + from(search) + prerequisite],
  ]) {
    const href = bitcoinTopicBasicHref('ko', 'charts-and-data', 'reading-and-verifying', entry);
    assert.equal(href, basic + from(restored) + '#bitcoin-summary', entry);
    const url = address(href);
    assert.equal(bitcoinTopicBasicReturn(url.pathname, url.search, url.hash)?.target, restored, entry);
  }
  for (const entry of [undefined, '/en' + topic, '/academy/bitcoin/topics/myths-and-limits', topic + '?from=%2F%2Fevil.example#topic-summary',
    topic + '?%66rom=' + encodeURIComponent(search) + '#topic-summary',
    topic + from(basic + '#bitcoin-continue') + '#topic-summary',
  ]) {
    assert.equal(bitcoinTopicBasicHref('ko', 'charts-and-data', 'reading-and-verifying', entry), plain, entry ?? 'server fallback');
  }
});

test('prerequisite return rejects forged routes, mismatched mappings and recursive search origins', async () => {
  const { bitcoinTopicBasicReturn } = await import('../src/i18n/bitcoin-topic-basic-origin.ts');
  const valid = basic + from(topic + prerequisite) + '#bitcoin-summary';
  for (const candidate of [
    basic + from('//' + 'osey.app' + topic + prerequisite) + '#bitcoin-summary',
    basic + from('https://osey.app' + topic + prerequisite) + '#bitcoin-summary',
    basic + from('/en' + topic + prerequisite) + '#bitcoin-summary',
    basic + from(topic + '#topic-summary') + '#bitcoin-summary',
    basic + from(topic + '#topic-basic-wallets-and-keys') + '#bitcoin-summary',
    '/academy/bitcoin/wallets-and-keys' + from(topic + prerequisite) + '#bitcoin-summary',
    basic + from('/academy/bitcoin/topics/utxo-and-privacy' + prerequisite) + '#bitcoin-summary',
    basic + from(topic + from('/en' + search) + prerequisite) + '#bitcoin-summary',
    basic + from(topic + from('/search?q=a&from=' + encodeURIComponent(search)) + prerequisite) + '#bitcoin-summary',
    basic + from(topic + from(topic + prerequisite) + prerequisite) + '#bitcoin-summary',
    valid.replace('?from=', '?%66rom='), valid.replace('?from=', '?from=a&from='),
    valid.replace('#bitcoin-summary', '#other'),
  ]) {
    const url = address(candidate);
    assert.equal(bitcoinTopicBasicReturn(url.pathname, url.search, url.hash), null, candidate);
  }
});

test('rereading the basic answer and visiting its continuation retain the same explicit return', async () => {
  const { bitcoinTopicBasicReturn } = await import('../src/i18n/bitcoin-topic-basic-origin.ts');
  for (const hash of ['#bitcoin-answer', '#bitcoin-continue']) {
    const detour = address(basic + from(topic + prerequisite) + hash);
    assert.equal(bitcoinTopicBasicReturn(detour.pathname, detour.search, detour.hash)?.target, topic + prerequisite);
    assert.equal(languageHref(detour.pathname + detour.search + hash, 'en'), '/en' + basic + from('/en' + topic + prerequisite) + hash);
  }
});

test('browser Back restores only the saved prerequisite on its exact topic entry', async t => {
  const history = {
    state: { existing: true } as Record<string, unknown>,
    replaceState(state: Record<string, unknown>) { this.state = state; },
  };
  const browser = {
    location: address(topic),
    history,
  };
  Object.defineProperty(globalThis, 'window', { value: browser, configurable: true });
  t.after(() => Reflect.deleteProperty(globalThis, 'window'));
  const { rememberBitcoinTopicBasicHistoryTarget, getBitcoinTopicBasicHistoryTarget, clearBitcoinTopicBasicHistoryTarget } =
    await import('../src/lib/bitcoin-topic-basic-history.ts');
  const get = ({ pathname, search, hash }: URL) => getBitcoinTopicBasicHistoryTarget(pathname, search, hash);

  for (const topicEntry of [topic, topic + from(search) + '#topic-summary']) {
    browser.location = address(topicEntry);
    const href = basic + from(topic + (browser.location.search ? from(search) : '') + prerequisite) + '#bitcoin-summary';
    rememberBitcoinTopicBasicHistoryTarget(href);
    const sourceState = history.state;
    browser.location = address(href);
    history.state = {};
    assert.equal(get(browser.location), null);
    browser.location = address(topic + '#topic-section-1');
    history.state = sourceState;
    assert.equal(get(browser.location), null, 'another fragment cannot claim the saved target');

    browser.location = address(topicEntry);
    assert.equal(get(browser.location), prerequisite.slice(1));
    assert.equal(get(browser.location), prerequisite.slice(1), 'duplicate history events can resolve before focus lands');
    clearBitcoinTopicBasicHistoryTarget(browser.location.pathname, browser.location.search, browser.location.hash);
    assert.equal(get(browser.location), null);
    assert.deepEqual(history.state, { existing: true });
  }
});
