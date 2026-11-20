import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderQuality } from '../public/sea/render-quality.js';

function makeQuality(options: Parameters<typeof createRenderQuality>[0] = {}) {
  return createRenderQuality(options);
}

// Advancing this clock controls both frame cadence and measured frame work.
function clock(quality: ReturnType<typeof createRenderQuality>) {
  let time = 1000;
  return {
    frames(count: number, interval = 1000 / 60, work = 12) {
      for (let frame = 0; frame < count; frame++) {
        time += interval;
        quality.recordFrame(time, work);
      }
    },
    at(value: number, work = 12) { time = value; quality.recordFrame(time, work); },
    get time() { return time; },
  };
}

test('all modes respect device DPR and the original renderer ceiling, while save reduces resolution', async () => {
  for (const [devicePixelRatio, expected] of [[3, 1.6], [1.25, 1.25], [.8, .8], [NaN, 1], [Infinity, 1], [0, 1], [-1, 1]]) {
    const quality = await makeQuality({devicePixelRatio});
    assert.equal(quality.getReport().pixelRatio, expected);
    assert.equal(quality.setMode('clear'), true);
    assert.equal(quality.getReport().pixelRatio, expected);
    assert.equal(quality.setMode('save'), true);
    assert.equal(quality.getReport().pixelRatio, Math.min(expected, 1));
    const before = quality.getReport();
    for (const value of ['', 'ultra', null, NaN, {}, 1]) assert.equal(quality.setMode(value), false);
    assert.deepEqual(quality.getReport(), before, 'invalid modes preserve both selection and samples');
  }
});

test('visible finite samples produce a bounded local timing report after warmup', async () => {
  const reports: any[] = [];
  const quality = await makeQuality({devicePixelRatio: 3, onReport: (report: unknown) => reports.push(report)});
  const timer = clock(quality);
  timer.frames(50);
  assert.equal(quality.getReport().fps, null, 'first warmup is excluded');
  timer.frames(80);
  const report = quality.getReport();
  assert.ok(Math.abs((report.fps ?? 0) - 60) < .01);
  assert.ok(report.sampleDurationMs >= 1000 && report.sampleDurationMs < 1100);
  assert.ok(report.sampleCount >= 59 && report.sampleCount <= 66);
  assert.equal(report.estimate, 'browser-frame-timing');
  assert.equal(report.status, 'measuring');
  assert.equal(reports.length, 1, 'report is available within one second after warmup');
  timer.frames(600);
  assert.ok(quality.getReport().sampleDurationMs <= 4200, 'retained measurement window is bounded');
  assert.ok(reports.length <= 11, 'notifications do not allocate a report on every frame');
});

test('a frame interval that straddles the warmup boundary is fully excluded', async () => {
  const quality = await makeQuality();
  const timer = clock(quality);
  timer.frames(38, 55, 12);
  assert.equal(quality.getReport().fps, null, 'less than one second of fully post-warmup intervals is not a complete window');
  timer.frames(1, 55, 12);
  assert.ok(Math.abs((quality.getReport().fps ?? 0) - 1000 / 55) < .01);
  assert.equal(quality.getReport().sampleCount, 19);
});

test('pause discards old measurements and resume excludes hidden time and a fresh warmup', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(150);
  assert.ok((quality.getReport().fps ?? 0) > 59);
  quality.setActive(false);
  assert.equal(quality.getReport().status, 'paused');
  assert.equal(quality.getReport().sampleCount, 0);
  assert.equal(quality.getReport().fps, null);
  timer.frames(100, 1000, 200);
  assert.equal(quality.getReport().sampleCount, 0);
  quality.setActive(true);
  timer.frames(50);
  assert.equal(quality.getReport().status, 'warming');
  assert.equal(quality.getReport().fps, null);
  timer.frames(80);
  assert.ok((quality.getReport().fps ?? 0) > 59);
  assert.equal(quality.getReport().pixelRatio, 1.6);
});

test('invalid, repeated, backwards and suspended frame clocks cannot contaminate measurements', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(150);
  quality.recordFrame(NaN, 12);
  quality.recordFrame(Infinity, 12);
  quality.recordFrame(timer.time, NaN);
  quality.recordFrame(timer.time, Infinity);
  quality.recordFrame(timer.time, -2);
  assert.ok(Number.isFinite(quality.getReport().fps));
  timer.at(timer.time - 100);
  assert.equal(quality.getReport().fps, null, 'backwards timestamps start a new visible session');
  timer.frames(150);
  timer.at(timer.time + 5000);
  assert.equal(quality.getReport().fps, null, 'large scheduling gaps are excluded');
  assert.equal(quality.getReport().status, 'warming');
  timer.frames(150);
  assert.ok(Math.abs((quality.getReport().fps ?? 0) - 60) < .01);
  assert.equal(quality.getReport().pixelRatio, 1.6);
});

test('auto requires sustained pressure, resets stale estimates and uses a longer recovery dwell', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(20, 40, 28);
  timer.frames(65, 40, 28);
  assert.equal(quality.getReport().pixelRatio, 1.6, 'one short slow period does not change quality');
  timer.frames(20, 40, 28);
  assert.equal(quality.getReport().pixelRatio, 1.25, 'three slow measurement windows lower one step');
  assert.equal(quality.getReport().fps, null, 'a ratio change does not report stale measurements for the old ratio');
  timer.frames(120);
  assert.equal(quality.getReport().pixelRatio, 1.25, 'a brief recovery does not oscillate');
  timer.frames(660);
  assert.equal(quality.getReport().pixelRatio, 1.6, 'sustained fast rendering eventually recovers');
  timer.frames(50, 40, 28);
  assert.equal(quality.getReport().pixelRatio, 1.6, 'the recovery transition has fresh warmup and hysteresis');
});

test('continuous expensive frames above 120ms still measure and reduce automatic quality', () => {
  for (const [interval, work] of [[125, 120], [150, 145]]) {
    const quality = makeQuality({devicePixelRatio: 3});
    const timer = clock(quality);
    timer.frames(160, interval, work);
    const report = quality.getReport();
    assert.equal(report.pixelRatio, 1, `${interval}ms rendering reaches the lower buffer size`);
    assert.equal(report.status, 'measuring');
    assert.ok(Math.abs((report.fps ?? 0) - 1000 / interval) < .01);
    assert.ok(report.sampleDurationMs >= 1000);
    assert.equal(report.cadenceLimited, false);
  }
});

test('a long interval is explained by preceding render work, while an idle gap still rewarms', () => {
  const quality = makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  quality.setMode('clear');
  for (let frame = 0; frame < 100; frame++) {
    timer.frames(1, 17, 145);
    timer.frames(1, 150, 1);
  }
  assert.equal(quality.getReport().status, 'measuring', 'cheap current work cannot hide the preceding expensive frame');
  assert.ok((quality.getReport().fps ?? 0) > 11 && (quality.getReport().fps ?? 0) < 13);
  timer.at(timer.time + 5000, 145);
  assert.equal(quality.getReport().fps, null, 'expensive current work does not explain a preceding suspension');
  assert.equal(quality.getReport().status, 'warming');
  timer.frames(2, 150, 1);
  assert.equal(quality.getReport().fps, null, 'an isolated unexplained long scheduling gap remains excluded');
  assert.equal(quality.getReport().pixelRatio, 1.6);
});

test('consistent long low-work frames are measured and a no-benefit probe restores clarity', () => {
  for (const interval of [125, 150]) {
    const ratios: number[] = [];
    const quality = makeQuality({devicePixelRatio: 3, onReport: report => {
      if (ratios.at(-1) !== report.pixelRatio) ratios.push(report.pixelRatio);
    }});
    const timer = clock(quality);
    timer.frames(160, interval, 1);
    assert.deepEqual(ratios, [1.6, 1.25, 1.6], `${interval}ms fixed cadence gets one reversible probe`);
    assert.equal(quality.getReport().status, 'measuring');
    assert.ok(Math.abs((quality.getReport().fps ?? 0) - 1000 / interval) < .01);
    assert.equal(quality.getReport().cadenceLimited, true);
  }
});

test('a long low-work frame probe keeps the smaller buffer when real cadence improves', () => {
  const quality = makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(40, 150, 1);
  assert.equal(quality.getPixelRatio(), 1.25, 'sustained visible GPU-wait-like frames get a bounded probe');
  timer.frames(240, 1000 / 60, 1);
  assert.equal(quality.getPixelRatio(), 1.25, 'improved cadence retains the probed resolution');
  assert.ok((quality.getReport().fps ?? 0) > 55);
});

for (const work of [8, 10]) {
  test(`uncertain long cadence uses a reversible probe with ${work}ms work`, () => {
    const ratios: number[] = [];
    const quality = makeQuality({devicePixelRatio: 3, onReport: report => {
      if (ratios.at(-1) !== report.pixelRatio) ratios.push(report.pixelRatio);
    }});
    const timer = clock(quality);
    timer.frames(160, 150, work);
    assert.deepEqual(ratios, [1.6, 1.25, 1.6], `${work}ms work cannot identify the cause of the long cadence`);
    assert.equal(quality.getReport().pixelRatio, 1.6);
    assert.equal(quality.getReport().cadenceLimited, true);
    assert.ok(Math.abs((quality.getReport().fps ?? 0) - 1000 / 150) < .01);
  });
}

test('isolated, irregular and inactive long gaps cannot establish a visible cadence', () => {
  const quality = makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  for (let repeat = 0; repeat < 8; repeat++) {
    timer.frames(150);
    timer.at(timer.time + 150, 1);
    assert.equal(quality.getReport().fps, null, 'separated long gaps do not accumulate evidence');
  }
  for (let repeat = 0; repeat < 20; repeat++) {
    for (const interval of [150, 300, 130, 450]) timer.frames(1, interval, 1);
  }
  assert.equal(quality.getReport().fps, null, 'irregular interruptions are not a sustained render cadence');
  assert.equal(quality.getPixelRatio(), 1.6);
  quality.setActive(false);
  timer.frames(160, 150, 1);
  assert.equal(quality.getReport().status, 'paused');
  assert.equal(quality.getReport().sampleCount, 0);
  quality.setActive(true);
  timer.frames(3, 150, 1);
  assert.equal(quality.getReport().status, 'warming', 'resume starts fresh evidence and warmup');
  assert.equal(quality.getReport().fps, null);
  assert.equal(quality.getPixelRatio(), 1.6);
});

test('alternating healthy and pressured windows do not accumulate a delayed downgrade', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(70);
  for (let repeat = 0; repeat < 8; repeat++) {
    timer.frames(26, 40, 28);
    timer.frames(65);
  }
  assert.equal(quality.getReport().pixelRatio, 1.6);
});

test('low-work cadence throttling is reported but does not trigger automatic quality loss', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(450, 1000 / 30, 1);
  const report = quality.getReport();
  assert.ok(Math.abs((report.fps ?? 0) - 30) < .01);
  assert.equal(report.cadenceLimited, true);
  assert.equal(report.pixelRatio, 1.6);
  timer.frames(20, 1000, 1);
  assert.equal(quality.getReport().fps, null, 'one FPS background-like throttling is excluded');
});

test('a bounded lower-resolution probe distinguishes low-CPU GPU pressure from fixed browser cadence', () => {
  const reports: any[] = [];
  const quality = makeQuality({devicePixelRatio: 3, onReport: (report: unknown) => reports.push(report)});
  const timer = clock(quality);
  timer.frames(180, 1000 / 30, 3);
  assert.equal(quality.getPixelRatio(), 1.25, 'sustained low-work 30fps gets one provisional resolution step');
  timer.frames(300, 1000 / 60, 3);
  assert.equal(quality.getPixelRatio(), 1.25, 'the lower resolution remains when actual frame cadence improves');
  assert.ok((quality.getReport().fps ?? 0) > 55);
  assert.ok(reports.some(report => report.pixelRatio === 1.25));
});

test('a resolution probe restores clarity when it cannot improve a fixed 30fps cadence', () => {
  const ratios: number[] = [];
  const quality = makeQuality({devicePixelRatio: 3, onReport: report => {
    if (ratios.at(-1) !== report.pixelRatio) ratios.push(report.pixelRatio);
  }});
  const timer = clock(quality);
  timer.frames(900, 1000 / 30, 3);
  assert.deepEqual(ratios, [1.6, 1.25, 1.6]);
  assert.equal(quality.getReport().pixelRatio, 1.6);
  assert.equal(quality.getReport().cadenceLimited, true);
});

test('manual quality selection cancels an in-progress resolution probe', () => {
  const quality = makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  timer.frames(180, 1000 / 30, 3);
  assert.equal(quality.getPixelRatio(), 1.25);
  quality.setMode('save');
  timer.frames(450, 1000 / 30, 3);
  assert.equal(quality.getReport().pixelRatio, 1);
  assert.equal(quality.getReport().mode, 'save');
});

test('manual modes remain fixed under pressure and changing modes starts fresh measurements', async () => {
  const quality = await makeQuality({devicePixelRatio: 3});
  const timer = clock(quality);
  quality.setMode('clear');
  timer.frames(450, 40, 28);
  assert.equal(quality.getReport().pixelRatio, 1.6);
  quality.setMode('save');
  assert.equal(quality.getReport().fps, null);
  timer.frames(900);
  assert.equal(quality.getReport().pixelRatio, 1);
  quality.setMode('auto');
  assert.equal(quality.getReport().pixelRatio, 1, 'auto resumes conservatively from the current ratio');
  timer.frames(20);
  assert.equal(quality.getReport().fps, null);
});
