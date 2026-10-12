import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCopyFeedback } from '../src/lib/copy-feedback.ts';

function feedback(write: (value: string) => Promise<void>) {
  return createCopyFeedback(write);
}
function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('copy feedback reports success only after the clipboard promise resolves', async () => {
  const request = deferred();
  const state = feedback(() => request.promise);
  const copying = state.copy('page address');
  assert.deepEqual(state.getSnapshot(), { status: 'pending', pending: true, value: 'page address' });
  request.resolve();
  await copying;
  assert.deepEqual(state.getSnapshot(), { status: 'success', pending: false, value: 'page address' });
});

test('a pending copy ignores repeated requests before another clipboard write starts', async () => {
  const request = deferred();
  const written: string[] = [];
  const state = feedback(value => { written.push(value); return request.promise; });
  const copying = state.copy('first address');
  await state.copy('second address');
  assert.deepEqual(written, ['first address']);
  assert.equal(state.getSnapshot().value, 'first address');
  request.resolve();
  await copying;
});

test('clipboard rejection retains the attempted value for manual copying', async () => {
  const request = deferred();
  const state = feedback(() => request.promise);
  const copying = state.copy('manual address');
  request.reject(new Error('permission denied'));
  await copying;
  assert.deepEqual(state.getSnapshot(), { status: 'error', pending: false, value: 'manual address' });
});

test('changing the copy content invalidates late completion and keeps the pending write locked', async () => {
  const request = deferred();
  const written: string[] = [];
  const state = feedback(value => { written.push(value); return request.promise; });
  const copying = state.copy('old inquiry topic');
  state.reset();
  assert.deepEqual(state.getSnapshot(), { status: 'idle', pending: true, value: '' });
  await state.copy('new inquiry topic');
  assert.deepEqual(written, ['old inquiry topic']);
  request.resolve();
  await copying;
  assert.deepEqual(state.getSnapshot(), { status: 'idle', pending: false, value: '' });
  await state.copy('new inquiry topic');
  assert.deepEqual(state.getSnapshot(), { status: 'success', pending: false, value: 'new inquiry topic' });
});

test('retry clears previous failure feedback until the new request completes', async () => {
  const request = deferred();
  let attempt = 0;
  const state = feedback(() => ++attempt === 1 ? Promise.reject(new Error('unavailable')) : request.promise);
  await state.copy('address');
  assert.equal(state.getSnapshot().status, 'error');
  const copying = state.copy('address');
  assert.equal(state.getSnapshot().status, 'pending');
  request.resolve();
  await copying;
  assert.equal(state.getSnapshot().status, 'success');
});

test('unsubscribed consumers receive no updates from a late clipboard completion', async () => {
  const request = deferred();
  const state = feedback(() => request.promise);
  let updates = 0;
  const unsubscribe = state.subscribe(() => { updates++; });
  const copying = state.copy('address');
  assert.equal(updates, 1);
  unsubscribe();
  state.reset();
  request.resolve();
  await copying;
  assert.equal(updates, 1);
  assert.deepEqual(state.getSnapshot(), { status: 'idle', pending: false, value: '' });
});
