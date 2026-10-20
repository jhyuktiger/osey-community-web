import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInquiryMailto } from '../src/lib/inquiry-email.ts';
import { composeInquiryBody, inquiryContextFromSearch } from '../src/lib/inquiry-context.ts';

const recipient = '0sey7ya@gmail.com';
test('video message keeps a custom subject and draft while adding only validated public reference data', () => {
  const subject = '내 영상 질문 & 확인';
  const body = '작성한 내용\n다음 줄 & ?';
  const situation = '직접 작성한 상황';
  const context = inquiryContextFromSearch('?inquiry=video-05&title=PRIVATE_TITLE&email=private@example.com&from=https://evil.example');
  const message = composeInquiryBody(body, situation, context);
  const uri = new URL(createInquiryMailto(recipient, subject, message));
  assert.equal(uri.pathname, recipient);
  assert.deepEqual([...uri.searchParams.keys()], ['subject', 'body']);
  assert.equal(uri.searchParams.get('subject'), subject);
  assert.equal(uri.searchParams.get('body'), '작성한 내용\r\n다음 줄 & ?\r\n\r\n상세 상황:\r\n직접 작성한 상황\r\n\r\n참고 영상: 노드, 도대체 뭘 사는 걸까요? | EP.02\r\n학습 페이지: https://osey.app/academy/05\r\nYouTube: https://www.youtube.com/shorts/ZnJChR1Oc10');
  const removed = new URL(createInquiryMailto(recipient, subject, composeInquiryBody(body, situation, null)));
  assert.equal(removed.searchParams.get('subject'), subject);
  assert.equal(removed.searchParams.get('body'), '작성한 내용\r\n다음 줄 & ?\r\n\r\n상세 상황:\r\n직접 작성한 상황');
});
test('Korean, emoji and reserved characters round trip once with a fixed recipient', () => {
  const subject = '한글 📨 & ? = # % + ! (문의)';
  const body = '첫 줄 & ? = # % + 📨\n\n%0D%0ABcc:other@example.com';
  const uri = createInquiryMailto(recipient, subject, body);
  const parsed = new URL(uri);
  assert.equal(parsed.pathname, recipient);
  assert.deepEqual([...parsed.searchParams.keys()], ['subject', 'body']);
  assert.equal(parsed.searchParams.get('subject'), subject);
  assert.equal(parsed.searchParams.get('body'), body.replace(/\n/g, '\r\n'));
  assert.ok(uri.includes('%20') && uri.includes('%2B') && !uri.includes('+'));
  assert.ok(uri.includes('%250D%250ABcc'));
});
test('subject is a single control-free line and all body newlines become CRLF', () => {
  const uri = new URL(createInquiryMailto(recipient, '제목\r\nBcc:\t안녕\0\u007f\u0085끝', 'a\r\nb\nc\rd\n\n끝'));
  assert.equal(uri.searchParams.get('subject'), '제목 Bcc: 안녕 끝');
  assert.equal(uri.searchParams.get('body'), 'a\r\nb\r\nc\r\nd\r\n\r\n끝');
});
test('malformed UTF-16 becomes replacement characters without throwing or losing valid emoji', () => {
  const uri = new URL(createInquiryMailto(recipient, '제목\uD800끝 📨', '본문\uDC00\n끝'));
  assert.equal(uri.searchParams.get('subject'), '제목�끝 📨');
  assert.equal(uri.searchParams.get('body'), '본문�\r\n끝');
});
test('long drafts have no implicit URI cap or truncation', () => {
  const subject = '제'.repeat(120), body = '한글 📨&'.repeat(1000);
  const uri = new URL(createInquiryMailto(recipient, subject, body));
  assert.equal(uri.searchParams.get('subject'), subject);
  assert.equal(uri.searchParams.get('body'), body);
});
