import assert from 'node:assert/strict';
import test from 'node:test';

const api = await import('../src/lib/guide-results-viewport.ts').catch((error: NodeJS.ErrnoException) => {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
  return { guideResultsScrollTarget: undefined };
});
const target = (patch: Record<string, unknown> = {}) => {
  assert.equal(typeof api.guideResultsScrollTarget, 'function', 'explicit filtering has a guarded viewport correction');
  return api.guideResultsScrollTarget!({ desktop: true, explicitFilter: true, scrollY: 795, viewportHeight: 1000, headerBottom: 89, count: { top: -298, bottom: -273 }, firstResult: { top: -179, bottom: 13 }, ...patch });
};

test('desktop filter correction reveals the newly obscured count and first result below the sticky header', () => {
  assert.equal(target(), 392);
  assert.equal(target({ keyboardFocus: { top: 533, bottom: 577 } }), 392, 'the selected topic remains visible after the scroll');
});

test('typing, restoration, mobile filters and already visible results never request a viewport jump', () => {
  assert.equal(target({ explicitFilter: false }), null);
  assert.equal(target({ desktop: false }), null);
  assert.equal(target({ count: { top: 105, bottom: 130 }, firstResult: { top: 224, bottom: 416 } }), null);
  assert.equal(target({ count: { top: 105, bottom: 130 }, firstResult: null }), null);
});

test('a keyboard selection keeps focus visible when count and control cannot fit together', () => {
  assert.equal(target({ viewportHeight: 800, keyboardFocus: { top: 533, bottom: 577 } }), null);
  assert.equal(target({ keyboardFocus: { top: 900, bottom: 944 } }), null);
});

test('empty results can reveal their count without requiring an article and invalid geometry cannot scroll', () => {
  assert.equal(target({ firstResult: null }), 392);
  for (const patch of [{ scrollY: NaN }, { viewportHeight: 0 }, { headerBottom: Infinity }, { count: { top: NaN, bottom: 20 } }]) assert.equal(target(patch), null);
  assert.equal(target({ scrollY: 20, count: { top: 50, bottom: 75 }, firstResult: null }), 0, 'a correction cannot scroll above the page');
});
