// UI cues: UISFX 0.4.0, CC0. See assets/sea/audio/README.md.
// Surf and footsteps are quiet local noise synthesis, not recorded UISFX audio.
const CUES = Object.freeze({
  button: ['soft-press', .33, .085], open: ['soft-open', .30, .14],
  close: ['soft-close', .27, .14], success: ['soft-success', .27, .3],
  launch: ['organic-send', .31, .4], jump: ['organic-drag-start', .22, .3],
  land: ['organic-drop', .24, .2], sit: ['organic-press', .22, .25],
  stand: ['organic-release', .2, .25], skip:['organic-drop', .10, .22], mine: ['organic-press', .18, .35],
});
// Frequency in Hz, onset and length in seconds, then relative note level.
const ACHIEVEMENTS = {
  coin: { level: .17, shimmer: .20, notes: [[659.25, 0, .20, .68], [987.77, .065, .29, .46]] },
  short: { level: .055, shimmer: .05, notes: [[392, 0, .18, .60]] },
  medium: { level: .105, shimmer: .06, notes: [[523.25, 0, .20, .66], [659.25, .07, .20, .48]] },
  long: { level: .155, shimmer: .08, notes: [[523.25, 0, .19, .67], [659.25, .075, .21, .54], [783.99, .15, .26, .50]] },
};
const ATMOSPHERES = { day: { level: .095, cutoff: 1100 }, sunset: { level: .085, cutoff: 950 }, night: { level: .072, cutoff: 800 } };

/** Optional sound, enabled only after setEnabled(true) in a user gesture.
 * No persistence: the caller owns the saved preference and visible sound control.
 * isEnabled retains that successful preference during temporary suspension.
 */
export function createHarborAudio({ onStateChange } = {}) {
  let context = null, master = null, noise = null, footsteps = null, ambient = null;
  let enabled = false, wanted = false, disposed = false, externalSuspended = false;
  let volume = .55, atmosphere = 'sunset', revision = 0, stepIndex = 0;
  const document = globalThis.document;
  const buffers = new Map(), pending = new Map(), voices = new Set(), lastPlayed = new Map();
  const isSuspended = () => externalSuspended || Boolean(document?.hidden);
  const canPlay = () => !disposed && enabled && wanted && !isSuspended() && volume > 0 && context?.state === 'running';

  function notify(value) {
    if (enabled === value) return;
    enabled = value;
    try { onStateChange?.(value); } catch { /* A UI callback must not break sound cleanup. */ }
  }
  function setGain(param, value, smooth = false) {
    param.cancelScheduledValues(context.currentTime);
    if (smooth) param.setTargetAtTime(value, context.currentTime, .12);
    else param.setValueAtTime(value, context.currentTime);
  }
  function stopNodes(nodes) {
    for (const node of nodes) {
      try { node.stop?.(); } catch { /* Already-ended one-shot. */ }
      try { node.disconnect(); } catch { /* Already disconnected. */ }
    }
  }
  function stopAll() {
    if (master) setGain(master.gain, 0);
    for (const voice of [...voices]) voice.stop();
    if (ambient) { stopNodes(ambient.nodes); ambient = null; }
    lastPlayed.clear();
  }
  function abortLoads() {
    for (const request of pending.values()) request.controller.abort();
    pending.clear();
  }
  function suspendContext() {
    if (context && context.state !== 'closed') {
      try { Promise.resolve(context.suspend()).catch(() => {}); } catch { /* Browser shutdown. */ }
    }
  }
  function createNoise(seconds) {
    const sampleRate = 22050;
    const buffer = context.createBuffer(1, Math.ceil(seconds * sampleRate), sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 79843;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 4294967296 * 2 - 1) * .8;
    }
    // Taper both ends to zero so the long noise bed has no loop-edge click.
    const edge = Math.min(220, Math.floor(data.length / 4));
    for (let i = 0; i < edge; i++) {
      const mix = i / edge;
      data[i] *= mix; data[data.length - 1 - i] *= mix;
    }
    return buffer;
  }
  function startAtmosphere() {
    if (!canPlay() || ambient) return;
    noise ||= createNoise(12);
    const source = context.createBufferSource(), highpass = context.createBiquadFilter();
    const lowpass = context.createBiquadFilter(), gain = context.createGain();
    const swell = context.createOscillator(), depth = context.createGain();
    const preset = ATMOSPHERES[atmosphere];
    source.buffer = noise; source.loop = true;
    highpass.type = 'highpass'; highpass.frequency.value = 110; highpass.Q.value = .35;
    lowpass.type = 'lowpass'; lowpass.frequency.value = preset.cutoff; lowpass.Q.value = .35;
    gain.gain.value = preset.level;
    swell.type = 'sine'; swell.frequency.value = .075; depth.gain.value = preset.level * .42;
    source.connect(highpass); highpass.connect(lowpass); lowpass.connect(gain); gain.connect(master);
    swell.connect(depth); depth.connect(gain.gain);
    ambient = { nodes: [source, highpass, lowpass, gain, swell, depth], gain, depth, lowpass };
    // Fade in the shared output; no interval or external media loop is needed.
    setGain(master.gain, volume, true); source.start(); swell.start();
  }
  function loadAsset(name) {
    if (buffers.has(name) || pending.has(name) || disposed || !wanted || isSuspended()) return;
    const controller = new AbortController(), ownedContext = context;
    const request = { controller };
    pending.set(name, request);
    Promise.resolve().then(() => fetch(new URL(`./audio/${name}.mp3`, import.meta.url), { signal: controller.signal }))
      .then(response => { if (!response.ok) throw new Error('Audio unavailable'); return response.arrayBuffer(); })
      .then(data => controller.signal.aborted ? null : ownedContext.decodeAudioData(data))
      .then(buffer => { if (buffer && !disposed && !controller.signal.aborted) buffers.set(name, buffer); })
      .catch(() => { /* Offline, unsupported codec, or cancellation: visual feedback still works. */ })
      .finally(() => { if (pending.get(name) === request) pending.delete(name); });
  }
  function preload() { for (const [name] of Object.values(CUES)) loadAsset(name); }
  function finishUnlock(token) {
    if (disposed || token !== revision || !wanted || isSuspended() || context?.state !== 'running') return false;
    notify(true); startAtmosphere(); preload(); return true;
  }
  function failUnlock(token) {
    if (!disposed && token === revision) { wanted = false; stopAll(); notify(false); suspendContext(); }
    return false;
  }
  function setEnabled(value) {
    if (disposed) return Promise.resolve(false);
    wanted = Boolean(value);
    const token = ++revision;
    if (!wanted) { stopAll(); abortLoads(); notify(false); suspendContext(); return Promise.resolve(false); }
    if (isSuspended()) return Promise.resolve(false);
    try {
      if (!context) {
        const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AudioContext) return Promise.resolve(failUnlock(token));
        context = new AudioContext(); master = context.createGain();
        master.gain.value = 0; master.connect(context.destination);
      }
      // Intentionally before any await: Safari also needs resume inside the gesture.
      return Promise.resolve(context.resume()).then(() => finishUnlock(token)).catch(() => failUnlock(token));
    } catch { return Promise.resolve(failUnlock(token)); }
  }
  function refreshSuspension() {
    if (disposed) return;
    if (isSuspended()) { ++revision; stopAll(); abortLoads(); suspendContext(); return; }
    if (!enabled || !wanted || !context) return;
    const token = ++revision;
    try { Promise.resolve(context.resume()).then(() => finishUnlock(token)).catch(() => failUnlock(token)); }
    catch { failUnlock(token); }
  }
  function startVoice(buffer, level, { rate = 1, filterFrequency = 0, duration = 0, offset = 0, attack = 0 } = {}) {
    while (voices.size >= 8) voices.values().next().value.stop();
    const source = context.createBufferSource(), gain = context.createGain();
    const nodes = [source, gain]; let ended = false;
    source.buffer = buffer; source.playbackRate.value = rate;
    gain.gain.value = level;
    if (filterFrequency) {
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFrequency; filter.Q.value = .45;
      source.connect(filter); filter.connect(gain); nodes.push(filter);
    } else source.connect(gain);
    gain.connect(master);
    const voice = { stop() { if (ended) return; ended = true; voices.delete(voice); stopNodes(nodes); } };
    source.onended = () => voice.stop(); voices.add(voice);
    if (duration || attack) {
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(level, context.currentTime + (attack || .006));
      if (duration) gain.gain.linearRampToValueAtTime(0, context.currentTime + duration);
    }
    try { source.start(context.currentTime, offset); if (duration) source.stop(context.currentTime + duration + .01); }
    catch { voice.stop(); return false; }
    return true;
  }
  function playAchievement(name) {
    const { level, shimmer, notes } = ACHIEVEMENTS[name];
    const key = `achievement-${name}`;
    let buffer = buffers.get(key);
    if (!buffer) {
      const sampleRate = context.sampleRate;
      const end = Math.max(...notes.map(([, onset, length]) => onset + length));
      buffer = context.createBuffer(1, Math.ceil(end * sampleRate), sampleRate);
      const samples = buffer.getChannelData(0);
      for (const [frequency, onset, length, strength] of notes) {
        const start = Math.floor(onset * sampleRate), noteSamples = Math.floor(length * sampleRate);
        for (let i = 0; i < noteSamples; i++) {
          const age = i / sampleRate, phase = age * frequency * 2 * Math.PI;
          const envelope = Math.min(1, age / .009, (length - age) / .035) * Math.exp(-9 * age);
          const partial = shimmer * Math.exp(-17 * age) * Math.sin(phase * 2.73);
          samples[start + i] += strength * envelope * (Math.sin(phase) + partial);
        }
      }
      buffers.set(key, buffer);
    }
    return startVoice(buffer, level);
  }
  function play(event, detail = {}) {
    if (!canPlay()) return false;
    if (!detail || typeof detail !== 'object') detail = {};
    if (event === 'mine-reward') return playAchievement('coin');
    if (event === 'skip-result') {
      const { distance } = detail;
      if (!Number.isFinite(distance) || distance < 0) return false;
      return playAchievement(distance < 25 ? 'short' : distance < 50 ? 'medium' : 'long');
    }
    const cue = Object.hasOwn(CUES, event) ? CUES[event] : null, step = event === 'step';
    if (!cue && !step) return false;
    const now = context.currentTime, cooldown = step ? (detail.running ? .105 : .17) : cue[2];
    if (now - (lastPlayed.get(event) ?? -Infinity) < cooldown) return false;
    if (step) {
      footsteps ||= createNoise(1.2);
      const wood = detail.surface === 'wood', water = detail.surface === 'water', running = Boolean(detail.running);
      const strength = Number.isFinite(detail.strength) ? Math.max(.2, Math.min(1.3, detail.strength)) : 1;
      const duration = wood ? .065 : water ? .15 : .105, rate = 1 + Math.random() * .12;
      // Leave both the noise taper and the playback-rate-adjusted grain tail
      // outside the slice, so variation never truncates an individual contact.
      const minOffset = .012, maxOffset = footsteps.duration - (duration + .012) * rate - .012;
      const offset = minOffset + Math.random() * Math.max(0, maxOffset - minOffset);
      const footSign = detail.foot === 'right' ? 1 : detail.foot === 'left' ? -1 : stepIndex % 2 ? 1 : -1;
      const variation = (.98 + Math.random() * .04) * (1 + footSign * .025);
      // Broadband grains, with no pitched oscillator or musical footstep loop.
      const result = startVoice(footsteps, (wood ? .105 : water ? .045 : .072) * strength * (running ? 1.15 : 1) * variation,
        { rate, offset, filterFrequency: wood ? 1050 : water ? 650 : 1800, duration, attack: .006 });
      if (result) { lastPlayed.set(event, now); stepIndex++; }
      return result;
    }
    const [name, level] = cue, buffer = buffers.get(name);
    if (!buffer) { loadAsset(name); return false; }
    // The source drop's main impact is 70 ms into the file. Keep the real
    // touchdown hook and retain its unchanged tail, with a click-free new attack.
    const attenuation=event==='skip'?Math.max(.12,1-(Number.isFinite(detail.distance)?detail.distance:0)/32):1;
    const result = startVoice(buffer, level*attenuation, event === 'land'||event==='skip' ? { offset: .05, attack: .006 } : undefined);
    if (result) { lastPlayed.set(event, now); if (event === 'land') lastPlayed.set('step', now); }
    return result;
  }
  function setVolume(value) {
    if (disposed || !Number.isFinite(value)) return;
    volume = Math.max(0, Math.min(1, value));
    if (!volume) stopAll();
    else if (canPlay()) { setGain(master.gain, volume, true); startAtmosphere(); }
  }
  function setAtmosphere(mode) {
    if (disposed || !Object.hasOwn(ATMOSPHERES, mode)) return false;
    atmosphere = mode;
    if (ambient) {
      const preset = ATMOSPHERES[mode];
      setGain(ambient.gain.gain, preset.level, true); setGain(ambient.depth.gain, preset.level * .42, true);
      setGain(ambient.lowpass.frequency, preset.cutoff, true);
    }
    return true;
  }
  function dispose() {
    if (disposed) return;
    disposed = true; wanted = false; ++revision;
    document?.removeEventListener?.('visibilitychange', refreshSuspension);
    stopAll(); abortLoads(); notify(false); buffers.clear(); noise = null; footsteps = null;
    if (master) { master.disconnect(); master = null; }
    if (context && context.state !== 'closed') { try { Promise.resolve(context.close()).catch(() => {}); } catch { /* Already closing. */ } }
  }
  document?.addEventListener?.('visibilitychange', refreshSuspension);
  return { setEnabled, isEnabled: () => enabled, play, setSuspended(value) { externalSuspended = Boolean(value); refreshSuspension(); },
    setVolume, getVolume: () => volume, setAtmosphere, dispose };
}
