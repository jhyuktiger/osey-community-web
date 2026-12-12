import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Decode the production meshes with their actual skin weights.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored browser Three.js has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Exercise the production normalization and controller.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { emoteById } from '../public/sea/harbor-actions.js';
// @ts-expect-error Exercise the same stride speed as the deployed controller.
import { SEA_WALK_SPEED, SEA_RUN_SPEED } from '../public/sea/world.js';

const EMOTES = ['wave', 'cheer', 'dance', 'laugh', 'heart', 'sad'];

async function fixture(gender: string) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'NODE_TEXTURE', loadTexture: () => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male: template, female: template }), avatar = library.create({ gender });
  let mesh: any;
  avatar.root.traverse((node: any) => { if (node.isSkinnedMesh) mesh = node; });
  const joints = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
  const selected: Record<string, number[]> = {};
  for (const [key, expression] of Object.entries({
    head: /^(Head|head_end|headfront|neck)$/,
    body: /^(Hips|Spine.*|(?:Left|Right)(?:Shoulder|UpLeg|Leg|Foot|ToeBase))$/,
    left: /^LeftHand$/, right: /^RightHand$/,
    leftArm: /^Left(ForeArm|Hand)$/, rightArm: /^Right(ForeArm|Hand)$/,
  })) {
    selected[key] = [];
    for (let i = 0; i < joints.count; i++) {
      let influence = 0;
      for (let j = 0; j < 4; j++) if (expression.test(mesh.skeleton.bones[joints.array[i * 4 + j]].name)) influence += weights.array[i * 4 + j];
      if (influence > .60) selected[key].push(i);
    }
  }
  const triangles: Record<string, number[][]> = {};
  for (const region of ['head', 'body', 'left', 'right']) {
    const indices = new Set(selected[region]); triangles[region] = [];
    for (let i = 0; i < mesh.geometry.index.count; i += 3) {
      const triangle = [0, 1, 2].map(offset => mesh.geometry.index.getX(i + offset));
      if (triangle.every(index => indices.has(index))) triangles[region].push(triangle);
    }
  }
  assert.ok(selected.head.length > 4000 && selected.left.length > 40 && selected.right.length > 40);
  const points = Array.from({ length: joints.count }, () => new T.Vector3());
  const surfaceCache: Record<string, Map<string, any[]>> = {};
  function update() {
    for (const key of Object.keys(surfaceCache)) delete surfaceCache[key];
    avatar.root.updateWorldMatrix(true, true); mesh.skeleton.update();
    for (let i = 0; i < points.length; i++) {
      mesh.getVertexPosition(i, points[i]); mesh.localToWorld(points[i]); avatar.root.worldToLocal(points[i]);
    }
  }
  function penetration(surface: string, probes: string) {
    // Intersect a +Z line through each actual weighted arm vertex with the
    // deformed head/palm triangles. Bone centers and whole-head AABBs miss both
    // hair collisions and mittens crossing during the entry/release envelope.
    const bins = surfaceCache[surface] || new Map<string, any[]>(), size = .04;
    if (!surfaceCache[surface]) {
      for (const triangle of triangles[surface]) {
        const p = triangle.map(i => points[i]), xs = p.map(v => v.x), ys = p.map(v => v.y);
        for (let x = Math.floor(Math.min(...xs) / size); x <= Math.floor(Math.max(...xs) / size); x++) {
          for (let y = Math.floor(Math.min(...ys) / size); y <= Math.floor(Math.max(...ys) / size); y++) {
            const key = x + ',' + y;
            if (!bins.has(key)) bins.set(key, []);
            bins.get(key)!.push(p);
          }
        }
      }
      surfaceCache[surface] = bins;
    }
    let maximum = 0, count = 0;
    for (const i of selected[probes]) {
      const p = points[i];
      const hits: number[] = [];
      for (const [a, b, c] of bins.get(Math.floor(p.x / size) + ',' + Math.floor(p.y / size)) || []) {
        const determinant = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
        if (Math.abs(determinant) < 1e-12) continue;
        const u = ((b.y - c.y) * (p.x - c.x) + (c.x - b.x) * (p.y - c.y)) / determinant;
        const v = ((c.y - a.y) * (p.x - c.x) + (a.x - c.x) * (p.y - c.y)) / determinant;
        if (u < 0 || v < 0 || u + v > 1) continue;
        hits.push(u * a.z + v * b.z + (1 - u - v) * c.z);
      }
      hits.sort((a, b) => a - b);
      const unique = hits.filter((value, index) => index === 0 || value - hits[index - 1] > .0001);
      // The closed skin surfaces may contain separate hair/face shells. Pair
      // actual crossings instead of filling the empty space between shells.
      for (let j = 0; j + 1 < unique.length; j += 2) {
        const depth = Math.min(p.z - unique[j], unique[j + 1] - p.z);
        if (depth > .001) { maximum = Math.max(maximum, depth); count++; }
      }
    }
    return { maximum, count };
  }
  const seek = (id: string, progress: number) => {
    avatar.animate(progress * (emoteById(id)?.duration || 0), false, false, { dt: 0, action: 'emote', emote: id, actionProgress: progress });
    update();
  };
  const inspect = () => Object.fromEntries([
    ['head', 'leftArm'], ['head', 'rightArm'], ['body', 'left'], ['body', 'right'], ['left', 'right'], ['right', 'left'],
  ].map(([surface, probes]) => [probes + '/' + surface, penetration(surface, probes)]));
  return { avatar, selected, points, update, seek, inspect, close() { library.dispose(); } };
}

for (const gender of ['male', 'female']) {
  test(gender + ' all six gestures keep real weighted forearms and palms outside the head, body and each other for their full clock', async context => {
    const f = await fixture(gender), worst: Record<string, any> = {};
    let radius = 0;
    try {
      for (const id of EMOTES) for (let frame = 0; frame <= 60; frame++) {
        const progress = frame / 60; f.seek(id, progress);
        for (const i of [...f.selected.head, ...f.selected.left, ...f.selected.right]) radius = Math.max(radius, Math.hypot(f.points[i].x, f.points[i].z));
        for (const [region, result] of Object.entries(f.inspect())) {
          if (!worst[id] || result.maximum > worst[id].maximum) worst[id] = { id, progress, region, ...result };
        }
      }
      context.diagnostic(JSON.stringify({ worst, radius }));
      assert.ok(radius < .635, 'The complete gesture envelope must fit the existing 1.28m shared clearance: ' + radius);
      assert.ok(Object.values(worst).every(result => result.maximum < .004),
        'Weighted skin entered a separate body surface: ' + JSON.stringify(worst));
    } finally { f.close(); }
  });

  test(gender + ' changing every gesture pair keeps the displayed weighted arms clear during the complete blend', async context => {
    const f = await fixture(gender);
    let worst = { maximum: 0, from: '', to: '', frame: 0, region: '' };
    try {
      for (const from of EMOTES) for (const to of EMOTES) {
        f.seek(from, .45);
        for (let frame = 1; frame <= 10; frame++) {
          f.avatar.animate(frame / 60, false, false, { dt: 1 / 60, action: 'emote', emote: to, actionProgress: .45, actionId: to });
          f.update();
          for (const [region, result] of Object.entries(f.inspect())) {
            if (result.maximum > worst.maximum) worst = { maximum: result.maximum, from, to, frame, region };
          }
        }
      }
      context.diagnostic(JSON.stringify(worst));
      assert.ok(worst.maximum < .004, 'A real skin intersection occurred during a gesture crossfade: ' + JSON.stringify(worst));
    } finally { f.close(); }
  });
}

for (const gender of ['male', 'female']) {
  test(gender + ' walking, running, stopping, jumping and sitting keep weighted hands clear of the body', async () => {
    const f = await fixture(gender);
    try {
      let time = 0;
      for (const state of ['idle', 'walk', 'run', 'stop', 'jump', 'sit']) {
        const speed = state === 'walk' ? SEA_WALK_SPEED : state === 'run' ? SEA_RUN_SPEED : 0;
        for (let frame = 0; frame < 60; frame++) {
          time += 1 / 60;
          f.avatar.animate(time, speed > 0, false, {
            dt: 1 / 60, distance: speed / 60, running: state === 'run',
            action: state === 'jump' || state === 'sit' ? state : 'idle', actionProgress: frame / 59,
          });
          f.update();
          for (const [region, result] of Object.entries(f.inspect())) {
            assert.ok(result.maximum < .004, JSON.stringify({ state, frame, region, ...result }));
          }
        }
      }
    } finally { f.close(); }
  });
}
