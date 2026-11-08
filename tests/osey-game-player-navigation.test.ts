import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function fixture({ embedded = true, playing = true, audioPlaying = true } = {}) {
  const match = source.match(/\/\* Integration navigation bridge\. \*\/([\s\S]*?)\/\* End integration navigation bridge\. \*\//);
  assert.ok(match, 'The real player provides a parent navigation bridge');
  const sent: { data: Record<string, unknown>; origin: string }[] = [], listeners: Record<string, (event: Record<string, unknown>) => void> = {};
  const academyListeners: Record<string, (event: Record<string, unknown>) => void> = {};
  const host = { postMessage: (data: Record<string, unknown>, origin: string) => sent.push({ data, origin }) };
  const self = { name: 'player' };
  const music = { paused: !audioPlaying, pauseCalls: 0, playCalls: 0, pause() { this.paused = true; this.pauseCalls++; }, play() { this.paused = false; this.playCalls++; return Promise.resolve(); } };
  const context = vm.createContext({ URL, parent: embedded ? host : self, window: self, document: { baseURI: 'https://osey.app/game/', hidden: false, getElementById: (id: string) => id === 'academyExit' ? { addEventListener: (type: string, handler: (event: Record<string, unknown>) => void) => { academyListeners[type] = handler; } } : null }, LANG: 'ko', running: playing, roundActive: playing, soundOn: true, bgm: music, last: 10, performance: { now: () => 1234 }, addEventListener: (type: string, handler: (event: Record<string, unknown>) => void) => { listeners[type] = handler; } });
  vm.runInContext(match[1], context);
  const message = (type: string, properties: Record<string, unknown> = {}) => listeners.message({ source: host, origin: 'https://osey.app', data: { type }, ...properties });
  return { context, host, music, sent, message, academyListeners };
}

test('player reports initial and current unfinished round state without changing the round', () => {
  const f = fixture({ playing: false });
  assert.equal(f.sent.at(-1)?.data.active, false);
  vm.runInContext('roundActive = true; notifyNavigationState()', f.context);
  assert.equal(f.sent.at(-1)?.data.active, true);
  assert.equal(f.sent.at(-1)?.data.language, 'ko');
  assert.equal(f.sent.at(-1)?.origin, 'https://osey.app');
});

test('navigation pause and keep preserve a running round and its existing music position', () => {
  const f = fixture();
  f.message('osey-game-pause-for-exit');
  assert.equal(f.context.running, false); assert.equal(f.context.roundActive, true); assert.equal(f.music.paused, true);
  f.message('osey-game-pause-for-exit');
  f.message('osey-game-resume-after-exit');
  assert.equal(f.context.running, true); assert.equal(f.context.last, 1234); assert.equal(f.music.playCalls, 1);
  f.message('osey-game-resume-after-exit');
  assert.equal(f.music.playCalls, 1);
});

test('keeping an exit dialog never starts an already paused or completed round', () => {
  const paused = fixture({ playing: false });
  paused.context.roundActive = true;
  paused.message('osey-game-pause-for-exit'); paused.message('osey-game-resume-after-exit');
  assert.equal(paused.context.running, false);
  const completed = fixture();
  completed.message('osey-game-pause-for-exit'); completed.context.roundActive = false;
  completed.message('osey-game-resume-after-exit');
  assert.equal(completed.context.running, false);
});

test('navigation commands reject another frame, another origin and malformed data', () => {
  const f = fixture();
  f.message('osey-game-pause-for-exit', { source: {} });
  f.message('osey-game-pause-for-exit', { origin: 'https://evil.example' });
  f.message('osey-game-pause-for-exit', { data: null });
  f.message('osey-game-pause-for-exit', { data: [] });
  f.message('other');
  assert.equal(f.context.running, true); assert.equal(f.music.pauseCalls, 0);
});

test('keep respects muted and already stopped background audio', () => {
  const f = fixture({ audioPlaying: false });
  f.message('osey-game-pause-for-exit'); f.message('osey-game-resume-after-exit');
  assert.equal(f.music.playCalls, 0);
  const muted = fixture(); muted.context.soundOn = false;
  muted.message('osey-game-pause-for-exit'); muted.message('osey-game-resume-after-exit');
  assert.equal(muted.music.playCalls, 0);
});

test('embedded Academy exit requests only its fixed destination and preserves modified clicks', () => {
  const f = fixture(); let prevented = 0;
  f.academyListeners.click({ button: 0, preventDefault: () => prevented++ });
  assert.equal(prevented, 1); assert.equal(f.sent.at(-1)?.data.type, 'osey-game-exit-request'); assert.equal(f.sent.at(-1)?.data.target, 'academy');
  const count = f.sent.length;
  for (const modifier of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey']) f.academyListeners.click({ button: 0, [modifier]: true, preventDefault: () => prevented++ });
  f.academyListeners.click({ button: 1, preventDefault: () => prevented++ });
  f.academyListeners.click({ button: 0, defaultPrevented: true, preventDefault: () => prevented++ });
  assert.equal(f.sent.length, count); assert.equal(prevented, 1);
  const direct = fixture({ embedded: false });
  direct.academyListeners.click({ button: 0, preventDefault: () => prevented++ });
  assert.equal(prevented, 1); assert.equal(direct.sent.length, 0);
});
