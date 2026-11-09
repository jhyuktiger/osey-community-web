import test from 'node:test';
import assert from 'node:assert/strict';

// Dynamic loading keeps the first RED about the missing behavior, not an import error.
const api = await import('../src/lib/faq-browse-state.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return { parseFaqBrowseState: undefined };
});
const parse = (value: unknown) => {
  assert.equal(typeof api.parseFaqBrowseState, 'function', 'FAQ browsing state has a bounded parser');
  return api.parseFaqBrowseState!(value);
};

test('FAQ history restores a bounded query, known category and open questions only', () => {
  assert.deepEqual(parse({ query: '노드', category: '노드', openIds: ['faq-9', 'faq-10'], originId: 'faq-9', hashId: 'faq-9' }), {
    query: '노드', category: '노드', openIds: ['faq-9', 'faq-10'], originId: 'faq-9', hashId: 'faq-9',
  });
  assert.deepEqual(parse({ query: 'x'.repeat(1000), category: 'private category', openIds: ['faq-1', 'faq-1', 'faq-20', 'faq-21', 'faq-0', 'faq-01', 'javascript:alert(1)', 9], originId: 'faq-21', inquiry: 'private text' }), {
    query: 'x'.repeat(160), category: '전체', openIds: ['faq-1', 'faq-20'], originId: null, hashId: null,
  });
});

test('malformed or outdated FAQ history does not replace usable defaults', () => {
  for (const value of [null, undefined, [], 'private text', 42, {}, { query: 1, category: '전체', openIds: [] }, { query: '', category: null, openIds: [] }, { query: '', category: '전체', openIds: 'faq-9' }]) {
    assert.equal(parse(value), null);
  }
});

test('restoration never retains arbitrary inquiry fields or invalid origin focus targets', () => {
  assert.deepEqual(parse({ query: '', category: '가입·구독', openIds: ['faq-6'], originId: 'inquiry', inquiryText: 'do not retain', __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: { secret: 'do not copy' } }), {
    query: '', category: '가입·구독', openIds: ['faq-6'], originId: null, hashId: null,
  });
  const openIds = Array.from({ length: 10000 }, (_, index) => `faq-${index + 1}`);
  const restored = parse({ query: '', category: '전체', openIds, originId: 'faq-9' });
  assert.equal(restored?.openIds.length, 20, 'only published FAQ IDs can reopen');
});

test('only a validated FAQ hash can identify the entry whose later edits should return', () => {
  assert.equal(parse({ query: '노드', category: '노드', openIds: ['faq-9'], hashId: 'faq-9' })?.hashId, 'faq-9');
  for (const hashId of ['faq-21', 'inquiry', {}, '#faq-9']) {
    assert.equal(parse({ query: '', category: '전체', openIds: [], hashId })?.hashId, null);
  }
});


test('a saved FAQ query handoff identifies later edits without retaining unbounded or unsafe markers', () => {
  const base = { query: 'later draft', category: '전체', openIds: [], originId: null, hashId: null };
  assert.deepEqual(parse({ ...base, handoffQuery: '  node  ' }), { ...base, handoffQuery: 'node' });
  assert.deepEqual(parse({ ...base, handoffQuery: 'x'.repeat(200) }), { ...base, handoffQuery: 'x'.repeat(160) });
  for (const handoffQuery of ['', ' ', 9, {}, 'node\u0000wallet']) assert.deepEqual(parse({ ...base, handoffQuery }), base);
});

test('all-question entry marker preserves its edited state through validated history only', () => {
  const edited = { query: 'later draft', category: '노드', openIds: ['faq-9'], originId: null, hashId: null, view: 'all' as const };
  assert.deepEqual(parse({ ...edited, handoffView: 'all' }), { ...edited, handoffView: 'all' });
  for (const handoffView of ['featured', 'ALL', {}, 1]) assert.deepEqual(parse({ ...edited, handoffView }), edited);
});
