import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inquiryDraftMemoryKey, recallInquiryDraft, rememberInquiryDraft } from '../src/i18n/inquiry-draft-memory.ts';
import { LOCALES } from '../src/i18n/locales.ts';

test('draft recovery separates every locale and validated reference without retaining unrelated query data', () => {
  const keys = LOCALES.flatMap(locale => ['', '?inquiry=guide-node-basics', '?inquiry=faq-20'].map(search => inquiryDraftMemoryKey(locale, search)));
  assert.equal(new Set(keys).size, LOCALES.length * 3);
  assert.equal(inquiryDraftMemoryKey('ko', '?inquiry=guide-node-basics&private=excluded'), inquiryDraftMemoryKey('ko', '?inquiry=guide-node-basics'));
  assert.equal(inquiryDraftMemoryKey('en', '?query=unrelated'), inquiryDraftMemoryKey('en', ''));
  for (const search of ['?inquiry=missing', '?inquiry=%66aq-20', '?inquiry=faq-20&inquiry=faq-1', '?inquir%79=faq-20', '?inquiry=']) {
    assert.equal(inquiryDraftMemoryKey('ko', search), null, search);
  }
  assert.equal(inquiryDraftMemoryKey('unsupported', ''), null);
  const selections = ['nodes-explorer', 'nodes-explorer-warrior', 'nodes-warrior', 'staking-0', 'staking-30', 'staking-90', 'staking-180', 'staking-360'];
  const selectionKeys = selections.map(id => inquiryDraftMemoryKey('ko', `?inquiry=${id}`));
  assert.ok(selectionKeys.every(Boolean), 'all selection fixtures are published canonical bindings');
  assert.equal(new Set(selectionKeys).size, selections.length, 'node combinations and staking periods recover separate drafts');
});

test('server execution cannot retain a visitor draft in shared module memory', () => {
  const key = inquiryDraftMemoryKey('ko', '');
  rememberInquiryDraft(key, { topic: 'fixture', subject: 'private fixture', body: 'private fixture', situation: '' });
  assert.equal(recallInquiryDraft(key), null);
});
