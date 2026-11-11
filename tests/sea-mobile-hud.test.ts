import test from 'node:test';
import assert from 'node:assert/strict';
import { mobileContextAction } from '../public/sea/mobile-hud.js';

test('mobile keeps the generic dock invitation out of the walking canvas', () => {
  for (const type of ['walk-dock', 'walk-mining', 'idle', '']) assert.equal(mobileContextAction(type), false);
});
test('a real nearby interaction remains directly reachable without opening a menu', () => {
  for (const type of ['stand','player','mining-info','block-verify','beach-life','mining','bench','dock']) assert.equal(mobileContextAction(type), true);
});
test('a route, the compact mining progress and park overview never duplicate their action cards', () => {
  assert.equal(mobileContextAction('dock', { travelling: true }), false);
  assert.equal(mobileContextAction('mining', { mining: true }), false);
  assert.equal(mobileContextAction('bench', { overview: true }), false);
});
