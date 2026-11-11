import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module is plain JavaScript, exercised directly at runtime.
import { createCoastalAtmosphere } from '../public/sea/atmosphere.js';
// @ts-expect-error The vendored Three.js distribution does not include declarations.
import * as THREE from '../public/sea/vendor/three.module.js';

function fixture() {
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0x123456, 0.02);
  scene.fog = fog; scene.background = new THREE.Color(0x123456);
  const background = scene.background.clone();
  const renderer = { toneMappingExposure: 0.98 };
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 130);
  camera.position.set(5, 5, 12);
  const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x123a52 });
  const waterGeometry = new THREE.PlaneGeometry(120, 115, 28, 28);
  waterGeometry.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.set(0, -0.27, -40); scene.add(water);
  const sand = new THREE.MeshStandardMaterial({ color: 0xa9a98b });
  const hemisphere = new THREE.HemisphereLight(0xa5d8e4, 0x786d51, 0.72);
  const keyLight = new THREE.DirectionalLight(0xb7dce6, 0.85);
  const fillLight = new THREE.DirectionalLight(0xffce8d, 0.45);
  const light = new THREE.PointLight(0xffcc87, 6.5, 7.8, 2);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.4), new THREE.MeshBasicMaterial({ opacity: 0.12, transparent: true }));
  const oldSky = new THREE.Group(); scene.add(oldSky);
  const options = { scene, renderer, camera, water, sandMaterials: [sand], hemisphere, keyLight, fillLight,
    lanternLights: [light], lampHalos: [halo], legacySkyObjects: [oldSky] };
  const atmosphere = createCoastalAtmosphere(THREE, options);
  return { ...options, atmosphere, oldSky, sand, light, halo, waterMaterial, waterGeometry, fog, background };
}

test('submerged walking seabed writes depth before the translucent water while surf remains above it',()=>{
 const f=fixture();try{
  const bed=f.scene.getObjectByName('coastal-wet-sand'),surf=f.scene.getObjectByName('coastal-shore-surf');
  assert.ok(bed.renderOrder<f.water.renderOrder,'underwater sand cannot overpaint the water');
  assert.equal(bed.material.depthWrite,true,'fish and submerged feet respect the seabed');
  assert.notEqual(bed.material,surf.material,'foam must remain a non-depth-writing film');
  assert.equal(surf.material.depthWrite,false);assert.ok(surf.renderOrder>f.water.renderOrder);
 }finally{f.atmosphere.dispose();}
});

test('stars cover each height and direction rather than forming a correlated line in the sky',()=>{
 const f=fixture();try{
  const positions=f.scene.getObjectByName('coastal-starfield').geometry.attributes.position,counts=Array.from({length:3},()=>Array(8).fill(0));
  for(let i=0;i<positions.count;i++){const y=positions.getY(i)/106,angle=(Math.atan2(positions.getZ(i),positions.getX(i))+Math.PI*2)%(Math.PI*2);const row=Math.min(2,Math.max(0,Math.floor((y-.07)/.91*3))),column=Math.min(7,Math.floor(angle/(Math.PI*2)*8));counts[row][column]++;}
  assert.ok(counts.every(row=>row.every(count=>count>=6)),'a guest looking in any direction should see a varied upper and lower star field');
 }finally{f.atmosphere.dispose();}
});

test('the harbor starts with a complete coherent sunset while preserving its walkable geometry', () => {
  const f = fixture();
  try {
    assert.equal(f.atmosphere.getMode(), 'sunset');
    assert.equal(f.oldSky.visible, false);
    assert.equal(f.water.geometry, f.waterGeometry, 'existing wave animation keeps the same vertex buffer');
    assert.ok(f.water.material.isShaderMaterial);
    assert.ok(f.scene.getObjectByName('coastal-sky')?.material.isShaderMaterial);
    assert.ok(f.scene.getObjectByName('coastal-headlands')?.children.length >= 3, 'the horizon has depth instead of repeated rocks');
    assert.ok(f.scene.getObjectByName('coastal-shore-surf'));
    assert.ok(f.scene.getObjectByName('coastal-starfield'));
    assert.ok(f.sand.color.r > f.sand.color.b, 'sand remains warm ivory');
    assert.ok(f.hemisphere.intensity >= 1, 'avatars keep a readable ambient fill');
    assert.ok(f.fog.density < 0.02, 'the distant coast remains visible');
  } finally { f.atmosphere.dispose(); }
});

test('day, sunset and night change the full palette smoothly and finish without frame-rate dependence', () => {
  const f = fixture();
  try {
    const sky = f.scene.getObjectByName('coastal-sky');
    const sunsetTop = sky.material.uniforms.uTop.value.clone();
    const sunsetSand = f.sand.color.clone();
    const sunsetLamp = f.light.intensity;
    assert.equal(f.atmosphere.setMode('day'), true);
    assert.equal(f.atmosphere.getMode(), 'day');
    assert.ok(sky.material.uniforms.uTop.value.equals(sunsetTop), 'selecting a mode starts from the current sky');
    f.atmosphere.update(0.6, 0.6, false);
    assert.ok(!sky.material.uniforms.uTop.value.equals(sunsetTop));
    assert.ok(!f.sand.color.equals(sunsetSand));
    f.atmosphere.update(1.3, 0.7, false);
    const dayTop = sky.material.uniforms.uTop.value.clone();
    const dayExposure = f.renderer.toneMappingExposure;
    assert.equal(f.scene.getObjectByName('coastal-starfield').material.opacity, 0);
    assert.ok(f.light.intensity < sunsetLamp);
    f.atmosphere.setMode('night');
    f.atmosphere.update(2.6, 1.3, false);
    assert.ok(!sky.material.uniforms.uTop.value.equals(dayTop));
    assert.ok(f.renderer.toneMappingExposure < dayExposure);
    assert.ok(f.scene.getObjectByName('coastal-starfield').material.opacity > 0.5);
    assert.ok(f.hemisphere.intensity >= 0.8, 'night preserves face and clothing readability');
    assert.ok(f.light.intensity > sunsetLamp);
    const nightTop = sky.material.uniforms.uTop.value.clone();
    f.atmosphere.update(9, 2, false);
    assert.ok(sky.material.uniforms.uTop.value.equals(nightTop), 'a completed mode does not drift');
  } finally { f.atmosphere.dispose(); }
});

test('retargeting a transition is continuous, invalid modes are ignored and reduced motion freezes the sea', () => {
  const f = fixture();
  try {
    const sky = f.scene.getObjectByName('coastal-sky');
    f.atmosphere.setMode('day'); f.atmosphere.update(0.4, 0.4, false);
    const current = sky.material.uniforms.uTop.value.clone();
    f.atmosphere.setMode('night');
    assert.ok(sky.material.uniforms.uTop.value.equals(current), 'a second selection starts where the first one reached');
    assert.equal(f.atmosphere.setMode('unknown'), false);
    assert.equal(f.atmosphere.getMode(), 'night');
    f.atmosphere.update(0.5, 0.1, true);
    assert.equal(f.scene.getObjectByName('coastal-starfield').material.opacity, 0.8, 'reduced motion applies the chosen mode immediately');
    const time = f.water.material.uniforms.uTime.value;
    f.atmosphere.update(15, 1, true);
    assert.equal(f.water.material.uniforms.uTime.value, time);
    f.camera.position.set(12, 7, -2);
    f.atmosphere.update(16, 0.016, false);
    assert.ok(sky.position.equals(f.camera.position), 'the sky cannot be walked through or clipped at the edge');
    for (const number of [f.fog.density, f.renderer.toneMappingExposure, f.water.material.uniforms.uTime.value]) assert.ok(Number.isFinite(number));
  } finally { f.atmosphere.dispose(); }
});

test('dispose removes only owned objects and restores shared scene resources exactly once', () => {
  const f = fixture();
  let waterDisposals = 0, sandDisposals = 0, ownedDisposals = 0;
  f.waterMaterial.addEventListener('dispose', () => waterDisposals++);
  f.sand.addEventListener('dispose', () => sandDisposals++);
  const owned = f.water.material;
  owned.addEventListener('dispose', () => ownedDisposals++);
  f.atmosphere.setMode('night', true);
  f.atmosphere.dispose(); f.atmosphere.dispose();
  assert.equal(f.scene.getObjectByName('coastal-atmosphere'), undefined);
  assert.equal(f.water.material, f.waterMaterial);
  assert.equal(f.oldSky.visible, true);
  assert.equal(f.scene.fog, f.fog);
  assert.equal(f.fog.color.getHex(), 0x123456);
  assert.equal(f.fog.density, 0.02);
  assert.ok(f.scene.background.equals(f.background));
  assert.equal(f.renderer.toneMappingExposure, 0.98);
  assert.equal(f.sand.color.getHex(), 0xa9a98b);
  assert.equal(f.light.intensity, 6.5);
  assert.equal(waterDisposals, 0);
  assert.equal(sandDisposals, 0);
  assert.equal(ownedDisposals, 1);
  f.atmosphere.update(10, 1, false);
  assert.equal(f.atmosphere.setMode('day'), false);
});

test('stargazing reveals a varied night sky while leaving daylight free of stars', () => {
  const f = fixture();
  try {
    const stars = f.scene.getObjectByName('coastal-starfield');
    const sky = f.scene.getObjectByName('coastal-sky');
    f.atmosphere.setMode('night', true);
    const ordinaryClouds = sky.material.uniforms.uCloudOpacity.value;
    const ordinaryTop = sky.material.uniforms.uTop.value.clone();
    assert.equal(f.atmosphere.setStargazing(true), true);
    f.atmosphere.update(1, 1, false);
    assert.ok(stars.material.uniforms.uStargazing.value > 0.9);
    assert.ok(sky.material.uniforms.uCloudOpacity.value < ordinaryClouds * 0.6, 'viewing the stars clears the upper sky');
    assert.ok(sky.material.uniforms.uTop.value.r < ordinaryTop.r, 'the sky has enough contrast for small stars');
    const phase = stars.geometry.attributes.aPhase.array;
    assert.ok(new Set(phase).size > 30, 'stars do not blink together');
    f.atmosphere.setMode('day', true);
    assert.equal(stars.visible, false);
    assert.equal(stars.material.uniforms.uStargazing.value, 0, 'night viewing never adds daylight stars');
    f.atmosphere.setMode('night', true);
    f.atmosphere.setStargazing(false);
    f.atmosphere.update(2, 1, true);
    assert.equal(stars.material.uniforms.uStargazing.value, 0);
    assert.equal(sky.material.uniforms.uCloudOpacity.value, ordinaryClouds);
    const starTime = stars.material.uniforms.uTime.value;
    f.atmosphere.update(10, 1, true);
    assert.equal(stars.material.uniforms.uTime.value, starTime, 'reduced motion freezes twinkle as well as waves');
  } finally { f.atmosphere.dispose(); }
  assert.equal(f.atmosphere.setStargazing(true), false);
});

test('the curved wet shoreline shares palette and animation uniforms across its depth and foam passes', () => {
  const f = fixture();
  try {
    const apron = f.scene.getObjectByName('coastal-wet-sand');
    const surf = f.scene.getObjectByName('coastal-shore-surf');
    assert.ok(apron, 'wet sand covers the old vertical beach edge');
    assert.equal(apron.material.uniforms, surf.material.uniforms, 'seabed and foam share one coastal palette and clock');
    const before = Float32Array.from(surf.geometry.attributes.position.array);
    f.atmosphere.update(3, 0.016, false);
    assert.notDeepEqual(surf.geometry.attributes.position.array, before);
    const still = Float32Array.from(surf.geometry.attributes.position.array);
    f.atmosphere.update(20, 1, true);
    assert.deepEqual(surf.geometry.attributes.position.array, still, 'motion reduction freezes all shoreline geometry');
    const owned = new Set();
    f.scene.getObjectByName('coastal-atmosphere').traverse((object: { material?: unknown }) => { if (object.material) owned.add(object.material); });
    owned.add(f.water.material);
    assert.equal(owned.size, 9, 'the seabed adds one depth-writing pass and shares its uniforms with foam');
  } finally { f.atmosphere.dispose(); }
});

test('seven brighter dipper stars fit the first portrait stargazing view and remain fixed in the sky', () => {
  const f = fixture();
  try {
    const dipper = f.scene.getObjectByName('coastal-big-dipper');
    assert.ok(dipper, 'A recognizable seven-star asterism anchors the otherwise scattered sky');
    const vertices = dipper.geometry.attributes.position;
    assert.equal(vertices.count, 7);
    const ordinary = f.scene.getObjectByName('coastal-starfield').geometry.attributes.aSize;
    assert.ok(Math.min(...Array.from(dipper.geometry.attributes.aSize.array) as number[]) > Math.max(...Array.from(ordinary.array) as number[]));
    f.camera.aspect = 390 / 844; f.camera.updateProjectionMatrix();
    f.camera.position.set(2, 1.7, 6);
    const direction = new THREE.Vector3(-Math.sin(.32)*Math.cos(.56), Math.sin(.56), -Math.cos(.32)*Math.cos(.56));
    f.camera.lookAt(f.camera.position.clone().add(direction)); f.camera.updateMatrixWorld(true);
    f.atmosphere.setMode('night', true); f.atmosphere.setStargazing(true); f.atmosphere.update(1, 1, false); f.scene.updateMatrixWorld(true);
    for (let i = 0; i < vertices.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(vertices, i).applyMatrix4(dipper.matrixWorld).project(f.camera);
      assert.ok(Math.abs(point.x) < .85 && Math.abs(point.y) < .65 && point.z < 1, 'All seven stars fit inside the portrait view without zoom or dragging');
    }
    const lines = f.scene.getObjectByName('coastal-big-dipper-guide');
    assert.equal(lines.geometry.attributes.position.count, 14, 'The bowl closes and the three-star handle remains open');
    assert.ok(lines.material.opacity > .1 && lines.visible);
    const positions = Float32Array.from(vertices.array);
    f.camera.position.add(new THREE.Vector3(30, 0, -25)); f.atmosphere.update(8, 1, true); f.scene.updateMatrixWorld(true);
    assert.deepEqual(vertices.array, positions, 'Walking and reduced motion never rotate or distort the asterism');
    assert.ok(dipper.position.equals(f.camera.position));
    f.atmosphere.setMode('day', true);
    assert.equal(dipper.visible, false); assert.equal(lines.visible, false, 'The guide is absent in daylight');
  } finally { f.atmosphere.dispose(); }
});

test('the shallow water film blends submerged life while foreground objects retain depth protection',()=>{
 const f=fixture();try{assert.equal(f.water.material.transparent,true);assert.equal(f.water.material.depthWrite,false);assert.equal(f.water.material.depthTest,true);assert.equal(f.water.material.forceSinglePass,true);assert.match(f.water.material.fragmentShader,/float waterAlpha/);assert.match(f.water.material.fragmentShader,/vec4\(sea, waterAlpha\)/);}finally{f.atmosphere.dispose();}
});
