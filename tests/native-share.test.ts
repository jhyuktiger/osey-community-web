import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNativeShareFeedback, supportsNativePageShare } from '../src/lib/native-share.ts';

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const payload = { title: 'Wallet guide', url: 'https://example.test/guides/wallet-check' };

test('native sharing requires secure mobile input, touch support and the API together', () => {
  const mobile = { secure: true, mobileInput: true, touchPoints: 1, touchEvents: false, shareAvailable: true };
  assert.equal(supportsNativePageShare(mobile), true);
  assert.equal(supportsNativePageShare({ ...mobile, touchPoints: 0, touchEvents: true }), true, 'touch events cover browsers reporting zero maxTouchPoints');
  for (const missing of [{ secure: false }, { mobileInput: false }, { touchPoints: 0 }, { shareAvailable: false }]) {
    assert.equal(supportsNativePageShare({ ...mobile, ...missing }), false);
  }
});

test('share calls the native boundary synchronously and ignores repeats until it settles', async () => {
  const request = deferred();
  const calls: typeof payload[] = [];
  const feedback = createNativeShareFeedback(data => { calls.push(data); return request.promise; });
  const sharing = feedback.share(payload);
  assert.deepEqual(calls, [payload]);
  assert.equal(feedback.getSnapshot().status, 'pending');
  await feedback.share({ title: 'Another', url: 'https://example.test/other' });
  assert.equal(calls.length, 1);
  request.resolve();
  await sharing;
  assert.equal(feedback.getSnapshot().status, 'shared');
});

test('AbortError silently returns to idle while rejection permits an explicit retry', async () => {
  const request = deferred();
  let attempt = 0;
  const feedback = createNativeShareFeedback(() => ++attempt === 1 ? request.promise : Promise.reject(new DOMException('Denied', 'NotAllowedError')));
  const sharing = feedback.share(payload);
  request.reject(new DOMException('Cancelled', 'AbortError'));
  await sharing;
  assert.equal(feedback.getSnapshot().status, 'idle');
  await feedback.share(payload);
  assert.equal(feedback.getSnapshot().status, 'error');
});

test('reset suppresses old results while preserving the in-flight lock until completion', async () => {
  const request = deferred();
  const feedback = createNativeShareFeedback(() => request.promise);
  const sharing = feedback.share(payload);
  feedback.reset();
  assert.deepEqual(feedback.getSnapshot(), { status: 'idle', pending: true });
  request.resolve();
  await sharing;
  assert.deepEqual(feedback.getSnapshot(), { status: 'idle', pending: false });
});

test('a changed URL suppresses both late success and failure even before route effects run', async () => {
  for (const reject of [false, true]) {
    const request = deferred();
    let url = payload.url;
    const feedback = createNativeShareFeedback(() => request.promise, value => value.url === url);
    const sharing = feedback.share(payload);
    url = 'https://example.test/new';
    if (reject) request.reject(new Error('Late error')); else request.resolve();
    await sharing;
    assert.deepEqual(feedback.getSnapshot(), { status: 'idle', pending: false });
  }
});

test('a synchronous native API exception surfaces an error and unlocks retry', async () => {
  let calls = 0;
  const feedback = createNativeShareFeedback(() => { calls++; throw new DOMException('Busy', 'InvalidStateError'); });
  await feedback.share(payload);
  assert.deepEqual(feedback.getSnapshot(), { status: 'error', pending: false });
  await feedback.share(payload);
  assert.equal(calls, 2);
});
