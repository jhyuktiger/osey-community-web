import assert from 'node:assert/strict';
import test from 'node:test';
import { allowsIntentPrefetch } from '../src/lib/intent-prefetch.ts';

test('only explicit uncancelled intent warms a same-origin different page', () => {
  const current = 'https://osey.app/en/academy?topic=nodes';
  assert.equal(allowsIntentPrefetch('https://osey.app/en/about', current, false), true);
  for (const href of ['https://external.example/about', `${current}#video`, current, 'mailto:test@example.com']) {
    assert.equal(allowsIntentPrefetch(href, current, false), false);
  }
  assert.equal(allowsIntentPrefetch('https://osey.app/en/about', current, true), false);
  assert.equal(allowsIntentPrefetch('invalid', 'invalid', false), false);
});
