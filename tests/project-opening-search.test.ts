import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

test('the planned opening is discoverable by its visible date and keeps an estimated project-only explanation', () => {
  const index = createSearchIndex({ guides: [], lessons: [], faqs: [] });
  for (const query of ['1월 15일', '공식 오픈']) {
    const result = searchContent(index, query).find(item => item.id === 'page-about');
    assert.ok(result, query);
    assert.equal(result.href, '/about');
    assert.ok(result.sources?.some(source => source.includes('1월 15일경') && source.includes('예정') && source.includes('변경될 수')));
  }
});
