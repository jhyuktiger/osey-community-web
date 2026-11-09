import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { translateSource } from '../scripts/localize-source.mjs';

const api = await import('../src/lib/faq-search-query.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return { faqSearchHref: undefined, faqSearchQuery: undefined, faqSearchHandoff: undefined, faqBrowseAll: undefined };
});
const href = (value: unknown) => {
  assert.equal(typeof api.faqSearchHref, 'function', 'guide questions have a bounded FAQ search destination');
  return api.faqSearchHref!(value);
};
const query = (value: string) => {
  assert.equal(typeof api.faqSearchQuery, 'function', 'FAQ search handoffs have a bounded parser');
  return api.faqSearchQuery!(value);
};

test('a complete question reaches the existing FAQ search through one encoded parameter', () => {
  assert.equal(href('  돈 언제 뺄 수 있어요  '), '/support?faq_q=%EB%8F%88+%EC%96%B8%EC%A0%9C+%EB%BA%84+%EC%88%98+%EC%9E%88%EC%96%B4%EC%9A%94#faq');
  assert.equal(query('?faq_q=%EB%8F%88+%EC%96%B8%EC%A0%9C+%EB%BA%84+%EC%88%98+%EC%9E%88%EC%96%B4%EC%9A%94'), '돈 언제 뺄 수 있어요');
  const question = 'node & wallet? #balance=1+2 / <script>alert(1)</script>';
  const destination = href(question)!;
  assert.equal(query(destination.slice(destination.indexOf('?'), destination.indexOf('#'))), question);
  assert.equal(new URL(destination, 'https://osey.app').hash, '#faq', 'the question cannot inject another fragment');
});

test('empty, duplicate and malformed handoffs do not replace a live FAQ draft', () => {
  for (const value of ['', ' ', null, undefined, {}, 'hello\u0000there']) assert.equal(href(value), null);
  for (const value of ['', '?q=node', '?faq_q=', '?faq_q=+++', '?faq_q=node&faq_q=wallet', '?faq_q=node&%66aq_q=wallet', '?faq_q=%00node', '?faq_q=node%0Awallet', `?faq_q=${'a'.repeat(5000)}`]) assert.equal(query(value), null, value);
  assert.equal(query('?inquiry=faq-9&faq_q=node%26wallet'), 'node&wallet');
});

test('question length is bounded at 160 without truncating a valid surrogate pair in half', () => {
  assert.equal(query(`?faq_q=${'a'.repeat(200)}`), 'a'.repeat(160));
  assert.equal(query(href('a'.repeat(159) + '😀')!.split('#')[0].split('?')[1]), 'a'.repeat(159));
});

test('a saved handoff restores later local edits and a new handoff starts a fresh question search', () => {
  assert.equal(typeof api.faqSearchHandoff, 'function');
  const defaults = { query: '', category: '전체', openIds: [], originId: null, hashId: null, view: 'featured' as const };
  const saved = { ...defaults, query: 'my later draft', category: '노드', openIds: ['faq-9'], handoffQuery: 'node' };
  assert.deepEqual(api.faqSearchHandoff!('node', saved, defaults), saved);
  assert.deepEqual(api.faqSearchHandoff!(null, saved, defaults), saved);
  assert.deepEqual(api.faqSearchHandoff!('wallet', saved, defaults), { ...defaults, query: 'wallet', view: 'all', handoffQuery: 'wallet' });
  assert.deepEqual(api.faqSearchHandoff!('node', null, defaults), { ...defaults, query: 'node', view: 'all', handoffQuery: 'node' });
});

test('explicit all-question entry clears an earlier empty filter while Back keeps later edits', () => {
  const defaults = { query: '', category: '전체', openIds: [], originId: null, hashId: null, view: 'featured' as const };
  const saved = { ...defaults, query: '전화 상담', category: '노드', openIds: ['faq-9'], handoffQuery: '전화 상담' };
  const all = { ...defaults, view: 'all' as const, handoffView: 'all' as const };
  assert.deepEqual(api.faqSearchHandoff!(null, saved, defaults, true), all);
  assert.deepEqual(api.faqSearchHandoff!(null, null, defaults, true), all);
  const edited = { ...all, query: 'later draft', category: '노드', openIds: ['faq-9'] };
  assert.deepEqual(api.faqSearchHandoff!(null, edited, defaults, true), edited, 'revisiting the same explicit entry restores local edits');
  assert.deepEqual(api.faqSearchHandoff!(null, saved, defaults), saved, 'ordinary FAQ visits do not clear saved browsing');
});

test('all-question entry accepts only one literal known view without a competing question', () => {
  assert.equal(typeof api.faqBrowseAll, 'function');
  assert.equal(api.faqBrowseAll!('?faq_view=all'), true);
  assert.equal(api.faqBrowseAll!('?from=%2Fsearch&faq_view=all'), true);
  for (const search of ['', '?faq_view=featured', '?faq_view=ALL', '?faq_view=all&faq_view=all', '?%66aq_view=all', '?faq_view=%61ll', '?faq_view=all&faq_q=node', '?faq_view=all&faq_q=', `?faq_view=all&x=${'a'.repeat(4096)}`]) assert.equal(api.faqBrowseAll!(search), false, search);
});

test('the locale compiler prefixes only the support route and keeps the query key and question data intact', async () => {
  const source = readFileSync(new URL('../src/lib/faq-search-query.ts', import.meta.url), 'utf8');
  for (const locale of ['en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
    const dictionary = JSON.parse(readFileSync(new URL(`../src/i18n/messages/${locale}.json`, import.meta.url), 'utf8'));
    const localized = translateSource(source, { locale, file: 'src/lib/faq-search-query.ts', dictionary });
    const translated = await import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(localized)).toString('base64')}`);
    assert.equal(translated.faqSearchHref('node & wallet'), `/${locale}/support?faq_q=node+%26+wallet#faq`);
    assert.equal(translated.faqSearchHandoff(null, null, {}, true).category, dictionary['전체']);
  }
});
