import assert from 'node:assert/strict';
import test from 'node:test';

import { createDocumentPrefetchLifecycle } from '../src/i18n/document-prefetch-lifecycle.ts';

test('document departure cancels queued prefetch before native fetch cancellation can resume it', () => {
  const target = new EventTarget();
  const observed: boolean[] = [];
  let flushes = 0;
  const lifecycle = createDocumentPrefetchLifecycle(target, (publish: () => void) => { flushes++; publish(); });
  const unsubscribe = lifecycle.subscribe(() => observed.push(lifecycle.getSnapshot()));
  assert.equal(lifecycle.getSnapshot(), false, 'normal viewport and intent prefetch remain enabled');
  target.dispatchEvent(new Event('beforeunload'));
  assert.deepEqual(observed, [true], 'Link cancellation completes within beforeunload dispatch');
  assert.equal(flushes, 1);
  target.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(observed, [true], 'pagehide does not restart or duplicate work');
  target.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(observed, [true, false], 'Back/Forward restoration restores existing prefetch preferences');
  target.dispatchEvent(new Event('beforeunload'));
  target.dispatchEvent(new Event('pointerdown'));
  assert.deepEqual(observed, [true, false, true, false], 'interaction after a cancelled departure restores prefetch');
  target.dispatchEvent(new Event('beforeunload'));
  target.dispatchEvent(new Event('pagehide'));
  target.dispatchEvent(new Event('keydown'));
  assert.equal(lifecycle.getSnapshot(), true, 'hidden BFCache document cannot restart from stray input');
  target.dispatchEvent(new Event('pageshow'));
  assert.equal(lifecycle.getSnapshot(), false);
  assert.equal(flushes, 3, 'only beforeunload forces a synchronous React commit');
  target.dispatchEvent(new Event('beforeunload'));
  target.dispatchEvent(new Event('focus'));
  assert.equal(lifecycle.getSnapshot(), false, 'window focus restores a retained page after cancellation');
  unsubscribe();
  target.dispatchEvent(new Event('beforeunload'));
  assert.equal(lifecycle.getSnapshot(), false, 'last unsubscribe removes lifecycle listeners');
});
