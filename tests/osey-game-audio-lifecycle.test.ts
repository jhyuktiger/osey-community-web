import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
function audio(playing = true) {
  const listeners = new Map<string, (event?: unknown) => void>();
  const music = { paused: !playing, currentTime: 12, playCalls: 0, pause() { this.paused = true; }, play() { this.playCalls++; this.paused = false; return Promise.resolve(); } };
  const document = { hidden: false, baseURI: 'https://osey.app/game/', addEventListener: (name: string, callback: (event?: unknown) => void) => listeners.set(name, callback), getElementById: () => ({ addEventListener() {} }) };
  const host = { postMessage() {} };
  const context = vm.createContext({ URL, parent: host, window: {}, document, LANG: 'ko', running: true, roundActive: true, soundOn: true, bgm: music, bgmKey: 'seoul', S: { phase: 'play' }, show() {}, last: 0, performance: { now: () => 1234 }, addEventListener: (name: string, callback: (event?: unknown) => void) => listeners.set(name, callback) });
  const a = html.indexOf("document.addEventListener('click',e=>"), b = html.indexOf('/* ---------- state ---------- */', a);
  assert.ok(a >= 0 && b > a);
  const bridge = html.match(/\/\* Integration navigation bridge\. \*\/([\s\S]*?)\/\* End integration navigation bridge\. \*\//)?.[1];
  assert.ok(bridge); vm.runInContext(html.slice(a, b) + '\n' + bridge, context);
  const message = (type: string) => listeners.get('message')?.({ source: host, origin: 'https://osey.app', data: { type } });
  return { music, context, message, visibility(hidden: boolean) { document.hidden = hidden; listeners.get('visibilitychange')?.(); } };
}

test('foregrounding never resumes audio while the exit decision is still pending', () => {
  const f = audio(); f.message('osey-game-pause-for-exit'); f.visibility(true); f.visibility(false);
  assert.equal(f.music.paused, true); assert.equal(f.music.playCalls, 0); assert.equal(f.context.running, false);
  f.message('osey-game-resume-after-exit');
  assert.equal(f.music.playCalls, 1); assert.equal(f.music.currentTime, 12); assert.equal(f.context.running, true);
});

test('canceling exit preserves an already stopped music track across a visibility cycle', () => {
  const f = audio(false); f.message('osey-game-pause-for-exit'); f.visibility(true); f.visibility(false); f.message('osey-game-resume-after-exit');
  assert.equal(f.music.paused, true); assert.equal(f.music.playCalls, 0);
});

test('canceling exit while hidden only defers audio that was playing before the decision', () => {
  for (const playing of [false, true]) {
    const f = audio(playing); f.message('osey-game-pause-for-exit'); f.visibility(true); f.message('osey-game-resume-after-exit');
    assert.equal(f.music.playCalls, 0);
    f.visibility(false);
    assert.equal(f.music.playCalls, playing ? 1 : 0);
    assert.equal(f.music.paused, !playing);
  }
});

test('ordinary visibility pause still restores a previously playing unmuted track', () => {
  const f = audio(); f.visibility(true); assert.equal(f.music.paused, true); f.visibility(false);
  assert.equal(f.music.playCalls, 1); assert.equal(f.music.currentTime, 12);
  const muted = audio(); muted.visibility(true); muted.context.soundOn = false; muted.visibility(false);
  assert.equal(muted.music.playCalls, 0);
});
