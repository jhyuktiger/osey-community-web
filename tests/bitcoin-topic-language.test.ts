import assert from 'node:assert/strict';
import test from 'node:test';
import { LOCALES, languageHref } from '../src/i18n/locales.ts';
import { bitcoinTopicHref, bitcoinTopicReturn } from '../src/i18n/bitcoin-topic-origin.ts';

test('language choices retain a mapped basic continuation and original search across all seven locales', () => {
  for (const source of LOCALES) for (const target of LOCALES) {
    const sourcePrefix = source === 'ko' ? '' : `/${source}`;
    const targetPrefix = target === 'ko' ? '' : `/${target}`;
    const search = `${sourcePrefix}/search?` + new URLSearchParams({ q: '지갑 복구', shown: '48' });
    const basic = `${sourcePrefix}/academy/bitcoin/wallets-and-keys?` + new URLSearchParams({ from: search }) + '#bitcoin-answer';
    const topic = bitcoinTopicHref(source, 'wallets-and-keys', 'custody-and-backups', basic);
    const destination = new URL(languageHref(topic, target), 'https://osey.app');
    const back = bitcoinTopicReturn(destination.pathname, destination.search, destination.hash, target, 'custody-and-backups');
    assert.ok(back, `${source}→${target}: retain known basic origin`);
    const returned = new URL(back.target, 'https://osey.app');
    assert.equal(returned.pathname, `${targetPrefix}/academy/bitcoin/wallets-and-keys`);
    assert.equal(returned.hash, '#bitcoin-continue');
    const originalSearch = new URL(returned.searchParams.get('from')!, 'https://osey.app');
    assert.equal(originalSearch.pathname, `${targetPrefix}/search`);
    assert.equal(originalSearch.searchParams.get('q'), '지갑 복구');
    assert.equal(originalSearch.searchParams.get('shown'), '48');
  }
});

test('direct topic language changes retain normal navigation and never manufacture an origin', () => {
  for (const target of LOCALES) {
    const destination = new URL(languageHref('/academy/bitcoin/topics/custody-and-backups#topic-summary', target), 'https://osey.app');
    assert.equal(destination.search, '');
    assert.equal(bitcoinTopicReturn(destination.pathname, destination.search, destination.hash), null);
  }
});

test('language changes discard forged or unrelated basic origins rather than preserving redirects', () => {
  for (const origin of ['https://example.com/academy/bitcoin/wallets-and-keys#bitcoin-continue', '//example.com/', '/academy/bitcoin/what-is-bitcoin#bitcoin-continue']) {
    const current = '/academy/bitcoin/topics/custody-and-backups?' + new URLSearchParams({ from: origin }) + '#topic-summary';
    const destination = new URL(languageHref(current, 'vi'), 'https://osey.app');
    assert.equal(destination.origin, 'https://osey.app');
    assert.equal(destination.searchParams.has('from'), false);
  }
});
