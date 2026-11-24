import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function section(start: string, end: string) {
  const a = html.indexOf(start), b = html.indexOf(end, a);
  assert.ok(a >= 0 && b > a, `Actual player section: ${start}`);
  return html.slice(a, b);
}
function game() {
  const listeners = new Map<string, Map<string, Function[]>>();
  const listen = (name: string) => (type: string, handler: Function) => {
    if (!listeners.has(name)) listeners.set(name, new Map());
    const events = listeners.get(name)!; events.set(type, [...events.get(type) || [], handler]);
  };
  const status = { textContent: '' };
  const cv = { tabIndex: -1, addEventListener: listen('canvas'), focus() { document.activeElement = cv; }, closest() { return null; } };
  const document = { hidden: false, activeElement: cv as any, addEventListener: listen('document'),
    querySelector: (_selector: string) => overlay ? {} : null,
    querySelectorAll: () => [],
    getElementById: (id: string) => id === 'langSheet' ? { hidden: !languageSheet } : id === 'gameStatus' ? status : null,
  };
  let overlay = false, languageSheet = false;
  const storage = new Map([['osey-unlocked', '4'], ['osey-rate-seoul', '3'], ['osey-sound', '0'], ['osey-howto-seen', '1']]);
  const writes: string[] = [];
  const stage = { id: 'seoul', city: 'Seoul', fruits: [0, 4], others: [1, 3], d: 0, goal: 10 };
  const context = vm.createContext({ cv, document, W: 720, H: 1280, offX: 0, offY: 0, scale: 1,
    STAGE: stage, STAGES: [stage], stageIdx: 0, NAMES: ['Pear', 'Apple', '', '', 'Persimmon'], sprites: [], JUICE: [],
    BGS: [{}], BG: null, stageMediaAttempt: 0, LANG: 'en', music() {}, syncPortraitMotion() {}, AC: null, performance: { now: () => 100 },
    C: { blue: '#1755e8' }, sfx: new Proxy({}, { get: () => () => {} }), navigator: {},
    t: (key: string, ...args: unknown[]) => key + ':' + args.join('|'),
    show() { overlay = true; }, notifyNavigationState() {}, setSound() {}, soundOn: false, exitPause: null,
    addEventListener: listen('window'), requestAnimationFrame() {}, setTimeout() {}, draw() {},
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string) => writes.push(key) },
  });
  vm.runInContext(section('/* ---------- state ---------- */', '/* ---------- input ---------- */') + '\n'
    + section('/* ---------- input ---------- */', '/* ---------- draw ---------- */') + '\n'
    + section('let last=0,running=false;', 'function fitCards('), context);
  const run = (code: string) => vm.runInContext(code, context);
  run('reset();running=true;roundActive=true;S.spawnT=9999;syncGameInput()');
  const event = (type: string, key: string, extra: Record<string, unknown> = {}) => {
    let prevented = false;
    const input = { key, target: document.activeElement, preventDefault() { prevented = true; }, ...extra };
    for (const handler of listeners.get('canvas')?.get(type) || []) handler(input);
    for (const handler of listeners.get('window')?.get(type) || []) handler(input);
    return prevented;
  };
  const frame = (timestamp: number) => run(`loop(${timestamp})`);
  return { run, event, frame, cv, document, status, storage, writes,
    overlay(value: boolean) { overlay = value; }, languageSheet(value: boolean) { languageSheet = value; },
    blur() { document.activeElement = null; for (const handler of listeners.get('canvas')?.get('blur') || []) handler(); },
  };
}
const fruit = (k: number, x: number, y: number, hazard = false) => `({k:${k},x:${x},y:${y},vx:0,vy:0,rot:0,vr:0,hazard:${hazard},born:0})`;

test('arrows move a visible keyboard cursor and Space cuts through the real scoring and hazard rules', () => {
  const f = game();
  assert.equal(f.cv.tabIndex, 0);
  assert.equal(f.event('keydown', 'ArrowRight'), true);
  f.frame(50); f.event('keyup', 'ArrowRight');
  const x = f.run('keyboardCursor.x'), y = f.run('keyboardCursor.y');
  assert.ok(x > 360); assert.equal(f.run('keyboardCursor.visible'), true);
  f.run(`S.fruits=[${fruit(0, x, y)}]`);
  assert.equal(f.event('keydown', ' '), true); f.event('keyup', ' ');
  assert.equal(f.run('S.done'), 1); assert.equal(f.run('S.fruits[0].dead'), true);
  f.run(`S.fruits=[${fruit(14, x, y, true)}]`);
  f.event('keydown', 'Enter'); f.event('keyup', 'Enter');
  assert.equal(f.run('S.hearts'), 4); assert.equal(f.run('S.lost'), 1);
  assert.deepEqual(f.writes, []); assert.equal(f.storage.get('osey-rate-seoul'), '3');
});

test('holding the cut key slices the actual movement segment, and releasing it only moves the cursor', () => {
  const f = game(); const y = f.run('keyboardCursor.y');
  f.event('keydown', ' '); f.run(`S.fruits=[${fruit(0, 465, y)}]`);
  f.event('keydown', 'ArrowRight'); f.frame(50); f.frame(100); f.frame(150);
  assert.equal(f.run('S.done'), 1);
  f.event('keyup', ' '); f.run(`S.fruits=[${fruit(4, 575, y)}]`); f.frame(200); f.frame(250);
  assert.equal(f.run('S.done'), 1);
});

test('keyboard motion stays within the board and stops when focus leaves', () => {
  const f = game(); f.event('keydown', 'ArrowLeft');
  for (let time = 50; time <= 2000; time += 50) f.frame(time);
  assert.ok(f.run('keyboardCursor.x') >= 24);
  f.blur(); const before = f.run('keyboardCursor.x'); f.frame(2050);
  assert.equal(f.run('keyboardCursor.x'), before); assert.equal(f.run('keyboardCursor.visible'), false);
  assert.equal(f.event('keydown', ' '), false);
});

test('menus, inactive rounds, exit dialogs, modifiers, form focus and composition keep their own keys', () => {
  for (const setup of [
    (f: ReturnType<typeof game>) => f.overlay(true),
    (f: ReturnType<typeof game>) => f.languageSheet(true),
    (f: ReturnType<typeof game>) => f.run('running=false'),
    (f: ReturnType<typeof game>) => f.run('roundActive=false'),
    (f: ReturnType<typeof game>) => f.run('exitPause={}'),
    (f: ReturnType<typeof game>) => { f.document.activeElement = { tagName: 'INPUT' }; },
    (f: ReturnType<typeof game>) => { f.document.hidden = true; },
  ]) { const f = game(); setup(f); assert.equal(f.event('keydown', ' '), false); assert.equal(f.event('keydown', 'ArrowRight'), false); }
  for (const extra of [{ isComposing: true }, { keyCode: 229 }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
    const f = game(); assert.equal(f.event('keydown', ' ', extra), false); assert.equal(f.run('S.done'), 0);
  }
  const f = game(); assert.equal(f.event('keydown', 'Tab'), false); assert.equal(f.event('keydown', 'Escape'), false);
});

test('pausing clears held keys, and status announces order, juice and hearts without writing old records', () => {
  const f = game(); const records = [...f.storage];
  f.event('keydown', 'ArrowRight'); f.run('running=false;syncGameInput()');
  assert.equal(f.cv.tabIndex, -1);
  f.run('running=true'); const before = f.run('keyboardCursor.x'); f.frame(50);
  assert.equal(f.run('keyboardCursor.x'), before);
  assert.match(f.status.textContent, /Seoul.*Pear.*Persimmon.*0.*10.*5/);
  f.run('S.done=3;S.hearts=4;syncGameInput()'); assert.match(f.status.textContent, /3.*10.*4/);
  assert.deepEqual([...f.storage], records); assert.deepEqual(f.writes, []);
});

test('menus permit pinch zoom while canvas slicing retains its touch gesture boundary', () => {
  assert.doesNotMatch(html.match(/<meta name="viewport"[^>]*>/)![0], /maximum-scale|user-scalable/);
  assert.doesNotMatch(html.match(/html,body\{[^}]*}/)![0], /touch-action:none/);
  assert.match(html, /canvas\{display:block;touch-action:pan-y pinch-zoom}/);
  assert.match(html, /#c\{touch-action:none}/);
  for (const rule of html.matchAll(/touch-action:([^;}]+)/g)) assert.notEqual(rule[1], 'pan-y', 'menu scrolling also allows pinch-zoom');
  assert.match(html, /<canvas id="c"[^>]*aria-describedby="gameInstructions gameStatus"/);
  assert.match(html, /id="gameStatus"[^>]*role="status"/);
  const copies = section('const L={ko:{', 'let T=L[LANG]');
  assert.equal([...copies.matchAll(/keyboardHelp:/g)].length, 7);
  assert.equal([...copies.matchAll(/gameStatus:/g)].length, 7);
  assert.match(html.slice(html.indexOf('id="howto"'), html.indexOf('id="clear"')), /data-t="keyboardHelp"/);
});


test('Start explicitly focuses the board even when a pointer-clicked menu did not take focus', () => {
  const f = game(); f.document.activeElement = { tagName: 'BODY' }; f.cv.tabIndex = -1;
  f.run(section('function start(){', 'async function prepareStage(') + ';start()');
  assert.equal(f.document.activeElement, f.cv); assert.equal(f.cv.tabIndex, 0);
});

test('Resume explicitly restores canvas focus without depending on platform button-focus behavior', () => {
  const f = game(); f.document.activeElement = { tagName: 'BODY' }; f.cv.tabIndex = -1;
  f.run('running=false');
  const handler = html.match(/\$\('resume'\)\.onclick=(\(\)=>\{[^\n]+\});/)?.[1]; assert.ok(handler);
  f.run('(' + handler + ')()');
  assert.equal(f.document.activeElement, f.cv); assert.equal(f.cv.tabIndex, 0);
});
