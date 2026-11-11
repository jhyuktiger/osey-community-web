import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The vendored browser module has no declaration file.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Exercise the gait at the production travel speeds.
import { SEA_WALK_SPEED, SEA_RUN_SPEED } from '../public/sea/world.js';

let createChibiGait: any;
try {
  // @ts-expect-error This browser module is exercised with actual Three.js bones.
  ({ createChibiGait } = await import('../public/sea/chibi-gait.js'));
} catch { /* The first RED run reports a missing gait as an assertion. */ }

function fixture(yaw = 0, transformed = false) {
  assert.equal(typeof createChibiGait, 'function', 'The distance-driven skeletal gait must exist');
  const actor = new T.Group(); actor.rotation.y = yaw; actor.position.set(3, 0, -2);
  const root = new T.Group(), visual = new T.Group(); actor.add(root); root.add(visual);
  if (transformed) { visual.position.set(.3, -.1, .2); visual.rotation.y = .22; visual.scale.setScalar(1.15); }
  const bones: any[] = [];
  const bone = (name: string, parent: any, position: number[]) => { const node = new T.Bone(); node.name = name; node.position.fromArray(position); parent.add(node); bones.push(node); return node; };
  const hips = bone('Hips', visual, [0, .63, 0]);
  const legs = ['Left', 'Right'].map((side, index) => {
    const upper = bone(side + 'UpLeg', hips, [index ? -.12 : .12, -.10, 0]);
    const lower = bone(side + 'Leg', upper, [0, -.20, .025]);
    const foot = bone(side + 'Foot', lower, [0, -.20, -.025]);
    return { upper, lower, foot };
  });
  const head = bone('Head', hips, [0, .7, 0]);
  for (const [side, sign] of [['Left', 1], ['Right', -1]] as const) {
    const arm = bone(side + 'Arm', hips, [sign * .23, .45, 0]);
    const forearm = bone(side + 'ForeArm', arm, [sign * .065, -.14, 0]);
    bone(side + 'Hand', forearm, [sign * .02, -.13, 0]);
  }
  actor.updateMatrixWorld(true);
  const positions: number[] = [], skinIndices: number[] = [], weights: number[] = [];
  const footVertexRanges: number[][] = [];
  for (const leg of legs) {
    const ankle = leg.foot.getWorldPosition(new T.Vector3()); visual.worldToLocal(ankle);
    const box = new T.BoxGeometry(.18, .16, .25);
    box.translate(ankle.x, ankle.y - .05, ankle.z + .025);
    const start = positions.length / 3;
    for (const value of box.attributes.position.array) positions.push(value);
    for (let i = 0; i < box.attributes.position.count; i++) { skinIndices.push(bones.indexOf(leg.foot), 0, 0, 0); weights.push(1, 0, 0, 0); }
    footVertexRanges.push([start, positions.length / 3]); box.dispose();
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndices, 4)); geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  const mesh = new T.SkinnedMesh(geometry, new T.MeshBasicMaterial()); visual.add(mesh); actor.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones));
  const rest = bones.map(node => ({ node, position: node.position.clone(), quaternion: node.quaternion.clone() }));
  const feet = () => { actor.updateMatrixWorld(true); return legs.map(leg => leg.foot.getWorldPosition(new T.Vector3())); };
  const baseline = feet();
  const gait = createChibiGait(root, visual);
  let elapsed = 0;
  return { actor, root, visual, hips, head, legs, mesh, gait, baseline, rest,
    tick(distance = .02, moving = true, reduced = false, motion: Record<string, unknown> = {}) { elapsed += 1 / 60; actor.position.addScaledVector(new T.Vector3(0, 0, 1).applyAxisAngle(new T.Vector3(0, 1, 0), yaw), distance * (motion.backward ? -1 : 1)); gait.animate(elapsed, moving, reduced, { distance, dt: 1 / 60, ...motion }); actor.updateMatrixWorld(true); },
    feet,
    soles() { actor.updateMatrixWorld(true); mesh.skeleton.update(); return footVertexRanges.map(([start, end]) => { let min = Infinity; for (let i = start; i < end; i++) { const point = mesh.getVertexPosition(i, new T.Vector3()); mesh.localToWorld(point); min = Math.min(min, point.y); } return min; }); },
    close() { gait.dispose(); geometry.dispose(); mesh.material.dispose(); mesh.skeleton.dispose(); },
  };
}
const near = (a: number, b: number, tolerance = 1e-5) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b}`);

for (const backward of [false, true]) for (const yaw of [0, 1.17]) test('stance feet plant in world space while the avatar ' + (backward ? 'steps backward' : 'advances') + ' at yaw ' + yaw, () => {
  const f = fixture(yaw);
  try {
    for (let i = 0; i < 60; i++) f.tick(.5 / 60, true, false, { backward, careful: true });
    let previous = f.feet(), contacts = 0;
    for (let i = 0; i < 180; i++) {
      f.tick(.5 / 60, true, false, { backward, careful: true }); const current = f.feet();
      current.forEach((foot: any, index: number) => {
        if (Math.abs(foot.y - f.baseline[index].y) < 1e-5 && Math.abs(previous[index].y - f.baseline[index].y) < 1e-5) {
          assert.ok(foot.distanceTo(previous[index]) < .001, 'Planted foot must not skate with its moving parent'); contacts++;
        }
      }); previous = current;
    }
    assert.ok(contacts > 90, 'There must be a substantial grounded stance, not perpetual floating');
  } finally { f.close(); }
});

test('real skinned shoe soles stay above their ground plane and knees remain bounded', () => {
  const f = fixture();
  try {
    const floor = f.soles();
    for (let i = 0; i < 240; i++) {
      f.tick(); f.soles().forEach((height: number, index: number) => assert.ok(height >= floor[index] - .0002, 'Shoe sole penetrated the beach'));
      for (const leg of f.legs) {
        const h = leg.upper.getWorldPosition(new T.Vector3()), k = leg.lower.getWorldPosition(new T.Vector3()), a = leg.foot.getWorldPosition(new T.Vector3());
        const angle = k.clone().sub(h).normalize().angleTo(a.clone().sub(k).normalize());
        assert.ok(angle < 1.9, 'Knee folded beyond a small chibi step');
      }
    }
  } finally { f.close(); }
});

test('distance drives gait rather than elapsed time and the model root never gains motion', () => {
  const a = fixture(), b = fixture();
  try {
    let difference = 0;
    for (let i = 0; i < 90; i++) { a.tick(.02); b.tick(.01); if (i > 30) difference = Math.max(difference, a.legs[0].upper.quaternion.angleTo(b.legs[0].upper.quaternion)); }
    assert.ok(difference > .02, 'Different travel distances must not play identical timed walks');
    near(a.root.position.x, 0); near(a.root.position.z, 0); assert.ok(Math.abs(a.hips.position.x) < .012, 'Pelvis weight shift stays bounded'); near(a.hips.position.z, 0);
    const before = a.feet().map((v: any) => v.clone());
    for (let i = 0; i < 30; i++) a.tick(0, true);
    a.feet().forEach((v: any, index: number) => assert.ok(v.distanceTo(before[index]) < .001, 'No movement means no leg cycling'));
  } finally { a.close(); b.close(); }
});

test('knees bend forward while the head has a gentle bounded bob and shoes roll within a bounded pitch', () => {
  const f = fixture(.73);
  try {
    for (let i = 0; i < 30; i++) f.tick();
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < 150; i++) {
      f.tick();
      const y = f.head.getWorldPosition(new T.Vector3()).y; low = Math.min(low, y); high = Math.max(high, y);
      for (const leg of f.legs) {
        const h = f.root.worldToLocal(leg.upper.getWorldPosition(new T.Vector3()));
        const k = f.root.worldToLocal(leg.lower.getWorldPosition(new T.Vector3()));
        const a = f.root.worldToLocal(leg.foot.getWorldPosition(new T.Vector3()));
        const axis = a.clone().sub(h).normalize();
        const offset = k.clone().sub(h).addScaledVector(axis, -k.clone().sub(h).dot(axis));
        assert.ok(offset.z >= -.0001, 'A knee must not fold backward');
        assert.ok(leg.foot.getWorldQuaternion(new T.Quaternion()).angleTo(f.actor.getWorldQuaternion(new T.Quaternion())) < .35, 'Toe-off must not invert or twist the shoe');
      }
    }
    assert.ok(high - low > .006 && high - low < .04, 'Head should follow a gentle full-body weight shift, not freeze or bounce wildly');
  } finally { f.close(); }
});

test('stopping settles the feet while preserving relaxed arms and reduced motion holds a steady pose', () => {
  const f = fixture();
  try {
    for (let i = 0; i < 35; i++) f.tick();
    const before = f.legs[0].upper.quaternion.clone(); f.tick(0, false);
    assert.ok(before.angleTo(f.legs[0].upper.quaternion) < .4, 'Stopping must not snap every joint to bind in one frame');
    for (let i = 0; i < 60; i++) f.tick(0, false);
    for (const item of f.rest.filter(item => /Hips|UpLeg|^LeftLeg$|^RightLeg$|Foot/.test(item.node.name))) { near(item.node.position.distanceTo(item.position), 0); near(item.node.quaternion.angleTo(item.quaternion), 0); }
    for (let i = 0; i < 20; i++) f.tick();
    f.tick(0, true, true);
    for (const item of f.rest.filter(item => /Hips|UpLeg|^LeftLeg$|^RightLeg$|Foot/.test(item.node.name))) { near(item.node.position.distanceTo(item.position), 0); near(item.node.quaternion.angleTo(item.quaternion), 0); }
  } finally { f.close(); }
});

test('nested transformed rigs keep independent full-body motion', () => {
  const a = fixture(.5, true), b = fixture(.5, true);
  try {
    const headRest = a.head.quaternion.clone();
    for (let i = 0; i < 90; i++) a.tick();
    assert.ok(a.head.quaternion.angleTo(headRest) > .005, 'Head should participate gently even under a transformed rig');
    assert.ok(a.legs[0].upper.quaternion.angleTo(b.legs[0].upper.quaternion) > .02);
    for (const item of b.rest) near(item.node.quaternion.angleTo(item.quaternion), 0);
    const feet = a.feet(); feet.forEach((v: any) => assert.ok(Number.isFinite(v.x + v.y + v.z)));
  } finally { a.close(); b.close(); }
});

test('stopping plants the support foot while the airborne foot recovers, then steps to rest', () => {
  const f = fixture();
  try {
    for (let i = 0; i < 66; i++) f.tick(.5 / 60, true, false, { careful: true });
    const planted = f.feet()[0].clone(), floor = f.soles()[0];
    assert.ok(f.soles()[1] > floor + .01, 'Stop begins with the other foot in swing');
    for (let i = 0; i < 6; i++) {
      f.tick(0, false);
      assert.ok(f.feet()[0].distanceTo(planted) < .001, 'The support foot must stay fixed while its partner recovers');
    }
    let recoveryLift = false;
    for (let i = 0; i < 48; i++) { f.tick(0, false); recoveryLift ||= f.soles()[0] > floor + .008; }
    assert.ok(recoveryLift, 'The remaining foot must lift into a recovery step instead of sliding on the floor');
    for (const item of f.rest.filter(item => /Hips|UpLeg|^LeftLeg$|^RightLeg$|Foot/.test(item.node.name))) {
      near(item.node.position.distanceTo(item.position), 0); near(item.node.quaternion.angleTo(item.quaternion), 0);
    }
  } finally { f.close(); }
});

test('footstep events follow alternating sole touchdowns through walk and run without idle or airborne events', () => {
  const f = fixture();
  try {
    const floor = f.soles(), events: { foot: string; running: boolean; strength: number; frame: number; sole: number }[] = [];
    let frame = 0;
    const onFootstep = (event: { foot: string; running: boolean; strength: number }) => {
      const index = event.foot === 'left' ? 0 : 1;
      events.push({ ...event, frame, sole: f.soles()[index] - floor[index] });
    };
    for (; frame < 360; frame++) {
      const running = frame >= 120 && frame < 270;
      f.tick((running ? SEA_RUN_SPEED : SEA_WALK_SPEED) / 60, true, false, { running, onFootstep });
    }
    assert.ok(events.length >= 19 && events.length <= 24, 'Contact count should follow the calibrated walking and running cadence');
    for (const event of events) {
      assert.ok(event.foot === 'left' || event.foot === 'right');
      assert.ok(Math.abs(event.sole) < .002, 'Sound must coincide with the actual shoe reaching the ground');
      assert.ok(event.strength > 0 && event.strength <= 1);
    }
    for (let i = 1; i < events.length; i++) {
      assert.notEqual(events[i].foot, events[i - 1].foot, 'A gait transition must not fire the same touchdown twice');
      assert.ok(events[i].frame - events[i - 1].frame >= 10, 'Walk/run blending must not create duplicate contacts');
    }
    assert.ok(events.some(event => event.running)); assert.ok(events.some(event => !event.running));
    const count = events.length;
    for (let i = 0; i < 60; i++) f.tick(0, false, false, { onFootstep });
    for (let i = 0; i < 30; i++) f.tick(.02, true, false, { action: 'jump', actionProgress: .5, onFootstep });
    for (let i = 0; i < 30; i++) f.tick(.02, true, true, { onFootstep });
    assert.equal(events.length, count, 'Idle, jump and reduced motion must not produce footstep sounds');
  } finally { f.close(); }
});

test('a failing optional footstep callback cannot interrupt skeletal animation', () => {
  const f = fixture();
  try {
    let calls = 0;
    assert.doesNotThrow(() => {
      for (let i = 0; i < 180; i++) f.tick(.5 / 60, true, false, { onFootstep() { calls++; throw new Error('audio unavailable'); } });
    });
    assert.ok(calls > 2, 'The test must reach real contacts');
    assert.ok(f.feet().every((foot: any) => Number.isFinite(foot.x + foot.y + foot.z)));
  } finally { f.close(); }
});

test('coarse frame smoothing follows the real motion interval instead of falling behind travel', () => {
  const coarse = fixture(), fine = fixture();
  try {
    coarse.tick(.2, true, false, { dt: .2 });
    for (let i = 0; i < 12; i++) fine.tick(1 / 60);
    coarse.rest.forEach(({ node }: any, i: number) => {
      assert.ok(node.position.distanceTo(fine.rest[i].node.position) < .001, 'The body must cover the same pose interval at low frame rates');
      assert.ok(node.quaternion.angleTo(fine.rest[i].node.quaternion) < .001, 'The legs must not advance while body smoothing uses a shorter clock');
    });
  } finally { coarse.close(); fine.close(); }
});

test('sled pose lowers onto the board, pushes with one foot, leans and restores the standing rig', () => {
  const f = fixture(.55);
  try {
    const position = (bone: any) => f.root.worldToLocal(bone.getWorldPosition(new T.Vector3()));
    const standing = position(f.hips), shoes = f.feet().map((foot: any) => f.root.worldToLocal(foot));
    const pose = (phase: string, progress: number, seat: number, lean = 0) => f.tick(0, false, false, { sled: { phase, progress, seat, lean } });
    pose('board', 1, 1);
    const seated = position(f.hips), feetOnDeck = f.feet().map((foot: any) => f.root.worldToLocal(foot));
    assert.ok(standing.y - seated.y > .13, 'The pelvis should actually lower to the low wooden seat');
    pose('push', .5, 1);
    const feetDuringPush = f.feet().map((foot: any) => f.root.worldToLocal(foot));
    assert.ok(feetDuringPush[1].y < feetOnDeck[1].y - .055, 'The driving shoe needs to reach down to push on the sand');
    assert.ok(feetDuringPush[1].z < feetOnDeck[1].z - .10, 'The driving shoe moves backwards as it pushes the board forwards');
    assert.ok(Math.abs(feetDuringPush[0].y - feetOnDeck[0].y) < .025, 'The other shoe stays supported by the board');
    pose('slide', .5, 1, -.21);
    const leanedLeft = position(f.head).x;
    pose('slide', .5, 1, .21);
    assert.ok(leanedLeft - position(f.head).x > .10, 'Steering produces visible lean above the hips');
    pose('stand', 1, 0);
    assert.ok(position(f.hips).distanceTo(standing) < .001, 'Standing restores the starting hip height');
    f.feet().forEach((foot: any, index: number) => assert.ok(f.root.worldToLocal(foot).distanceTo(shoes[index]) < .001, 'Standing returns both shoes to the sand'));
  } finally { f.close(); }
});
