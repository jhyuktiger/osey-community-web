import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

test('summit and Dubai queries find the existing project introduction without adding a duplicate default page', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [] });
  for (const query of ['두바이', '서밋', 'Dubai summit', '迪拜峰会', 'ドバイ', 'hội nghị Dubai', 'cumbre Dubái', 'KTT Dubai']) {
    const result = searchContent(index, query).find(item => item.id === 'page-about');
    assert.ok(result, `${query}: the project recap is discoverable`);
    assert.equal(result.href, '/about');
  }
  assert.equal(index.filter(item => item.id === 'page-about').length, 1);
  assert.equal(index.filter(item => item.id.startsWith('page-')).length, 10, 'the ten base starting pages retain their existing identities');
  assert.equal(searchContent(index, '').find(item => item.id === 'page-about')?.href, '/about');
});
