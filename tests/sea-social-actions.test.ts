import test from 'node:test';
import assert from 'node:assert/strict';
import * as social from '../public/sea/social-actions.js';

test('social lookups accept only canonical IDs and never object prototype names', () => {
  assert.equal(social.badgeById('wave')?.emoji, '🌊');
  assert.equal(social.phraseById('hello')?.label, '안녕!');
  for (const value of [undefined, null, '', 'Wave', 'constructor', 'toString', '__proto__', 0, {}]) {
    assert.equal(social.badgeById(value), undefined);
    assert.equal(social.phraseById(value), undefined);
  }
});

test('new anonymous guests receive a stable whitelisted badge', () => {
  const first = social.badgeForGuest('a'.repeat(64));
  assert.ok(social.BADGES.includes(first));
  assert.equal(social.badgeForGuest('a'.repeat(64)), first);
  assert.ok(new Set(Array.from({length: 64}, (_, index) => social.badgeForGuest(index.toString(16).padStart(64, '0')).id)).size > 1);
});
