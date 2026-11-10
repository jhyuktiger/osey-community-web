import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
// @ts-expect-error game verifier deliberately has no build step
import { verifyGameMedia } from '../scripts/verify-game-media.mjs';

const player = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
test('the player document excludes base64 media and every extracted byte has reviewed original provenance', async () => {
  const result = await verifyGameMedia();
  assert.ok(result.playerBytes < 180000, 'Initial HTML must shrink materially from the measured 4,606,731 byte player');
});

test('failed critical image decode never cuts an empty sprite sheet or announces a playable game', async () => {
  const events: string[] = [], failed = { decode: () => Promise.reject(Error('media unavailable')) }, ok = { decode: () => Promise.resolve() };
  const context = vm.createContext({ BGS: [ok], SHEET: failed, SHEET2: ok, OSEY: ok, sprites: [], document: { querySelectorAll: () => [] },
    cutSheet: () => events.push('cut'), fit() {}, reset() {}, draw() {}, loop() {}, requestAnimationFrame() {}, notifyHost: (type: string) => events.push(type) });
  const a = player.lastIndexOf('Promise.all(['), b = player.indexOf('window.__game=', a); assert.ok(a > 0 && b > a);
  await vm.runInContext(player.slice(a, b), context);
  assert.deepEqual(events, ['osey-game-error']);
});

test('trusted critical-media error reaches the wrapper retry channel while spoofed errors are ignored', async () => {
  // @ts-expect-error static runtime deliberately has no build step
  const { readPlayerMessage } = await import('../public/game/runtime.js');
  const frame = {}, event = { source: frame, origin: 'https://osey.app', data: { type: 'osey-game-error', language: 'en' } };
  assert.deepEqual(readPlayerMessage(event, frame, event.origin), { type: 'osey-game-error', language: 'en' });
  assert.equal(readPlayerMessage({ ...event, source: {} }, frame, event.origin), null);
  assert.equal(readPlayerMessage({ ...event, origin: 'https://other.example' }, frame, event.origin), null);
});

test('an unavailable later city background keeps the game behind retry before any round can start', async () => {
  const events:string[]=[],ok={decode:()=>Promise.resolve()},failed={decode:()=>Promise.reject(Error('Tokyo background unavailable'))};
  const context=vm.createContext({BGS:[ok,failed],SHEET:ok,SHEET2:ok,OSEY:ok,sprites:[],document:{querySelectorAll:()=>[]},cutSheet:()=>events.push('cut'),fit(){},reset(){},draw(){},loop(){},requestAnimationFrame(){},notifyHost:(type:string)=>events.push(type)});
  const a=player.lastIndexOf('Promise.all(['),b=player.indexOf('window.__game=',a);await vm.runInContext(player.slice(a,b),context);assert.deepEqual(events,['osey-game-error']);
});
