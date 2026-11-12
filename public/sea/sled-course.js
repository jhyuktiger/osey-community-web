export const SLED_COURSE = Object.freeze({
  id: 'moonlight-dune',
  start: Object.freeze({ x: -10, z: 66.5 }),
  approach: Object.freeze({ x: -10, z: 67.95 }),
  finish: Object.freeze({ x: -10, z: 43.2 }),
});

export const SLED_SLOPE = Object.freeze({ minX: -17, maxX: -4.8, finishZ: SLED_COURSE.finish.z });
export const SLED_DECK_BACK_Z = SLED_COURSE.start.z + 3;

const rearEdge = 40.8;
const crests = [
  { x: -34, z: 60, rise: 4.6, width: 13, depth: 7.8 },
  { x: -9, z: 64, rise: 2.6, width: 13, depth: 11.2 },
  { x: 17, z: 64, rise: 4.8, width: 17, depth: 9.2 },
];
const unit = value => Math.max(0, Math.min(1, value));
const smooth = value => value * value * (3 - 2 * value);
const smoothstep = (value, low, high) => smooth(unit((value - low) / (high - low)));
const mix = (a, b, fraction) => a + (b - a) * fraction;

function sledRidgeHeight(x) {
  return 3.4 + .95 * Math.exp(-(((x - SLED_COURSE.start.x) / 3.45) ** 2));
}

export function sledDownhillGrade(x, z) {
  const length = SLED_COURSE.start.z - SLED_SLOPE.finishZ;
  const depth = unit((z - SLED_SLOPE.finishZ) / length);
  return sledRidgeHeight(x) * 6 * depth * (1 - depth) / length;
}

// The mesh, walking surface and sled runners all read this elevation field.
export function duneTerrainHeight(x, z) {
  if (z <= rearEdge + 2) return 0;
  const rise = crests.reduce((height, crest) => {
    const dx = (x - crest.x) / crest.width, dz = (z - crest.z) / crest.depth;
    return height + crest.rise * Math.exp(-dx * dx - dz * dz);
  }, 0);
  const terrain = rise * smoothstep(z - rearEdge, 2, 23);
  const width = smoothstep(x, SLED_SLOPE.minX - 3.2, SLED_SLOPE.minX) *
    (1 - smoothstep(x, SLED_SLOPE.maxX, SLED_SLOPE.maxX + 3.2));
  const ridge = sledRidgeHeight(x) * smoothstep(z, SLED_SLOPE.finishZ, SLED_COURSE.start.z);
  const blend = width * (1 - smoothstep(z, SLED_DECK_BACK_Z, SLED_DECK_BACK_Z + 4.5));
  return mix(terrain, ridge, blend);
}

export function isNearSledStart(point) {
  return Number.isFinite(point?.x) && Number.isFinite(point?.z) &&
    point.x >= -13.6 && point.x <= -6 && point.z >= SLED_COURSE.start.z + .1 && point.z <= SLED_DECK_BACK_Z - .25;
}

