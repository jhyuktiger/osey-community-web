import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Vendored browser modules are exercised with real skinned assets.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored browser module has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Browser module is exercised directly.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { JUMP_DURATION, JUMP_TAKEOFF, JUMP_LANDING, jumpHeight } from '../public/sea/harbor-actions.js';
// @ts-expect-error Production travel speeds keep the real-rig checks aligned with the harbor.
import { SEA_WALK_SPEED, SEA_RUN_SPEED } from '../public/sea/world.js';

async function fixture(gender: string) {
  const loader = new GLTFLoader();
  // Decode real geometry, inverse binds and skin weights without a browser image decoder.
  loader.register(() => ({ name: 'NODE_TEXTURE', loadTexture: () => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male: template, female: template });
  const avatar = library.create({ gender });
  const node = (name: string) => avatar.root.getObjectByName(name);
  const position = (name: string) => { avatar.root.updateWorldMatrix(true, true); return avatar.root.worldToLocal(node(name).getWorldPosition(new T.Vector3())); };
  let elapsed = 0;
  const tick = (moving = false, motion: Record<string, unknown> = {}) => {
    const dt = typeof motion.dt === 'number' ? motion.dt : 1 / 60;
    elapsed += dt; avatar.animate(elapsed, moving, false, { dt, distance: moving ? .02 : 0, ...motion });
    avatar.root.updateWorldMatrix(true, true);
  };
  return { avatar, library, node, position, tick };
}

function shoeProbe(f: any) {
  let mesh: any;
  f.avatar.root.traverse((node: any) => { if (node.isSkinnedMesh) mesh = node; });
  const indices = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
  const vertices = ['Left', 'Right'].map(side => {
    const ids = new Set(mesh.skeleton.bones.map((bone: any, i: number) => bone.name === side + 'Foot' || bone.name === side + 'ToeBase' ? i : -1));
    ids.delete(-1);
    const selected: number[] = [];
    for (let i = 0; i < indices.count; i++) {
      let influence = 0;
      for (let j = 0; j < 4; j++) if (ids.has(indices.array[i * 4 + j])) influence += weights.array[i * 4 + j];
      if (influence > .75) selected.push(i);
    }
    assert.ok(selected.length > 80, 'Probe must inspect real weighted shoe geometry');
    return selected;
  });
  return () => {
    mesh.skeleton.update();
    return vertices.map(selected => {
      let y = Infinity;
      for (const i of selected) { const v = mesh.getVertexPosition(i, new T.Vector3()); mesh.localToWorld(v); y = Math.min(y, v.y); }
      return y;
    });
  };
}

function shoeEdges(f: any) {
  let mesh: any;
  f.avatar.root.traverse((node: any) => { if (node.isSkinnedMesh) mesh = node; });
  f.avatar.root.updateMatrixWorld(true); mesh.skeleton.update();
  const points = Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.localToWorld(mesh.getVertexPosition(i, new T.Vector3())));
  const probes = ['Left', 'Right'].map(side => {
    const ids = new Set(mesh.skeleton.bones.map((bone: any, i: number) => [side + 'Foot', side + 'ToeBase'].includes(bone.name) ? i : -1)); ids.delete(-1);
    const selected: number[] = [];
    for (let i = 0; i < points.length; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++) if (ids.has(mesh.geometry.attributes.skinIndex.array[i * 4 + j])) weight += mesh.geometry.attributes.skinWeight.array[i * 4 + j];
      if (weight > .75) selected.push(i);
    }
    const floor = Math.min(...selected.map(i => points[i].y));
    const low = selected.filter(i => points[i].y < floor + .045);
    const back = Math.min(...low.map(i => points[i].z)), front = Math.max(...low.map(i => points[i].z));
    return { floor, heel: low.filter(i => points[i].z < back + (front - back) * .25), toe: low.filter(i => points[i].z > front - (front - back) * .25) };
  });
  return () => {
    f.avatar.root.updateMatrixWorld(true); mesh.skeleton.update();
    const y = (i: number) => mesh.localToWorld(mesh.getVertexPosition(i, new T.Vector3())).y;
    return probes.map(probe => ({ heel: Math.min(...probe.heel.map(y)) - probe.floor, toe: Math.min(...probe.toe.map(y)) - probe.floor }));
  };
}

for (const gender of ['male', 'female']) {
  test(gender + ' game jump crouches forward in parallel lanes and pushes off the actual toes', async () => {
    const f = await fixture(gender);
    try {
      const edges = shoeEdges(f), pose = (p: number) => f.tick(false, { action: 'jump', actionProgress: p });
      const flex = (side: string) => f.position(side + 'Leg').sub(f.position(side + 'UpLeg')).angleTo(f.position(side + 'Foot').sub(f.position(side + 'Leg')));
      const restHip = f.position('Hips').y;
      pose(.14);
      const crouchHip = f.position('Hips').y, crouchFlex = ['Left', 'Right'].map(flex);
      assert.ok(restHip - crouchHip > .060, 'The load pose must visibly lower into a compact crouch');
      for (const p of [.14, .88]) {
        pose(p);
        for (const side of ['Left', 'Right']) {
          const hip = f.position(side + 'UpLeg'), knee = f.position(side + 'Leg'), ankle = f.position(side + 'Foot');
          const axis = ankle.clone().sub(hip).normalize(), bend = knee.clone().sub(hip).addScaledVector(axis, -knee.clone().sub(hip).dot(axis));
          assert.ok(bend.z > .060, 'Loaded and landing knees must visibly bend forward rather than sideways/backward');
          assert.ok(Math.abs(bend.x) < .020, 'The crouch must retain narrow parallel knee lanes');
        }
        assert.ok(f.position('LeftLeg').x - f.position('RightLeg').x < f.position('LeftFoot').x - f.position('RightFoot').x + .020, 'Knees must not flare wider than the feet');
      }
      pose(.22);
      assert.ok(f.position('Hips').y > crouchHip + .045, 'Push-off must extend the body upward after loading');
      ['Left', 'Right'].forEach((side, i) => assert.ok(flex(side) < crouchFlex[i] - .30, 'Both knees must extend before leaving the toes'));
      edges().forEach(({ heel, toe }) => {
        assert.ok(heel - toe > .015, 'Push-off must visibly raise the actual weighted heel');
        assert.ok(toe >= -.008 && toe < .008, 'Actual toe geometry must retain floor support until launch');
      });
    } finally { f.library.dispose(); }
  });

  test(gender + ' brisk walk covers a long readable stride and straightens at upright midstance', async () => {
    const f = await fixture(gender);
    try {
      const restHip = f.position('Hips').y, touchdowns: number[] = [];
      let distance = 0, highestHip = -Infinity, minFlex = Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < 420; i++) {
        distance += 1 / 60;
        f.tick(true, { distance: 1 / 60, speed: 1, onFootstep(event: { foot: string }) { if (i > 60 && event.foot === 'left') touchdowns.push(distance); } });
        if (i < 60) continue;
        const h = f.position('LeftUpLeg'), k = f.position('LeftLeg'), a = f.position('LeftFoot');
        highestHip = Math.max(highestHip, f.position('Hips').y); minFlex = Math.min(minFlex, k.clone().sub(h).angleTo(a.clone().sub(k)));
        minZ = Math.min(minZ, a.z - h.z); maxZ = Math.max(maxZ, a.z - h.z);
      }
      assert.ok(restHip - highestHip < .012, 'Each stride needs an upright midstance rather than a permanent squat');
      assert.ok(minFlex < .35, 'The support knee must visibly straighten during a readable stride');
      assert.ok(maxZ - minZ > .29, 'The legs must draw a clear front/back step silhouette');
      assert.ok(touchdowns.length > 5);
      for (let i = 1; i < touchdowns.length; i++) assert.ok(touchdowns[i] - touchdowns[i - 1] >= .70 && touchdowns[i] - touchdowns[i - 1] <= .74, 'Travel must lengthen the stride instead of making tiny steps faster');
    } finally { f.library.dispose(); }
  });

  test(gender + ' real rig coordinates torso, shoulder, elbow and head with each stride', async () => {
    const f = await fixture(gender);
    try {
      const names = ['Hips', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'Head'];
      for (let i = 0; i < 60; i++) f.tick(true);
      const first = names.map(name => f.node(name).quaternion.clone());
      const ranges = names.map(() => 0);
      for (let i = 0; i < 180; i++) {
        f.tick(true);
        names.forEach((name, j) => { ranges[j] = Math.max(ranges[j], f.node(name).quaternion.angleTo(first[j])); });
      }
      names.forEach((name, i) => assert.ok(ranges[i] > .012, name + ' must participate in the full-body gait; range=' + ranges[i]));
      assert.equal(f.avatar.root.position.x, 0); assert.equal(f.avatar.root.position.z, 0);
    } finally { f.library.dispose(); }
  });

  test(gender + ' idle lowers the A-pose into a relaxed bent-elbow stance', async () => {
    const f = await fixture(gender);
    try {
      const bindHand = f.position('LeftHand');
      for (let i = 0; i < 60; i++) f.tick();
      const shoulder = f.position('LeftArm'), elbow = f.position('LeftForeArm'), hand = f.position('LeftHand');
      // Keep the lowered hand outside the shorts; the old .07 target buried
      // the actual skin even though its wrist bone looked more relaxed.
      assert.ok(hand.x < bindHand.x - .04, 'Hands lower from the bind pose while retaining clothing clearance');
      assert.ok(elbow.y < shoulder.y - .11);
      assert.ok(hand.z > elbow.z + .005, 'Relaxed forearm should have a soft forward elbow bend');
    } finally { f.library.dispose(); }
  });

  test(gender + ' jump anticipates, tucks and lands without moving the library root', async () => {
    const f = await fixture(gender);
    try {
      for (let i = 0; i < 60; i++) f.tick();
      const idleHip = f.position('Hips').y, idleFoot = f.position('LeftFoot').y;
      for (let i = 0; i < 12; i++) f.tick(false, { action: 'jump', actionProgress: .10 });
      assert.ok(f.position('Hips').y < idleHip - .018, 'Anticipation should flex the whole body');
      for (let i = 0; i < 15; i++) f.tick(false, { action: 'jump', actionProgress: .52 });
      assert.ok(f.position('LeftFoot').y > idleFoot + .025, 'Air pose must tuck the legs');
      assert.ok(f.position('LeftHand').z > .1, 'Arms must help lift and balance the jump');
      for (let i = 0; i < 12; i++) f.tick(false, { action: 'jump', actionProgress: .9 });
      assert.ok(f.position('Hips').y < idleHip - .01, 'Landing should absorb impact');
      assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
    } finally { f.library.dispose(); }
  });

  test(gender + ' jump releases its crouch before takeoff and absorbs impact after touchdown', async () => {
    const f = await fixture(gender);
    try {
      const soles = shoeProbe(f), floor = soles(), hipY = f.position('Hips').y;
      f.tick(false, { action: 'jump', actionProgress: .10 });
      assert.ok(hipY - f.position('Hips').y > .025, 'A jump must first load the legs');
      f.tick(false, { action: 'jump', actionProgress: JUMP_TAKEOFF - .02 });
      assert.ok(hipY - f.position('Hips').y < .005, 'The crouch must extend before world takeoff');
      soles().forEach((y: number, index: number) => assert.ok(Math.abs(y - floor[index]) < .005, 'The launch soles must retain contact'));
      f.tick(false, { action: 'jump', actionProgress: JUMP_LANDING });
      assert.ok(Math.abs(hipY - f.position('Hips').y) < .003, 'Impact absorption begins at world touchdown, not in the air');
      f.tick(false, { action: 'jump', actionProgress: .80 });
      assert.ok(hipY - f.position('Hips').y > .025, 'The landing must absorb weight through both legs');
      soles().forEach((y: number, index: number) => assert.ok(Math.abs(y - floor[index]) < .005, 'Landing must not sink the shoes through the floor'));
      f.tick(false, { action: 'jump', actionProgress: 1 });
      assert.ok(Math.abs(hipY - f.position('Hips').y) < .001, 'The end of the action must return to stable standing');
    } finally { f.library.dispose(); }
  });

  test(gender + ' moving jumps resume planted walking and running through landing without an airborne footstep', async () => {
    for (const running of [false, true]) for (const startFrames of [60, 75, 90]) {
      const f = await fixture(gender);
      try {
        const soles = shoeProbe(f), floor = soles(), speed = running ? SEA_RUN_SPEED : SEA_WALK_SPEED;
        const names = ['LeftFoot', 'RightFoot'];
        const restRotations = names.map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
        const worldFeet = () => names.map(name => f.node(name).getWorldPosition(new T.Vector3()));
        for (let i = 0; i < startFrames; i++) {
          f.avatar.root.position.z += speed / 60;
          f.tick(true, { distance: speed / 60, speed, running });
        }
        let previous = worldFeet(), previousSoles = soles(), previousRotations = names.map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
        let previousProgress = 0, groundedFrames = 0, checkedTouchdown = false;
        const contacts: { progress: number; clearance: number }[] = [];
        for (let i = 1; i <= 120; i++) {
          const progress = Math.min(1, i / 60 / JUMP_DURATION);
          f.avatar.root.position.z += speed / 60; f.avatar.root.position.y = jumpHeight(progress);
          f.tick(true, { distance: speed / 60, speed, running, action: progress < 1 ? 'jump' : 'idle', actionProgress: progress, onFootstep(event: { foot: string }) {
            const side = event.foot === 'left' ? 0 : 1;
            contacts.push({ progress, clearance: soles()[side] - floor[side] });
          } });
          const current = worldFeet(), heights = soles(), rotations = names.map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
          if (!checkedTouchdown && progress >= JUMP_LANDING) {
            assert.ok(heights.some((y: number, side: number) => Math.abs(y - floor[side]) < .008), 'The world touchdown must meet at least one actual weighted sole: ' + JSON.stringify({ running, startFrames, progress, clearance: heights.map((y: number, side: number) => y - floor[side]) }));
            checkedTouchdown = true;
          }
          if (progress >= JUMP_LANDING && previousProgress >= JUMP_LANDING) heights.forEach((y: number, side: number) => {
            assert.ok(y >= floor[side] - .008, 'Moving jump recovery must not drive a shoe through the floor');
            if (Math.abs(y - floor[side]) < .008 && Math.abs(previousSoles[side] - floor[side]) < .008 && rotations[side].angleTo(restRotations[side]) < .008 && previousRotations[side].angleTo(restRotations[side]) < .008) {
              assert.ok(current[side].distanceTo(previous[side]) < .003, 'A flat landing support must cancel ongoing world movement: ' + JSON.stringify({ running, startFrames, progress, side, drift: current[side].distanceTo(previous[side]) }));
              groundedFrames++;
            }
          });
          previous = current; previousSoles = heights; previousRotations = rotations; previousProgress = progress;
        }
        assert.ok(groundedFrames > 10, 'Measure multiple real planted frames after moving touchdown');
        assert.ok(contacts.length > 0, 'Locomotion must continue emitting real steps after landing');
        contacts.forEach(({ progress, clearance }) => {
          assert.ok(progress >= JUMP_LANDING, 'Airborne footstep events are forbidden');
          assert.ok(Math.abs(clearance) < .008, 'Post-landing footsteps must coincide with an actual sole contact: ' + JSON.stringify({ running, startFrames, progress, clearance }));
        });
      } finally { f.library.dispose(); }
    }
  });

  test(gender + ' releasing movement around jump landing recovers support without a grounded slide', async () => {
    for (const running of [false, true]) for (const releaseAt of [JUMP_LANDING - .08, JUMP_LANDING + .07]) {
      const f = await fixture(gender);
      try {
        const soles = shoeProbe(f), floor = soles(), speed = running ? SEA_RUN_SPEED : SEA_WALK_SPEED;
        const worldFeet = () => ['LeftFoot', 'RightFoot'].map(name => f.node(name).getWorldPosition(new T.Vector3()));
        const rotations = () => ['LeftFoot', 'RightFoot'].map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
        const restRotations = rotations();
        for (let i = 0; i < 75; i++) { f.avatar.root.position.z += speed / 60; f.tick(true, { distance: speed / 60, speed, running }); }
        let previous = worldFeet(), previousSoles = soles(), previousRotations = rotations(), previousProgress = 0, plantedFrames = 0;
        for (let i = 1; i <= 110; i++) {
          const progress = Math.min(1, i / 60 / JUMP_DURATION), moving = progress < releaseAt;
          if (moving) f.avatar.root.position.z += speed / 60;
          f.avatar.root.position.y = jumpHeight(progress);
          f.tick(moving, { distance: moving ? speed / 60 : 0, speed: moving ? speed : 0, running, action: progress < 1 ? 'jump' : 'idle', actionProgress: progress });
          const current = worldFeet(), heights = soles(), currentRotations = rotations();
          if (!moving && progress >= JUMP_LANDING && previousProgress >= JUMP_LANDING) heights.forEach((y: number, side: number) => {
            assert.ok(y >= floor[side] - .008, 'Releasing a jump must not force weighted shoes below the floor');
            if (Math.abs(y - floor[side]) < .003 && Math.abs(previousSoles[side] - floor[side]) < .003 && currentRotations[side].angleTo(restRotations[side]) < .008 && previousRotations[side].angleTo(restRotations[side]) < .008) {
              const drift = current[side].clone().sub(previous[side]);
              assert.ok(Math.hypot(drift.x, drift.z) < .003, 'A released landing must recover by lifting a shoe, not dragging it: ' + JSON.stringify({ running, releaseAt, frame: i, progress, side, drift: drift.toArray() }));
              plantedFrames++;
            }
          });
          previous = current; previousSoles = heights; previousRotations = currentRotations; previousProgress = progress;
        }
        assert.ok(plantedFrames > 30);
      } finally { f.library.dispose(); }
    }
  });

  test(gender + ' sitting fits a chibi-height bench with forward knees and relaxed hands', async () => {
    const f = await fixture(gender);
    try {
      for (let i = 0; i < 60; i++) f.tick(false, { action: 'sit', actionProgress: 1, seatHeight: .28 });
      const hip = f.position('Hips'), upper = f.position('LeftUpLeg'), knee = f.position('LeftLeg'), ankle = f.position('LeftFoot');
      assert.ok(hip.y >= .51 && hip.y <= .53, 'Generated pelvis sits above the actual mesh contact, got ' + hip.y);
      assert.ok(knee.z > upper.z + .10, 'Thighs must point toward the character front');
      assert.ok(ankle.y < knee.y - .08, 'Shins must descend from bent knees');
      assert.ok(ankle.y >= .26 && ankle.y < .31, 'Short shins should dangle from the seat, got ' + ankle.y);
      assert.ok(f.position('LeftHand').y < .60, 'Hands should settle near the thighs instead of hovering above the lap');
      assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
    } finally { f.library.dispose(); }
  });
  test(gender + ' skinned shoe geometry stays upright and near the floor throughout the stride', async () => {
    const f = await fixture(gender);
    try {
      let mesh: any;
      f.avatar.root.traverse((node: any) => { if (node.isSkinnedMesh) mesh = node; });
      const joints = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
      const footIndices = new Set(mesh.skeleton.bones.map((bone: any, i: number) => /Foot|ToeBase/.test(bone.name) ? i : -1));
      footIndices.delete(-1);
      const vertices: number[] = [];
      for (let i = 0; i < joints.count; i++) {
        let weight = 0;
        for (let j = 0; j < 4; j++) if (footIndices.has(joints.array[i * 4 + j])) weight += weights.array[i * 4 + j];
        if (weight > .98) vertices.push(i);
      }
      assert.ok(vertices.length > 80, 'Test must inspect actual weighted shoe vertices');
      const sole = () => {
        mesh.skeleton.update(); let min = Infinity;
        for (const i of vertices) { const v = mesh.getVertexPosition(i, new T.Vector3()); mesh.localToWorld(v); min = Math.min(min, v.y); }
        return min;
      };
      const floor = sole();
      const soleOrientation = f.node('LeftFoot').getWorldQuaternion(new T.Quaternion()).normalize();
      for (let i = 0; i < 180; i++) {
        f.tick(true, { distance: 1 / 60, speed: 1 });
        assert.ok(sole() >= floor - .012, 'Actual shoe vertices must not sink through the ground');
        const current = f.node('LeftFoot').getWorldQuaternion(new T.Quaternion()).normalize();
        assert.ok(current.angleTo(soleOrientation) < .35, 'The shoe must roll at the heel/toe without turning over');
      }
    } finally { f.library.dispose(); }
  });

  test(gender + ' turning eases through the chest and head and releases without a snap', async () => {
    const a = await fixture(gender), b = await fixture(gender);
    try {
      for (let i = 0; i < 60; i++) { a.tick(true); b.tick(true); }
      const first = b.node('Head').quaternion.clone();
      a.tick(true); b.tick(true, { turn: 2 });
      assert.ok(b.node('Head').quaternion.angleTo(first) < .12, 'Turn anticipation should ease over several frames');
      for (let i = 0; i < 50; i++) { a.tick(true); b.tick(true, { turn: 2 }); }
      assert.ok(a.node('Head').quaternion.angleTo(b.node('Head').quaternion) > .03, 'Head should anticipate a turn');
      assert.ok(a.node('Spine01').quaternion.angleTo(b.node('Spine01').quaternion) > .015, 'Chest should lean into a turn');
      for (let i = 0; i < 90; i++) { a.tick(true); b.tick(true, { turn: 0 }); }
      assert.ok(a.node('Head').quaternion.angleTo(b.node('Head').quaternion) < .001, 'Turn lean must settle rather than accumulate');
    } finally { a.library.dispose(); b.library.dispose(); }
  });

  test(gender + ' standing from a seat blends back into relaxed idle', async () => {
    const f = await fixture(gender);
    try {
      const standingY = f.position('Hips').y;
      for (let i = 0; i < 60; i++) f.tick(false, { action: 'sit', actionProgress: 1, seatHeight: .28 });
      const seatedY = f.position('Hips').y;
      f.tick();
      assert.ok(f.position('Hips').y - seatedY < .05, 'Standing must not snap the pelvis to full height');
      for (let i = 0; i < 75; i++) f.tick();
      assert.ok(Math.abs(f.position('Hips').y - standingY) < .001, 'Pelvis should return to standing height');
      assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
    } finally { f.library.dispose(); }
  });

  test(gender + ' sitting and standing transfer torso weight while the hands lead the pelvis', async () => {
    const f = await fixture(gender);
    try {
      const armDirection = () => f.position('LeftHand').sub(f.position('LeftForeArm')).normalize();
      const torsoLean = () => {
        const torso = f.position('Head').sub(f.position('Hips'));
        return Math.atan2(torso.z, torso.y);
      };
      f.tick(false, { action: 'sit', actionProgress: 0, seatHeight: .28 });
      const idleArm = armDirection(), idleLean = torsoLean();
      f.tick(false, { action: 'sit', actionProgress: 1, seatHeight: .28 });
      const seatedArm = armDirection(), seatedLean = torsoLean();
      const endpointNames = ['Hips', 'Head', 'LeftHand', 'LeftLeg', 'LeftFoot'];
      const seated = endpointNames.map(name => f.position(name));
      for (const direction of [1, -1]) {
        const progress = direction > 0 ? [0, .25, .5, .75, 1] : [1, .75, .5, .25, 0];
        for (const p of progress) {
          f.tick(false, { action: 'sit', actionProgress: p, seatHeight: .28 });
          if (p === .5) {
            assert.ok(torsoLean() > Math.max(idleLean, seatedLean) + .025, 'The torso must lean forward during weight transfer before settling upright');
            const armProgress = idleArm.angleTo(armDirection()) / idleArm.angleTo(seatedArm);
            assert.ok(armProgress > .62 && armProgress < .85, 'Hands should reach the thighs ahead of the pelvis, and remain near them during the first part of standing');
          }
          if (p === 1) endpointNames.forEach((name, i) => assert.ok(f.position(name).distanceTo(seated[i]) < 1e-6, 'Transition detail must preserve the calibrated seated endpoint'));
        }
      }
      assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
    } finally { f.library.dispose(); }
  });

  test(gender + ' real shoes recover from walking and running stops without a grounded slide', async () => {
    for (const running of [false, true]) for (const frames of [54, 66, 78]) {
      const f = await fixture(gender);
      try {
        const soles = shoeProbe(f), floor = soles();
        const speed = running ? SEA_RUN_SPEED : SEA_WALK_SPEED;
        for (let i = 0; i < frames; i++) f.tick(true, { distance: speed / 60, speed, running });
        let previous = ['LeftFoot', 'RightFoot'].map(f.position), previousKnees = ['LeftLeg', 'RightLeg'].map(f.position), previousSoles = soles();
        for (let i = 0; i < 60; i++) {
          f.tick();
          const current = ['LeftFoot', 'RightFoot'].map(f.position), currentKnees = ['LeftLeg', 'RightLeg'].map(f.position), currentSoles = soles();
          currentSoles.forEach((y: number, side: number) => {
            assert.ok(y >= floor[side] - .006, 'A recovery step must not push weighted shoe vertices below the floor');
            if (y <= floor[side] + .003 && previousSoles[side] <= floor[side] + .003) {
              assert.ok(current[side].distanceTo(previous[side]) < .006, 'Grounded shoes must hold contact instead of sliding to neutral: ' + JSON.stringify({ running, frames, frame: i, side, delta: current[side].distanceTo(previous[side]), y: y - floor[side], previousY: previousSoles[side] - floor[side] }));
              if (current[side].distanceTo(previous[side]) < .001) assert.ok(currentKnees[side].distanceTo(previousKnees[side]) < .014, 'Returning to the authored neutral bend must not pop a planted knee: ' + JSON.stringify({ running, frames, frame: i, side, delta: currentKnees[side].distanceTo(previousKnees[side]) }));
            }
          });
          previous = current; previousKnees = currentKnees; previousSoles = currentSoles;
        }
        assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
      } finally { f.library.dispose(); }
    }
  });

  test(gender + ' backward seat approach plants actual shoes, triggers contacts and settles before lowering', async () => {
    const f = await fixture(gender);
    try {
      const soles = shoeProbe(f), floor = soles();
      const worldFeet = () => ['LeftFoot', 'RightFoot'].map(name => f.node(name).getWorldPosition(new T.Vector3()));
      const restRotations = ['LeftFoot', 'RightFoot'].map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
      const contacts: { side: number; clearance: number }[] = [];
      let previous = worldFeet(), previousRotations = restRotations, plantedFrames = 0;
      for (let i = 0; i < 240; i++) {
        f.avatar.root.position.z -= .5 / 60;
        f.tick(true, { distance: .5 / 60, speed: .5, backward: true, onFootstep(event: { foot: string }) {
          const side = event.foot === 'left' ? 0 : 1; contacts.push({ side, clearance: soles()[side] - floor[side] });
        } });
        const current = worldFeet(), rotations = ['LeftFoot', 'RightFoot'].map(name => f.node(name).getWorldQuaternion(new T.Quaternion()));
        soles().forEach((y: number, side: number) => {
          assert.ok(y >= floor[side] - .006, 'A backward heel roll must keep actual weighted soles above the floor');
          if (i > 60 && Math.abs(y - floor[side]) < .006 && rotations[side].angleTo(restRotations[side]) < .008 && previousRotations[side].angleTo(restRotations[side]) < .008) {
            assert.ok(current[side].distanceTo(previous[side]) < .002, 'The backward stance must cancel the real root translation'); plantedFrames++;
          }
        });
        previous = current; previousRotations = rotations;
      }
      assert.ok(plantedFrames > 50, 'Inspect a substantial planted portion of both backward strides, frames=' + plantedFrames);
      assert.ok(contacts.length > 6);
      contacts.forEach(({ clearance }) => assert.ok(Math.abs(clearance) < .006, 'Backward contact audio must meet the actual sole touchdown'));
      const clearances = soles().map((y: number, side: number) => y - floor[side]);
      const support = clearances[0] < clearances[1] ? 0 : 1, planted = worldFeet()[support];
      for (let i = 0; i < 60; i++) {
        f.tick();
        soles().forEach((y: number, side: number) => assert.ok(y >= floor[side] - .006, 'The captured backward roll must stay above the floor while settling'));
        if (i < 6) assert.ok(worldFeet()[support].distanceTo(planted) < .001, 'Backward stopping must retain its support contact: ' + JSON.stringify({ frame: i, support, clearances, delta: worldFeet()[support].clone().sub(planted).toArray() }));
      }
    } finally { f.library.dispose(); }
  });

  test(gender + ' clavicles counter-swing instead of both shoulders retracting together', async () => {
    const f = await fixture(gender);
    try {
      for (let i = 0; i < 60; i++) f.tick(true);
      const samples: number[][] = [];
      for (let i = 0; i < 180; i++) {
        f.tick(true);
        samples.push(['LeftArm', 'RightArm'].map(name => f.node('Spine').worldToLocal(f.node(name).getWorldPosition(new T.Vector3())).z));
      }
      const means = [0, 1].map(side => samples.reduce((sum, pair) => sum + pair[side], 0) / samples.length);
      const covariance = samples.reduce((sum, pair) => sum + (pair[0] - means[0]) * (pair[1] - means[1]), 0) / samples.length;
      assert.ok(covariance < 0, 'One shoulder should advance while the other releases backward');
    } finally { f.library.dispose(); }
  });

}

for (const gender of ['male', 'female']) {
  test(gender + ' mobile 30-fps walking and running retain real sole contacts and planted support', async () => {
    for (const running of [false, true]) {
      const f = await fixture(gender);
      try {
        const dt = 1 / 30, speed = running ? SEA_RUN_SPEED : SEA_WALK_SPEED;
        const soles = shoeProbe(f), floor = soles();
        const feet = ['LeftFoot', 'RightFoot'].map(name => f.node(name));
        const restRotations = feet.map(foot => foot.getWorldQuaternion(new T.Quaternion()));
        const contacts: { foot: string; clearance: number }[] = [];
        let previous: any = null, plantedFrames = 0;
        for (let frame = 0; frame < 240; frame++) {
          f.avatar.root.position.z += speed * dt;
          f.tick(true, { dt, distance: speed * dt, speed, running, onFootstep(event: { foot: string }) {
            if (frame < 30) return;
            const side = event.foot === 'left' ? 0 : 1;
            contacts.push({ foot: event.foot, clearance: soles()[side] - floor[side] });
          } });
          const heights = soles(), positions = feet.map(foot => foot.getWorldPosition(new T.Vector3()));
          const rotations = feet.map(foot => foot.getWorldQuaternion(new T.Quaternion()));
          if (frame >= 30) heights.forEach((height: number, side: number) => {
            assert.ok(height >= floor[side] - .008, 'Mobile travel must keep the weighted shoes above the floor');
            if (previous && Math.abs(height - floor[side]) < .008 && Math.abs(previous.heights[side] - floor[side]) < .008
              && rotations[side].angleTo(restRotations[side]) < .008 && previous.rotations[side].angleTo(restRotations[side]) < .008) {
              assert.ok(positions[side].distanceTo(previous.positions[side]) < .004, 'A flat supporting shoe must cancel world translation at 30 fps');
              plantedFrames++;
            }
          });
          previous = { heights, positions, rotations };
        }
        assert.ok(plantedFrames > 20, 'Inspect multiple actual flat supports at the mobile frame rate');
        assert.ok(contacts.length >= 18 && contacts.length <= 30, 'Mobile movement must continue producing readable step contacts');
        contacts.forEach(({ clearance }) => assert.ok(Math.abs(clearance) < .008, 'A slow mobile frame must still sound on actual sole contact'));
        for (let i = 1; i < contacts.length; i++) assert.notEqual(contacts[i].foot, contacts[i - 1].foot, 'Mobile contacts must alternate feet');
      } finally { f.library.dispose(); }
    }
  });

  test(gender + ' walking matches short legs at a readable cadence without a permanent squat', async () => {
    const f = await fixture(gender);
    try {
      const restY = f.position('Hips').y;
      const samples: number[] = [];
      let lowestHip = restY;
      for (let i = 0; i < 480; i++) {
        f.tick(true, { distance: 1 / 60, speed: 1 });
        if (i >= 60) { samples.push(f.position('LeftFoot').z); lowestHip = Math.min(lowestHip, f.position('Hips').y); }
      }
      const contacts: number[] = []; let armed = false;
      const center = f.position('LeftUpLeg').z;
      samples.forEach((z, i) => { if (z < center - .035) armed = true; if (armed && z > center + .035) { contacts.push(i); armed = false; } });
      const stepsPerSecond = 120 * (contacts.length - 1) / (contacts.at(-1)! - contacts[0]);
      assert.ok(stepsPerSecond >= 2.65 && stepsPerSecond <= 2.9, 'Walk must read as alternating steps, got ' + stepsPerSecond + '/s');
      assert.ok(restY - lowestHip < .03, 'Walk must not lower the pelvis into a permanent crouch, drop=' + (restY - lowestHip));
    } finally { f.library.dispose(); }
  });

  test(gender + ' running has an aerial phase, a separate cadence and rolling shoes', async () => {
    const f = await fixture(gender);
    try {
      const soles = shoeProbe(f), floor = soles();
      const restOrientation = f.node('LeftFoot').getWorldQuaternion(new T.Quaternion());
      const samples: number[] = [];
      let flightFrames = 0, roll = 0;
      for (let i = 0; i < 480; i++) {
        f.tick(true, { distance: SEA_RUN_SPEED / 60, speed: SEA_RUN_SPEED, running: true });
        if (i < 60) continue;
        samples.push(f.position('LeftFoot').z);
        const contact = soles().map((height: number, side: number) => height - floor[side]);
        assert.ok(Math.min(...contact) >= -.008, 'Running shoe geometry must stay above the floor');
        if (contact[0] > .012 && contact[1] > .012) flightFrames++;
        roll = Math.max(roll, restOrientation.angleTo(f.node('LeftFoot').getWorldQuaternion(new T.Quaternion())));
      }
      const contacts: number[] = []; let armed = false;
      const center = f.position('LeftUpLeg').z;
      samples.forEach((z, i) => { if (z < center - .035) armed = true; if (armed && z > center + .035) { contacts.push(i); armed = false; } });
      const stepsPerSecond = 120 * (contacts.length - 1) / (contacts.at(-1)! - contacts[0]);
      assert.ok(stepsPerSecond >= 3.8 && stepsPerSecond <= 4.4, 'Run cadence must remain readable, got ' + stepsPerSecond + '/s');
      assert.ok(flightFrames > 25 && flightFrames < 200, 'Running needs brief flight between alternating contacts, frames=' + flightFrames);
      assert.ok(roll > .12 && roll < .65, 'A running shoe should toe off rather than remain locked flat, roll=' + roll);
    } finally { f.library.dispose(); }
  });
}

for (const gender of ['male', 'female']) {
  test(gender + ' a resting glance eases into movement without disturbing foot contact or reduced motion', async () => {
    const f = await fixture(gender);
    try {
      const head = () => f.node('Head').getWorldQuaternion(new T.Quaternion());
      const first = head(), sole = f.position('LeftFoot');
      for (let i = 0; i < 225; i++) f.tick();
      const looking = head();
      assert.ok(looking.angleTo(first) > .065, 'The gaze should turn subtly during the long idle');
      assert.ok(sole.distanceTo(f.position('LeftFoot')) < .0001, 'Resting weight shifts must not move the shoe');
      f.tick(true);
      assert.ok(looking.angleTo(head()) < .025, 'Starting a walk cannot cut the idle turn in one frame');
      f.avatar.animate(5, false, true, { dt: .1 });
      const fixed = head();
      f.avatar.animate(12, false, true, { dt: .1 });
      assert.ok(fixed.angleTo(head()) < .0001, 'Reduced motion must suppress idle turns and breathing');
    } finally { f.library.dispose(); }
  });

  test(gender + ' stopping mid-flight lands on one shoe before the other recovers', async () => {
    const f = await fixture(gender);
    try {
      const probe = shoeProbe(f), floor = probe();
      const heights = () => probe().map((y: number, side: number) => y - floor[side]);
      let found = false;
      for (let i = 0; i < 100; i++) {
        f.tick(true, { distance: SEA_RUN_SPEED / 60, running: true, speed: SEA_RUN_SPEED });
        if (i > 60 && Math.min(...heights()) > .015) { found = true; break; }
      }
      assert.ok(found, 'Exercise a real running flight');
      for (let i = 0; i < 7; i++) f.tick();
      const [front, rear] = heights().sort((a: number, b: number) => a - b);
      assert.ok(Math.abs(front) < .005 && rear > .01, 'One weighted sole should already carry the body');
      for (let i = 0; i < 12; i++) f.tick();
      assert.ok(heights().every((h: number) => Math.abs(h) < .005), 'Both shoes must settle');
    } finally { f.library.dispose(); }
  });
}
