import { Bone, Box3, Group, Mesh, MeshStandardMaterial, SphereGeometry } from './vendor/three.module.js';
import { createChibiGait } from './chibi-gait.js';
import { clone as cloneSkeleton } from './vendor/SkeletonUtils.js';
import { createEmoteProps } from './emote-props.js';

const defaultUrls = { male: '/sea/characters/osey-male-v2.glb', female: '/sea/characters/osey-female-v2.glb' };

function resourcesOf(templates) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), skeletons = new Set();
  for (const template of templates) template?.scene?.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.skeleton) skeletons.add(node.skeleton);
    for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      for (const uniform of Object.values(material.uniforms || {})) if (uniform?.value?.isTexture) textures.add(uniform.value);
    }
  });
  return { dispose() {
    for (const skeleton of skeletons) skeleton.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    const images = new Set();
    for (const texture of textures) { texture.dispose(); if (texture.image?.close) images.add(texture.image); }
    for (const image of images) image.close();
  } };
}

/** Takes ownership of two loaded GLTF templates; people retain independent rigs. */
export function createLibraryFromTemplates(templates) {
  for (const gender of ['male', 'female']) if (!templates?.[gender]?.scene?.isObject3D) throw new Error('Missing OSEY ' + gender + ' avatar template.');
  const shared = resourcesOf(Object.values(templates));
  const people = new Set();
  let disposed = false;
  function create(identity = {}) {
    if (disposed) throw new Error('OSEY avatar library is disposed.');
    const gender = identity.gender === 'female' ? 'female' : 'male';
    const template = templates[gender];
    const visual = cloneSkeleton(template.scene);
    const instanceMaterials = new Map(), skeletons = new Set();
    visual.traverse(node => {
      if (node.skeleton) skeletons.add(node.skeleton);
      if (!node.material) return;
      const own = original => {
        if (!instanceMaterials.has(original)) instanceMaterials.set(original, original.clone());
        return instanceMaterials.get(original);
      };
      node.material = Array.isArray(node.material) ? node.material.map(own) : own(node.material);
    });
    const root = new Group(), normalized = new Group(), oriented = new Group();
    root.name = 'OseyAvatar'; root.userData.oseyAvatarGender = gender;
    // Calibrate the visual outside the rig so animation tracks and inverse bind
    // matrices retain their original coordinate system.
    oriented.rotation.y = Number.isFinite(template.forwardYaw) ? template.forwardYaw : 0;
    root.add(normalized); normalized.add(oriented); oriented.add(visual);
    root.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(root, true), height = bounds.max.y - bounds.min.y;
    if (!Number.isFinite(height) || height < .0001) {
      for (const material of instanceMaterials.values()) material.dispose();
      for (const skeleton of skeletons) skeleton.dispose();
      throw new Error('OSEY ' + gender + ' avatar has no measurable geometry.');
    }
    normalized.scale.setScalar(1.75 / height); root.updateMatrixWorld(true);
    bounds.setFromObject(root, true);
    normalized.position.set(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2);
    root.updateMatrixWorld(true);

    const gait = createChibiGait(root, visual);
    const props = createEmoteProps(root);
    let closed = false;
    const controller = {
      root,
      animate(elapsedSeconds, moving, reduced, motion) {
        if (!closed) { gait.animate(elapsedSeconds, moving, reduced, motion); props.animate(elapsedSeconds,reduced,motion); }
      },
      dispose() {
        if (closed) return; closed = true; people.delete(controller);
        gait.dispose(); props.dispose(); root.removeFromParent();
        for (const skeleton of skeletons) skeleton.dispose();
        for (const material of instanceMaterials.values()) material.dispose();
        root.clear(); instanceMaterials.clear(); skeletons.clear();
      },
    };
    people.add(controller); return controller;
  }
  return {
    create,
    dispose() { if (disposed) return; disposed = true; for (const person of [...people]) person.dispose(); shared.dispose(); },
  };
}

export async function loadOseyAvatarLibrary({ loader, urls = defaultUrls } = {}) {
  if (!loader) { const { GLTFLoader } = await import('./vendor/GLTFLoader.js'); loader = new GLTFLoader(); }
  const genders = ['male', 'female'];
  const results = await Promise.allSettled(genders.map(gender => loader.loadAsync(urls[gender])));
  const failed = results.findIndex(result => result.status === 'rejected');
  if (failed !== -1) {
    resourcesOf(results.filter(result => result.status === 'fulfilled').map(result => result.value)).dispose();
    throw new Error('Could not load OSEY ' + genders[failed] + ' avatar.', { cause: results[failed].reason });
  }
  // V2 inputs are baked to +Z before rigging; no client-side yaw correction.
  const templates = { male: results[0].value, female: results[1].value };
  try { return createLibraryFromTemplates(templates); }
  catch (error) { resourcesOf(Object.values(templates)).dispose(); throw error; }
}

/** A lightweight articulated figure provides the same movement while a model downloads. */
function fallbackTemplate() {
  const scene = new Group(); scene.name = 'OseyFallbackAvatar';
  const shape = new SphereGeometry(1, 12, 8);
  const surface = color => new MeshStandardMaterial({ color, roughness: .85 });
  const linen = surface('#f2e6d4'), sea = surface('#6899a1'), ink = surface('#35434f');
  const skin = surface('#dcaa8f'), hair = surface('#55453e');
  // Centimeters keep the procedural rig in the same units as the imported rigs.
  function joint(parent, name, x, y, z) {
    const bone = new Bone(); bone.name = name; bone.position.set(x, y, z); parent.add(bone); return bone;
  }
  function form(parent, material, x, y, z, width, height, depth) {
    const mesh = new Mesh(shape, material); mesh.position.set(x, y, z); mesh.scale.set(width, height, depth); parent.add(mesh);
  }
  const hips = joint(scene, 'Hips', 0, 61, 0);
  form(hips, ink, 0, 1, 0, 23, 13, 15);
  const spine = joint(hips, 'Spine', 0, 13, 0);
  form(spine, sea, 0, 16, 0, 25, 23, 17);
  form(spine, linen, 0, 28, 11, 16, 9, 8);
  const neck = joint(spine, 'Neck', 0, 43, 0);
  const head = joint(neck, 'Head', 0, 6, 0);
  form(head, skin, 0, 22, 0, 26, 25, 23);
  form(head, hair, 0, 33, -5, 27, 18, 23);
  for (const [side, direction] of [['Left', 1], ['Right', -1]]) {
    form(head, ink, direction * 9, 22, 21, 2.4, 3.2, 2);
    const thigh = joint(hips, side + 'UpLeg', direction * 12, 0, 0);
    const shin = joint(thigh, side + 'Leg', 0, -26, 2);
    const foot = joint(shin, side + 'Foot', 0, -25, -2);
    form(thigh, ink, 0, -12, 0, 9, 15, 9);
    form(shin, ink, 0, -10, -1, 7, 13, 7);
    form(foot, linen, 0, 0, 5, 9, 10, 14);
    const arm = joint(spine, side + 'Arm', direction * 23, 32, 0);
    const forearm = joint(arm, side + 'ForeArm', direction * 5, -19, 2);
    const hand = joint(forearm, side + 'Hand', direction * 2, -16, 1);
    form(arm, sea, direction * 2, -8, 0, 8, 13, 8);
    form(forearm, linen, direction, -7, 0, 7, 11, 7);
    form(hand, skin, 0, -2, 0, 6, 7, 6);
  }
  return { scene };
}

/** Starts the requested model once, without making entry depend on its download. */
export function createLazyOseyAvatarLibrary({ loader, urls = defaultUrls, preferredGender } = {}) {
  const people = new Set(), requested = new Set(), loaded = new Map();
  const templateLibraries = new WeakMap(), unusableLibraries = new WeakSet();
  let disposed = false, loaderPromise, fallback;

  function request(url) {
    if (!url || requested.has(url)) return;
    requested.add(url);
    loaderPromise ??= loader ? Promise.resolve(loader) : import('./vendor/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader());
    void loaderPromise.then(instance => disposed ? null : instance.loadAsync(url)).then(template => {
      if (!template?.scene?.isObject3D) return;
      if (disposed) {
        if (!templateLibraries.has(template.scene)) {
          resourcesOf([template]).dispose();
          templateLibraries.set(template.scene, null);
        }
        return;
      }
      const library = templateLibraries.get(template.scene) ?? createLibraryFromTemplates({ male: template, female: template });
      templateLibraries.set(template.scene, library);
      loaded.set(url, library);
    }).catch(() => { /* This model can keep its fallback for this visit. */ });
  }

  function instantiate(url, gender) {
    const library = loaded.get(url);
    if (!library || unusableLibraries.has(library)) return null;
    try { return library.create({ gender }); }
    catch { unusableLibraries.add(library); return null; }
  }

  function create(identity = {}) {
    if (disposed) throw new Error('OSEY avatar library is disposed.');
    const gender = identity.gender === 'female' ? 'female' : 'male', url = urls[gender];
    let visual = instantiate(url, gender), usingFallback = !visual, closed = false;
    if (usingFallback) {
      request(url);
      if (!fallback) {
        const template = fallbackTemplate();
        fallback = createLibraryFromTemplates({ male: template, female: template });
      }
      visual = fallback.create({ gender });
    }
    const root = new Group(); root.name = 'OseyAvatar'; root.userData.oseyAvatarGender = gender;
    root.add(visual.root);

    const controller = {
      root,
      animate(time, moving, reduced, motion = {}) {
        if (closed) return;
        const acting = motion.sled || (motion.action && motion.action !== 'idle') || Number.isFinite(motion.pickupProgress)
          || Number.isFinite(motion.petProgress) || Number.isFinite(motion.skippingProgress);
        if (usingFallback && !acting) {
          const model = instantiate(url, gender);
          if (model) {
            const previousPalm = visual.root.getObjectByName('OseyPickupPalm');
            const nextPalm = model.root.getObjectByName('OseyPickupPalm');
            visual.dispose();
            // A reward that is still loading can hold the original palm reference.
            if (previousPalm && nextPalm?.parent) {
              previousPalm.position.copy(nextPalm.position);
              nextPalm.parent.add(previousPalm);
              nextPalm.removeFromParent();
            }
            visual = model;
            root.add(visual.root);
            usingFallback = false;
          }
        }
        visual.animate(time, moving, reduced, motion);
      },
      dispose() {
        if (closed) return;
        closed = true; people.delete(controller); visual.dispose(); root.removeFromParent(); root.clear();
      },
    };
    people.add(controller);
    return controller;
  }

  if (preferredGender === 'male' || preferredGender === 'female') request(urls[preferredGender]);

  return {
    create,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const person of people) person.dispose();
      for (const library of new Set(loaded.values())) library.dispose();
      fallback?.dispose();
      loaded.clear(); requested.clear();
    },
  };
}
