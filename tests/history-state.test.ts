import assert from 'node:assert/strict';
import test from 'node:test';
import { externalHistoryData } from '../src/lib/history-state.ts';

test('external URL writes retain custom data without bypassing Next router notification', () => {
  const tree = { tree: ['root'], renderedSearch: '' };
  const state = { __NA: true, _N: true, __PRIVATE_NEXTJS_INTERNALS_TREE: tree, verification: 'keep', nested: { position: 4 } };
  const data = externalHistoryData(state);
  assert.deepEqual(data, { verification: 'keep', nested: { position: 4 } });
  assert.notEqual(data, state);
  assert.equal(state.__NA, true);
  assert.equal(state._N, true);
  assert.equal(state.__PRIVATE_NEXTJS_INTERNALS_TREE, tree);
});

test('missing and non-record history values produce usable external history data', () => {
  for (const value of [null, undefined, false, 0, 'history', ['item']]) {
    assert.deepEqual(externalHistoryData(value), {});
  }
});
