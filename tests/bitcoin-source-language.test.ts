import assert from 'node:assert/strict';
import test from 'node:test';
import { bitcoinAllSources, bitcoinStudySource } from '../src/data/bitcoin-study.ts';

test('linked source language follows the destination document independently of Korean titles', () => {
  assert.equal(bitcoinStudySource('bitcoin-whitepaper')?.originalLanguage, 'en');
  assert.equal(bitcoinStudySource('bitcoin-transaction-weight')?.originalLanguage, 'en');
  assert.equal(bitcoinStudySource('money-creation')?.originalLanguage, 'en');
  assert.equal(bitcoinStudySource('my-first-bitcoin-curriculum')?.originalLanguage, 'en');
  assert.equal(bitcoinStudySource('atomic-bitcoin-community')?.originalLanguage, 'ko-en');
  assert.equal(bitcoinAllSources.length, 30);
});
