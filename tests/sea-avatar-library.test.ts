import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser module is exercised directly with real Three.js objects.
import { createLazyOseyAvatarLibrary, createLibraryFromTemplates, loadOseyAvatarLibrary } from '../public/sea/avatar-library.js';
// @ts-expect-error The vendored Three.js browser distribution has no declarations.
import * as THREE from '../public/sea/vendor/three.module.js';

function asset(options: { nameless?: boolean } = {}) {
  const scene = new THREE.Group(); scene.name = 'OseySource'; scene.position.set(4, -2, 3); scene.scale.setScalar(2);
  const hips = new THREE.Bone(); if (!options.nameless) hips.name = 'Hips'; hips.position.set(0, .7, 0);
  const bones = [hips];
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const upper = new THREE.Bone(); upper.name = side + 'UpLeg'; upper.position.set(sign * .14, -.07, 0); hips.add(upper);
    const knee = new THREE.Bone(); knee.name = side + 'Leg'; knee.position.set(0, -.23, .025); upper.add(knee);
    const foot = new THREE.Bone(); foot.name = side + 'Foot'; foot.position.set(0, -.23, -.025); knee.add(foot);
    const arm = new THREE.Bone(); arm.name = side + 'Arm'; arm.position.set(sign * .3, .45, 0); hips.add(arm);
    const forearm = new THREE.Bone(); forearm.name = side + 'ForeArm'; forearm.position.set(sign * .07, -.18, 0); arm.add(forearm);
    bones.push(upper, knee, foot, arm, forearm);
  }
  const arm = bones.find(node => node.name === 'LeftArm');
  const geometry = new THREE.BoxGeometry(1, 2, 1); geometry.translate(0, 1, 0);
  const count = geometry.attributes.position.count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  const weights = new Float32Array(count * 4); for (let i = 0; i < count; i++) weights[i * 4] = 1;
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const texture = new THREE.Texture(); const material = new THREE.MeshStandardMaterial({ map: texture, color: '#fffefa' });
  const mesh = new THREE.SkinnedMesh(geometry, material); mesh.name = 'Character'; scene.add(hips, mesh);
  scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
  const translation = new THREE.VectorKeyframeTrack((hips.name || hips.uuid) + '.position', [0, 1, 2], [0, 1, 0, 3, 1.15, 7, 6, 1, 14]);
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 1);
  const rotation = new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', [0, 1, 2], [0, 0, 0, 1, ...turn.toArray(), 0, 0, 0, 1]);
  const walk = new THREE.AnimationClip('Casual_Walk', 2, [translation, rotation]);
  const disposed = { geometry: 0, material: 0, texture: 0 };
  geometry.addEventListener('dispose', () => disposed.geometry++); material.addEventListener('dispose', () => disposed.material++); texture.addEventListener('dispose', () => disposed.texture++);
  return { scene, animations: [walk], mesh, hips, arm, geometry, material, texture, disposed };
}
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
const personMesh = (controller: any) => controller.root.getObjectByName('Character');

test('a heart emote holds a visible heart only for its own avatar and fades it away on interruption', () => {
  const source=asset(),library=createLibraryFromTemplates({male:source,female:source});
  try {
    const a=library.create(),b=library.create();
    for(let i=0;i<20;i++)a.animate(i/60,false,false,{dt:1/60,distance:0,action:'emote',emote:'heart',actionProgress:.4});
    const heart=a.root.getObjectByName('OseyEmoteHeart');
    assert.ok(heart?.visible,'the hands need a readable heart silhouette');
    assert.equal(b.root.getObjectByName('OseyEmoteHeart'),undefined,'other avatars must not share the prop state');
    assert.ok(heart.material.opacity>.9);
    for(let i=0;i<30;i++)a.animate((i+20)/60,false,false,{dt:1/60,distance:0,action:'idle'});
    assert.equal(heart.visible,false,'interrupted hearts cannot remain over the next action');
    let geometryDisposed=0,materialDisposed=0;
    heart.geometry.addEventListener('dispose',()=>geometryDisposed++);heart.material.addEventListener('dispose',()=>materialDisposed++);
    a.dispose();a.dispose();assert.equal(geometryDisposed,1);assert.equal(materialDisposed,1);
  }finally{library.dispose();}
});

test('each avatar is grounded, centered and 1.75 units tall despite original scene transforms', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  try {
    const avatar = library.create({ gender: 'female' });
    avatar.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(avatar.root);
    near(bounds.min.y, 0); near(bounds.max.y, 1.75);
    near((bounds.min.x + bounds.max.x) / 2, 0); near((bounds.min.z + bounds.max.z) / 2, 0);
    assert.equal(avatar.root.userData.oseyAvatarGender, 'female');
    near(source.scene.position.x, 4); near(source.scene.scale.x, 2);
  } finally { library.dispose(); }
});

test('an asset facing +X is calibrated to world +Z outside its rig and stays grounded while walking', () => {
  const source = asset();
  const front = new THREE.Group(); front.name = 'VisibleFace'; front.position.set(1, 0, 0); source.hips.add(front);
  const calibrated = { ...source, forwardYaw: -Math.PI / 2 };
  const library = createLibraryFromTemplates({ male: calibrated, female: calibrated });
  try {
    const avatar = library.create({ gender: 'female' });
    const direction = () => {
      avatar.root.updateMatrixWorld(true);
      return avatar.root.getObjectByName('VisibleFace').getWorldPosition(new THREE.Vector3())
        .sub(personMesh(avatar).skeleton.bones[0].getWorldPosition(new THREE.Vector3())).normalize();
    };
    near(direction().x, 0); near(direction().z, 1);
    const bounds = new THREE.Box3().setFromObject(avatar.root, true);
    near(bounds.min.y, 0); near(bounds.max.y, 1.75);
    near((bounds.min.x + bounds.max.x) / 2, 0); near((bounds.min.z + bounds.max.z) / 2, 0);
    avatar.animate(0, true, false); avatar.animate(.1, true, false);
    assert.ok(Math.abs(direction().x) < .08 && direction().z > .99, 'Full-body counter-rotation must retain +Z facing');
    assert.ok(Math.abs(personMesh(avatar).skeleton.bones[0].position.x) < .012);
    assert.ok(Math.abs(personMesh(avatar).skeleton.bones[0].position.z) < .012);
    near(source.scene.rotation.y, 0);
  } finally { library.dispose(); }
});

test('people share geometry and textures but own independent materials and skinned skeletons', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  try {
    const a = library.create({ gender: 'male', color: '#1755e8' }), b = library.create({ gender: 'male', color: '#d5a8a7' });
    const aMesh = personMesh(a), bMesh = personMesh(b);
    assert.equal(aMesh.geometry, source.geometry); assert.equal(aMesh.geometry, bMesh.geometry);
    assert.equal(aMesh.material.map, source.texture); assert.equal(aMesh.material.map, bMesh.material.map);
    assert.notEqual(aMesh.material, bMesh.material); assert.notEqual(aMesh.material, source.material);
    assert.notEqual(aMesh.skeleton, bMesh.skeleton); assert.notEqual(aMesh.skeleton.bones[0], bMesh.skeleton.bones[0]);
    assert.notEqual(aMesh.skeleton.bones[0], source.hips);
    assert.equal(aMesh.material.color.getHex(), source.material.color.getHex(), 'identity color must not tint the face/clothes texture');
    aMesh.material.color.set('#000000'); assert.notEqual(aMesh.material.color.getHex(), bMesh.material.color.getHex());
    for (let i = 0; i < 30; i++) a.animate(i / 60, true, false, { distance: .02, dt: 1 / 60 });
    assert.ok(Math.abs(a.root.getObjectByName('LeftArm').quaternion.x) > .001);
    near(b.root.getObjectByName('LeftArm').quaternion.x, 0); near(source.arm.quaternion.x, 0);
  } finally { library.dispose(); }
});

test('custom gait keeps actor XZ fixed, shifts weight gently and never plays embedded root motion', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  try {
    const avatar = library.create({ gender: 'male' });
    for (let time = 0; time <= .6; time += .05) avatar.animate(time, true, false, { distance: .03, dt: .05 });
    const hips = avatar.root.getObjectByName('Hips');
    assert.ok(Math.abs(hips.position.x) < .012); near(hips.position.z, 0); assert.ok(hips.position.y < .7, 'Knee clearance stays modest');
    near(avatar.root.position.x, 0); near(avatar.root.position.z, 0);
    const fixed = hips.position.y;
    let variation = 0;
    for (let time = .7; time <= 1.2; time += .05) { avatar.animate(time, true, false, { distance: .03, dt: .05 }); variation = Math.max(variation, Math.abs(hips.position.y - fixed)); }
    assert.ok(variation > .002 && variation < .03, 'Weight transfer produces a small coordinated bob');
    assert.equal(source.animations[0].tracks[0].values[3], 3);
    assert.equal(source.animations[0].tracks[0].values[5], 7);
  } finally { library.dispose(); }
});

test('stopping custom steps blends back to rest and reduced motion returns immediately to steady rest', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  try {
    const avatar = library.create({ gender: 'female' });
    const leg = avatar.root.getObjectByName('LeftLeg'), rest = leg.quaternion.clone();
    for (let time = 0; time <= .5; time += .05) avatar.animate(time, true, false, { distance: .03, dt: .05 });
    assert.ok(leg.quaternion.angleTo(rest) > .01);
    avatar.animate(.6, false, false, { distance: 0, dt: .016 }); assert.ok(leg.quaternion.angleTo(rest) > .001, 'stopping must blend rather than snap');
    for (let time = .7; time <= 1.6; time += .1) avatar.animate(time, false, false, { distance: 0, dt: .1 });
    near(leg.quaternion.angleTo(rest), 0);
    for (let time = 1.7; time <= 2.2; time += .1) avatar.animate(time, true, false, { distance: .03, dt: .1 });
    assert.ok(leg.quaternion.angleTo(rest) > .01);
    avatar.animate(2.3, true, true, { distance: .03, dt: .1 }); near(leg.quaternion.angleTo(rest), 0);
  } finally { library.dispose(); }
});

test('zero travel distance freezes the steady gait instead of cycling a timed human walk', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  try {
    const avatar = library.create({ gender: 'male' });
    for (let time = 0; time <= 1; time += .05) avatar.animate(time, true, false, { distance: .03, dt: .05 });
    const leg = avatar.root.getObjectByName('LeftLeg'), held = leg.quaternion.clone();
    for (let time = 1.1; time <= 2; time += .05) avatar.animate(time, true, false, { distance: 0, dt: .05 });
    near(leg.quaternion.angleTo(held), 0);
  } finally { library.dispose(); }
});

test('instance disposal leaves shared resources alive until idempotent library disposal', () => {
  const source = asset(); const library = createLibraryFromTemplates({ male: source, female: source });
  const a = library.create({ gender: 'male' }), b = library.create({ gender: 'female' });
  let instanceDisposals = 0; personMesh(a).material.addEventListener('dispose', () => instanceDisposals++);
  a.dispose(); a.dispose(); assert.equal(instanceDisposals, 1);
  assert.deepEqual(source.disposed, { geometry: 0, material: 0, texture: 0 });
  b.animate(0, true, false); b.animate(.1, true, false);
  assert.equal(personMesh(b).geometry, source.geometry);
  library.dispose(); library.dispose();
  assert.deepEqual(source.disposed, { geometry: 1, material: 1, texture: 1 });
  assert.throws(() => library.create({ gender: 'male' }), /disposed/i);
});

test('loading fetches two templates once and any number of people reuse them', async () => {
  const source = asset(); const urls: string[] = [];
  const library = await loadOseyAvatarLibrary({ loader: { async loadAsync(url: string) { urls.push(url); return source; } } });
  try {
    library.create({ gender: 'male' }); library.create({ gender: 'male' }); library.create({ gender: 'female' });
    assert.deepEqual(urls, ['/sea/characters/osey-male-v2.glb', '/sea/characters/osey-female-v2.glb']);
  } finally { library.dispose(); }
});

test('canonical OSEY v2 exports and unrelated replacement URLs both retain their +Z facing', async () => {
  for (const replacement of [false, true]) {
    const source = asset();
    const front = new THREE.Group(); front.name = 'VisibleFace';
    front.position.set(0, 0, 1); source.hips.add(front);
    const library = await loadOseyAvatarLibrary({
      ...(replacement ? { urls: { male: '/custom-male.glb', female: '/custom-female.glb' } } : {}),
      loader: { async loadAsync() { return source; } },
    });
    try {
      const avatar = library.create({ gender: 'male' }); avatar.root.updateMatrixWorld(true);
      const direction = avatar.root.getObjectByName('VisibleFace').getWorldPosition(new THREE.Vector3())
        .sub(personMesh(avatar).skeleton.bones[0].getWorldPosition(new THREE.Vector3())).normalize();
      near(direction.x, 0); near(direction.z, 1);
    } finally { library.dispose(); }
  }
});

test('a partial load failure cleans the successfully loaded template and reports the failing asset', async () => {
  const source = asset();
  await assert.rejects(loadOseyAvatarLibrary({ loader: { async loadAsync(url: string) { if (url.includes('female')) throw new Error('missing file'); return source; } } }), /female/i);
  assert.deepEqual(source.disposed, { geometry: 1, material: 1, texture: 1 });
});

test('a delayed selected avatar starts in place and promotes without fetching the other model', async () => {
  const selected = asset(), other = asset();
  const hand = new THREE.Bone(); hand.name = 'RightHand'; hand.position.y = -.17;
  selected.scene.getObjectByName('RightForeArm').add(hand);
  const urls: string[] = [];
  let resolveSelected!: (value: ReturnType<typeof asset>) => void;
  const pending = new Promise<ReturnType<typeof asset>>(resolve => { resolveSelected = resolve; });
  const library = createLazyOseyAvatarLibrary({ preferredGender: 'female', loader: { loadAsync(url: string) {
    urls.push(url); return url.includes('female') ? pending : Promise.resolve(other);
  } } });
  try {
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(urls, ['/sea/characters/osey-female-v2.glb']);
    const avatar = library.create({ gender: 'female' }), second = library.create({ gender: 'female' });
    const root = avatar.root, mount = new THREE.Group(); mount.add(root);
    root.position.set(3, 0, -2);
    assert.ok(root.getObjectByName('OseyFallbackAvatar'));
    const rewardPalm = root.getObjectByName('OseyPickupPalm');
    assert.ok(rewardPalm);
    avatar.animate(0, true, false, { action: 'idle', distance: .02, dt: .016 });
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(urls, ['/sea/characters/osey-female-v2.glb']);

    resolveSelected(selected);
    await new Promise<void>(resolve => setImmediate(resolve));
    avatar.animate(.1, false, false, { action: 'jump', actionProgress: .5 });
    assert.ok(root.getObjectByName('OseyFallbackAvatar'), 'an in-progress action keeps its visual rig');
    avatar.animate(.2, false, false, { action: 'idle' });
    second.animate(.2, false, false, { action: 'idle' });
    assert.equal(root.getObjectByName('OseyFallbackAvatar'), undefined);
    assert.equal(personMesh(avatar).geometry, selected.geometry);
    assert.equal(personMesh(second).geometry, selected.geometry);
    assert.notEqual(personMesh(avatar).skeleton, personMesh(second).skeleton);
    assert.equal(avatar.root, root); assert.equal(root.parent, mount);
    assert.deepEqual(root.position.toArray(), [3, 0, -2]);
    assert.equal(root.getObjectByName('OseyPickupPalm'), rewardPalm, 'an in-flight reward keeps its palm anchor');

    const friend = library.create({ gender: 'male' });
    assert.ok(friend.root.getObjectByName('OseyFallbackAvatar'));
    await new Promise<void>(resolve => setImmediate(resolve));
    friend.animate(.3, false, false, { action: 'idle' });
    assert.equal(personMesh(friend).geometry, other.geometry);
    assert.deepEqual(urls, ['/sea/characters/osey-female-v2.glb', '/sea/characters/osey-male-v2.glb']);
  } finally { library.dispose(); }
});

test('an unavailable avatar stays playable and does not block later requests for the other model', async () => {
  const source = asset(), urls: string[] = [];
  const library = createLazyOseyAvatarLibrary({ loader: { async loadAsync(url: string) {
    urls.push(url); if (url.endsWith('/osey-male-v2.glb')) throw new Error('asset unavailable'); return source;
  } } });
  try {
    const player = library.create({ gender: 'male' });
    await new Promise<void>(resolve => setImmediate(resolve));
    for (let i = 0; i < 10; i++) player.animate(i / 60, true, false, { action: 'idle', distance: .02, dt: 1 / 60 });
    assert.ok(player.root.getObjectByName('OseyFallbackAvatar'));
    assert.ok(library.create({ gender: 'male' }).root.getObjectByName('OseyFallbackAvatar'));
    const friend = library.create({ gender: 'female' });
    await new Promise<void>(resolve => setImmediate(resolve));
    friend.animate(.2, false, false, { action: 'idle' });
    assert.equal(personMesh(friend).geometry, source.geometry);
    assert.deepEqual(urls, ['/sea/characters/osey-male-v2.glb', '/sea/characters/osey-female-v2.glb']);
  } finally { library.dispose(); }
});

test('disposing a lazy library releases a late model without attaching it to an old avatar', async () => {
  const source = asset();
  let finish!: (value: ReturnType<typeof asset>) => void;
  const pending = new Promise<ReturnType<typeof asset>>(resolve => { finish = resolve; });
  const library = createLazyOseyAvatarLibrary({ loader: { loadAsync: () => pending } });
  const player = library.create({ gender: 'female' });
  await new Promise<void>(resolve => setImmediate(resolve));
  library.dispose(); library.dispose();
  finish(source);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(player.root.children.length, 0);
  assert.deepEqual(source.disposed, { geometry: 1, material: 1, texture: 1 });
});
