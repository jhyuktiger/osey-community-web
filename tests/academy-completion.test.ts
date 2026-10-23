import test from 'node:test';
import assert from 'node:assert/strict';
import { selectNextUnreadLesson } from '../src/lib/academy-resume.ts';

test('completion skips already read later guides without changing stable reading order', () => {
  const read = ['01', '02', '03', '05'];
  assert.equal(selectNextUnreadLesson('01', read), '04');
  assert.deepEqual(read, ['01', '02', '03', '05']);
});
test('completion wraps to an earlier unread guide after the last unread later item is gone', () => {
  assert.equal(selectNextUnreadLesson('06', ['01', '03', '04', '05', '06', '07', '08']), '02');
  assert.equal(selectNextUnreadLesson('08', ['08']), '01');
});
test('all-read completion offers no redundant guide and ignores duplicate or invalid saved IDs', () => {
  assert.equal(selectNextUnreadLesson('02', ['01','02','03','04','05','06','07','08']), null);
  assert.equal(selectNextUnreadLesson('02', ['02','03','03','invalid']), '04');
});
test('completion never recommends the current or an unknown guide', () => {
  assert.equal(selectNextUnreadLesson('01', []), '02');
  assert.equal(selectNextUnreadLesson('unknown', []), null);
});
