import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { bitcoinAllSources, bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';

async function sourceReadings() {
  const module = new URL('../src/data/bitcoin-source-reading.ts', import.meta.url);
  assert.ok(existsSync(module), 'source cards need a real source-to-reading helper');
  return (await import(module.href)).bitcoinSourceReadings as (sourceId: string) => { title: string; href: string }[];
}

// Hand-checked reverse relations: starter order first, then the published topic order.
const relations: [string, string[], string[]][] = [
  ['bitcoin-whitepaper', ['money-and-trust', 'reading-and-verifying'], ['money-history', 'bitcoin-origins', 'cryptography-and-consensus', 'myths-and-limits', 'reading-books-and-research']],
  ['bitcoin-how-it-works', ['money-and-trust', 'wallets-and-keys'], []],
  ['bitcoin-faq', ['what-is-bitcoin', 'blocks-miners-and-nodes', 'transactions-and-fees'], ['bitcoin-origins', 'economic-role']],
  ['bitcoin-block-chain', ['blocks-miners-and-nodes', 'reading-and-verifying'], ['cryptography-and-consensus', 'energy-and-mining']],
  ['bitcoin-transactions', ['transactions-and-fees'], ['cryptography-and-consensus', 'utxo-and-privacy']],
  ['bitcoin-transaction-weight', ['transactions-and-fees'], ['utxo-and-privacy', 'upgrades-and-scaling']],
  ['bitcoin-wallet-security', ['wallets-and-keys', 'risks-and-scams'], ['custody-and-backups', 'gifts-and-communities']],
  ['bitcoin-safety', ['what-is-bitcoin', 'blocks-miners-and-nodes', 'transactions-and-fees', 'lightning-payments', 'risks-and-scams'], ['saving-and-risk', 'volatility-and-bias', 'myths-and-limits', 'economic-role', 'payments-and-refunds', 'merchants-and-records']],
  ['bitcoin-scams', ['wallets-and-keys', 'risks-and-scams'], ['myths-and-limits', 'gifts-and-communities']],
  ['lightning-introduction', ['lightning-payments'], ['upgrades-and-scaling']],
  ['lightning-routing', ['lightning-payments', 'reading-and-verifying'], ['lightning-in-practice']],
  ['lightning-errors', ['lightning-payments'], ['lightning-in-practice']],
  ['atomic-bitcoin-community', [], ['reading-books-and-research', 'gifts-and-communities']],
  ['money-creation', [], ['money-history']],
  ['bitcoin-development', [], ['bitcoin-origins', 'reading-books-and-research']],
  ['bitcoin-privacy', [], ['utxo-and-privacy', 'charts-and-data']],
  ['dca-definition', [], ['saving-and-risk']],
  ['sec-bitcoin-etp', [], ['saving-and-risk', 'volatility-and-bias', 'charts-and-data', 'policy-and-institutions']],
  ['cambridge-energy', [], ['charts-and-data', 'energy-and-mining']],
  ['cambridge-emissions', [], ['energy-and-mining']],
  ['bitcoin-taproot', [], ['upgrades-and-scaling']],
  ['rgb-project', [], ['upgrades-and-scaling']],
  ['us-bitcoin-reserve', [], ['policy-and-institutions']],
  ['fidelity-bitcoin-first', [], ['reading-books-and-research', 'economic-role']],
  ['bitcoin-hd-wallets', [], ['custody-and-backups']],
  ['bitcoin-seed-phrases', [], ['custody-and-backups']],
  ['lightning-invoices', [], ['lightning-in-practice', 'payments-and-refunds']],
  ['bitcoin-businesses', [], ['payments-and-refunds', 'merchants-and-records']],
  ['softwar-thesis', [], ['reading-books-and-research']],
  ['my-first-bitcoin-curriculum', [], ['reading-books-and-research']],
];

test('all thirty sources return only their actual named readings in starter-then-topic order', async () => {
  const bitcoinSourceReadings = await sourceReadings();
  assert.deepEqual(relations.map(([id]) => id), bitcoinAllSources.map(source => source.id));
  for (const [id, starters, topics] of relations) {
    const expected = [
      ...starters.map(slug => ({ title: bitcoinLessons.find(lesson => lesson.slug === slug)!.title, href: `/academy/bitcoin/${slug}#bitcoin-summary` })),
      ...topics.map(slug => ({ title: bitcoinStudyGuides.find(guide => guide.slug === slug)!.title, href: `/academy/bitcoin/topics/${slug}#topic-summary` })),
    ];
    assert.deepEqual(bitcoinSourceReadings(id), expected, id);
    assert.equal(new Set(bitcoinSourceReadings(id).map(reading => reading.href)).size, expected.length, `${id}: no duplicate destinations`);
  }
});

test('a single-source reading stays singular and unknown or unrelated source IDs have no matches', async () => {
  const bitcoinSourceReadings = await sourceReadings();
  assert.deepEqual(bitcoinSourceReadings('bitcoin-hd-wallets'), [{
    title: '기기 하나에 의존하지 않는 보관은 어떻게 생각할까요?',
    href: '/academy/bitcoin/topics/custody-and-backups#topic-summary',
  }]);
  for (const id of ['', 'unknown-source', 'bitcoin', 'Bitcoin-hd-wallets', 'bitcoin-hd-wallets#abstract']) {
    assert.deepEqual(bitcoinSourceReadings(id), [], id);
  }
  assert.equal(bitcoinSourceReadings('bitcoin-hd-wallets').some(reading => reading.href.includes('wallets-and-keys')), false);
});

test('repeated source IDs and duplicate catalogue rows cannot duplicate a reading or mutate the catalogues', async () => {
  const bitcoinSourceReadings = await sourceReadings();
  const lesson = bitcoinLessons[0];
  const guide = bitcoinStudyGuides[0];
  const lessonSources = [...lesson.sourceIds];
  const guideSources = [...guide.sourceIds];
  const before = JSON.stringify({ bitcoinLessons, bitcoinStudyGuides, bitcoinAllSources });
  const expected = bitcoinSourceReadings('bitcoin-whitepaper');
  try {
    lesson.sourceIds.push('bitcoin-whitepaper');
    guide.sourceIds.push('bitcoin-whitepaper');
    bitcoinLessons.push(lesson);
    bitcoinStudyGuides.push(guide);
    const duplicated = JSON.stringify({ bitcoinLessons, bitcoinStudyGuides, bitcoinAllSources });
    assert.deepEqual(bitcoinSourceReadings('bitcoin-whitepaper'), expected);
    assert.equal(JSON.stringify({ bitcoinLessons, bitcoinStudyGuides, bitcoinAllSources }), duplicated, 'lookup must not change source data or metadata');
  } finally {
    bitcoinLessons.pop();
    bitcoinStudyGuides.pop();
    lesson.sourceIds.splice(0, lesson.sourceIds.length, ...lessonSources);
    guide.sourceIds.splice(0, guide.sourceIds.length, ...guideSources);
  }
  assert.equal(JSON.stringify({ bitcoinLessons, bitcoinStudyGuides, bitcoinAllSources }), before);
});
