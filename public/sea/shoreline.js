// The visible apron and shared walking seabed use the same shore field.
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const smooth = value => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };

export function coastalShoreZ(x) {
  return -0.54 + Math.sin(x * 0.17) * 0.25 + Math.sin(x * 0.47 + 1.1) * 0.12 + Math.sin(x * 1.13 + 0.3) * 0.05;
}

// The exact same shore field also colors the water. No texture or depth buffer
// sampling is needed, including on WebGL1 devices.
export const COASTAL_SHORE_GLSL = `
  float coastalShoreZ(float x) {
    return -0.54 + sin(x * 0.17) * 0.25 + sin(x * 0.47 + 1.1) * 0.12 + sin(x * 1.13 + 0.3) * 0.05;
  }
`;

export function coastalApronY(x, z) {
  const shore = coastalShoreZ(x);
  if (z < shore) return Math.max(-0.99, -0.27 + (z - shore) * 0.275);
  return -0.27 + 0.246 * smooth((z - shore) / (0.83 - shore));
}

export function coastalWashAt(x, time, lane, result) {
  const secondary = lane === 1;
  const duration = secondary ? 12.7 : 9.8;
  const phase = ((time / duration + (secondary ? 0.48 : 0) + Math.sin(x * 0.16) * 0.023 + Math.sin(x * 0.43) * 0.011) % 1 + 1) % 1;
  const advancing = phase < 0.64;
  const travel = advancing ? 1 - (1 - phase / 0.64) ** 2 : 1 - smooth((phase - 0.64) / 0.36) * 0.26;
  const run = -2.3 + travel * 2.83;
  const strength = smooth(phase / 0.15) * (1 - smooth((phase - 0.70) / 0.30));
  const value = result || {};
  value.z = coastalShoreZ(x) + run; value.strength = strength; value.advancing = advancing;
  return value;
}

export function createCoastalShore(THREE) {
  const segments = 140, rows = 16, width = 70, outerZ = -3.8, innerZ = 1.38;
  function attributes(positions, surfaces, across, strengths, indices) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aSurface', new THREE.Float32BufferAttribute(surfaces, 1));
    geometry.setAttribute('aAcross', new THREE.Float32BufferAttribute(across, 1));
    geometry.setAttribute('aStrength', new THREE.Float32BufferAttribute(strengths, 1));
    geometry.setIndex(indices); return geometry;
  }
  const positions = [], surfaces = [], across = [], strengths = [], indices = [];
  for (let row = 0; row <= rows; row++) for (let column = 0; column <= segments; column++) {
    const x = column / segments * width - width / 2, z = outerZ + row / rows * (innerZ - outerZ);
    positions.push(x, coastalApronY(x, z), z); surfaces.push(0); across.push(row / rows); strengths.push(1);
    if (row < rows && column < segments) {
      const index = row * (segments + 1) + column;
      indices.push(index, index + segments + 1, index + 1, index + 1, index + segments + 1, index + segments + 2);
    }
  }
  const sandGeometry = attributes(positions, surfaces, across, strengths, indices);
  const surfPositions = [], surfSurfaces = [], surfAcross = [], surfStrengths = [], surfIndices = [];
  // Each arrival has a thin broken leading edge and a broader translucent film.
  for (let strip = 0; strip < 4; strip++) for (let column = 0; column <= segments; column++) for (let edge = 0; edge < 2; edge++) {
    surfPositions.push(column / segments * width - width / 2, 0, 0);
    surfSurfaces.push(strip % 2 === 0 ? 1 : 2); surfAcross.push(edge); surfStrengths.push(0);
    if (edge === 0 && column < segments) {
      const index = strip * (segments + 1) * 2 + column * 2;
      surfIndices.push(index, index + 1, index + 2, index + 2, index + 1, index + 3);
    }
  }
  const surfGeometry = attributes(surfPositions, surfSurfaces, surfAcross, surfStrengths, surfIndices);
  surfGeometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  surfGeometry.attributes.aStrength.setUsage(THREE.DynamicDrawUsage);
  // Sample the last two crests in shore coordinates. No framebuffer history:
  // a resumed tab, a late arrival and a reduced-motion frame see the same tide.
  const wet = new THREE.BufferAttribute(new Float32Array(positions.length / 3), 1);
  wet.setUsage(THREE.DynamicDrawUsage);
  sandGeometry.setAttribute('aWetness', wet);
  const waveSample = {}, recent = {}, previous = {};
  function coverage(z, crest) { return smooth((crest.z - z + .13) / .2) * crest.strength; }
  function update(time) {
    const position = surfGeometry.attributes.position, strength = surfGeometry.attributes.aStrength;
    for (let lane = 0; lane < 2; lane++) for (let column = 0; column <= segments; column++) {
      const x = column / segments * width - width / 2, wave = coastalWashAt(x, time, lane, waveSample);
      coastalWashAt(x, time - .85, lane, recent);
      coastalWashAt(x, time - 1.8, lane, previous);
      for (let row = 0; row <= rows; row++) {
        const i = row * (segments + 1) + column, z = positions[i * 3 + 2];
        wet.array[i] = Math.max(lane ? wet.array[i] : 0, coverage(z, wave),
          .68 * coverage(z, recent), .32 * coverage(z, previous));
      }
      for (let layer = 0; layer < 2; layer++) for (let edge = 0; edge < 2; edge++) {
        const index = (lane * 2 + layer) * (segments + 1) * 2 + column * 2 + edge;
        const spread = layer === 0 ? 0.90 : 0.15 + Math.sin(x * 0.71 + lane) * 0.045;
        const z = wave.z - (1 - edge) * spread;
        // Above the reduced shallow swell, then conforming closely to the sand.
        const y = Math.max(-0.166, coastalApronY(x, z) + 0.012) + layer * 0.002;
        position.setXYZ(index, x, y, z); strength.setX(index, wave.strength);
      }
    }
    wet.needsUpdate = true; position.needsUpdate = true; strength.needsUpdate = true;
  }
  update(0);
  return { sandGeometry, surfGeometry, update };
}
