import assert from 'node:assert/strict';
import { test } from 'node:test';
import { academyResultHref } from '../src/lib/academy-return.ts';

test('reading intent lands at the summary while default video entry keeps the page URL', () => {
  assert.equal(academyResultHref('05', '/academy?q=node', 'reading'), '/academy/05?from=%2Facademy%3Fq%3Dnode#lesson-summary');
  assert.equal(academyResultHref('05', '/academy?q=node'), '/academy/05?from=%2Facademy%3Fq%3Dnode');
});

test('reading intent still rejects an invalid lesson and sanitizes return URLs', () => {
  assert.equal(academyResultHref('05', '//example.com/academy', 'reading'), '/academy/05?from=%2Facademy#lesson-summary');
  for (const id of ['', '5', '09', '../nodes', '05?learning=nodes', '05#lesson-summary']) {
    assert.equal(academyResultHref(id, '/academy', 'reading'), '/academy');
  }
});

test('direct reading and video entry need no synthetic list origin', () => {
  assert.equal(academyResultHref('05', null, 'reading'), '/academy/05#lesson-summary');
  assert.equal(academyResultHref('05', null), '/academy/05');
});

test('reading entries preserve a topic only when the destination belongs to that topic', () => {
  assert.equal(academyResultHref('05', '/academy?q=node', 'reading', 'nodes'), '/academy/05?from=%2Facademy%3Fq%3Dnode&learning=nodes#lesson-summary');
  assert.equal(academyResultHref('05', null, 'reading', 'nodes'), '/academy/05?learning=nodes#lesson-summary');
  assert.equal(academyResultHref('05', null, 'page', 'nodes'), '/academy/05?learning=nodes');
  for (const learning of ['ods', 'unknown', 'nodes&from=//example.com', 'nodes#lesson-summary', '%6eodes']) {
    assert.equal(academyResultHref('05', null, 'reading', learning), '/academy/05#lesson-summary');
  }
});
