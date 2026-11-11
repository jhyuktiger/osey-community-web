import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The browser module is exercised directly at its Web Audio boundary.
import { createHarborAudio } from '../public/sea/audio.js';

function fixture(options: { blocked?: boolean; failedAssets?: boolean; random?: number[] } = {}) {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  function global(key: string, value: unknown) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  class Param {
    value = 0;
    events: { type: string; value: number; time: number }[] = [];
    setValueAtTime(value: number, time: number) { this.value = value; this.events.push({ type: 'set', value, time }); }
    linearRampToValueAtTime(value: number, time: number) { this.value = value; this.events.push({ type: 'ramp', value, time }); }
    setTargetAtTime(value: number) { this.value = value; }
    cancelScheduledValues() {}
  }
  class Node {
    connections: unknown[] = [];
    gain = new Param(); frequency = new Param(); Q = new Param(); playbackRate = new Param();
    type = ''; buffer: any; loop = false; started = false; startedAt = 0; offset = 0; stopped = false; scheduledStop = 0; onended: (() => void) | null = null;
    connect(other: unknown) { this.connections.push(other); return other; }
    disconnect() { this.connections = []; }
    start(when = 0, offset = 0) { this.started = true; this.startedAt = when; this.offset = offset; }
    stop(when = 0) { if (when > 0) this.scheduledStop = when; else { this.stopped = true; this.onended?.(); } }
  }
  const contexts: Context[] = [], requests: string[] = [], states: boolean[] = [];
  let blocked = !!options.blocked;
  class Context {
    state = 'suspended'; currentTime = 0; sampleRate = 22050; destination = new Node();
    nodes: Node[] = []; sources: Node[] = []; resumes = 0; closes = 0; decodes = 0;
    constructor() { contexts.push(this); }
    resume() { this.resumes++; if (blocked) return Promise.reject(new Error('gesture blocked')); this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.closes++; this.state = 'closed'; return Promise.resolve(); }
    createGain() { const n = new Node(); this.nodes.push(n); return n; }
    createBiquadFilter() { const n = new Node(); this.nodes.push(n); return n; }
    createBufferSource() { const n = new Node(); this.nodes.push(n); this.sources.push(n); return n; }
    createOscillator() { const n = new Node(); this.nodes.push(n); return n; }
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / sampleRate, length, sampleRate, numberOfChannels: channels, getChannelData: (channel: number) => data[channel] };
    }
    decodeAudioData() { this.decodes++; return Promise.resolve(this.createBuffer(1, 11025, 22050)); }
  }
  const listeners = new Map<string, () => void>();
  const document = { hidden: false, addEventListener: (name: string, callback: () => void) => listeners.set(name, callback), removeEventListener: (name: string) => listeners.delete(name) };
  global('AudioContext', Context); global('document', document);
  global('fetch', async (url: URL) => { requests.push(url.toString()); if (options.failedAssets) throw new Error('offline'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }; });
  const originalRandom = Math.random;
  let randomIndex = 0;
  if (options.random) Math.random = () => options.random![randomIndex++ % options.random!.length];
  const audio = createHarborAudio({ onStateChange: (enabled: boolean) => states.push(enabled) });
  const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  return { audio, contexts, requests, states, listeners, document, flush,
    unblock() { blocked = false; },
    hidden(value: boolean) { document.hidden = value; listeners.get('visibilitychange')?.(); },
    close() { audio.dispose(); Math.random = originalRandom; for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } },
  };
}

test('a new harbor is silent and makes no audio or asset requests until an explicit enable', async () => {
  const f = fixture();
  try {
    assert.equal(f.audio.isEnabled(), false);
    assert.equal(f.audio.play('button'), false);
    f.audio.setAtmosphere('night'); f.audio.setVolume(.4); f.audio.setSuspended(false);
    await f.flush();
    assert.equal(f.contexts.length, 0); assert.equal(f.requests.length, 0); assert.deepEqual(f.states, []);
    const enabling = f.audio.setEnabled(true);
    assert.equal(f.contexts[0].resumes, 1, 'resume is called before yielding out of the gesture');
    assert.equal(await enabling, true); await f.flush();
    assert.equal(f.audio.isEnabled(), true); assert.deepEqual(f.states, [true]);
    assert.ok(f.requests.length > 0 && f.requests.every(url => url.includes('/public/sea/audio/') && !url.includes('uisfx.com')));
    assert.equal(f.audio.play('button'), true);
  } finally { f.close(); }
});

test('a failed gesture does not report audio enabled or preload files and a later gesture can retry', async () => {
  const f = fixture({ blocked: true });
  try {
    assert.equal(await f.audio.setEnabled(true), false);
    assert.equal(f.audio.isEnabled(), false); assert.deepEqual(f.states, []); assert.equal(f.requests.length, 0);
    f.unblock(); assert.equal(await f.audio.setEnabled(true), true); await f.flush();
    assert.equal(f.contexts.length, 1); assert.deepEqual(f.states, [true]);
  } finally { f.close(); }
});

test('mined coin and tiered skipping result cues play locally and respect volume, suspension and mute', async () => {
  const f = fixture({ failedAssets: true });
  try {
    assert.equal(f.audio.play('mine-reward'), false);
    assert.equal(await f.audio.setEnabled(true), true);
    const context = f.contexts[0];
    function cue(event: string, distance?: number) {
      assert.equal(f.audio.play(event, { distance }), true);
      const source = context.sources.at(-1)!;
      const gain = source.connections[0] as typeof source;
      assert.equal(gain.connections[0], context.nodes[0], 'the cue runs through the shared master gain');
      return { buffer: source.buffer, gain: gain.gain.value };
    }
    const coin = cue('mine-reward');
    const short = cue('skip-result', 9), medium = cue('skip-result', 32), long = cue('skip-result', 59);
    assert.ok(short.gain < medium.gain && medium.gain < long.gain);
    assert.ok(short.buffer.duration < medium.buffer.duration && medium.buffer.duration < long.buffer.duration);
    assert.notEqual(coin.buffer, long.buffer);
    assert.ok(coin.buffer.getChannelData(0).some((sample: number) => Math.abs(sample) > .05));
    f.audio.setVolume(0);
    assert.equal(f.audio.play('mine-reward'), false);
    assert.equal(f.audio.play('skip-result', { distance: 59 }), false);
    f.audio.setVolume(.4);
    f.audio.setSuspended(true);
    assert.equal(f.audio.play('skip-result', { distance: 59 }), false);
    await f.audio.setEnabled(false);
    assert.equal(f.audio.play('mine-reward'), false);
  } finally { f.close(); }
});

test('repeated enable creates one ambient bed and rapid cues have bounded voices and cooldowns', async () => {
  const f = fixture();
  try {
    await Promise.all([f.audio.setEnabled(true), f.audio.setEnabled(true)]); await f.flush();
    const context = f.contexts[0];
    assert.equal(context.sources.filter(node => node.loop && !node.stopped).length, 1);
    assert.equal(f.audio.play('button'), true);
    assert.equal(f.audio.play('button'), false, 'button repeat cannot stack at the same time');
    assert.equal(f.audio.play('step', { surface: 'sand', running: true }), true);
    assert.equal(f.audio.play('step', { surface: 'wood' }), false, 'both terrain types share the step cooldown');
    for (let i = 0; i < 60; i++) {
      context.currentTime += .2;
      f.audio.play(['button', 'open', 'close', 'success', 'launch', 'jump', 'land', 'sit', 'stand'][i % 9]);
    }
    assert.ok(context.sources.filter(node => !node.loop && node.started && !node.stopped).length <= 8);
    assert.equal(f.audio.play('unknown'), false);
    assert.equal(f.audio.play('constructor'), false);
    assert.equal(f.audio.play('toString'), false);
    assert.equal(f.audio.play('__proto__'), false);
  } finally { f.close(); }
});

test('mute cancels playing sounds immediately, keeps decoded buffers and never revives stale cues', async () => {
  const f = fixture();
  try {
    await f.audio.setEnabled(true); await f.flush(); const context = f.contexts[0], requests = f.requests.length;
    assert.equal(f.audio.play('launch'), true);
    const oldSources = [...context.sources];
    assert.equal(await f.audio.setEnabled(false), false); assert.ok(oldSources.every(source => source.stopped));
    assert.equal(context.state, 'suspended'); assert.equal(f.audio.play('success'), false);
    await f.audio.setEnabled(true); await f.flush();
    assert.equal(f.requests.length, requests, 'decoded files are reused');
    assert.equal(context.sources.filter(node => node.loop && !node.stopped).length, 1);
    assert.deepEqual(f.states, [true, false, true]);
  } finally { f.close(); }
});

test('hidden and external suspension silence sources, retain the preference and resume without duplicate loops', async () => {
  const f = fixture();
  try {
    await f.audio.setEnabled(true); await f.flush(); const context = f.contexts[0];
    f.hidden(true); assert.ok(context.sources.every(source => source.stopped));
    assert.equal(f.audio.isEnabled(), true); assert.equal(f.audio.play('jump'), false);
    f.audio.setSuspended(true); f.hidden(false); await f.flush();
    assert.equal(context.state, 'suspended', 'visibility cannot override an external suspension');
    f.audio.setSuspended(false); await f.flush();
    assert.equal(context.sources.filter(node => node.loop && !node.stopped).length, 1);
    assert.deepEqual(f.states, [true]);
  } finally { f.close(); }
});

test('unavailable assets fail quietly while local surf remains playable and volume cannot become invalid', async () => {
  const f = fixture({ failedAssets: true });
  try {
    assert.equal(await f.audio.setEnabled(true), true); await f.flush();
    assert.equal(f.audio.play('button'), false); assert.equal(f.audio.play('land'), false);
    assert.equal(f.audio.play('step', { surface: 'sand' }), true,'an unavailable landing must not suppress a playable local contact');
    f.audio.setVolume(-10); assert.equal(f.audio.getVolume(), 0); assert.equal(f.audio.play('step'), false);
    f.audio.setVolume(100); assert.equal(f.audio.getVolume(), 1);
    f.audio.setVolume(NaN); assert.equal(f.audio.getVolume(), 1);
    f.audio.setAtmosphere('unknown');
  } finally { f.close(); }
});

test('disable during unlock wins and disposed audio cannot resume, fetch, or keep visibility listeners', async () => {
  const f = fixture();
  try {
    const pending = f.audio.setEnabled(true); await f.audio.setEnabled(false);
    assert.equal(await pending, false); assert.equal(f.audio.isEnabled(), false); assert.deepEqual(f.states, []);
    await f.audio.setEnabled(true); await f.flush(); const context = f.contexts[0];
    f.audio.dispose(); f.audio.dispose();
    assert.equal(context.closes, 1); assert.equal(f.listeners.size, 0); assert.ok(context.sources.every(source => source.stopped));
    assert.equal(await f.audio.setEnabled(true), false); assert.equal(f.audio.play('button'), false);
  } finally { f.close(); }
});

test('landing starts the existing impact body at contact with a short attack and unchanged quiet level', async () => {
  const f = fixture();
  try {
    await f.audio.setEnabled(true); await f.flush(); const context=f.contexts[0];
    const requests=f.requests.length;context.currentTime=5;
    assert.equal(f.audio.play('land'),true);
    const source=context.sources.at(-1)!,gain=source.connections[0] as any;
    assert.equal(source.startedAt,5,'the cue still starts at the supplied real contact time');
    assert.equal(source.offset,.05,'skip only the measured weak lead-in, retaining the unchanged MP3');
    assert.deepEqual(gain.gain.events,[{type:'set',value:0,time:5},{type:'ramp',value:.24,time:5.006}]);
    assert.equal(source.playbackRate.value,1);assert.equal(source.scheduledStop,0,'the original impact tail ends naturally');
    await f.flush();assert.equal(f.requests.length,requests,'the adjusted landing uses the existing decoded cue');
  } finally { f.close(); }
});

test('alternating footsteps use different bounded slices of local noise with short envelopes and restrained variation', async () => {
  const f = fixture({random:[0,0,.25,.999,.999,.75]});
  try {
    await f.audio.setEnabled(true); await f.flush(); const context=f.contexts[0],requests=f.requests.length;
    context.currentTime=1;assert.equal(f.audio.play('step',{surface:'sand',foot:'left',strength:.62}),true);
    const left=context.sources.at(-1)!;
    context.currentTime=1.5;assert.equal(f.audio.play('step',{surface:'sand',foot:'right',strength:.62}),true);
    const right=context.sources.at(-1)!;
    assert.equal(left.buffer,right.buffer,'reuse one local noise buffer instead of fetching step files');
    assert.ok(left.buffer.duration>=1,'the source has enough different material for successive grains');
    assert.ok(right.offset>left.offset+.1,'each foot does not restart the same noise attack');
    const targets:number[]=[];
    for(const [source,time] of [[left,1],[right,1.5]] as const) {
      const gain=(source.connections[0] as any).connections[0];
      assert.equal(source.startedAt,time);assert.ok(source.offset>=.012);
      assert.ok(source.offset+(.105+.01)*source.playbackRate.value<source.buffer.duration-.008,'rate and remaining buffer length cannot truncate the grain');
      assert.equal(source.scheduledStop,time+.115);
      assert.equal(gain.gain.events[0].value,0);assert.equal(gain.gain.events[0].time,time);
      assert.equal(gain.gain.events[1].time,time+.006);assert.equal(gain.gain.events[2].time,time+.105);
      assert.equal(gain.gain.events[2].value,0);
      const target=gain.gain.events[1].value;targets.push(target);
      assert.ok(target>.042&&target<.047,'walk grain variation remains within roughly half a decibel of the existing level');
    }
    assert.notEqual(targets[0],targets[1]);
    await f.flush();assert.equal(f.requests.length,requests,'local variation adds no downloads or ambient loops');
    assert.equal(context.sources.filter(source=>source.loop&&!source.stopped).length,1);
  } finally { f.close(); }
});

test('a real landing takes priority over a recent step and suppresses only the next immediate touchdown grain', async () => {
  const f=fixture();
  try {
    await f.audio.setEnabled(true);await f.flush();const context=f.contexts[0];
    context.currentTime=1;assert.equal(f.audio.play('land'),true);
    assert.equal(f.audio.play('step',{surface:'sand'}),false,'contact must not create two simultaneous impacts');
    context.currentTime=1.1;assert.equal(f.audio.play('step',{surface:'wood'}),false);
    context.currentTime=1.171;assert.equal(f.audio.play('step',{surface:'sand'}),true,'normal walking cadence resumes');
    context.currentTime=2;assert.equal(f.audio.play('step',{surface:'sand',running:true}),true);
    assert.equal(f.audio.play('land'),true,'a preceding stride cannot swallow the higher-priority landing');
    context.currentTime=2.05;assert.equal(f.audio.play('step',{surface:'sand',running:true}),false);
    context.currentTime=2.106;assert.equal(f.audio.play('step',{surface:'sand',running:true}),true,'running retains its shorter cooldown');
  } finally {f.close();}
});

test('routine interface cues keep their measured default peaks quiet relative to movement feedback', async () => {
  const f=fixture();
  try {
    await f.audio.setEnabled(true);await f.flush();const context=f.contexts[0];
    assert.equal(f.audio.play('jump'),true);
    const jumpGain=(context.sources.at(-1)!.connections[0] as any).gain.value;
    // Peak amplitudes independently decoded from the unchanged MP3 files.
    for(const [event,peak] of [['button',.4008],['open',.3819],['close',.3995],['success',.4116]] as const) {
      assert.equal(f.audio.play(event),true);
      const level=(context.sources.at(-1)!.connections[0] as any).gain.value;
      assert.ok(level*f.audio.getVolume()*peak<.075,'routine cues stay below about -22.5 dBFS peak at default volume');
      assert.ok(level<=jumpGain*1.6,'routine cues cannot become substantially louder than the movement feedback');
    }
  } finally {f.close();}
});
