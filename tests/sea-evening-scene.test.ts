import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The browser scene and vendored Three.js are plain JavaScript.
import { createEveningScene } from '../public/sea/evening-scene.js';
// @ts-expect-error The vendored Three.js distribution has no declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { EVENING_LOOKOUT, eveningSchedule } from '../public/sea/evening-event.js';
import { groundHeightAt } from '../public/sea/harbor-layout.js';

test('the lookout has a persistent landmark and its luminous water and stars follow the active or preview variant', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, .48, .1, 130);
  const evening = createEveningScene(THREE, { scene, camera, groundHeightAt, renderer: {} });
  try {
    const marker = scene.getObjectByName('evening-lookout');
    const water = scene.getObjectByName('evening-luminous-water');
    const sky = scene.getObjectByName('evening-constellations');
    const options = { position: EVENING_LOOKOUT, mode: 'night', reduced: false };
    const schedule = eveningSchedule(Date.parse('2026-11-11T10:00:00Z'));
    assert.ok(marker.visible && marker.position.x === EVENING_LOOKOUT.x);
    evening.update(2, options);
    assert.equal(water.visible, false);
    assert.equal(sky.visible, false);
    evening.update(3, { ...options, preview: true, previewOccurrence: schedule.next });
    assert.equal(water.visible, true);
    assert.equal(sky.getObjectByName(schedule.next.variant).visible, true);
    evening.update(3, { ...options, preview: true, previewOccurrence: schedule.active });
    assert.equal(sky.getObjectByName(schedule.active!.variant).visible, true);
    assert.equal(sky.getObjectByName(schedule.next.variant).visible, false);
    evening.update(4, { ...options, reduced: true, showcase: schedule.active });
    assert.equal(water.material.uniforms.uTime.value, 0);
    const pattern = sky.getObjectByName(schedule.active!.variant);
    assert.equal(pattern.visible, true);
    assert.equal(sky.getObjectByName(schedule.next.variant).visible, false);

    // Ordinary beach framing and a narrow portrait viewport can show both.
    const target = new THREE.Vector3(EVENING_LOOKOUT.x - .42, .67, EVENING_LOOKOUT.z - 1.28);
    camera.position.copy(target).add(new THREE.Vector3(3.08, 2.82, 9.3));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    evening.update(5, { ...options, showcase: schedule.active });
    scene.updateMatrixWorld(true);
    const positions = pattern.children[0].geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(positions, i).add(sky.position).project(camera);
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, 'the full constellation fits the default portrait view');
    }
    evening.update(6, { ...options, position: { x: 0, z: 3 }, showcase: schedule.active });
    assert.equal(water.visible, false);
    assert.equal(sky.visible, false);
    evening.update(7, { ...options, mode: 'day', showcase: schedule.active });
    assert.equal(water.visible, false);
    assert.equal(sky.visible, false);
  } finally {
    evening.dispose();
  }
  assert.equal(scene.children.length, 0);
});
