import {
  AnimationClip, NumberKeyframeTrack, InterpolateSmooth, WrapAroundEnding, ZeroSlopeEnding,
} from './vendor/three.module.js';

// These tracks drive rig-independent controls, never skeleton properties. The
// solver applies one blended pose in avatar space before fixing the contacts.
function clip(name, times, channels) {
  return new AnimationClip(name, -1, Object.entries(channels).map(([channel, values]) =>
    new NumberKeyframeTrack('.' + channel, times, values, InterpolateSmooth)));
}

// Left heel, load, passing, high point, reach, right heel. Extend the keys
// across both feet so the spline has a continuous tangent at each contact.
function stride(name, times, { height, nod, shift, pelvis, chest, arm, forearm }) {
  const repeat = values => values.concat(values.slice(1));
  const alternate = values => values.concat(values.slice(1).map(value => -value));
  return clip(name, times.concat(times.slice(1).map(time => time + .5)), {
    height: repeat(height), nod: repeat(nod), shift: alternate(shift),
    pelvis: alternate(pelvis), chest: alternate(chest),
    arm: alternate(arm), forearm: alternate(forearm),
  });
}

// Height and shift are meters. Rotations use radians. Arm channels specify
// the forward component of the two segment directions, with a softer wrist lag.
const WALK = stride('BeachWalk', [0, .065, .185, .29, .42, .5], {
  height:  [-.014, -.019, -.006, .002, -.006, -.014],
  nod:     [ .006,  .014,  .004,-.009, -.006,  .006],
  shift:   [ .001,  .004,  .008, .007,  .002, -.001],
  pelvis:  [-.053, -.041, -.009, .024,  .049,  .053],
  chest:   [ .060,  .061,  .034,-.006, -.043, -.060],
  arm:     [-.39,  -.43,  -.27,  .01,   .31,   .39],
  forearm: [-.17,  -.22,  -.18, -.04,   .11,   .17],
});
const RUN = stride('BeachRun', [0, .095, .19, .32, .438, .5], {
  height:  [-.013, -.027, -.024, -.009,  .011, -.013],
  nod:     [ .003,  .020,  .010, -.011, -.014,  .003],
  shift:   [ .002,  .006,  .007,  .003, -.001, -.002],
  pelvis:  [-.071, -.043,  .006,  .049,  .071,  .071],
  chest:   [ .092,  .070,  .025, -.052, -.089, -.092],
  arm:     [-.74,  -.64,  -.26,   .40,   .72,   .74],
  forearm: [-.34,  -.42,  -.28,   .09,   .30,   .34],
});

// Two uneven breaths and a short look along the water. The caller already
// supplies a separate visual clock for each visitor.
const IDLE = clip('ShoreIdle', [0, 1.1, 1.8, 2.6, 3.2, 4.3, 5.6, 6.4, 7.5, 8.8], {
  breath: [-.32, .20, .38, .17, -.15, -.34, .29, .34, -.15, -.32],
  look:   [0, .007, .010, .012, .096, .090, .004, -.006, -.027, 0],
  tilt:   [0,-.003,-.006, .001, .009, .013, .002, -.004, -.007, 0],
  chin:   [.004,-.002,-.005, .003, .009, .006,-.003,-.004, .001, .004],
});

// Keep the shared takeoff, airtime and touchdown clock. The elbow trails
// the backswing, the chin lifts at launch and settles after the impact.
const JUMP = clip('JumpFollowThrough', [0, .14, .19, .24, .34, .51, .72, .82, .92, 1], {
  elbow: [0,-.14,-.19,-.04,.12,.08,.03,-.07,.02,0],
  wrist: [0, .09, .12, .02,-.10,-.08,-.025,.055,-.01,0],
  chin:  [0, .01,-.01,-.046,-.035,.013,.023,.039,-.01,0],
});
const STOP = clip('StepSettle', [0, .17, .36, .62, .84, 1], {
  lean: [0, .052, .032, -.013, -.004, 0],
  arm: [0, .15, .08, -.044, -.012, 0],
  chin: [0, -.015, .018, .005, -.004, 0],
});

// Interpolants own mutable caches. Give each visitor its own cursors and
// reuse result buffers without creating an AnimationMixer or a second clock.
function sampler(source, loop) {
  const values = {};
  const ending = loop ? WrapAroundEnding : ZeroSlopeEnding;
  const tracks = source.tracks.map(track => {
    const curve = track.createInterpolant();
    curve.settings = { endingStart: ending, endingEnd: ending };
    return { key: track.name.slice(1), curve };
  });
  let lastTime, lastWeight;
  return (time, weight = 1) => {
    if (time === lastTime && weight === lastWeight) return values;
    lastTime = time;
    lastWeight = weight;
    const t = loop ? time % source.duration : time;
    for (const { key, curve } of tracks) values[key] = curve.evaluate(t)[0] * weight;
    return values;
  };
}

export function createChibiMotion() {
  return {
    walk: sampler(WALK, true), run: sampler(RUN, true), idle: sampler(IDLE, true),
    jump: sampler(JUMP, false), stop: sampler(STOP, false),
  };
}
