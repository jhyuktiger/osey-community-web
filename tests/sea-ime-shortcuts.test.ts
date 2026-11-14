import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';

const app = readFileSync(new URL('../public/sea/app.js', import.meta.url), 'utf8');
const imeHelper = new URL('../public/sea/ime-key.js', import.meta.url);

function shortcuts({ confirmOpen = false, saving = false } = {}) {
  const input = new EventTarget(), cover = new EventTarget();
  const save = { count: 0 }, close = { count: 0 };
  const confirmation = { hidden: !confirmOpen };
  let restoredFocus = false;
  const question = { focus: () => { restoredFocus = true; } };
  const context = createContext({
    input, cover, saving, sheetFooter: { querySelector: () => ({}) },
    sheetBody: { querySelector: (selector: string) => selector === '.sea-confirm' ? confirmation : selector === '[data-action="delete-question"]' ? question : null },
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
  const dismissStart = app.indexOf('function dismissBoatDeleteConfirmation() {');
  const dismissEnd = app.indexOf('\n}', dismissStart) + 2;
  if (dismissStart >= 0) runInContext(app.slice(dismissStart, dismissEnd), context);
  assert.ok(profileStart >= 0 && profileEnd > profileStart && sheetStart >= 0 && sheetEnd > sheetStart);
  runInContext(app.slice(profileStart, profileEnd) + app.slice(sheetStart, sheetEnd), context);
  function press(target: EventTarget, key: string, state: { isComposing?: boolean; keyCode?: number; repeat?: boolean } = {}) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key, ...state });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }
  return { input, cover, press, save, close, confirmation, get restoredFocus() { return restoredFocus; } };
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

test('Escape dismisses only the boat deletion confirmation and restores the delete button', () => {
  const state = shortcuts({ confirmOpen: true });
  assert.equal(state.press(state.cover, 'Escape'), true);
  assert.equal(state.confirmation.hidden, true);
  assert.equal(state.restoredFocus, true);
  assert.equal(state.close.count, 0);
  assert.equal(state.press(state.cover, 'Escape', { repeat: true }), true);
  assert.equal(state.close.count, 0, 'holding down Escape must not dismiss the outer sheet');
  assert.equal(state.press(state.cover, 'Escape'), true);
  assert.equal(state.close.count, 1);
});

test('IME and an active save both leave the deletion confirmation open', () => {
  for (const state of [shortcuts({ confirmOpen: true }), shortcuts({ confirmOpen: true, saving: true })]) {
    assert.equal(state.press(state.cover, 'Escape', { keyCode: 229 }), false);
    assert.equal(state.confirmation.hidden, false);
    assert.equal(state.restoredFocus, false);
    assert.equal(state.close.count, 0);
  }
  const saving = shortcuts({ confirmOpen: true, saving: true });
  assert.equal(saving.press(saving.cover, 'Escape'), true);
  assert.equal(saving.confirmation.hidden, false);
  assert.equal(saving.close.count, 0);
});
