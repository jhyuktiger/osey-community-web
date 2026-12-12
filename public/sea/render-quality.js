/**
 * Local browser frame timing, not a GPU, temperature or battery measurement.
 * Samples are visible rendered frames only. The caller supplies its rAF clock
 * and synchronous frame work so scheduling gaps need not distort the estimate.
 */
export function createRenderQuality(options = {}) {
  const deviceRatio = Number.isFinite(options.devicePixelRatio) && options.devicePixelRatio > 0 ? options.devicePixelRatio : 1;
  const ceiling = Math.min(deviceRatio, 1.6);
  const levels = [ceiling];
  for (const cap of [1.25, 1]) {
    const ratio = Math.min(ceiling, cap);
    if (ratio < levels[levels.length - 1]) levels.push(ratio);
  }
  const windowDurations = new Float64Array(4), windowCounts = new Uint32Array(4);
  let mode = 'auto', active = true, level = 0, pixelRatio = ceiling;
  let previous = null, previousWorkMs = 0, warmUntil = 0, status = 'warming';
  let longGapInterval = null, longGapCount = 0;
  let duration = 0, count = 0, cadenceCount = 0, slowWindows = 0, fastWindows = 0;
  let ringIndex = 0, ringSize = 0, sampledDuration = 0, sampledCount = 0;
  let fps = null, cadenceLimited = false, lastRatioChange = -Infinity;
  let cadenceProbe = null, probeCooldownUntil = 0;

  function getReport() {
    return {mode, pixelRatio, fps, sampleDurationMs: sampledDuration, sampleCount: sampledCount, status, cadenceLimited, estimate: 'browser-frame-timing'};
  }
  function publish() {
    if (typeof options.onReport === 'function') options.onReport(getReport());
  }
  function reset(timestamp = null, workMs = 0) {
    previous = timestamp;
    previousWorkMs = workMs;
    longGapInterval = null; longGapCount = 0;
    warmUntil = timestamp === null ? 0 : timestamp + 1000;
    duration = 0; count = 0; cadenceCount = 0;
    slowWindows = 0; fastWindows = 0;
    ringIndex = 0; ringSize = 0; sampledDuration = 0; sampledCount = 0;
    windowDurations.fill(0); windowCounts.fill(0);
    fps = null; cadenceLimited = false; status = active ? 'warming' : 'paused';
  }
  function setMode(value) {
    if (value !== 'auto' && value !== 'clear' && value !== 'save') return false;
    if (mode === value) return true;
    mode = value;
    cadenceProbe = null;
    if (value === 'clear') pixelRatio = ceiling;
    else if (value === 'save') pixelRatio = Math.min(ceiling, 1);
    level = levels.indexOf(pixelRatio);
    if (level < 0) level = 0;
    lastRatioChange = previous === null ? -Infinity : previous;
    reset(); publish();
    return true;
  }
  function setActive(value) {
    value = !!value;
    if (active === value) return;
    active = value;
    reset(); publish();
  }
  function recordFrame(timestamp, workMs) {
    if (!active || !Number.isFinite(timestamp) || timestamp < 0 || !Number.isFinite(workMs) || workMs < 0) return false;
    if (previous === null) { previous = timestamp; previousWorkMs = workMs; warmUntil = timestamp + 1000; return false; }
    const interval = timestamp - previous, intervalStarted = previous;
    if (interval === 0) return false;
    // The interval between rAF starts includes the preceding frame's work.
    // Re-warm for an unexplained scheduling interruption, while retaining
    // continuous expensive rendering as evidence for a smaller render buffer.
    if (interval < 0) { reset(timestamp, workMs); publish(); return false; }
    let uncertainCadence = false;
    if (interval > 120 && interval - previousWorkMs > 120) {
      // GPU waiting can also leave little synchronous work. Three similar
      // visible intervals establish a cadence, not its cause; use the existing
      // reversible probe below. Isolated, irregular and one-second gaps re-warm.
      const similar = longGapInterval !== null && Math.abs(interval - longGapInterval) <= longGapInterval * .2;
      const nextCount = interval < 1000 ? similar ? Math.min(3, longGapCount + 1) : 1 : 0;
      if (nextCount < 3) {
        reset(timestamp, workMs);
        longGapInterval = nextCount ? interval : null; longGapCount = nextCount;
        publish(); return false;
      }
      longGapInterval = interval; longGapCount = nextCount; uncertainCadence = true;
    } else { longGapInterval = null; longGapCount = 0; }
    previous = timestamp;
    previousWorkMs = workMs;
    if (intervalStarted < warmUntil) return false;
    duration += interval; count++;
    // Low-work, near-exact multiples of 60 Hz can be browser cadence limits.
    // This conservative heuristic does not claim to identify their real cause.
    const multiple = Math.round(interval / (1000 / 60));
    if (uncertainCadence || multiple >= 2 && Math.abs(interval - multiple * (1000 / 60)) < 2 && workMs < Math.min(8, interval * .2)) cadenceCount++;
    if (duration < 1000) return false;

    const windowFps = count * 1000 / duration;
    cadenceLimited = cadenceCount / count >= .8;
    if (ringSize === 4) { sampledDuration -= windowDurations[ringIndex]; sampledCount -= windowCounts[ringIndex]; }
    else ringSize++;
    windowDurations[ringIndex] = duration; windowCounts[ringIndex] = count;
    sampledDuration += duration; sampledCount += count; ringIndex = (ringIndex + 1) % 4;
    fps = sampledCount * 1000 / sampledDuration; status = 'measuring';
    duration = 0; count = 0; cadenceCount = 0;

    if (mode === 'auto') {
      let nextLevel = level;
      if (cadenceProbe) {
        cadenceProbe.windows++;
        cadenceProbe.fps += windowFps;
        if (cadenceProbe.windows >= 3) {
          const measuredFps = cadenceProbe.fps / cadenceProbe.windows;
          const improved = measuredFps >= cadenceProbe.baselineFps * 1.15 && measuredFps >= cadenceProbe.baselineFps + 4;
          if (!improved) nextLevel = cadenceProbe.originalLevel;
          cadenceProbe = null;
          probeCooldownUntil = timestamp + 30000;
          slowWindows = 0; fastWindows = 0;
        }
      } else {
        slowWindows = windowFps < 42 ? slowWindows + 1 : 0;
        fastWindows = windowFps >= 55 ? fastWindows + 1 : 0;
        if (cadenceLimited) {
          // CPU submission time cannot distinguish a browser FPS cap from GPU
          // pressure. Try one smaller buffer, then restore clarity if FPS stays
          // capped. A cooldown prevents repeated no-benefit resolution changes.
          if (slowWindows >= 3 && timestamp >= probeCooldownUntil && timestamp - lastRatioChange >= 5000 && level < levels.length - 1) {
            cadenceProbe = { originalLevel: level, baselineFps: windowFps, windows: 0, fps: 0 };
            nextLevel = level + 1;
          }
        } else if (slowWindows >= 3 && timestamp - lastRatioChange >= 5000) nextLevel = Math.min(level + 1, levels.length - 1);
        else if (fastWindows >= 10 && timestamp - lastRatioChange >= 12000) nextLevel = Math.max(level - 1, 0);
      }
      if (nextLevel !== level) {
        level = nextLevel; pixelRatio = levels[level]; lastRatioChange = timestamp;
        reset(timestamp, workMs); publish(); return true;
      }
    } else { slowWindows = 0; fastWindows = 0; }
    publish();
    return false;
  }
  return {setMode, setActive, recordFrame, getReport, getMode: () => mode, getPixelRatio: () => pixelRatio};
}
