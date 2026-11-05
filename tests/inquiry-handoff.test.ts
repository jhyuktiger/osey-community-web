import assert from 'node:assert/strict';
import test from 'node:test';
import * as inquiry from '../src/lib/inquiry-context.ts';
import * as memory from '../src/i18n/inquiry-draft-memory.ts';
const { inquiryDraftMemoryKey } = memory;
import { languageHref } from '../src/i18n/locales.ts';

// Losing the query, accepting an ambiguous handoff, or putting it in the editable
// message would break the visible reference + separately authored message contract.
test('a search handoff carries one bounded reference and leaves the authored message intact', () => {
  const context = inquiry.inquiryContextFromSearch('?inquiry_q=%20unknown%20%26%20%3Cquery%3E%20&body=UNTRUSTED');
  assert.equal(context?.title, 'unknown & <query>');
  assert.equal(context?.sourceHref, '/search?q=unknown+%26+%3Cquery%3E');
  assert.equal(inquiry.composeInquiryBody('My own body', 'My situation', context), 'My own body\n\n상세 상황:\nMy situation\n\n검색어: unknown & <query>');
  assert.equal(inquiry.composeInquiryBody('My own body', 'My situation', null), 'My own body\n\n상세 상황:\nMy situation');
});

test('search references normalize control whitespace and bound complete UTF16 characters to 160', () => {
  assert.equal(inquiry.inquiryContextFromSearch('?inquiry_q=%00one%0Atwo%09%7Fthree%20')?.title, 'one two three');
  assert.equal(inquiry.inquiryContextFromSearch(`?inquiry_q=${'a'.repeat(159)}%F0%9F%99%82`)?.title, 'a'.repeat(159));
  for (const search of ['?inquiry_q=', '?inquiry_q=%20%00', '?inquiry_q=a&inquiry_q=b', '?inquiry_q=a&inquiry_%71=b', '?inquiry_%71=a', '?inquiry_q=%ZZ', '?inquiry_q=%E0%A4%A', '?inquiry_q=a&inquiry=faq-20', '?inquiry_q=' + 'a'.repeat(4096)]) {
    assert.equal(inquiry.inquiryContextFromSearch(search), null, search);
  }
});

test('different search references have separate draft keys and cannot recover a general draft', () => {
  const searches = ['', '?inquiry_q=first', '?inquiry_q=second', '?inquiry=guide-node-basics'];
  assert.equal(new Set(searches.map(search => inquiryDraftMemoryKey('ko', search))).size, 4);
  assert.equal(inquiryDraftMemoryKey('ko', '?inquiry_q=%20first%20'), inquiryDraftMemoryKey('ko', '?inquiry_q=first'));
  assert.notEqual(inquiryDraftMemoryKey('ko', '?inquiry_q=first'), inquiryDraftMemoryKey('en', '?inquiry_q=first'));
  for (const search of ['?inquiry_q=', '?inquiry_q=a&inquiry_q=b', '?inquiry_%71=a', '?inquiry_q=%ZZ']) assert.equal(inquiryDraftMemoryKey('ko', search), null, search);
});

test('guide learning return restores the selected topic and actual section while email stays canonical', () => {
  const href = inquiry.inquiryContextHref('guide-node-basics', '/guides/node-basics?learning=nodes&account=UNTRUSTED#section-2');
  assert.equal(href, '/support?inquiry=guide-node-basics&inquiry_learning=nodes&inquiry_anchor=section-2#inquiry');
  const context = inquiry.inquiryContextFromSearch(new URL(href, 'https://osey.app').search);
  assert.equal(context?.returnHref, '/guides/node-basics?learning=nodes#section-2');
  assert.equal(context?.sourceHref, '/guides/node-basics');
  assert.equal(inquiry.composeInquiryBody('Question', '', context), 'Question\n\n참고 자료: 네 가지 노드 비교\nhttps://osey.app/guides/node-basics');
});

test('learning return rejects other content, locale, duplicated parameters, bad encoding and arbitrary destinations', () => {
  for (const current of ['/guides/node-conditions?learning=nodes#section-2', '/en/guides/node-basics?learning=nodes', 'https://evil.example/guides/node-basics?learning=nodes', '//evil.example/guides/node-basics?learning=nodes', '/guides/x/../node-basics?learning=nodes', '/guides/node-basics?learning=nodes&learning=nodes', '/guides/node-basics?learning=%6eodes', '/guides/node-basics?learning=nodes%ZZ']) {
    assert.equal(inquiry.inquiryContextHref('guide-node-basics', current), '/support?inquiry=guide-node-basics#inquiry', current);
  }
  for (const extra of ['inquiry_learning=nodes&inquiry_learning=nodes', 'inquiry_learning=%6eodes', 'inquiry_learning=staking', 'inquiry_return=https://evil.example', 'inquiry_anchor=section-999', 'inquiry_anchor=%73ection-2', 'inquiry_anchor=section-2&inquiry_anchor=section-3']) {
    assert.equal(inquiry.inquiryContextFromSearch(`?inquiry=guide-node-basics&${extra}`)?.returnHref, undefined, extra);
  }
  assert.equal(inquiry.inquiryContextHref('guide-node-basics', '/guides/node-basics?learning=nodes#section-999'), '/support?inquiry=guide-node-basics&inquiry_learning=nodes#inquiry');
});

test('a support language switch retains validated topic tokens without carrying a source locale path', () => {
  assert.equal(languageHref('/support?inquiry=guide-node-basics&inquiry_learning=nodes&inquiry_anchor=section-2#inquiry', 'ja'), '/ja/support?inquiry=guide-node-basics&inquiry_learning=nodes&inquiry_anchor=section-2#inquiry');
});

test('only a validated same-support search handoff can bypass the ordinary draft leave guard', () => {
  assert.equal(inquiry.isSamePageInquirySearchHandoff('/support?from=old#faq', '/support?inquiry_q=current#inquiry'), true);
  assert.equal(inquiry.isSamePageInquirySearchHandoff('/ja/support#inquiry', '/ja/support?inquiry_q=current#inquiry'), true);
  for (const target of ['/support?inquiry_q=current#faq', '/support?inquiry_q=current&inquiry_q=other#inquiry', '/support?inquiry_q=%ZZ#inquiry', '/support?inquiry=guide-node-basics#inquiry', '/en/support?inquiry_q=current#inquiry', 'https://evil.example/support?inquiry_q=current#inquiry', '/guides/node-basics']) {
    assert.equal(inquiry.isSamePageInquirySearchHandoff('/support#inquiry', target), false, target);
  }
});

test('removal strips every reference token and keeps unrelated support state', () => {
  assert.equal(inquiry.withoutInquiryContext('?from=%2Fguides%3Fq%3Dnode&faq_q=guide&inquiry_q=unknown&inquiry=guide-node-basics&inquiry_learning=nodes&inquiry_anchor=section-2'), '?from=%2Fguides%3Fq%3Dnode&faq_q=guide');
  assert.equal(inquiry.withoutInquiryContext('?inquiry_q=unknown'), '');
});

test('removed reference history cannot resurrect it, while an explicit new handoff can attach it again', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  const key = inquiryDraftMemoryKey('ko', '?inquiry_q=removed-reference-fixture');
  const general = inquiryDraftMemoryKey('ko', '');
  const draft = { topic: '프로젝트', subject: 'My title', body: 'My body', situation: 'My situation' };
  try {
    memory.rememberInquiryDraft(key, draft);
    memory.rememberInquiryDraft(general, draft);
    memory.excludeInquiryReference(key);
    assert.equal(memory.inquiryReferenceExcluded(key), true);
    assert.equal(memory.recallInquiryDraft(key), null);
    assert.deepEqual(memory.recallInquiryDraft(general), draft);
    memory.activateInquiryReference('ko', '?inquiry_q=removed-reference-fixture');
    assert.equal(memory.inquiryReferenceExcluded(key), false);
    assert.equal(memory.recallInquiryDraft(key), null);
    assert.equal(memory.inquiryReferenceExcluded(inquiryDraftMemoryKey('ko', '?inquiry_q=different')), false);
    const legacyKey = inquiryDraftMemoryKey('ko', '?inquiry=staking-360');
    memory.rememberInquiryDraft(legacyKey, draft);
    memory.excludeInquiryReference(legacyKey);
    assert.equal(memory.recallInquiryDraft(legacyKey), null);
    assert.equal(memory.inquiryReferenceExcluded(legacyKey), false, 'legacy entries without activation keep their existing explicit reentry behavior');
    assert.equal(inquiry.inquiryContextFromSearch('?inquiry=staking-360')?.id, 'staking-360');
  } finally {
    memory.forgetInquiryDraft(general);
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
