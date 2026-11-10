import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
// The actual overlay transitions must stop hidden media, rather than just hiding its canvas.
function portrait({ reduced = false, rejectPlay = false, deferPlay = false } = {}) {
  let id = 0, draws = 0;
  const plays: {resolve: () => void; reject: (error: Error) => void}[]=[];
  const frames = new Map<number, () => void>(), timers = new Map<number, () => void>();
  const listeners = new Map<string, (() => void)[]>();
  const listen = (name: string, fn: () => void) => listeners.set(name, [...listeners.get(name) || [], fn]);
  const dispatch = (name: string) => listeners.get(name)?.forEach(fn => fn());
  const overlays = ['start', 'howto', 'finale'].map(id => ({ id, on: id === 'start', classList: { contains(name: string): boolean { return name === 'on' && overlays.find(o => o.id === id)!.on; }, toggle(_name: string, on: boolean) { overlays.find(o => o.id === id)!.on = on; } } }));
  const nodes: Record<string, any> = Object.fromEntries(overlays.map(o => [o.id, o]));
  const context2d = new Proxy({}, { get: (_, key) => key === 'drawImage' ? () => draws++ : () => {} });
  for (const name of ['osey', 'thanks']) {
    nodes[name + 'Cv'] = { width: 280, getContext: () => context2d };
    nodes[name + 'Vid'] = { paused: true, readyState: rejectPlay ? 0 : 2, videoWidth: 300, videoHeight: 300, currentTime: 1.5, dataset: {},
      playCalls: 0, pause() { this.paused = true; }, play() { this.playCalls++; if (rejectPlay) return Promise.reject(Error('blocked')); this.paused = false; return deferPlay ? new Promise<void>((resolve,reject)=>plays.push({resolve,reject})) : Promise.resolve(); },
      addEventListener: (event: string, fn: () => void) => listen(name + event, fn) };
  }
  const motion = { matches: reduced, addEventListener: (_event: string, fn: () => void) => listen('motion', fn) };
  const document = { hidden: false, getElementById: (id: string) => nodes[id], addEventListener: listen, querySelectorAll: (selector: string) => selector === '.ov' ? overlays : [] };
  const context = vm.createContext({ document, matchMedia: () => motion, OSEY: { naturalWidth: 100, naturalHeight: 100, addEventListener: (event: string, fn: () => void) => listen('poster' + event, fn) },
    requestAnimationFrame: (fn: () => void) => { frames.set(++id, fn); return id; }, cancelAnimationFrame: (id: number) => frames.delete(id),
    setTimeout: (fn: () => void) => { timers.set(++id, fn); return id; }, clearTimeout: (id: number) => timers.delete(id),
    fitCards() {}, celebrate() {}, sfx: { popup() {} }, running: false, roundActive: false, updateStartProgress() {}, notifyNavigationState() {},
  });
  const a = html.indexOf('window.__fit=fitCards;') + 'window.__fit=fitCards;'.length, b = html.indexOf('const FX=', a);
  const c = html.indexOf('function show(id)'), d = html.indexOf('function start()', c);
  assert.ok(a > 20 && b > a && c > b && d > c);
  vm.runInContext(html.slice(a, b) + '\n' + html.slice(c, d), context);
  const run = (code: string) => vm.runInContext(code, context);
  const tick = () => { const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn()); };
  return { run, tick, nodes, frames, dispatch, plays, get draws() { return draws; }, visibility(hidden: boolean) { document.hidden = hidden; dispatch('visibilitychange'); }, reduced(value: boolean, emit = true) { motion.matches = value; if(emit) dispatch('motion'); } };
}

test('How to play and gameplay stop the hidden title video and all portrait drawing work; title return owns one loop', () => {
  const f = portrait(); f.tick(); assert.equal(f.nodes.oseyVid.paused, false);
  for (const target of ["'howto'", 'null']) {
    f.run(`show(${target})`); assert.equal(f.nodes.oseyVid.paused, true); assert.equal(f.frames.size, 0);
    const before = f.draws; f.tick(); assert.equal(f.draws, before);
    f.run("show('start');show('start')"); assert.equal(f.nodes.oseyVid.paused, false); assert.equal(f.nodes.oseyVid.currentTime, 1.5); assert.equal(f.frames.size, 1);
    f.dispatch('pointerdown'); f.tick(); assert.equal(f.frames.size, 1);
  }
});

test('background and reduced motion keep portraits stopped and restore only the visible approved loop', () => {
  const f = portrait(); f.visibility(true); assert.equal(f.nodes.oseyVid.paused, true); assert.equal(f.frames.size, 0);
  f.visibility(false); assert.equal(f.frames.size, 1);
  f.reduced(true); assert.equal(f.nodes.oseyVid.paused, true); assert.equal(f.frames.size, 0);
  f.dispatch('pointerdown'); assert.equal(f.nodes.oseyVid.paused, true);
  f.run("show('finale')"); assert.equal(f.nodes.thanksVid.paused, true); assert.equal(f.frames.size, 0);
  f.reduced(false); assert.equal(f.nodes.thanksVid.paused, false); assert.equal(f.nodes.oseyVid.paused, true); assert.equal(f.frames.size, 1);
  f.run("show('start')"); assert.equal(f.nodes.thanksVid.paused, true); assert.equal(f.frames.size, 1);
});

test('a blocked portrait video continues drawing the approved poster and remains cancellable', async () => {
  const f = portrait({ rejectPlay: true }); f.tick(); await Promise.resolve(); assert.ok(f.draws > 0);
  f.run("show('howto')"); assert.equal(f.frames.size, 0); assert.equal(f.nodes.oseyVid.paused, true);
});

test('a queued drawing frame pauses the video if reduced-motion delivery arrives before its change event', () => {
  const f=portrait(); f.reduced(true,false); f.tick(); assert.equal(f.nodes.oseyVid.paused,true); assert.equal(f.frames.size,0);
});

test('a hidden pending play rejection cannot block or pause the new visible title attempt', async () => {
  const f=portrait({deferPlay:true});assert.equal(f.plays.length,1);
  f.run("show('howto');show('start')");assert.equal(f.plays.length,2);
  f.plays[0].reject(Object.assign(Error('interrupted by pause'),{name:'AbortError'}));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.nodes.oseyVid.paused,false);assert.equal(f.frames.size,1);
  f.plays[1].resolve();await new Promise(resolve=>setImmediate(resolve));assert.equal(f.nodes.oseyVid.paused,false);
});
test('a real autoplay denial stops the loop and a visible user gesture retries it once', async () => {
  const f=portrait({deferPlay:true});f.nodes.oseyVid.paused=true;f.plays[0].reject(Object.assign(Error('gesture required'),{name:'NotAllowedError'}));await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.frames.size,0);f.dispatch('pointerdown');assert.equal(f.plays.length,2);assert.equal(f.frames.size,1);
});
