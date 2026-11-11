import test from 'node:test';
import assert from 'node:assert/strict';
import { bindSledSteering } from '../public/sea/sled-controls.js';

const fire = (target: EventTarget, type: string, fields: object = {}) =>
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), fields));

function fixture() {
  const target = Object.assign(new EventTarget(), { innerWidth: 390, innerHeight: 844 });
  const buttons = [-1, 1].map(value => Object.assign(new EventTarget(), { dataset: { steer: String(value) } }));
  const input: number[] = [];
  const controls = bindSledSteering({ target, buttons, onSteer: (direction: number) => input.push(direction) });
  controls.setEnabled(true);
  return { target, buttons, input, controls };
}

test('a lost steering pointer returns to center and unrelated pointers do not release it', () => {
  const { buttons, target, input, controls } = fixture();
  fire(buttons[0], 'pointerdown', { button: 0, pointerId: 12 });
  fire(target, 'pointerup', { pointerId: 99 });
  assert.deepEqual(input, [-1]);
  fire(buttons[0], 'lostpointercapture', { pointerId: 12 });
  assert.deepEqual(input, [-1, 0]);
  controls.destroy();
});

test('held keys are independent and blur or disabling releases steering', () => {
  const { target, input, controls } = fixture();
  fire(target, 'keydown', { code: 'KeyA' });
  fire(target, 'keydown', { code: 'ArrowRight' });
  fire(target, 'keyup', { code: 'ArrowRight' });
  fire(target, 'blur');
  fire(target, 'keydown', { code: 'ArrowRight' });
  controls.setEnabled(false);
  fire(target, 'keydown', { code: 'KeyA' });
  assert.deepEqual(input, [-1, 0, -1, 0, 1, 0]);
  controls.destroy();
});

test('rotating the viewport releases captured steering touches while retaining keys', () => {
  const { target, buttons, input, controls } = fixture();
  fire(buttons[0], 'pointerdown', { button: 0, pointerId: 12 });
  fire(target, 'keydown', { code: 'KeyD' });
  target.innerHeight = 800;
  fire(target, 'resize');
  assert.deepEqual(input, [-1, 0], 'browser toolbar resizing keeps the held touch');

  Object.assign(target, { innerWidth: 844, innerHeight: 390 });
  fire(target, 'resize');
  assert.deepEqual(input, [-1, 0, 1]);
  fire(target, 'keyup', { code: 'KeyD' });
  assert.deepEqual(input, [-1, 0, 1, 0]);
  controls.destroy();
});
