import test from 'node:test';
import assert from 'node:assert/strict';
import { createArrivalGuidance, createFriendGreetingObjective } from '../public/sea/harbor-journey.js';

test('an invitation remains pending through profile setup and appears only once', () => {
  const arrival = createArrivalGuidance({ invited: true, firstVisit: true });
  assert.equal(arrival.take({ profileReady: false }), null);
  assert.equal(arrival.take({ profileReady: false }), null);
  assert.equal(arrival.take({ profileReady: true })?.kind, 'invitation');
  assert.equal(arrival.take({ profileReady: true }), null);
});

test('a first visit gets one short goal while a returning visitor gets no onboarding', () => {
  const first = createArrivalGuidance({ firstVisit: true });
  assert.equal(first.take({ profileReady: true })?.kind, 'first-visit');
  assert.equal(first.take({ profileReady: true }), null);
  assert.equal(createArrivalGuidance().take({ profileReady: true }), null);
});

test('the same two validated server greetings complete the objective for both participants', () => {
  let now = 100;
  const a = createFriendGreetingObjective({ now: () => now });
  const b = createFriendGreetingObjective({ now: () => now });
  const contextA = { selfId: 'a', knownPlayerIds: new Set(['a', 'b']) };
  const contextB = { selfId: 'b', knownPlayerIds: new Set(['a', 'b']) };
  assert.equal(a.observe({ playerId: 'a', phraseId: 'hello', at: 100 }, contextA), false);
  assert.equal(b.observe({ playerId: 'a', phraseId: 'hello', at: 100 }, contextB), false);
  assert.equal(a.getState().status, 'sent');
  assert.equal(b.getState().status, 'received');
  now = 101;
  assert.equal(a.observe({ playerId: 'b', phraseId: 'nice', at: 101 }, contextA), true);
  assert.equal(b.observe({ playerId: 'b', phraseId: 'nice', at: 101 }, contextB), true);
  assert.equal(a.getState().status, 'complete');
  assert.equal(b.getState().status, 'complete');
  assert.equal(a.observe({ playerId: 'b', phraseId: 'nice', at: 101 }, contextA), false);
  assert.deepEqual(a.getState(), { status: 'complete', complete: true, selfGreeted: true, friendGreeted: true, completedAt: 101 });
});

test('snapshots, local requests, arbitrary phrases and unknown guests cannot count as greetings', () => {
  const objective = createFriendGreetingObjective({ now: () => 100 });
  const context = { selfId: 'a', knownPlayerIds: ['a', 'b'] };
  for (const event of [
    { type: 'snapshot', players: [{ id: 'b' }] },
    { type: 'quick-chat', phraseId: 'hello' },
    { playerId: 'a', phraseId: 'private text', at: 100 },
    { playerId: 'a', phraseId: '__proto__', at: 100 },
    { playerId: 'stranger', phraseId: 'hello', at: 100 },
    { playerId: 'a', phraseId: 'hello', at: NaN },
    { playerId: 'a', phraseId: 'hello', at: 101 },
    { playerId: 'a', phraseId: 'hello', at: 99 },
  ]) assert.equal(objective.observe(event, context), false);
  assert.equal(objective.getState().status, 'waiting');
  objective.observe({ playerId: 'a', phraseId: 'hello', at: 100 }, context);
  assert.equal(objective.getState().complete, false, 'a self echo alone cannot satisfy a pair');
  assert.equal(objective.observe({ playerId: 'stranger', phraseId: 'hello', at: 100 }, { ...context, knownPlayerIds: ['a', 'stranger'] }), false, 'an unknown event cannot be replayed after that guest joins');
});

test('a departed guest and an event more than sixty seconds away cannot finish a pair', () => {
  let now = 100;
  const objective = createFriendGreetingObjective({ now: () => now });
  const context = { selfId: 'a', knownPlayerIds: ['a', 'b'] };
  objective.observe({ playerId: 'b', phraseId: 'hello', at: 100 }, context);
  now = 110;
  assert.equal(objective.observe({ playerId: 'a', phraseId: 'hello', at: 110 }, { ...context, knownPlayerIds: ['a'] }), false);
  now = 171;
  assert.equal(objective.observe({ playerId: 'b', phraseId: 'nice', at: 171 }, context), false);
  assert.equal(objective.getState().status, 'received');
  now = 172;
  assert.equal(objective.observe({ playerId: 'a', phraseId: 'thanks', at: 172 }, context), true);
});

test('duplicate, out-of-order and old acknowledgements cannot replenish expired progress', () => {
  let now = 100;
  const objective = createFriendGreetingObjective({ now: () => now });
  const context = { selfId: 'a', knownPlayerIds: ['a', 'b'] };
  objective.observe({ playerId: 'a', phraseId: 'hello', at: 100 }, context);
  now = 161;
  objective.observe({ playerId: 'a', phraseId: 'hello', at: 100 }, context);
  objective.observe({ playerId: 'a', phraseId: 'nice', at: 99 }, context);
  assert.equal(objective.getState().status, 'waiting');
  assert.equal(objective.observe({ playerId: 'b', phraseId: 'hello', at: 161 }, context), false);
  now = 162;
  assert.equal(objective.observe({ playerId: 'a', phraseId: 'hello', at: 162 }, context), true);
  objective.reset();
  assert.equal(objective.getState().status, 'waiting');
  assert.equal(objective.observe({ playerId: 'b', phraseId: 'hello', at: 161 }, context), false, 'reset cannot import acknowledgements from an earlier visit');
});

test('membership reconciliation removes departed greetings without granting snapshot progress', () => {
  let now = 100;
  const objective = createFriendGreetingObjective({ now: () => now });
  const context = { selfId: 'a', knownPlayerIds: ['a', 'b'] };
  objective.observe({ playerId: 'b', phraseId: 'hello', at: 100 }, context);
  assert.equal(objective.getState().status, 'received');
  objective.reconcile({ selfId: 'a', knownPlayerIds: ['a'] });
  assert.equal(objective.getState().status, 'waiting');
  objective.reconcile(context);
  now = 101;
  assert.equal(objective.observe({ playerId: 'a', phraseId: 'hello', at: 101 }, context), false, 'returning membership cannot restore an old greeting');
  assert.equal(objective.getState().status, 'sent');
});
