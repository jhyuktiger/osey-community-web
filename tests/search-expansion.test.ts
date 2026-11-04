import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { bitcoinAllSources, bitcoinStudyGuides } from '../src/data/bitcoin-study.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { searchResultWindow } from '../src/lib/search-result-window.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides });

test('full search exposes every ranked match while retaining the modal prefix and destinations', () => {
  for (const query of ['노드', '스테이킹', '비트코인']) {
    const first = searchContent(index, query);
    const all = searchContent(index, query, null);
    assert.equal(first.length, 24, query);
    assert.ok(all.length > 24, `${query}: matching content after position 24 must remain reachable`);
    assert.deepEqual(all.slice(0, 24), first);
    assert.equal(new Set(all.map(item => item.id)).size, all.length, 'Each result occurs once');
  }
});

test('expanded search preserves explicit episode restrictions and zero-result queries', () => {
  for (const query of ['EP.05-1', 'EP.02', 'zzzz99999', '원금 언제 찾아요']) {
    assert.deepEqual(searchContent(index, query, null), searchContent(index, query), query);
  }
  assert.deepEqual(searchContent(index, '', null), searchContent(index, ''));
});

test('shared search URLs restore whole result batches and reject malformed or duplicate expansion values', () => {
  for (const count of [24, 48, 72, 168]) assert.equal(searchResultWindow(`q=node&shown=${count}`), count);
  for (const query of ['', 'shown=', 'shown=0', 'shown=-24', 'shown=25', 'shown=Infinity', 'shown=24.0', 'shown=0048', 'shown=48&shown=72', 'shown=999999999999999999']) {
    assert.equal(searchResultWindow(query), 24, query);
  }
  assert.equal(searchResultWindow('q=node'), 24, 'A new native GET search has no previous expansion');
  assert.equal(searchResultWindow('q=%E2%82%BF&shown=48'), 48, 'Unicode queries remain independent of expansion');
});
