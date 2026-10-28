import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateReadingMinutes, formatVideoDuration } from '../src/lib/academy-time.ts';

test('reading estimate uses localized summary text with a one minute floor', () => {
  assert.equal(estimateReadingMinutes('간단한 요약'), 1);
  assert.equal(estimateReadingMinutes('学'.repeat(401)), 2);
  assert.equal(estimateReadingMinutes(Array(181).fill('learning').join(' ')), 2);
  assert.equal(estimateReadingMinutes('学'.repeat(200) + ' ' + Array(90).fill('learning').join(' ')), 1);
  assert.equal(estimateReadingMinutes(''), null);
});
test('video time preserves verified seconds and formats the published duration values precisely', () => {
  for (const [seconds,label] of [[101,'1:41'],[62,'1:02'],[178,'2:58'],[157,'2:37'],[170,'2:50'],[141,'2:21'],[168,'2:48'],[3601,'1:00:01']] as const) assert.equal(formatVideoDuration(seconds), label);
  for (const invalid of [undefined,null,0,-1,1.5,NaN,Infinity,'141']) assert.equal(formatVideoDuration(invalid), null);
});
