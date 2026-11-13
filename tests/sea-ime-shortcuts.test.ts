import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const app = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
const imeHelper = new URL('../public/sea/ime-key.js', import.meta.url);

function shortcuts() {
  const input = new EventTarget(), cover = new EventTarget();
  const save = { count: 0 }, close = { count: 0 };
  const context = createContext({
    input, cover, saving: false, sheetFooter: { querySelector: () => ({}) },
    saveProfile: () => { save.count++; },
    dismissPanel: () => { close.count++; },
  });
  if (app.includes("from './ime-key.js'")) {
    runInContext(readFileSync(imeHelper, 'utf8').replace('export function', 'function'), context);
  }
  const profileStart = app.indexOf("    input.addEventListener('keydown',");
  const profileEnd = app.indexOf('    nameGroup.append', profileStart);
  const sheetStart = app.indexOf("cover.addEventListener('keydown',");
  const sheetEnd = app.indexOf("reducedMotion.addEventListener('change',", sheetStart);
  assert.ok(profileStart >= 0 && profileEnd > profileStart && sheetStart >= 0 && sheetEnd > sheetStart);
  runInContext(app.slice(profileStart, profileEnd) + app.slice(sheetStart, sheetEnd), context);
  function press(target: EventTarget, key: string, state: { isComposing?: boolean; keyCode?: number } = {}) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...state });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return { input, cover, press, save, close };
}

test('IME Enter and Escape leave native composition alone without saving a profile or closing a sheet', () => {
  const { input, cover, press, save, close } = shortcuts();
  for (const state of [{ isComposing: true }, { isComposing: false, keyCode: 229 }]) {
    assert.equal(press(input, 'Enter', state), false);
    assert.equal(press(cover, 'Escape', state), false);
  }
  assert.equal(save.count, 0);
  assert.equal(close.count, 0);
});

test('ordinary Enter saves a profile and ordinary Escape closes the sheet', () => {
  const { input, cover, press, save, close } = shortcuts();
  assert.equal(press(input, 'Enter'), true);
  assert.equal(press(cover, 'Escape'), true);
  assert.equal(save.count, 1);
  assert.equal(close.count, 1);
});
