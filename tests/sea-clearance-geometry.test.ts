import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Decode the actual browser GLBs without an image renderer.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored Three.js browser distribution has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Exercise the production normalized avatar and emote controller.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { emoteById } from '../public/sea/harbor-actions.js';
import { PLAYER_CLEARANCE } from '../public/sea/harbor-layout.js';

test('shared guest clearance covers actual head and hand radius for both genders and matching-gender pairs', async () => {
  // Representative maxima from the complete 30Hz measurement. Late gesture
  // fades matter: a mitten can extend farther while returning to idle.
  const poses = [
    { id: 'cheer', progress: 23 / 24 },
    { id: 'cheer', progress: 1 / 16 },
    { id: 'wave', progress: 20 / 21 },
    { id: 'dance', progress: .02 },
    { id: 'laugh', progress: 41 / 90 },
    { id: 'sad', progress: 1 / 16 },
  ];
  const radii: { gender: string; radius: number; pose: string; progress: number }[] = [];
  for (const gender of ['male', 'female']) {
    const loader = new GLTFLoader();
    loader.register(() => ({ name: 'NODE_TEXTURE', loadTexture: () => Promise.resolve(new T.Texture()) }));
    const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
    const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    const library = createLibraryFromTemplates({ male: template, female: template });
    try {
      const avatar = library.create({ gender }), probes: { mesh: any; indices: number[] }[] = [];
      avatar.root.traverse((mesh: any) => {
        if (!mesh.isSkinnedMesh) return;
        const joints = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
        const region = new Set<number>();
        mesh.skeleton.bones.forEach((bone: any, index: number) => { if (/Head|Neck|(?:Left|Right)Hand/.test(bone.name)) region.add(index); });
        const indices: number[] = [];
        for (let i = 0; i < joints.count; i++) {
          let influence = 0;
          for (let j = 0; j < 4; j++) if (region.has(joints.array[i * 4 + j])) influence += weights.array[i * 4 + j];
          if (influence > .25) indices.push(i);
        }
        probes.push({ mesh, indices });
      });
      assert.ok(probes.reduce((count, item) => count + item.indices.length, 0) > 1000, 'Measure real weighted skin, including hair and mittens');
      let maximum = { gender, radius: 0, pose: '', progress: 0 };
      const point = new T.Vector3(), origin = new T.Vector3();
      for (const pose of poses) for (const yaw of [0, Math.PI / 4, Math.PI]) {
        avatar.root.position.set(4, 0, 7); avatar.root.rotation.y = yaw;
        // dt=0 is the production controller's explicit, exact paused-pose seek.
        avatar.animate(pose.progress * emoteById(pose.id)!.duration, false, false, {
          dt: 0, distance: 0, action: 'emote', emote: pose.id, actionProgress: pose.progress,
        });
        avatar.root.updateWorldMatrix(true, true); avatar.root.getWorldPosition(origin);
        for (const { mesh, indices } of probes) {
          mesh.skeleton.update();
          for (const index of indices) {
            mesh.getVertexPosition(index, point); mesh.localToWorld(point); point.sub(origin);
            const radius = Math.hypot(point.x, point.z);
            assert.ok(Number.isFinite(radius));
            if (radius > maximum.radius) maximum = { gender, radius, pose: pose.id, progress: pose.progress };
          }
        }
      }
      radii.push(maximum);
    } finally { library.dispose(); }
  }
  for (const first of radii) for (const second of radii) {
    const required = first.radius + second.radius + .01;
    assert.ok(PLAYER_CLEARANCE + 1e-6 >= required,
      `${first.gender}/${second.gender}: shared ${PLAYER_CLEARANCE} < required ${required.toFixed(6)}; root-centered radii ${first.radius.toFixed(6)} (${first.pose} p=${first.progress.toFixed(6)}) + ${second.radius.toFixed(6)} (${second.pose} p=${second.progress.toFixed(6)}) + 0.01`);
  }
});
