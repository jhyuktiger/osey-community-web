import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The browser control module is exercised directly at runtime.
import { bindSeaControls, bindSeaEmotePopover } from '../public/sea/controls.js';

type Direction = 'up' | 'down' | 'left' | 'right';
class Button extends EventTarget {
  dataset: { dir: Direction };
  tagName = 'BUTTON';
  classes = new Set<string>();
  classList = { add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name), toggle: (name: string, on: boolean) => on ? this.classes.add(name) : this.classes.delete(name) };
  constructor(direction: Direction) { super(); this.dataset = { dir: direction }; }
  setPointerCapture() {}
  closest(selector: string) { return selector.split(',').some(value => value.trim() === 'button') ? this : null; }
}
class Joystick extends EventTarget {
  dataset: Record<string, string> = {};
  props = new Map<string, string>();
  style = { setProperty: (name: string, value: string) => this.props.set(name, value) };
  captured = new Set<number>();
  rect = { left: 20, top: 300, width: 116, height: 116 };
  getBoundingClientRect() { return this.rect; }
  querySelector() { return { getBoundingClientRect: () => ({ width: 44, height: 44 }) }; }
  setPointerCapture(id: number) { this.captured.add(id); }
  hasPointerCapture(id: number) { return this.captured.has(id); }
  releasePointerCapture(id: number) { this.captured.delete(id); }
}
function fixture(withJoystick = false) {
  const target = new EventTarget();
  const visibility = Object.assign(new EventTarget(), { hidden: false });
  Object.defineProperty(target, 'document', { value: visibility });
  const joystick = withJoystick ? new Joystick() : null;
  const buttons = (['up', 'down', 'left', 'right'] as Direction[]).map(direction => new Button(direction));
  const moves: number[][] = [];
  const runChanges: boolean[] = [];
  const emotes: string[] = [];
  const timers = new Map<number, () => void>();
  let timerId = 0, interactions = 0, jumps = 0, blocked = false, emoteMenus = 0, emoteCancels = 0;
  const controls = bindSeaControls({ target, buttons, joystick, isEnabled: () => !blocked,
    onMove: (x: number, z: number) => moves.push([x, z]), onRunChange: (running: boolean) => runChanges.push(running), onInteract: () => { interactions++; }, onJump: () => { jumps++; },
    onEmote: (id: string) => { emotes.push(id); }, onEmoteMenu: () => { emoteMenus++; }, onCancelEmote: () => { emoteCancels++; },
    schedule: (callback: () => void) => { timers.set(++timerId, callback); return timerId; },
    cancel: (id: number) => timers.delete(id),
  });
  function emit(type: string, values: Record<string, unknown> = {}, eventTarget: EventTarget = target) {
    const event = new Event(type, { cancelable: true });
    for (const [name, value] of Object.entries(values)) Object.defineProperty(event, name, { value, configurable: true });
    eventTarget.dispatchEvent(event); return event;
  }
  return { buttons, moves, runChanges, emotes, emit, joystick,
    key(type: string, code: string, key: string, values: Record<string, unknown> = {}) { return emit(type, { code, key, ...values }); },
    pointer(type: string, direction: Direction, pointerId = 1) { return emit(type, { pointerId, button: 0 }, buttons.find(button => button.dataset.dir === direction)); },
    stick(type: string, x: number, y: number, pointerId = 1) { return emit(type, { pointerId, button: 0, clientX: x, clientY: y }, joystick!); },
    hide() { visibility.hidden = true; visibility.dispatchEvent(new Event('visibilitychange')); },
    latest: () => moves.at(-1) ?? [0, 0],
    block(value: boolean) { blocked = value; },
    interactCount: () => interactions,
    jumpCount: () => jumps,
    emoteMenuCount: () => emoteMenus, emoteCancelCount: () => emoteCancels,
    running: () => runChanges.at(-1) ?? false,
    reset() { controls.reset(); },
    flush() { for (const callback of timers.values()) callback(); timers.clear(); },
    close() { controls.destroy(); },
  };
}

test('a joystick resolves arbitrary angles, analog strength and a stable center deadzone', () => {
  const f = fixture(true);
  try {
    f.stick('pointerdown', 78, 358);
    assert.deepEqual(f.latest(), [0, 0]);
    f.stick('pointermove', 79, 357);
    assert.deepEqual(f.latest(), [0, 0], 'small resting thumb movement stays still');
    f.stick('pointermove', 93, 348);
    const [x, z] = f.latest();
    assert.ok(x > 0 && x < 1 && z < 0, 'partial diagonal travel remains analog');
    assert.ok(Math.abs(z / x + 2 / 3) < 1e-10, 'not snapped to a cardinal or diagonal octant');
    f.stick('pointermove', 278, 158);
    assert.ok(Math.abs(f.latest()[0] - Math.SQRT1_2) < 1e-10);
    assert.ok(Math.abs(f.latest()[1] + Math.SQRT1_2) < 1e-10);
    const dx = parseFloat(f.joystick!.props.get('--joystick-x')!);
    const dy = parseFloat(f.joystick!.props.get('--joystick-y')!);
    assert.ok(Math.hypot(dx, dy) <= 36, 'the visible thumb remains inside the circular base');
    assert.equal(f.joystick!.captured.has(1), true);
  } finally { f.close(); }
});

test('a second finger cannot steal the joystick and its release cannot stop the movement finger', () => {
  const f = fixture(true);
  try {
    f.stick('pointerdown', 110, 358, 4);
    assert.deepEqual(f.latest(), [1, 0]);
    f.stick('pointerdown', 78, 326, 9);
    f.stick('pointermove', 78, 326, 9);
    f.stick('pointerup', 78, 326, 9);
    assert.deepEqual(f.latest(), [1, 0]);
    assert.deepEqual([...f.joystick!.captured], [4]);
    f.stick('pointerup', 110, 358, 4);
    assert.deepEqual(f.latest(), [0, 0]);
    assert.equal(f.joystick!.dataset.active, 'false');
    assert.equal(f.joystick!.props.get('--joystick-x'), '0px');
    assert.equal(f.joystick!.captured.size, 0);
  } finally { f.close(); }
});

test('joystick release preserves an independent keyboard key and mixed input never exceeds unit speed', () => {
  const f = fixture(true);
  try {
    f.key('keydown', 'KeyW', 'w');
    f.stick('pointerdown', 110, 358);
    assert.ok(Math.abs(Math.hypot(...f.latest()) - 1) < 1e-10);
    assert.ok(Math.abs(f.latest()[0] - Math.SQRT1_2) < 1e-10);
    assert.ok(Math.abs(f.latest()[1] + Math.SQRT1_2) < 1e-10);
    f.stick('pointercancel', 110, 358);
    assert.deepEqual(f.latest(), [0, -1]);
    f.key('keyup', 'KeyW', 'w');
    assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('capture loss, blur, background, control lock and teardown release a held joystick', () => {
  const releaseMethods = ['capture', 'blur', 'background', 'disabled', 'reset', 'destroy'] as const;
  for (const method of releaseMethods) {
    const f = fixture(true);
    try {
      f.key('keydown', 'ShiftLeft', 'Shift');
      f.stick('pointerdown', 110, 358);
      assert.deepEqual(f.latest(), [1, 0]);
      if (method === 'capture') f.stick('lostpointercapture', 110, 358);
      if (method === 'blur') f.emit('blur');
      if (method === 'background') f.hide();
      if (method === 'disabled') { f.block(true); f.stick('pointermove', 110, 358); }
      if (method === 'reset') f.reset();
      if (method === 'destroy') f.close();
      assert.deepEqual(f.latest(), [0, 0], method + ' must stop movement');
      assert.equal(f.joystick!.dataset.active, 'false', method + ' must center the visible stick');
      assert.equal(f.joystick!.captured.size, 0, method + ' must release the pointer');
      if (method !== 'capture') assert.equal(f.running(), false, method + ' must release keyboard running');
      f.stick('pointermove', 110, 358);
      assert.deepEqual(f.latest(), [0, 0], 'stale pointer events cannot revive walking');
    } finally { f.close(); }
  }
});

test('another finger and jump remain independent, while resize releases only the joystick anchor', () => {
  const f = fixture(true);
  try {
    f.stick('pointerdown', 110, 358, 7);
    f.emit('pointerdown', { pointerId: 8, clientX: 260, clientY: 200 });
    f.emit('pointerup', { pointerId: 8, clientX: 260, clientY: 200 });
    assert.deepEqual(f.latest(), [1, 0], 'a camera or jump finger cannot stop the left thumb');
    f.key('keydown', 'Space', ' ');
    assert.equal(f.jumpCount(), 1);
    assert.deepEqual(f.latest(), [1, 0], 'jumping keeps the held direction');
    f.key('keydown', 'KeyW', 'w');
    f.emit('resize');
    assert.deepEqual(f.latest(), [0, -1], 'resize releases the stale thumb but retains the keyboard');
    assert.equal(f.joystick!.captured.size, 0);
    f.stick('pointermove', 110, 358, 7);
    assert.deepEqual(f.latest(), [0, -1]);
  } finally { f.close(); }
});

test('a pointer-up outside the base still stops a joystick when browser capture is unavailable', () => {
  const f = fixture(true);
  try {
    f.joystick!.setPointerCapture = () => { throw new Error('capture unavailable'); };
    f.stick('pointerdown', 110, 358, 7);
    assert.deepEqual(f.latest(), [1, 0]);
    f.emit('pointerup', { pointerId: 7, clientX: 260, clientY: 200 });
    assert.deepEqual(f.latest(), [0, 0]);
    assert.equal(f.joystick!.dataset.active, 'false');
  } finally { f.close(); }
});

test('physical WASD works while a Korean keyboard reports Korean key text', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'ㅈ');
    assert.deepEqual(f.latest(), [0, -1]);
    assert.equal(f.key('keyup', 'KeyW', 'ㅈ').defaultPrevented, true);
    assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('releasing W does not cancel an ArrowUp that is still held', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'w'); f.key('keydown', 'ArrowUp', 'ArrowUp');
    f.key('keyup', 'KeyW', 'w');
    assert.deepEqual(f.latest(), [0, -1]);
    f.key('keyup', 'ArrowUp', 'ArrowUp'); assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('releasing a direction pointer does not cancel the same held keyboard direction', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyD', 'd'); f.pointer('pointerdown', 'right');
    f.pointer('pointerup', 'right');
    assert.deepEqual(f.latest(), [1, 0]);
    f.key('keyup', 'KeyD', 'd'); assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

for (const capture of ['throws', 'missing']) for (const release of ['pointerup', 'pointercancel']) {
  test(`window ${release} releases only its direction-pad pointer when capture ${capture}`, () => {
    const f = fixture(true);
    try {
      for (const button of f.buttons) Object.defineProperty(button, 'setPointerCapture', {
        value: capture === 'throws' ? () => { throw new Error('capture unavailable'); } : undefined,
      });
      f.key('keydown', 'KeyW', 'w');
      f.pointer('pointerdown', 'up', 11); f.pointer('pointerdown', 'right', 12);
      const diagonal = f.latest();
      assert.ok(Math.abs(diagonal[0] - Math.SQRT1_2) < 1e-10 && Math.abs(diagonal[1] + Math.SQRT1_2) < 1e-10);
      f.emit(release, { pointerId: 99 });
      assert.deepEqual(f.latest(), diagonal, 'an unrelated finger cannot stop movement');
      f.emit(release, { pointerId: 12 });
      assert.deepEqual(f.latest(), [0, -1], 'releasing outside the button stops only that direction');
      assert.equal(f.buttons[3].classes.has('is-pressed'), false);
      assert.equal(f.buttons[0].classes.has('is-pressed'), true);
      f.emit(release, { pointerId: 11 });
      assert.deepEqual(f.latest(), [0, -1], 'the independent keyboard direction remains held');
      f.key('keyup', 'KeyW', 'w');
      assert.deepEqual(f.latest(), [0, 0]);
    } finally { f.close(); }
  });
}

test('typing and browser shortcuts never move the character or consume keys', () => {
  const f = fixture();
  try {
    const input = { tagName: 'INPUT', closest: () => input };
    assert.equal(f.key('keydown', 'KeyW', 'w', { target: input }).defaultPrevented, false);
    assert.deepEqual(f.latest(), [0, 0]);
    assert.equal(f.key('keydown', 'KeyD', 'd', { ctrlKey: true }).defaultPrevented, false);
    f.block(true); assert.equal(f.key('keydown', 'ArrowUp', 'ArrowUp').defaultPrevented, false);
    assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('starting a browser shortcut releases a key that was already moving the character', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'w');
    assert.equal(f.key('keydown', 'KeyL', 'l', { metaKey: true }).defaultPrevented, false);
    assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('diagonal input is normalized and releasing focus clears every held input', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'w'); f.key('keydown', 'KeyD', 'd');
    assert.ok(Math.abs(f.latest()[0] - Math.SQRT1_2) < 1e-10);
    assert.ok(Math.abs(f.latest()[1] + Math.SQRT1_2) < 1e-10);
    f.emit('blur'); assert.deepEqual(f.latest(), [0, 0]);
    f.key('keyup', 'KeyW', 'w'); f.key('keyup', 'KeyD', 'd'); assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('focusing a text field stops an existing walk before typing begins', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'w');
    const input = { tagName: 'TEXTAREA', closest: () => input };
    f.emit('focusin', { target: input }); assert.deepEqual(f.latest(), [0, 0]);
    assert.equal(f.key('keydown', 'KeyE', 'e', { target: input }).defaultPrevented, false);
    assert.equal(f.interactCount(), 0);
  } finally { f.close(); }
});

test('cancelling one touch preserves a second held touch and clears only its visual state', () => {
  const f = fixture();
  try {
    f.pointer('pointerdown', 'up', 1); f.pointer('pointerdown', 'right', 2);
    f.pointer('pointercancel', 'up', 1);
    assert.deepEqual(f.latest(), [1, 0]);
    assert.equal(f.buttons[0].classes.has('is-pressed'), false);
    assert.equal(f.buttons[3].classes.has('is-pressed'), true);
    f.pointer('lostpointercapture', 'right', 2); assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('assistive button activation takes a short step and teardown cancels pending movement', () => {
  const f = fixture();
  try {
    f.emit('click', { detail: 0 }, f.buttons[3]); assert.deepEqual(f.latest(), [1, 0]);
    f.flush(); assert.deepEqual(f.latest(), [0, 0]);
    f.emit('click', { detail: 0 }, f.buttons[3]); f.close(); f.flush();
    f.key('keydown', 'KeyW', 'w'); assert.deepEqual(f.latest(), [0, 0]);
  } finally { f.close(); }
});

test('E interacts once and Enter leaves the normal activation of a focused button alone', () => {
  const f = fixture();
  try {
    assert.equal(f.key('keydown', 'KeyE', 'ㄷ').defaultPrevented, true);
    assert.equal(f.interactCount(), 1);
    f.key('keydown', 'KeyE', 'ㄷ', { repeat: true }); assert.equal(f.interactCount(), 1);
    assert.equal(f.key('keydown', 'Enter', 'Enter', { target: f.buttons[0] }).defaultPrevented, false);
    assert.equal(f.interactCount(), 1);
    assert.equal(f.key('keydown', 'Enter', 'Enter').defaultPrevented, true);
    assert.equal(f.interactCount(), 2);
    assert.equal(f.key('keydown', 'KeyE', 'e', { target: f.buttons[0] }).defaultPrevented, true);
    assert.equal(f.interactCount(), 3);
  } finally { f.close(); }
});

test('Space jumps once per press while preserving a held walking direction', () => {
  const f = fixture();
  try {
    f.key('keydown', 'KeyW', 'ㅈ');
    assert.equal(f.key('keydown', 'Space', ' ').defaultPrevented, true);
    assert.equal(f.jumpCount(), 1);
    assert.deepEqual(f.latest(), [0, -1]);
    f.key('keydown', 'Space', ' ', { repeat: true });
    assert.equal(f.jumpCount(), 1);
    f.key('keyup', 'Space', ' '); f.key('keydown', 'Space', ' ');
    assert.equal(f.jumpCount(), 2);
    assert.equal(f.interactCount(), 0);
  } finally { f.close(); }
});

test('Space preserves editing, native button activation, and browser shortcuts', () => {
  const f = fixture();
  try {
    const editor = { isContentEditable: true };
    const textarea = { closest: (selector: string) => selector.includes('textarea') ? textarea : null };
    for (const target of [editor, textarea, f.buttons[0]]) {
      assert.equal(f.key('keydown', 'Space', ' ', { target }).defaultPrevented, false);
    }
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
      assert.equal(f.key('keydown', 'Space', ' ', { [modifier]: true }).defaultPrevented, false);
    }
    assert.equal(f.key('keydown', 'Space', ' ', { isComposing: true }).defaultPrevented, false);
    f.block(true);
    assert.equal(f.key('keydown', 'Space', ' ').defaultPrevented, false);
    assert.equal(f.jumpCount(), 0);
  } finally { f.close(); }
});

test('Space fallback works and destroyed controls cannot jump', () => {
  const f = fixture();
  assert.equal(f.key('keydown', '', ' ').defaultPrevented, true);
  assert.equal(f.jumpCount(), 1);
  f.emit('blur'); f.close();
  assert.equal(f.key('keydown', 'Space', ' ').defaultPrevented, false);
  assert.equal(f.jumpCount(), 1);
});

test('existing control consumers can omit the jump and run callbacks', () => {
  const target = new EventTarget();
  const controls = bindSeaControls({ target, buttons: [], isEnabled: () => true, onMove: () => {}, onInteract: () => {} });
  try {
    const event = new Event('keydown', { cancelable: true });
    Object.defineProperty(event, 'code', { value: 'Space' });
    assert.doesNotThrow(() => target.dispatchEvent(event));
    assert.equal(event.defaultPrevented, true);
    const shift = new Event('keydown', { cancelable: true });
    Object.defineProperty(shift, 'code', { value: 'ShiftLeft' });
    assert.doesNotThrow(() => target.dispatchEvent(shift));
    assert.equal(shift.defaultPrevented, false);
  } finally { controls.destroy(); }
});

test('holding Shift requests running while movement and jumping remain independent', () => {
  const f = fixture();
  try {
    assert.equal(f.key('keydown', 'ShiftLeft', 'Shift').defaultPrevented, false);
    assert.equal(f.running(), true);
    f.key('keydown', 'KeyW', 'ㅈ', { shiftKey: true });
    assert.deepEqual(f.latest(), [0, -1]);
    f.key('keydown', 'Space', ' ', { shiftKey: true });
    assert.equal(f.jumpCount(), 1);
    assert.equal(f.running(), true);
    f.key('keyup', 'ShiftLeft', 'Shift');
    assert.equal(f.running(), false);
    assert.deepEqual(f.latest(), [0, -1]);
  } finally { f.close(); }
});

test('releasing one Shift preserves the other held Shift', () => {
  const f = fixture();
  try {
    f.key('keydown', 'ShiftLeft', 'Shift');
    f.key('keydown', 'ShiftRight', 'Shift');
    f.key('keyup', 'ShiftLeft', 'Shift');
    assert.equal(f.running(), true);
    f.key('keyup', 'ShiftRight', 'Shift');
    assert.equal(f.running(), false);
  } finally { f.close(); }
});

test('a shifted direction can request running when Shift was pressed before focus arrived', () => {
  const f = fixture();
  try {
    f.key('keydown', 'ArrowRight', 'ArrowRight', { shiftKey: true });
    assert.equal(f.running(), true);
    assert.deepEqual(f.latest(), [1, 0]);
    f.key('keyup', 'ShiftRight', 'Shift');
    assert.equal(f.running(), false);
    assert.deepEqual(f.latest(), [1, 0]);
  } finally { f.close(); }
});

test('reset, blur, and text focus release held Shift before another move starts', () => {
  const f = fixture();
  try {
    f.reset(); assert.deepEqual(f.runChanges, [false]);
    const textarea = { closest: (selector: string) => selector.includes('textarea') ? textarea : null };
    const releases = [() => f.reset(), () => f.emit('blur'), () => f.emit('focusin', { target: textarea })];
    for (const release of releases) {
      f.key('keydown', 'ShiftLeft', 'Shift');
      f.key('keydown', 'KeyW', 'w', { shiftKey: true });
      assert.equal(f.running(), true);
      release();
      assert.equal(f.running(), false);
      assert.deepEqual(f.latest(), [0, 0]);
      f.key('keydown', 'KeyD', 'd');
      assert.equal(f.running(), false);
      assert.deepEqual(f.latest(), [1, 0]);
      f.key('keyup', 'KeyD', 'd');
    }
  } finally { f.close(); }
});

test('Shift preserves typing, composition, native focus shortcuts, and disabled controls', () => {
  const f = fixture();
  try {
    const input = { isContentEditable: true };
    for (const values of [{ target: input }, { isComposing: true }, { defaultPrevented: true }]) {
      f.key('keydown', 'ShiftLeft', 'Shift', values);
      assert.equal(f.running(), false);
    }
    f.block(true); f.key('keydown', 'ShiftLeft', 'Shift');
    assert.equal(f.running(), false);
    f.block(false); f.key('keydown', 'ShiftLeft', 'Shift');
    assert.equal(f.running(), true);
    assert.equal(f.key('keydown', 'Tab', 'Tab', { target: f.buttons[0], shiftKey: true }).defaultPrevented, false);
    assert.equal(f.key('keydown', 'Space', ' ', { target: f.buttons[0], shiftKey: true }).defaultPrevented, false);
    assert.equal(f.jumpCount(), 0);
    f.key('keydown', 'KeyL', 'l', { metaKey: true, shiftKey: true });
    assert.equal(f.running(), false);
  } finally { f.close(); }
});

test('Shift and uppercase movement fallbacks work without physical key codes', () => {
  const f = fixture();
  try {
    f.key('keydown', '', 'Shift');
    assert.equal(f.running(), true);
    f.key('keydown', '', 'W', { shiftKey: true });
    assert.deepEqual(f.latest(), [0, -1]);
    f.key('keyup', '', 'Shift');
    assert.equal(f.running(), false);
    assert.deepEqual(f.latest(), [0, -1]);
  } finally { f.close(); }
});

test('G opens expressions and physical number keys choose all six gestures once', () => {
  const f = fixture();
  try {
    assert.equal(f.key('keydown', 'KeyG', 'ㅎ').defaultPrevented, true);
    assert.equal(f.emoteMenuCount(), 1);
    f.key('keydown', 'KeyG', 'ㅎ', { repeat: true });
    assert.equal(f.emoteMenuCount(), 1);
    for (let key = 1; key <= 6; key++) {
      assert.equal(f.key('keydown', 'Digit' + key, String(key)).defaultPrevented, true);
      f.key('keydown', 'Digit' + key, String(key), { repeat: true });
    }
    assert.deepEqual(f.emotes, ['wave', 'cheer', 'dance', 'laugh', 'heart', 'sad']);
    assert.equal(f.key('keydown', 'Escape', 'Escape').defaultPrevented, true);
    assert.equal(f.emoteCancelCount(), 1);
    f.key('keydown', 'Escape', 'Escape', { repeat: true });
    assert.equal(f.emoteCancelCount(), 1);
  } finally { f.close(); }
});

test('expression shortcuts preserve typing, modifiers, composition and panel control locks', () => {
  const f = fixture();
  try {
    const input = { isContentEditable: true };
    for (const [code, key] of [['KeyG', 'g'], ['Digit1', '1'], ['Escape', 'Escape']]) {
      for (const values of [{ target: input }, { isComposing: true }, { defaultPrevented: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
        assert.equal(f.key('keydown', code, key, values).defaultPrevented, 'defaultPrevented' in values);
      }
      f.block(true); assert.equal(f.key('keydown', code, key).defaultPrevented, false); f.block(false);
    }
    f.key('keydown', 'Digit1', '!', { shiftKey: true });
    f.key('keydown', 'KeyG', 'G', { shiftKey: true });
    assert.deepEqual(f.emotes, []); assert.equal(f.emoteMenuCount(), 0); assert.equal(f.emoteCancelCount(), 0);
    f.key('keydown', '', 'G'); f.key('keydown', '', '6'); f.key('keydown', 'Numpad1', '1');
    assert.equal(f.emoteMenuCount(), 1); assert.deepEqual(f.emotes, ['sad', 'wave']);
    f.close(); f.key('keydown', 'Digit2', '2'); assert.deepEqual(f.emotes, ['sad', 'wave']);
  } finally { f.close(); }
});

test('a popover selection closes and returns focus to the world without a modal lock', () => {
  class Node extends EventTarget {
    hidden = false; disabled = false; focused = 0;
    dataset: Record<string, string> = {};
    attrs = new Map<string, string>(); children = new Set<unknown>();
    setAttribute(name: string, value: string) { this.attrs.set(name, value); }
    focus() { this.focused++; }
    contains(node: unknown) { return node === this || this.children.has(node); }
  }
  const target = new EventTarget(), trigger = new Node(), popover = new Node(); popover.hidden = true;
  const options = ['wave', 'heart'].map(id => { const node = new Node(); node.dataset.emote = id; popover.children.add(node); return node; });
  const selected: string[] = []; let enabled = true, available = true, worldFocus = 0;
  const menu = bindSeaEmotePopover({ trigger, popover, options, target, isEnabled: () => enabled, isAvailable: () => available,
    onSelect: (id: string) => { selected.push(id); return true; }, focusWorld: () => { worldFocus++; },
  });
  const outside = (type: string, node: Node) => { const event = new Event(type); Object.defineProperty(event, 'target', { value: node }); target.dispatchEvent(event); };
  try {
    assert.equal(menu.open(), true); assert.equal(popover.hidden, false); assert.equal(trigger.attrs.get('aria-expanded'), 'true');
    assert.equal(options[0].focused, 1);
    assert.equal(menu.select('heart'), true); assert.deepEqual(selected, ['heart']);
    assert.equal(popover.hidden, true); assert.equal(trigger.attrs.get('aria-expanded'), 'false'); assert.equal(worldFocus, 1);
    menu.open(); outside('pointerdown', options[0]); assert.equal(popover.hidden, false);
    outside('pointerdown', new Node()); assert.equal(popover.hidden, true);
    menu.open(); outside('focusin', new Node()); assert.equal(popover.hidden, true);
    menu.open(); assert.equal(menu.close(true), true); assert.equal(trigger.focused, 1);
    available = false; options.forEach(option => { option.disabled = true; });
    menu.open(); assert.equal(popover.focused, 1); assert.equal(menu.select('wave'), false); assert.deepEqual(selected, ['heart']);
    menu.close(); enabled = false; assert.equal(menu.open(), false);
    enabled = true; menu.destroy(); assert.equal(menu.open(), false); assert.equal(menu.select('wave'), false);
  } finally { menu.destroy(); }
});
