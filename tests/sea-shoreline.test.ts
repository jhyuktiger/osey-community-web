import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module is plain JavaScript.
import { coastalShoreZ, coastalApronY, coastalWashAt, createCoastalShore } from '../public/sea/shoreline.js';
// @ts-expect-error The vendored Three.js distribution does not include declarations.
import * as THREE from '../public/sea/vendor/three.module.js';

test('the rendered shore bridges the original sand edge continuously and sinks under the ocean', () => {
  const shoreline = Array.from({ length: 141 }, (_, index) => coastalShoreZ(index * 0.5 - 35));
  assert.ok(Math.max(...shoreline) - Math.min(...shoreline) > 0.45, 'the sea meets a gently curved shore');
  for (let x = -35; x <= 35; x += 0.5) {
    assert.ok(coastalApronY(x, 0.8) >= -0.03, 'the apron overlaps the original beach top without a slit');
    assert.ok(coastalApronY(x, -3.5) < -0.34, 'the outer apron stays beneath the lowest shallow swell');
    let previous = coastalApronY(x, -3.5);
    for (let z = -3.45; z <= 1.4; z += 0.05) {
      const height = coastalApronY(x, z);
      assert.ok(height >= previous - 0.000001, 'the sand slopes up without folds or a vertical ledge');
      assert.ok(height - previous < 0.035, 'the slope has no sudden step');
      previous = height;
    }
  }
});

test('a gentle wash approaches, slows, then retreats without reaching the walkable beach', () => {
  const samples = Array.from({ length: 241 }, (_, index) => coastalWashAt(0, index * 0.05, 0));
  const front = samples.map((sample: { z: number }) => sample.z);
  const furthest = front.indexOf(Math.max(...front));
  assert.ok(furthest > 20 && furthest < front.length - 20, 'a cycle contains both incoming and outgoing water');
  assert.ok(front[furthest] - front[0] > 1.5);
  assert.ok(front[furthest] - front[furthest + 20] > 0.1, 'water retreats after its leading edge reaches the sand');
  for (let x = -35; x <= 35; x++) for (let t = 0; t < 30; t += 0.5) {
    const wave = coastalWashAt(x, t, 0);
    assert.ok(wave.z < 1.1, 'wash stays outside the preserved walkable beach');
    assert.ok(wave.strength >= 0 && wave.strength <= 1);
  }
  assert.notEqual(coastalWashAt(0, 3, 0).z, coastalWashAt(0, 3, 1).z, 'crests arrive at different times');
});

test('shore animation updates owned buffers without allocating geometry or flattening its curves', () => {
  const shore = createCoastalShore(THREE);
  try {
    const geometry = shore.surfGeometry;
    const position = geometry.attributes.position;
    const original = Float32Array.from(position.array);
    shore.update(3);
    assert.equal(shore.surfGeometry, geometry);
    assert.equal(geometry.attributes.position, position);
    assert.ok(position.array.some((value: number, index: number) => Math.abs(value - original[index]) > 0.1));
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(geometry.attributes.aStrength.array.every((value: number) => value >= 0 && value <= 1));
    shore.update(0);
    assert.deepEqual(position.array, original, 'animation is deterministic when revisiting the same instant');
    assert.ok(shore.sandGeometry.attributes.position.count > 100, 'the curved slope is a surface rather than a flat ribbon');
  } finally { shore.sandGeometry.dispose(); shore.surfGeometry.dispose(); }
});

test('a retreating wave leaves a finite damp band that dries between arrivals', () => {
  const shore = createCoastalShore(THREE);
  try {
    const sand = shore.sandGeometry.attributes;
    const wet = sand.aWetness;
    assert.ok(wet, 'wet sheen must follow the moving waterline');
    const near = Array.from({length:sand.position.count}, (_,i)=>i)
      .find(i=>Math.abs(sand.position.getX(i))<.01 && Math.abs(sand.position.getZ(i)-.085)<.04)!;
    assert.ok(Number.isInteger(near));
    let peak = 0, low = 1, trace = false;
    for (let step=0;step<120;step++) {
      const t=step*.25;
      shore.update(t);
      const v=wet.getX(near);
      assert.ok(v>=0&&v<=1);
      peak=Math.max(peak,v);low=Math.min(low,v);
      if (v>.26 && [0,1].every(lane=>coastalWashAt(0,t,lane).z < sand.position.getZ(near)-.09)) trace=true;
    }
    assert.ok(peak>.8 && low<.1 && trace, 'peak, dry interval and receding damp trail');
    assert.equal(wet.getX(wet.count-1),0,'no sheen on inland dry sand');
  } finally { shore.sandGeometry.dispose(); shore.surfGeometry.dispose(); }
});
