import test from 'node:test';
import assert from 'node:assert/strict';
import * as academy from '../src/lib/academy-return.ts';

const target = '/academy?q=plan&category=사업+구상';
const canonical = '/academy?q=plan&category=%EC%82%AC%EC%97%85+%EA%B5%AC%EC%83%81';
const position = { id: '07', target, scrollY: 900, offset: 120 };

function withWindow(run: (location: { pathname: string }) => void) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const values = new Map<string, string>();
  const location = { pathname: '/academy/07' };
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    location,
    sessionStorage: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value), removeItem: (key: string) => values.delete(key) },
  } });
  try { run(location); }
  finally { if (previous) Object.defineProperty(globalThis, 'window', previous); else Reflect.deleteProperty(globalThis, 'window'); }
}

test('a genuine same-tab sequential link keeps the original filtered row restoration', () => {
  withWindow(location => {
    academy.rememberAcademyListPosition(position);
    academy.continueAcademyListRestore('08', target);
    location.pathname = '/academy/08';
    academy.requestAcademyListRestore(target);
    assert.deepEqual(academy.takeAcademyListRestore(target), { ...position, target: canonical });
    location.pathname = '/academy/07';
    academy.requestAcademyListRestore(target);
    assert.deepEqual(academy.takeAcademyListRestore(target), { ...position, target: canonical });
  });
});

test('unrelated origins, changed return contexts and invalid IDs cannot continue a saved position', () => {
  withWindow(location => {
    for (const [origin, id, from] of [
      ['/academy/01', '08', target],
      ['/academy/07', '08', '/academy?q=other'],
      ['/academy/07', '08', 'https://example.com/academy'],
      ['/academy/07', '09', target],
    ]) {
      academy.rememberAcademyListPosition(position);
      location.pathname = origin;
      academy.continueAcademyListRestore(id, from);
      location.pathname = `/academy/${id}`;
      academy.requestAcademyListRestore(target);
      assert.equal(academy.takeAcademyListRestore(target), null);
    }
  });
});

test('a new list result clears earlier same-tab continuation permission', () => {
  withWindow(location => {
    academy.rememberAcademyListPosition(position);
    academy.continueAcademyListRestore('08', target);
    academy.rememberAcademyListPosition({ id: '01', target, scrollY: 100, offset: 20 });
    location.pathname = '/academy/08';
    academy.requestAcademyListRestore(target);
    assert.equal(academy.takeAcademyListRestore(target), null);
  });
});

test('starting a new published-video entry clears an unrelated saved reading-row restore', () => {
  withWindow(location => {
    academy.rememberAcademyListPosition(position);
    academy.continueAcademyListRestore('08', target);
    location.pathname = '/academy/08';
    assert.equal(academy.requestAcademyListRestore(target), true);
    assert.equal(typeof academy.clearAcademyListPosition, 'function');
    academy.clearAcademyListPosition();
    assert.equal(academy.requestAcademyListRestore(target), false);
    assert.equal(academy.takeAcademyListRestore(target), null);
  });
});

test('a published supplement origin survives a genuine continuation and restores only its own list', () => {
  withWindow(location => {
    const videoPosition = { id: '06', videoKey: '06-1', target: '/academy', scrollY: 640, offset: 180 };
    academy.rememberAcademyListPosition(videoPosition);
    location.pathname = '/academy/06';
    assert.equal(academy.requestAcademyListRestore('/academy'), true);
    assert.deepEqual(academy.takeAcademyListRestore('/academy'), videoPosition);
    academy.continueAcademyListRestore('04', '/academy');
    location.pathname = '/academy/04';
    assert.equal(academy.requestAcademyListRestore('/academy?q=other'), false);
    assert.equal(academy.requestAcademyListRestore('/academy'), true);
    assert.deepEqual(academy.takeAcademyListRestore('/academy'), videoPosition);
    assert.equal(academy.takeAcademyListRestore('/academy'), null, 'Explicit restoration is consumed once');
  });
});
