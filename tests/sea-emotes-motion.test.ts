import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Real browser assets are decoded without image resources.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored Three.js has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error The real avatar controller is exercised directly.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { JUMP_DURATION, jumpHeight } from '../public/sea/harbor-actions.js';

const IDS = ['wave', 'cheer', 'dance', 'laugh', 'heart', 'sad'];
const BONES = ['Hips', 'Spine', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'];

async function fixture(gender: string) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'NODE_TEXTURE', loadTexture: () => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male: template, female: template }), avatar = library.create({ gender });
  let elapsed = 0, mesh: any;
  avatar.root.traverse((node: any) => { if (node.isSkinnedMesh) mesh = node; });
  avatar.root.updateMatrixWorld(true); mesh.skeleton.update();
  const vertices = ['Left', 'Right'].map(side => {
    const ids = new Set(mesh.skeleton.bones.map((bone: any, i: number) => [side + 'Foot', side + 'ToeBase'].includes(bone.name) ? i : -1)); ids.delete(-1);
    const result: number[] = [];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++) if (ids.has(mesh.geometry.attributes.skinIndex.array[i * 4 + j])) weight += mesh.geometry.attributes.skinWeight.array[i * 4 + j];
      if (weight > .75) result.push(i);
    }
    assert.ok(result.length > 80, 'Inspect the real weighted shoes'); return result;
  });
  const node = (name: string) => avatar.root.getObjectByName(name);
  const position = (name: string) => { avatar.root.updateMatrixWorld(true); return node(name).getWorldPosition(new T.Vector3()); };
  const soles = () => {
    avatar.root.updateMatrixWorld(true); mesh.skeleton.update();
    return vertices.map(selected => Math.min(...selected.map(i => mesh.localToWorld(mesh.getVertexPosition(i, new T.Vector3())).y)));
  };
  const tick = (motion: Record<string, unknown> = {}, moving = false, reduced = false, dt = 1 / 60) => {
    elapsed += dt; avatar.animate(elapsed, moving, reduced, { dt, distance: moving ? dt : 0, ...motion }); avatar.root.updateMatrixWorld(true);
  };
  const regions = new Map<string, number[]>();
  const region = (name: string) => {
    if (!regions.has(name)) {
      const ids = new Set<number>(); node(name).traverse((bone: any) => { if (bone.isBone) ids.add(mesh.skeleton.bones.indexOf(bone)); });
      const selected: number[] = [];
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        let weight = 0;
        for (let j = 0; j < 4; j++) if (ids.has(mesh.geometry.attributes.skinIndex.array[i * 4 + j])) weight += mesh.geometry.attributes.skinWeight.array[i * 4 + j];
        if (weight > .60) selected.push(i);
      }
      regions.set(name, selected);
    }
    avatar.root.updateMatrixWorld(true); mesh.skeleton.update();
    return regions.get(name)!.map(i => mesh.localToWorld(mesh.getVertexPosition(i, new T.Vector3())));
  };
  const surface = (name: string) => {
    region(name);
    const selected = new Set(regions.get(name)), points = new Map<number, any>();
    for (const i of selected) points.set(i, mesh.localToWorld(mesh.getVertexPosition(i, new T.Vector3())));
    const result: any[] = [];
    for (let i = 0; i < mesh.geometry.index.count; i += 3) {
      const ids = [0, 1, 2].map(offset => mesh.geometry.index.getX(i + offset));
      if (ids.every(index => selected.has(index))) result.push(ids.map(index => points.get(index)));
    }
    return result;
  };
  return { avatar, library, node, position, soles, region, surface, tick, floor: soles(),
    pose(id: string, progress: number, reduced = false) { tick({ action: 'emote', emote: id, actionProgress: progress }, false, reduced); },
    seek(id: string, progress: number) { tick({ action: 'emote', emote: id, actionProgress: progress }, false, false, 0); },
    close() { library.dispose(); } };
}

function frontVisibility(f: any, name: string) {
  const part = f.region(name), head = f.surface('Head');
  assert.ok(head.length > 1000, 'Measure the actual weighted head/hair triangles');
  // A mitten in front of the side hair is visible even when its X coordinate
  // lies within the overall silhouette. Test the actual projected surface.
  return part.filter((p: any) => {
    let front = -Infinity;
    for (const [a, b, c] of head) {
      const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / d;
      const v = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) front = Math.max(front, u * a.z + v * b.z + (1 - u - v) * c.z);
    }
    return p.z >= front + .004;
  }).length / part.length;
}

for (const gender of ['male', 'female']) {
  test(gender + ' wave lifts one actual hand clear of the hair and waves it', async () => {
    const f = await fixture(gender);
    try {
      const samples: number[] = [], wrists: any[] = [];
      for (const p of [.30, .38, .46, .54, .62]) {
        f.seek('wave', p); const hand = f.position('RightHand');
        assert.ok(hand.y > f.position('Spine').y - .025, 'The waving wrist must rise to the chest line while its elbow stays clear of the hair');
        assert.ok(frontVisibility(f, 'RightHand') > .75, 'The waving hand must sit visibly outside the actual head silhouette');
        assert.ok(frontVisibility(f, 'RightForeArm') > .35, 'The forearm must remain readable beside the actual hair/head mesh');
        assert.ok(f.position('LeftHand').y < f.position('Spine').y + .04, 'Only the waving arm is raised');
        samples.push(hand.x); wrists.push(f.node('RightHand').quaternion.clone());
      }
      assert.ok(Math.max(...samples) - Math.min(...samples) > .035 || wrists.some(q => q.angleTo(wrists[0]) > .30), 'A raised arm must actually wave');
    } finally { f.close(); }
  });

  test(gender + ' cheer makes a broad two-arm V with grounded light stamps', async () => {
    const f = await fixture(gender);
    try {
      f.seek('cheer', .40);
      const hands = ['LeftHand', 'RightHand'].map(f.position);
      hands.forEach(hand => assert.ok(hand.y > f.position('Spine').y + .015, 'Both cheer wrists must rise above the chest without entering the low hairline'));
      assert.ok(hands[0].distanceTo(hands[1]) > .75, 'The cheer silhouette must be a broad outward V');
      for (const name of ['LeftHand', 'RightHand']) assert.ok(frontVisibility(f, name) > .75, 'Cheer hands must clear the actual head instead of covering its ears');
      let highestSole = 0;
      for (const p of [.25, .30, .35, .40, .45, .50, .55]) { f.seek('cheer', p); highestSole = Math.max(highestSole, ...f.soles().map((y, i) => y - f.floor[i])); }
      assert.ok(highestSole > .006 && highestSole < .035, 'Cheering uses small stamps rather than a full jump');
    } finally { f.close(); }
  });

  test(gender + ' dance moves hips and shoulders in a readable left-right rhythm', async () => {
    const f = await fixture(gender);
    try {
      const hips: number[] = [], hands: number[] = [], torsos: any[] = [];
      for (const p of [.20, .26, .32, .38, .44, .50, .56, .62]) {
        f.seek('dance', p); hips.push(f.position('Hips').x); hands.push(f.position('LeftHand').y - f.position('RightHand').y); torsos.push(f.node('Spine').quaternion.clone());
      }
      assert.ok(Math.max(...hips) - Math.min(...hips) > .025, 'Dance needs a visible weight shift');
      assert.ok(Math.max(...hands) - Math.min(...hands) > .10, 'Dance arms must alternate with the beat');
      assert.ok(torsos.some(q => q.angleTo(torsos[0]) > .05), 'The chest must join the dance');
    } finally { f.close(); }
  });

  test(gender + ' laugh folds toward the belly with one hand near the chin', async () => {
    const f = await fixture(gender);
    try {
      const idleHead = f.node('Head').quaternion.clone(); f.pose('laugh', .42);
      const left = f.position('LeftHand'), right = f.position('RightHand'), chest = f.position('Spine');
      assert.ok(left.y > right.y + .07 && left.y > chest.y - .09 && right.y < chest.y, 'Laugh should separate the chin hand from the belly hand without burying the mitten in the face');
      assert.ok(left.z > chest.z + .07 && right.z > chest.z + .07, 'Hands must come around the front of the body');
      assert.ok(f.node('Head').quaternion.angleTo(idleHead) > .08, 'The laugh should involve the head and upper body');
    } finally { f.close(); }
  });

  test(gender + ' heart rounds both arms in front and gathers the hands', async () => {
    const f = await fixture(gender);
    try {
      f.pose('heart', .45); const left = f.position('LeftHand'), right = f.position('RightHand'), chest = f.position('Spine');
      assert.ok(left.distanceTo(right) < .32 && left.distanceTo(right) > .25, 'Heart mittens must gather around the held heart with a gap between their real surfaces');
      assert.ok(left.z > chest.z + .10 && right.z > chest.z + .10, 'The heart gesture belongs in front of the chest');
      assert.ok(left.y > chest.y - .11 && right.y > chest.y - .11);
      assert.ok(f.position('LeftForeArm').x > left.x + .04 && f.position('RightForeArm').x < right.x - .04, 'Elbows must form rounded sides around the hands');
    } finally { f.close(); }
  });

  test(gender + ' sadness bows the head and lowers the shoulders and hands', async () => {
    const f = await fixture(gender);
    try {
      f.tick(); const idleHead = f.node('Head').quaternion.clone(), shoulders = ['LeftArm', 'RightArm'].map(f.position);
      for (let i = 0; i < 12; i++) f.pose('sad', .45);
      assert.ok(f.node('Head').quaternion.angleTo(idleHead) > .14, 'Sadness must visibly bow the head without pushing the large chin into the shirt');
      ['LeftArm', 'RightArm'].forEach((name, i) => assert.ok(f.position(name).y < shoulders[i].y - .008, 'Shoulders should visibly droop'));
      assert.ok(f.position('LeftHand').y < f.position('Hips').y + .04 && f.position('RightHand').y < f.position('Hips').y + .04, 'Sad arms should hang close to the body');
    } finally { f.close(); }
  });

  test(gender + ' all emotes keep a supported shoe and narrow finite knees without footsteps', async () => {
    const f = await fixture(gender);
    try {
      let steps = 0;
      for (const id of IDS) for (let frame = 0; frame <= 24; frame++) {
        f.tick({ action: 'emote', emote: id, actionProgress: frame / 24, onFootstep() { steps++; } }, false, false, 1 / 12);
        const gaps = f.soles().map((y, i) => y - f.floor[i]);
        assert.ok(Math.min(...gaps) >= -.008, 'Actual weighted shoes must not penetrate the beach');
        assert.ok(gaps.some(gap => Math.abs(gap) < .008), 'At least one actual shoe must retain support');
        assert.ok(f.position('LeftLeg').x - f.position('RightLeg').x < f.position('LeftFoot').x - f.position('RightFoot').x + .025, 'Emotes must not create a frog-knee spread');
        for (const name of BONES) assert.ok([...f.position(name).toArray(), ...f.node(name).quaternion.toArray()].every(Number.isFinite));
      }
      assert.equal(steps, 0); assert.deepEqual(f.avatar.root.position.toArray(), [0, 0, 0]);
    } finally { f.close(); }
  });

  test(gender + ' emotes return exactly at their endpoints and release into walking without a snap', async () => {
    const f = await fixture(gender), baseline = await fixture(gender);
    try {
      for (const id of IDS) {
        f.seek(id, .45); f.seek(id, 1); baseline.seek('unknown', 1);
        for (const name of BONES) assert.ok(f.node(name).quaternion.angleTo(baseline.node(name).quaternion) < .005, 'Every endpoint must release its expression');
      }
      f.seek('wave', .45); const before = f.position('RightHand');
      f.tick({}, true); baseline.tick({}, true);
      assert.ok(f.position('RightHand').distanceTo(before) < .065, 'Movement interruption must begin with a short release blend');
      for (let i = 0; i < 14; i++) { f.tick({}, true); baseline.tick({}, true); }
      for (const name of BONES) assert.ok(f.node(name).quaternion.angleTo(baseline.node(name).quaternion) < .008, 'The walk must regain its own pose after the release');
    } finally { f.close(); baseline.close(); }
  });

  test(gender + ' reduced emotes hold a quieter pose without repeated shaking', async () => {
    const f = await fixture(gender);
    try {
      for (const id of IDS) {
        for (let i = 0; i < 12; i++) f.pose(id, .30, true);
        const first = BONES.map(name => f.node(name).quaternion.clone());
        f.pose(id, .60, true);
        BONES.forEach((name, i) => assert.ok(f.node(name).quaternion.angleTo(first[i]) < .001, 'Reduced motion should hold the expression rather than cycling it'));
      }
    } finally { f.close(); }
  });

  test(gender + ' every emote releases into the real jump pose without extra airborne footsteps', async () => {
    for (const id of IDS) {
      const f = await fixture(gender), baseline = await fixture(gender);
      try {
        f.pose(id, .45); const hands = ['LeftHand', 'RightHand'].map(f.position); let steps = 0;
        for (let frame = 1; frame <= 16; frame++) {
          const motion = { action: 'jump', actionProgress: frame / 60 / JUMP_DURATION, onFootstep() { steps++; } };
          f.tick(motion); baseline.tick(motion);
          if (frame === 1) ['LeftHand', 'RightHand'].forEach((name, i) => assert.ok(f.position(name).distanceTo(hands[i]) < .065, 'Jump interruption needs a brief arm release rather than a hard reset'));
        }
        for (const name of BONES) assert.ok(f.node(name).quaternion.angleTo(baseline.node(name).quaternion) < .008, 'A completed release must restore the actual jump pose');
        assert.equal(steps, 0);
      } finally { f.close(); baseline.close(); }
    }
  });

  test(gender + ' weighted leg geometry stays continuous at tiny emote onset and endpoint weights', async () => {
    const f = await fixture(gender);
    try {
      for (const id of IDS) {
        for (const samples of [[0, .0001, .0005, .001], [.999, .9995, .9999, 1]]) {
          let previous: any[] | null = null;
          for (const p of samples) {
            f.pose(id, p); const current = [...f.region('LeftUpLeg'), ...f.region('RightUpLeg')];
            if (previous) {
              const maximum = Math.max(...current.map((point, i) => point.distanceTo(previous![i])));
              assert.ok(maximum < .0015, 'A tiny expression weight must not abruptly replace the bind knee plane: ' + JSON.stringify({ id, p, maximum }));
            }
            previous = current;
          }
        }
      }
    } finally { f.close(); }
  });

  test(gender + ' restarting the same gesture preserves the displayed weighted hand pose', async () => {
    const f = await fixture(gender);
    try {
      f.pose('wave', .45); const before = f.region('RightHand'); f.pose('wave', 0);
      const maximum = Math.max(...f.region('RightHand').map((point, i) => point.distanceTo(before[i])));
      assert.ok(maximum < .080, 'Replaying a gesture must crossfade instead of snapping its hand to idle: ' + maximum);
    } finally { f.close(); }
  });

  test(gender + ' rapid third-gesture changes retain the current composed pose', async () => {
    const f = await fixture(gender);
    try {
      f.pose('cheer', .45);
      for (const id of ['wave', 'dance', 'sad', 'laugh', 'heart', 'cheer']) {
        for (const p of [0, .02]) {
          const before = [...f.region('LeftHand'), ...f.region('RightHand')]; f.pose(id, p);
          const current = [...f.region('LeftHand'), ...f.region('RightHand')];
          const maximum = Math.max(...current.map((point, i) => point.distanceTo(before[i])));
          assert.ok(maximum < .080, 'A fast new gesture must inherit the pose on screen, including the unfinished transition: ' + JSON.stringify({ id, p, maximum }));
        }
      }
    } finally { f.close(); }
  });

  test(gender + ' a late mid-gesture packet blends once and converges to its own pose', async () => {
    const f = await fixture(gender), baseline = await fixture(gender);
    try {
      f.pose('sad', .45); const before = f.region('RightHand'); f.pose('laugh', .45);
      const maximum = Math.max(...f.region('RightHand').map((point, i) => point.distanceTo(before[i])));
      assert.ok(maximum < .080, 'A received midpoint must not instantly replace the arms while adding the old body overlay: ' + maximum);
      for (let i = 0; i < 14; i++) f.pose('laugh', .45);
      baseline.pose('laugh', .45);
      for (const name of BONES) assert.ok(f.node(name).quaternion.angleTo(baseline.node(name).quaternion) < .008, 'Only the new pose should remain once the transition completes');
    } finally { f.close(); baseline.close(); }
  });

  test(gender + ' progress correction and an omitted progress value preserve a running dance', async () => {
    const f = await fixture(gender);
    try {
      f.pose('dance', .35);
      for (const progress of [.32, .34, .33, undefined]) {
        const before = [...f.region('LeftHand'), ...f.region('RightHand')];
        f.tick({ action: 'emote', emote: 'dance', ...(progress === undefined ? {} : { actionProgress: progress }) });
        const current = [...f.region('LeftHand'), ...f.region('RightHand')];
        const maximum = Math.max(...current.map((point, i) => point.distanceTo(before[i])));
        assert.ok(maximum < .080, 'A small clock correction or missing clock must not reset the dance: ' + JSON.stringify({ progress, maximum }));
      }
    } finally { f.close(); }
  });


  test(gender + ' paused review seeks show exactly one held heart and clear it at the endpoint', async () => {
    const f = await fixture(gender);
    try {
      f.seek('heart', .45);
      const prop = f.avatar.root.getObjectByName('OseyEmoteHeart');
      assert.ok(prop?.visible && prop.material.opacity > .99, 'An exact held-heart seek must display its prop with the real gathered hands');
      f.seek('heart', 1);
      assert.equal(prop.visible, false, 'An exact endpoint seek must remove the prop with the released arms');
      f.seek('heart', .45); f.seek('wave', .45);
      assert.equal(prop.visible, false, 'A different paused gesture cannot retain a stale heart overlay');
    } finally { f.close(); }
  });

  test(gender + ' a cancelled heart fades at its last anchor and disappears with the arm release', async () => {
    const f = await fixture(gender);
    try {
      for (let i = 0; i < 20; i++) f.pose('heart', .45);
      const heart = f.avatar.root.getObjectByName('OseyEmoteHeart');
      assert.ok(heart?.visible); const anchor = heart.position.clone();
      f.pose('wave', .45);
      assert.ok(heart.position.distanceTo(anchor) < .001, 'A fading heart must not chase the next gesture hands');
      for (let i = 0; i < 9; i++) f.tick();
      assert.equal(heart.visible, false, 'A cancelled heart needs a finite release rather than a visible exponential tail');
      assert.ok(heart.material.opacity < .001);
      let hearts = 0; f.avatar.root.traverse((node: any) => { if (node.name === 'OseyEmoteHeart') hearts++; });
      assert.equal(hearts, 1, 'Rapid expression changes must reuse one prop');
    } finally { f.close(); }
  });

  test(gender + ' an explicit fresh action ID blends even when the new clock is ahead', async () => {
    const f = await fixture(gender);
    try {
      f.tick({ action: 'emote', emote: 'dance', actionProgress: .35, actionId: 'first' });
      const before = [...f.region('LeftHand'), ...f.region('RightHand')];
      f.tick({ action: 'emote', emote: 'dance', actionProgress: .45, actionId: 'second' });
      const current = [...f.region('LeftHand'), ...f.region('RightHand')];
      assert.ok(Math.max(...current.map((point, i) => point.distanceTo(before[i]))) < .080, 'A new instance token must not be mistaken for continuation of the same clip');
    } finally { f.close(); }
  });

  test(gender + ' blended cheer stamps keep one real shoe on the ground', async () => {
    const f = await fixture(gender);
    try {
      f.tick({ action: 'emote', emote: 'cheer', actionProgress: .13, actionId: 'first' });
      for (let i = 0; i < 10; i++) {
        f.tick({ action: 'emote', emote: 'cheer', actionProgress: .21, actionId: 'second' });
        assert.ok(f.soles().some((y, side) => Math.abs(y - f.floor[side]) < .004), 'Mixing opposite stamps must transfer support rather than lift both feet');
      }
    } finally { f.close(); }
  });

  test(gender + ' the heart prop waits for the actual hands to gather after another pose', async () => {
    const f = await fixture(gender);
    try {
      f.pose('wave', .45); f.pose('heart', .45);
      const prop = f.avatar.root.getObjectByName('OseyEmoteHeart');
      assert.ok(f.position('LeftHand').distanceTo(f.position('RightHand')) > .40, 'Start during a real unfinished arm transition');
      assert.ok(!prop?.visible, 'A heart must not float between arms that are still performing another gesture');
      for (let i = 0; i < 20; i++) f.pose('heart', .45);
      assert.ok(f.avatar.root.getObjectByName('OseyEmoteHeart')?.visible, 'The heart must appear once the mittens actually gather');
    } finally { f.close(); }
  });

  test(gender + ' a forward clock gap softens toward the corrected dance pose', async () => {
    const f = await fixture(gender);
    try {
      f.pose('dance', .35); const before = [...f.region('LeftHand'), ...f.region('RightHand')]; f.pose('dance', .45);
      const current = [...f.region('LeftHand'), ...f.region('RightHand')];
      assert.ok(Math.max(...current.map((point, i) => point.distanceTo(before[i]))) < .080, 'A late forward clock correction must not skip visibly across the dance');
    } finally { f.close(); }
  });

  test(gender + ' omitted heart progress keeps a gathered gesture and its prop alive', async () => {
    const f = await fixture(gender);
    try {
      for (let i = 0; i < 20; i++) f.pose('heart', .45);
      const prop = f.avatar.root.getObjectByName('OseyEmoteHeart');
      for (let i = 0; i < 10; i++) f.tick({ action: 'emote', emote: 'heart' });
      assert.ok(prop?.visible && prop.material.opacity > .90, 'A missing legacy progress field must not cancel the held heart');
    } finally { f.close(); }
  });

  test(gender + ' two real shared-library avatars keep independent dance, prop and jump state', async () => {
    const f = await fixture(gender), baseline = await fixture(gender), other = f.library.create({ gender });
    try {
      other.root.position.x = 3;
      for (let frame = 0; frame < 120; frame++) {
        const motion = { action: 'emote', emote: 'dance', actionProgress: .20 + frame / 300, actionId: 'dancer' };
        f.tick(motion); baseline.tick(motion);
        if (frame < 30) other.animate(frame / 60, false, false, { dt: 1 / 60, action: 'emote', emote: frame < 10 ? 'heart' : frame < 20 ? 'wave' : 'heart', actionProgress: .45, actionId: String(Math.floor(frame / 10)) });
        else {
          const progress = Math.min(1, (frame - 30) / 60 / JUMP_DURATION);
          other.root.position.z += 1 / 60; other.root.position.y = jumpHeight(progress);
          other.animate(frame / 60, true, false, { dt: 1 / 60, distance: 1 / 60, action: progress < 1 ? 'jump' : 'idle', actionProgress: progress, actionId: 'jumper' });
        }
        for (const name of BONES) assert.ok(f.node(name).quaternion.angleTo(baseline.node(name).quaternion) < .001, 'Another avatar must not replace or compound the dancer pose');
        assert.equal(f.avatar.root.getObjectByName('OseyEmoteHeart'), undefined, 'Props must belong only to the avatar performing that expression');
        assert.ok(f.soles().some((y, side) => Math.abs(y - f.floor[side]) < .008));
      }
    } finally { other.dispose(); f.close(); baseline.close(); }
  });
}
