import assert from 'node:assert/strict';
import test from 'node:test';
import { createBitcoinProgressStore, parseBitcoinProgress, selectBitcoinResume } from '../src/lib/bitcoin-progress.ts';
import { bitcoinRecentTopic } from '../src/i18n/bitcoin-recent-topic.ts';
import { languageHref, LOCALES } from '../src/i18n/locales.ts';

const basic = 'btc-wallets-and-keys';
const topic = '/academy/bitcoin/topics/utxo-and-privacy';
const source = '/academy/bitcoin/wallets-and-keys?from=%2Fsearch%3Fq%3Dkeys%26shown%3D48#bitcoin-continue';
const contextualTopic = topic + '?' + new URLSearchParams({ from: source }) + '#topic-summary';

function fixture(denied = false) {
  let raw = JSON.stringify({ readIds: ['btc-money-and-trust'], lastVisitedId: basic });
  let blockedWrite = false;
  let writes = 0;
  const store = createBitcoinProgressStore(() => {
    if (denied) throw new Error('Storage unavailable');
    return { getItem: () => raw, setItem(_key: string, value: string) {
      writes++;
      if (blockedWrite) throw new Error('Storage unavailable');
      raw = value;
    } };
  });
  store.refresh();
  return { store, raw: () => raw, writes: () => writes, blockWrite() { blockedWrite = true; }, replace(value: string) { raw = value; } };
}

test('a recent topic survives reload with its basic and search return without marking any lesson read', () => {
  const page = fixture();
  page.store.visitTopic(contextualTopic);
  const saved = parseBitcoinProgress(page.raw());
  assert.deepEqual(saved, { readIds: ['btc-money-and-trust'], lastVisitedId: basic, recentTopic: { slug: 'utxo-and-privacy', href: contextualTopic } });
  assert.equal(selectBitcoinResume(saved), basic);
  const reloaded = createBitcoinProgressStore(() => ({ getItem: () => page.raw(), setItem() {} }));
  reloaded.refresh();
  assert.deepEqual(reloaded.getSnapshot(), { ...saved, storageAvailable: true });
  page.store.toggleRead(basic);
  assert.deepEqual(parseBitcoinProgress(page.raw()).recentTopic, { slug: 'utxo-and-privacy', href: contextualTopic });
});

test('only the latest published topic is stored, while unrelated parameters and fragments are discarded', () => {
  const page = fixture();
  page.store.visitTopic(topic + '?email=private%40example.com#private-note');
  assert.deepEqual(parseBitcoinProgress(page.raw()).recentTopic, { slug: 'utxo-and-privacy', href: topic + '#topic-summary' });
  page.store.visitTopic('/en/academy/bitcoin/topics/charts-and-data#topic-basic-reading-and-verifying');
  assert.deepEqual(parseBitcoinProgress(page.raw()).recentTopic, { slug: 'charts-and-data', href: '/en/academy/bitcoin/topics/charts-and-data#topic-basic-reading-and-verifying' });
  const before = page.raw();
  for (const invalid of ['https://evil.example' + topic, '//evil.example' + topic, topic + '/..', '/academy/bitcoin/topics/unknown-topic', topic + '?q=' + 'x'.repeat(4096)]) page.store.visitTopic(invalid);
  assert.equal(page.raw(), before);
  assert.equal(page.raw().includes('private'), false);
});

test('legacy or malformed saved topic data retains valid basic progress without a false continuation', () => {
  for (const recentTopic of [null, [], 'utxo-and-privacy', { slug: 'money-history', href: topic }, { slug: 'utxo-and-privacy', href: 'https://evil.example' + topic }]) {
    assert.deepEqual(parseBitcoinProgress(JSON.stringify({ readIds: [basic], lastVisitedId: basic, recentTopic })), { readIds: [basic], lastVisitedId: basic });
  }
});

test('denied storage keeps the latest topic in this tab and refresh cannot erase it', () => {
  const page = fixture(true);
  page.store.visitTopic(contextualTopic);
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot(), { readIds: [], lastVisitedId: null, recentTopic: { slug: 'utxo-and-privacy', href: contextualTopic }, storageAvailable: false });
  assert.equal(page.writes(), 0);
});

test('a blocked topic write remains usable in the current tab after subscription refresh', () => {
  const page = fixture();
  page.blockWrite();
  page.store.visitTopic(contextualTopic);
  page.store.refresh();
  assert.equal(page.store.getSnapshot().storageAvailable, false);
  assert.equal(page.store.getSnapshot().recentTopic?.href, contextualTopic);
  assert.equal(parseBitcoinProgress(page.raw()).recentTopic, undefined);
});

test('a basic-only change from another tab keeps a pending topic until a newer topic is saved', () => {
  const page = fixture();
  page.blockWrite();
  page.store.visitTopic(contextualTopic);
  const attempts = page.writes();
  page.replace(JSON.stringify({ readIds: [basic], lastVisitedId: basic }));
  page.store.refresh();
  assert.deepEqual(page.store.getSnapshot().readIds, [basic]);
  assert.equal(page.store.getSnapshot().recentTopic?.href, contextualTopic);
  assert.equal(page.store.getSnapshot().storageAvailable, false);

  const href = '/academy/bitcoin/topics/money-history#topic-summary';
  page.replace(JSON.stringify({ readIds: [basic], lastVisitedId: basic, recentTopic: { slug: 'money-history', href } }));
  page.store.refresh();
  assert.equal(page.store.getSnapshot().recentTopic?.href, href);
  assert.equal(page.store.getSnapshot().storageAvailable, true);
  assert.equal(page.writes(), attempts);
});

test('a published chain and search return stay usable in every destination language', () => {
  const target = '/academy/bitcoin/topics/cryptography-and-consensus';
  const first = '/academy/bitcoin/money-and-trust';
  const search = '/search?q=money&shown=48';
  const href = (prefix: string) => prefix + target + '?' + new URLSearchParams({
    from: prefix + first + '?' + new URLSearchParams({ from: prefix + search }) + '#bitcoin-continue',
    via: 'bitcoin-origins',
  }) + '#topic-summary';
  const page = fixture();
  page.store.visitTopic(href(''));
  const saved = parseBitcoinProgress(page.raw()).recentTopic;
  assert.equal(saved?.href, href(''));
  for (const locale of LOCALES) {
    const translated = bitcoinRecentTopic(languageHref(saved!.href, locale));
    assert.equal(translated?.href, href(locale === 'ko' ? '' : `/${locale}`));
  }
});

test('a fresh saved topic from another tab is retained when an explicit basic read mark is applied', () => {
  const page = fixture();
  const href = '/academy/bitcoin/topics/money-history#topic-summary';
  page.replace(JSON.stringify({ readIds: [], lastVisitedId: basic, recentTopic: { slug: 'money-history', href } }));
  page.store.markRead(basic);
  assert.deepEqual(JSON.parse(page.raw()), { readIds: [basic], lastVisitedId: basic, recentTopic: { slug: 'money-history', href } });
});
