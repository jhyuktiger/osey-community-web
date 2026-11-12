import { SLED_COURSE, SLED_SLOPE, duneTerrainHeight, sledDownhillGrade } from './sled-course.js';

const stepMs = 25;
const brakeMs = 650;
const dismountMs = 700;
const clearance = 1.64;

export const SLED_COURSE_REVISION = 2;

export const SLED_RACE = Object.freeze({
  ...SLED_SLOPE,
  starts: Object.freeze([
    Object.freeze({ x: -11.8, z: SLED_COURSE.start.z }),
    Object.freeze({ x: -8.2, z: SLED_COURSE.start.z }),
  ]),
  goMs: 1650,
  pushMs: 575,
  afterFinishMs: brakeMs + dismountMs,
  maxMs: 12000,
});

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const unit = value => clamp(value, 0, 1);
const smooth = value => { const t = unit(value); return t * t * (3 - 2 * t); };
const mix = (a, b, progress) => a + (b - a) * progress;
const turn = (from, to, progress) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * progress;

const currentCourse = {
  ...SLED_SLOPE,
  start: SLED_COURSE.start,
  starts: SLED_RACE.starts,
  gradeAt: sledDownhillGrade,
  speedLimit: 3.58,
  firmSandBonus: .44,
  steeringAngle: .54,
  turnDrag: .42,
};

// Active room checkpoints without a revision were sampled on the original slope.
const legacyCourse = {
  minX: -15.2, maxX: -5.2, finishZ: 43.2,
  start: { x: -10, z: 56.5 },
  starts: [{ x: -11.8, z: 56.5 }, { x: -8.2, z: 56.5 }],
  gradeAt(x, z) {
    const length = this.start.z - this.finishZ;
    const depth = unit((z - this.finishZ) / length);
    const ridge = 2.08 + .86 * Math.exp(-(((x - this.start.x) / 2.75) ** 2));
    return ridge * 6 * depth * (1 - depth) / length;
  },
  speedLimit: 4.05,
  firmSandBonus: 1.02,
  steeringAngle: .66,
  turnDrag: .64,
};

function startState(rider, mode, course) {
  const start = rider.start ?? (mode === 'solo' ? course.start : course.starts[rider.slot]);
  return {
    ...start, start, rider, heading: 0, lean: 0, speed: 0, finishMs: null,
    crossingSpeed: 0, inputIndex: 0, direction: 0, stepSide: 0,
  };
}

function boardSample(state, elapsed) {
  const { start, rider } = state;
  const progress = elapsed / SLED_RACE.goMs;
  const walk = unit(progress / .69), easedWalk = smooth(walk);
  const { x, z, rotation } = rider.from;
  const distance = Math.hypot(start.x - x, start.z - z);
  const facing = distance > .02 ? Math.atan2(start.x - x, start.z - z) : Math.PI;
  const walkedHeading = turn(rotation, facing, smooth(progress / .22));
  return {
    x: mix(x, start.x, easedWalk), z: mix(z, start.z, easedWalk),
    rotation: turn(walkedHeading, Math.PI, smooth((progress - .46) / .28)),
    phase: 'board', progress, seat: smooth((progress - .64) / .34),
    velocity: distance * 6 * walk * (1 - walk) / (SLED_RACE.goMs * .00069),
    boardX: start.x, boardZ: start.z, lean: 0,
  };
}

function advanceRider(state, from, to, course) {
  const dt = (to - from) / 1000;
  const { inputs } = state.rider;
  while (state.inputIndex < inputs.length && inputs[state.inputIndex].at <= from) {
    state.direction = inputs[state.inputIndex++].direction;
  }
  if (state.finishMs !== null) {
    const remaining = 1 - unit((to - state.finishMs) / brakeMs);
    const speed = state.crossingSpeed * remaining;
    state.heading *= Math.exp(-dt * 5.2);
    state.z -= (state.speed + speed) * .5 * dt;
    state.x = clamp(state.x + speed * Math.sin(state.heading) * dt, course.minX, course.maxX);
    state.speed = speed;
    state.lean *= Math.exp(-dt * 6);
    return;
  }

  const pushing = from < SLED_RACE.goMs + SLED_RACE.pushMs;
  const direction = pushing ? 0 : state.direction;
  const edgeDistance = direction > 0 ? course.maxX - state.x : state.x - course.minX;
  const headingTarget = direction * course.steeringAngle * smooth(edgeDistance / .85);
  state.heading = mix(state.heading, headingTarget, 1 - Math.exp(-dt * (direction ? 3.1 : 2.5)));
  state.lean = mix(state.lean, direction * .24, 1 - Math.exp(-dt * 8));
  const slope = course.gradeAt(state.x, state.z);
  // Firmer sand near the crest's fall line rewards a small turn and release.
  const firmSand = 1 / (1 + ((state.x - course.start.x) / 1.7) ** 4);
  const hardTurnDrag = Math.abs(state.heading) * course.turnDrag + Math.abs(direction) * .23;
  const acceleration = pushing ? 2.8 : 2.1 + slope * 6.4 + .4 * firmSand - state.speed * .30 - hardTurnDrag;
  state.speed = clamp(state.speed + acceleration * dt, 0, course.speedLimit + course.firmSandBonus * firmSand);
  const beforeZ = state.z;
  state.z -= Math.cos(state.heading) * state.speed * dt;
  state.x = clamp(state.x + Math.sin(state.heading) * state.speed * dt, course.minX, course.maxX);
  if (state.z <= course.finishZ) {
    state.finishMs = from + (to - from) * (beforeZ - course.finishZ) / (beforeZ - state.z);
    state.crossingSpeed = Math.min(state.speed, 4.45);
  }
}

function dismountOffset(state, elapsed) {
  if (state.finishMs === null || !state.stepSide) return 0;
  const progress = unit((elapsed - state.finishMs - brakeMs) / dismountMs);
  return state.stepSide * .78 * smooth((progress - .14) / .79);
}

// Separate the two boards laterally only when they are close. Longitudinal
// progress is preserved and either rider can cross behind or ahead of the other.
function avoidContact(first, second, previousSide, elapsed, course) {
  const dz = second.z - first.z;
  if (Math.abs(dz) >= clearance) return;
  const firstOffset = dismountOffset(first, elapsed), secondOffset = dismountOffset(second, elapsed);
  const dx = second.x + secondOffset - first.x - firstOffset;
  const lateralGap = Math.sqrt(clearance ** 2 - dz ** 2);
  const gap = lateralGap - dx * previousSide;
  if (gap <= 0) return;

  const firstStopped = first.finishMs !== null && elapsed >= first.finishMs + brakeMs;
  const secondStopped = second.finishMs !== null && elapsed >= second.finishMs + brakeMs;
  if (firstStopped && secondStopped) return;
  const left = previousSide > 0 ? first : second;
  const right = previousSide > 0 ? second : first;
  const leftStopped = left === first ? firstStopped : secondStopped;
  const rightStopped = right === first ? firstStopped : secondStopped;
  const share = leftStopped ? 0 : rightStopped ? 1 : .5;
  const moveLeft = leftStopped ? 0 : Math.min(gap * share, left.x - course.minX);
  const moveRight = rightStopped ? 0 : Math.min(gap - moveLeft, course.maxX - right.x);
  right.x += moveRight;
  if (!leftStopped) left.x -= Math.min(gap - moveRight, left.x - course.minX);
}

function movingSample(state, elapsed, course) {
  const { finishMs } = state;
  let phase = 'slide', progress = unit((state.start.z - state.z) / (state.start.z - course.finishZ)), seat = 1;
  if (elapsed < SLED_RACE.goMs + SLED_RACE.pushMs) {
    phase = 'push';
    progress = unit((elapsed - SLED_RACE.goMs) / SLED_RACE.pushMs);
  } else if (finishMs !== null) {
    const after = elapsed - finishMs;
    if (after < brakeMs) {
      phase = 'brake';
      progress = unit(after / brakeMs);
    } else {
      phase = after < SLED_RACE.afterFinishMs ? 'stand' : 'done';
      progress = unit((after - brakeMs) / dismountMs);
      seat = 1 - smooth((progress - .10) / .73);
    }
  }
  return {
    x: state.x + dismountOffset(state, elapsed), z: state.z,
    rotation: Math.PI - state.heading, phase, progress, seat,
    velocity: state.speed, boardX: state.x, boardZ: state.z, lean: state.lean,
  };
}

export function sampleSledRace(race, elapsedMs) {
  const elapsed = clamp(Number.isFinite(elapsedMs) ? elapsedMs : 0, 0, SLED_RACE.maxMs);
  const course = race.courseRevision === SLED_COURSE_REVISION ? currentCourse : legacyCourse;
  const states = race.riders.map(rider => startState(rider, race.mode, course));
  if (elapsed >= SLED_RACE.goMs) {
    for (let from = SLED_RACE.goMs; from < elapsed; from += stepMs) {
      const to = Math.min(from + stepMs, elapsed);
      const [first, second] = states;
      const side = second && second.x < first.x ? -1 : 1;
      for (const state of states) advanceRider(state, from, to, course);
      if (second) avoidContact(first, second, side, to, course);
      for (const state of states) {
        if (state.stepSide || state.finishMs === null || to < state.finishMs + brakeMs) continue;
        const other = first === state ? second : first;
        state.stepSide = other ? (state.x < other.x ? -1 : 1) : (state.x > course.start.x ? -1 : 1);
      }
      if (states.every(state => state.finishMs !== null && to >= state.finishMs + SLED_RACE.afterFinishMs)) break;
    }
  }
  const samples = states.map(state => {
    const sample = elapsed < SLED_RACE.goMs ? boardSample(state, elapsed) : movingSample(state, elapsed, course);
    const { boardX: x, boardZ: z } = sample;
    const forwardX = Math.sin(state.heading) * .25, forwardZ = Math.cos(state.heading) * .25;
    const pitch = Math.atan2(duneTerrainHeight(x - forwardX, z + forwardZ) - duneTerrainHeight(x + forwardX, z - forwardZ), .5);
    return { ...sample, pitch, playerId: state.rider.playerId, slot: state.rider.slot, finishMs: state.finishMs };
  });
  if (samples.length === 2 && elapsed > 0 && elapsed < SLED_RACE.goMs) {
    const [left, right] = samples[0].slot === 0 ? samples : [samples[1], samples[0]];
    const dz = right.z - left.z;
    const needed = Math.sqrt(Math.max(0, 1.28 ** 2 - dz ** 2));
    const overlap = Math.abs(dz) < 1.28 ? Math.max(0, needed - (right.x - left.x)) * .5 : 0;
    left.x -= overlap;
    right.x += overlap;
  }
  return samples;
}
