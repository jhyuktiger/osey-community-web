import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSearchReturn, searchReturnState, SEARCH_RETURN_KEY } from '../src/lib/global-search-return.ts';
const valid = { url: '/support#faq-1', query: '노드', selectedId: 'guide-a', scroll: 240 };
test('rebuilds bounded history data and rejects malformed or mismatched origins', () => {
 assert.deepEqual(parseSearchReturn(valid, valid.url, ['guide-a']), valid);
 for (const value of [null, [], {}, { ...valid, scroll: Infinity }, { ...valid, query: 'x'.repeat(161) }, { ...valid, selectedId: 'missing' }]) assert.equal(parseSearchReturn(value, valid.url, ['guide-a']), null);
 assert.equal(parseSearchReturn(valid, '/support', ['guide-a']), null);
});
test('merges independent FAQ data without mutating input and bounds scroll', () => {
 const previous = { odysseyFaqBrowseV1: { query: 'faq' }, __NA: true };
 const merged = searchReturnState(previous, valid);
 assert.deepEqual(merged.odysseyFaqBrowseV1, previous.odysseyFaqBrowseV1);
 assert.deepEqual(merged[SEARCH_RETURN_KEY], valid);
 assert.equal(previous.__NA, true);
 assert.equal(parseSearchReturn({ ...valid, scroll: -1 }, valid.url, ['guide-a']), null);
 assert.equal(parseSearchReturn({ ...valid, scroll: 100001 }, valid.url, ['guide-a']), null);
});
test('history snapshot clear preserves FAQ and delegates Next markers to its patched API', () => {
 const state = searchReturnState({ __NA: true, _N: true, __PRIVATE_NEXTJS_INTERNALS_TREE: ['tree'], odysseyFaqBrowseV1: { openIds: ['faq-1'] }, [SEARCH_RETURN_KEY]: valid }, null);
 assert.deepEqual(state, { odysseyFaqBrowseV1: { openIds: ['faq-1'] } });
});
test('history payload permits only finite scroll and exact current result identity', () => {
 for (const scroll of [NaN, -Infinity, '24', null]) assert.equal(parseSearchReturn({ ...valid, scroll }, valid.url, ['guide-a']), null);
 assert.deepEqual(parseSearchReturn({ ...valid, extra: 'discard' }, valid.url, ['guide-a']), valid);
 assert.equal(parseSearchReturn({ ...valid, query: 12 }, valid.url, ['guide-a']), null);
});
