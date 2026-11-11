export const JUMP_DURATION = .96;
export const JUMP_TAKEOFF = .24;
export const JUMP_LANDING = .72;
export const SEAT_STEP_SPEED = .50;
export const EMOTES = Object.freeze([
  { id: 'wave', label: '손 흔들기', duration: 2.8, key: '1' },
  { id: 'cheer', label: '환호', duration: 3.2, key: '2' },
  { id: 'dance', label: '춤', duration: 5, key: '3' },
  { id: 'laugh', label: '웃음', duration: 3, key: '4' },
  { id: 'heart', label: '하트', duration: 3.2, key: '5' },
  { id: 'sad', label: '시무룩', duration: 3.2, key: '6' },
].map(item => Object.freeze(item)));
export function emoteById(id) { return EMOTES.find(item => item.id === id); }
// Game-hop key poses studied from the CC0 KayKit Jump_Full_Short clip.
// Retimed for OSEY's two-head proportions; this is a pose adaptation, not an
// unmodified retarget of the author's skeleton. Provenance is in assets/sea/motion-references.
// p, load, extension, toe pitch(rad), tuck, forward knee, arm swing, torso lean(rad)
const HOP_KEYS = [
  [0,    0,   0,   0,    0,   0,    0,    0],
  [.025, .02, 0,   0,    0,   1,   -.08,  .015],
  [.08,  .60, 0,   0,    0,   1,   -.45,  .08],
  [.14,  1,   0,   0,    0,   1,   -.70,  .13],
  [.17,  1,   0,   .03,  0,   1,   -.65,  .13],
  [.21,  .32, .50, .15,  0,   1,    .35,  .07],
  [.24,  0,   1,   .24,  0,   1,    .80,  .025],
  [.30,  0,   .30, .20,  .25, 1,    .85,  .015],
  [.42,  0,   0,   .05,  .65, 1,    .65,  0],
  [.52,  0,   0,   .015, .55, 1,    .45,  .015],
  [.64,  0,   0,   .04,  .12, 1,    .20,  .025],
  [.72,  0,   0,   .03,  0,   1,    .10,  .04],
  [.80,  .75, 0,   0,    0,   1,   -.12,  .10],
  [.90,  .20, 0,   0,    0,   1,    0,    .025],
  [.98,  0,   0,   0,    0,   .35,  0,    0],
  [1,    0,   0,   0,    0,   0,    0,    0],
];
export function sampleJumpPose(progress) {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  let index = 0;
  while (index < HOP_KEYS.length - 2 && p > HOP_KEYS[index + 1][0]) index++;
  const a = HOP_KEYS[index], b = HOP_KEYS[index + 1];
  let t = (p - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t);
  const values = a.slice(1).map((value, i) => value + (b[i + 1] - value) * t);
  return { compression:values[0], extension:values[1], toePitch:values[2], tuck:values[3], kneeForward:values[4], armSwing:values[5], torsoLean:values[6] };
}
// Dimensions are calibrated against the normalized, weighted v2 characters,
// including their hair and clothing rather than only the skeleton's hip joint.
export const BENCH_GEOMETRY = {
  width: 2.65, seatDepth: .50, seatCenterZ: 0, seatSurface: .25,
  backZ: .33, backDepth: .07,
  seatRootZ: -.24, seatOffsetX: .66, approachDistance: .72,
};
export const SEAT_SURFACE = BENCH_GEOMETRY.seatSurface;
export const SEAT_ENTRY_DURATION = 2.01;
export const SEAT_EXIT_DURATION = 1.31;
/** A shared public progress maps to real steps, planted settling, then lowering.
 * Final thirty-four centimeters belong to the seated pose; the longer approach is
 * walked with the feet instead of carrying two airborne shoes to the bench.
 */
export function seatMotion(progress, leaving = false) {
  const p = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const smooth = t => t * t * (3 - 2 * t);
  let distance, poseProgress = 0, stepping = false, posing = false;
  if (leaving) {
    const time = (1 - p) * SEAT_EXIT_DURATION;
    if (time < .55) {
      poseProgress = Math.max(0, 1 - time / .55); posing = true;
      distance = .38 + .34 * smooth(poseProgress);
    } else { distance = Math.max(0, .38 - (time - .55) * SEAT_STEP_SPEED); stepping = time < SEAT_EXIT_DURATION; }
  } else {
    const time = p * SEAT_ENTRY_DURATION;
    if (time < .76) { distance = time * SEAT_STEP_SPEED; stepping = true; }
    else if (time < 1.36) distance = .38;
    else {
      poseProgress = Math.min(1, (time - 1.36) / .65); posing = true;
      distance = .38 + .34 * smooth(poseProgress);
    }
  }
  return { offset: distance / BENCH_GEOMETRY.approachDistance, poseProgress, stepping, backward: !leaving && stepping, posing };
}
/** Preserve position and pose when E reverses an incomplete seat entry. */
export function seatExitProgress(entryProgress) {
  if (entryProgress <= 0) return 0;
  if (entryProgress >= 1) return 1;
  const offset = seatMotion(entryProgress).offset;
  let low = 0, high = 1;
  for (let i = 0; i < 32; i++) {
    const middle = (low + high) / 2;
    if (seatMotion(middle, true).offset < offset) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
export const HARBOR_BENCHES = [
  { id: 'west', x: -5, z: 4.5, rotation: -.10 },
  { id: 'east', x: 6.7, z: 7, rotation: -.35 },
  { id: 'west-path', x: -16, z: 7, rotation: -.12 },
  { id: 'east-path', x: 17, z: 8, rotation: .12 },
  { id: 'west-cove', x: -25, z: 17, rotation: -.18 },
  { id: 'east-cove', x: 25, z: 18, rotation: .18 },
  { id: 'west-garden', x: -12, z: 24, rotation: -.10 },
  { id: 'east-garden', x: 12, z: 25, rotation: .10 },
  { id: 'park-west', x: -23.5, z: 29, rotation: -Math.PI/2 },
  { id: 'park-east', x: -6, z: 29.5, rotation: Math.PI/2 },
].map(bench => ({ ...BENCH_GEOMETRY, ...bench }));
export const HARBOR_SEATS = HARBOR_BENCHES.flatMap(bench => [-1, 1].map(side => {
  const localX = side * bench.seatOffsetX, localZ = bench.seatRootZ;
  const cosine = Math.cos(bench.rotation), sine = Math.sin(bench.rotation);
  return {
    id: bench.id + (side < 0 ? '-left' : '-right'), benchId: bench.id,
    x: bench.x + localX * cosine + localZ * sine,
    z: bench.z - localX * sine + localZ * cosine,
    rotation: bench.rotation + Math.PI, height: bench.seatSurface,
  };
}));
export function jumpHeight(progress) {
  if (!Number.isFinite(progress)) return 0;
  const flight = Math.max(0, Math.min(1, (progress - JUMP_TAKEOFF) / (JUMP_LANDING - JUMP_TAKEOFF)));
  return 4 * .44 * flight * (1 - flight);
}
export function seatById(id) { return HARBOR_SEATS.find(seat => seat.id === id); }
