import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';

const guides = JSON.parse(readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
const index = createSearchIndex({ guides, lessons, faqs });

test('published EP01 is discoverable by its visible video title without changing its lesson destination', () => {
  assert.ok(searchContent(index, '어떤 프로젝트인가요').some(item => item.href === '/academy/01'));
  assert.ok(searchContent(index, 'EP.01').some(item => item.href === '/academy/01'));
});

test('global search keeps bilingual aliases and conjunctions across guides, lessons and FAQ', () => {
  assert.deepEqual(searchContent(index, 'node').map(item => item.id), searchContent(index, '노드').map(item => item.id));
  const results = searchContent(index, '노드');
  for (const kind of ['가이드', 'Academy', 'FAQ']) assert.ok(results.some(item => item.kind === kind), kind);
  assert.ok(searchContent(index, 'node explorer').some(item => item.href === '/guides/node-basics'));
  assert.equal(searchContent(index, 'node no-match-zzzz').length, 0);
});

test('visible titles rank first and hidden metadata/schema keys are not searchable', () => {
  for (const page of index.filter(item => item.kind === '페이지')) {
    assert.equal(searchContent(index, page.title)[0]?.href, page.href, page.title);
  }
  const guide = guides.find((item: { id: string }) => item.id === 'node-basics');
  assert.equal(searchContent(index, guide.title)[0].href, '/guides/node-basics');
  assert.equal(searchContent(index, 'headers').length, 0);
  assert.equal(searchContent(index, 'updatedAt').length, 0);
});

test('blank queries offer local pages and FAQ destinations remain stable under filtering', () => {
  const starters = searchContent(index, '');
  assert.ok(starters.every(item => item.kind === '페이지'));
  assert.ok(starters.some(item => item.href === '/guides' && item.title === '자료·가이드'), 'library entry is discoverable without a query');
  assert.equal(starters.find(item => item.href === '/support')?.title, '도움말·문의');
  assert.ok(searchContent(index, '도움말 자료').some(item => item.href === '/support'), 'existing help wording remains searchable');
  assert.ok(index.every(item => item.href.startsWith('/') && !item.href.startsWith('//')));
  faqs.forEach((faq: { q: string }, i: number) => assert.ok(searchContent(index, faq.q).some(item => item.href === `/support#faq-${i + 1}`)));
});
