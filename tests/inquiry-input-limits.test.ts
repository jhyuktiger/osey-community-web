import assert from 'node:assert/strict';
import test from 'node:test';
import { inquiryPasteExceedsLimit } from '../src/lib/inquiry-input-limits.ts';

test('inquiry paste accepts the complete insertion only when it fits the remaining native input limit', () => {
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3990), 'b'.repeat(10), 3990, 3990, 'body'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3990), 'b'.repeat(11), 3990, 3990, 'body'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(1999), 'bc', 1999, 1999, 'situation'), true);
});

test('selected text replacement frees its actual length while a missing selection appends', () => {
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(4000), 'b'.repeat(10), 10, 20, 'body'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(4000), 'b'.repeat(11), 10, 20, 'body'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(4000), 'b', null, null, 'body'), true);
});

test('paste sizing normalizes textarea line endings and reserves single-line whitespace before native editing', () => {
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3999), '\r\n', 3999, 3999, 'body'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3999), '\r\nx', 3999, 3999, 'body'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(117), '\r\nb\n', 117, 117, 'subject'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(119), '\r\nbc\n', 119, 119, 'subject'), true);
});

test('emoji and combining text retain native UTF16 sizing without slicing the pasted string', () => {
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3998), '🙂', 3998, 3998, 'body'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(3999), '🙂', 3999, 3999, 'body'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(118), 'e\u0301', 118, 118, 'subject'), false);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(119), 'e\u0301', 119, 119, 'subject'), true);
});

test('subject paste reserves linebreaks that native single-line editing may replace with spaces', () => {
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(119), '\nB', 119, 119, 'subject'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(118), 'x\ny', 118, 118, 'subject'), true);
  assert.equal(inquiryPasteExceedsLimit('a'.repeat(119), '\r\n', 119, 119, 'subject'), false);
});
