import test from 'node:test';
import assert from 'node:assert/strict';
import * as actions from '../public/sea/harbor-actions.js';

test('shared emotes expose six finite, unique, keyboard-addressable moods and reject unrecognized IDs', () => {
  const api = actions as any;
  assert.ok(Array.isArray(api.EMOTES), 'the shared emote allowlist must exist');
  assert.deepEqual(api.EMOTES.map((item:any)=>[item.id,item.key,item.duration]), [
    ['wave','1',2.8],['cheer','2',3.2],['dance','3',5],['laugh','4',3],['heart','5',3.2],['sad','6',3.2],
  ]);
  for (const item of api.EMOTES) {
    assert.equal(api.emoteById(item.id),item);
    assert.equal(typeof item.label,'string');
    assert.ok(Object.isFrozen(item),'a consumer cannot change the shared duration');
  }
  assert.ok(Object.isFrozen(api.EMOTES));
  for (const bad of [null,undefined,1,'toString','<script>','WAVE','wave ']) assert.equal(api.emoteById(bad),undefined);
});
