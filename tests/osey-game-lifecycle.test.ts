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

function game(savedRating?: string) {
  let now = 0, timerId = 0, timestamp = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const overlays: string[] = [], writes: { key: string; value: unknown }[] = [];
  const values = new Map<string, string>(); if (savedRating !== undefined) values.set('osey-rate-seoul', savedRating);
  const nodes = new Map<string, Record<string, unknown>>();
  const node = (id: string) => {
    if (!nodes.has(id)) nodes.set(id, { hidden: false, innerHTML: '', textContent: '', classList: { toggle() {} } });
    return nodes.get(id)!;
  };
  const stage = { id: 'seoul', fruits: [0, 4], others: [1, 3], d: 0, goal: 10, city: 'Seoul', country: 'Korea', pc: 'postcard', treat: 'treat' };
  const context = vm.createContext({
    STAGE: stage, STAGES: [stage], stageIdx: 0, sprites: [], JUICE: [], stroke: [], W: 720, H: 1280, NAMES: ['pear'], C: { blue: '#1755e8' },
    sfx: new Proxy({}, { get: () => () => {} }), navigator: {},
    cv: { tabIndex: -1, addEventListener() {} }, exitPause: null, addEventListener() {},
    t: (key: string, ...args: unknown[]) => key + args.join(','), notifyNavigationState() {}, show: (id: string) => overlays.push(id), play() {}, ready: () => false,
    readCompletedPorts: () => 0,
    localStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: unknown) => { writes.push({ key, value }); values.set(key, String(value)); } },
    document: { getElementById: node, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, hidden: false },
    setTimeout: (callback: () => void, delay: number) => { const id = ++timerId; timers.set(id, { at: now + delay, callback }); return id; },
    clearTimeout: (id: number) => timers.delete(id), requestAnimationFrame() {}, draw() {},
  });
  vm.runInContext(section('/* ---------- state ---------- */', '/* ---------- input ---------- */') + '\n'
    + section('/* Keyboard slicing shares', '/* End keyboard slicing. */') + '\n'
    + section('function segDist(', '/* ---------- draw ---------- */') + '\n'
    + section('let last=0,running=false;', 'function fitCards(') + '\n'
    + section('const getRate=', 'function renderLog('), context);
  const run = (code: string) => vm.runInContext(code, context);
  run('reset();S.spawnT=9999;running=true');
  function advanceWall(ms: number) {
    const end = now + ms;
    for (;;) {
      const pending = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!pending) break;
      const [id, timer] = pending; now = timer.at; timers.delete(id); timer.callback();
    }
    now = end;
  }
  function advanceFrames(ms: number) {
    const end = timestamp + ms;
    while (timestamp < end) { timestamp += 10; run(`loop(${timestamp})`); }
  }
  return { run, overlays, writes, values, advanceWall, advanceFrames };
}

test('one swipe stops at a lethal hazard and never records the later required fruit as a win', () => {
  const f = game();
  f.run(`S.hearts=1;S.lost=4;S.done=9;S.fill=.9;S.feverDone=true;S.fruits=[
    {k:14,x:100,y:100,vx:0,vy:0,rot:0,hazard:true},
    {k:0,x:200,y:100,vx:0,vy:0,rot:0,hazard:false}
  ];hitTest({x:0,y:100},{x:300,y:100},false)`);
  assert.equal(f.run('S.phase'), 'over');
  assert.equal(f.run('S.done'), 9);
  f.advanceWall(2500);
  assert.deepEqual(f.overlays, ['over']);
  assert.deepEqual(f.writes, []);
});

test('a previous loss cannot open its failure overlay over a restarted round', () => {
  const f = game();
  f.run("S.hearts=1;loseHeart(100,100,'chili');reset()");
  f.advanceWall(1000);
  assert.deepEqual(f.overlays, []);
  assert.equal(f.run('S.hearts'), 5);
});

test('a previous finish cannot save or show success for a restarted round', () => {
  const f = game();
  f.run('startCoco();reset()');
  f.advanceWall(3000);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.overlays, []);
  assert.equal(f.run('S.done'), 0);
});

test('leaving for the game start screen invalidates a pending finish without deleting records', () => {
  const f = game();
  f.run("startCoco();S.phase='menu'");
  f.advanceWall(3000);
  assert.deepEqual(f.writes, []);
  assert.deepEqual(f.overlays, []);
});

test('a valid completed round still saves its stars and next port once', () => {
  const f = game();
  f.run('S.done=10;startCoco()');
  f.advanceWall(3000);
  assert.deepEqual(f.writes, [{ key: 'osey-rate-seoul', value: 3 }, { key: 'osey-unlocked', value: 1 }]);
  assert.deepEqual(f.overlays, ['clear']);
});

test('a legitimately earned rating replaces invalid prior stars without migrating them on read', () => {
  for (const raw of ['4', 'Infinity', '-1']) {
    const f = game(raw);
    assert.equal(f.run("getRate('seoul')"), 0);
    assert.deepEqual(f.writes, []); assert.equal(f.values.get('osey-rate-seoul'), raw);
    f.run('S.done=10;startCoco()'); f.advanceWall(3000);
    assert.deepEqual(f.writes, [{ key: 'osey-rate-seoul', value: 3 }, { key: 'osey-unlocked', value: 1 }]);
    assert.equal(f.values.get('osey-rate-seoul'), '3');
  }
});

test('earning a lower rating preserves an existing valid three-star record', () => {
  const f = game('3'); f.run('S.done=10;S.hearts=3;S.lost=2;startCoco()'); f.advanceWall(3000);
  assert.deepEqual(f.writes, [{ key: 'osey-unlocked', value: 1 }]);
  assert.equal(f.values.get('osey-rate-seoul'), '3');
});

test('a paused wave keeps its remaining spawn delays until simulation resumes', () => {
  const f = game(); f.run('S.fever=2;spawnWave()'); f.advanceWall(1); f.advanceFrames(10);
  assert.equal(f.run('S.fruits.length'), 1);
  f.run('running=false'); f.advanceWall(1000); f.advanceFrames(1000);
  assert.equal(f.run('S.fruits.length'), 1);
  f.run('running=true'); f.advanceFrames(240);
  assert.equal(f.run('S.fruits.length'), 1);
  f.advanceFrames(20); assert.equal(f.run('S.fruits.length'), 2);
  f.advanceFrames(260); assert.equal(f.run('S.fruits.length'), 3);
});

test('restarting discards all births pending from the previous wave', () => {
  const f = game(); f.run('S.fever=2;spawnWave()'); f.advanceWall(1); f.advanceFrames(10);
  f.run('reset();S.spawnT=9999'); f.advanceWall(1000); f.advanceFrames(600);
  assert.equal(f.run('S.fruits.length'), 0);
});
