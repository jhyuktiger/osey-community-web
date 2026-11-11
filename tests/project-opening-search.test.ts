import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

test('the project introduction remains searchable while the unconfirmed opening is unpublished', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [] });
  assert.equal(searchContent(index, 'ODYSSEY 프로젝트 소개').find(item => item.id === 'page-about')?.href, '/about');
  for (const query of ['1월 15일경', '공식 오픈']) {
    assert.ok(!searchContent(index, query).some(item => item.id === 'page-about'), query);
  }
});
