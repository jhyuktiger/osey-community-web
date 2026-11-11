import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error The browser renderer is replaced while the real scene geometry is retained.
import { createOseyWorld } from '../public/sea/world.js';
// @ts-expect-error The vendored Three.js browser distribution has no declarations.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Real GLB geometry, inverse binds and weights are decoded without browser textures.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error The real avatar normalization and skeletal controller are exercised directly.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { HARBOR_BENCHES, HARBOR_SEATS } from '../public/sea/harbor-actions.js';

function sceneFixture(createAvatar = () => ({ root: new T.Group(), animate() {}, dispose() {} })) {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const set = (key: string, value: unknown) => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  };
  const canvas = { style: {}, parentNode: null, setAttribute() {}, addEventListener() {}, removeEventListener() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 410, height: 650 }; } };
  const context = new Proxy({}, { get() { return () => {}; }, set() { return true; } });
  const mount = { isConnected: true, clientWidth: 410, clientHeight: 650,
    appendChild(node: any) { node.parentNode = this; }, removeChild(node: any) { node.parentNode = null; } };
  set('window', { devicePixelRatio: 1 });
  set('document', { hidden: false, body: null, addEventListener() {}, removeEventListener() {},
    createElement() { return { width: 0, height: 0, getContext() { return context; } }; } });
  set('ResizeObserver', undefined); set('MutationObserver', undefined);
  const frames = new Map<number, (time: number) => void>();
  let frameId = 0, timestamp = 1000;
  set('requestAnimationFrame', (callback: (time: number) => void) => { frames.set(++frameId, callback); return frameId; });
  set('cancelAnimationFrame', (id: number) => frames.delete(id));
  let scene: any;
  class Renderer {
    domElement = canvas;
    setPixelRatio() {} setClearColor() {} setSize() {} dispose() {} forceContextLoss() {}
    render(value: unknown) { scene = value; }
  }
  const world = createOseyWorld({ ...T, WebGLRenderer: Renderer }, mount, { createAvatar });
  return { scene, world,
    tick() {
      const ready = [...frames.values()]; frames.clear(); timestamp += 16;
      for (const callback of ready) callback(timestamp);
      scene.updateMatrixWorld(true);
    },
    close() {
    world.destroy();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key);
    }
  } };
}

async function avatarLibrary() {
  const templates: Record<string, any> = {};
  for (const gender of ['male', 'female']) {
    const loader = new GLTFLoader();
    loader.register(() => ({ name: 'NODE_TEXTURE', loadTexture: () => Promise.resolve(new T.Texture()) }));
    const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
    templates[gender] = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  }
  return createLibraryFromTemplates(templates);
}

function boundsIn(object: any, parent: any) {
  const result = new T.Box3(), point = new T.Vector3();
  parent.updateWorldMatrix(true, true);
  object.traverse((node: any) => {
    if (!node.geometry?.attributes.position) return;
    node.skeleton?.update();
    for (let i = 0; i < node.geometry.attributes.position.count; i++) {
      node.getVertexPosition(i, point); node.localToWorld(point); parent.worldToLocal(point); result.expandByPoint(point);
    }
  });
  return result;
}

function verticesIn(object: any, parent: any) {
  const points: any[] = [];
  parent.updateWorldMatrix(true, true);
  object.traverse((node: any) => {
    if (!node.geometry?.attributes.position) return;
    node.skeleton?.update();
    for (let i = 0; i < node.geometry.attributes.position.count; i++) {
      const point = node.getVertexPosition(i, new T.Vector3());
      node.localToWorld(point); parent.worldToLocal(point); points.push(point);
    }
  });
  return points;
}

// Clip real mesh triangles to the deck footprint; checking vertices alone can
// miss a face that crosses the front edge with both endpoints outside the wood.
function surfaceSamples(object: any, parent: any, deck: any) {
  const result: any[] = [];
  const clip = (polygon: any[], axis: 'x' | 'z', value: number, greater: boolean) => {
    const output: any[] = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const insideA = greater ? a[axis] >= value : a[axis] <= value;
      const insideB = greater ? b[axis] >= value : b[axis] <= value;
      if (insideA) output.push(a);
      if (insideA !== insideB) output.push(a.clone().lerp(b, (value - a[axis]) / (b[axis] - a[axis])));
    }
    return output;
  };
  object.traverse((node: any) => {
    if (!node.geometry?.attributes.position) return;
    const vertices = verticesIn(node, parent), index = node.geometry.index;
    const count = index?.count ?? vertices.length;
    for (let i = 0; i < count; i += 3) {
      let polygon = [0, 1, 2].map(offset => vertices[index ? index.getX(i + offset) : i + offset]);
      polygon = clip(polygon, 'x', deck.min.x, true); polygon = clip(polygon, 'x', deck.max.x, false);
      polygon = clip(polygon, 'z', deck.min.z, true); polygon = clip(polygon, 'z', deck.max.z, false);
      result.push(...polygon);
    }
  });
  return result;
}

function benchParts(bench: any, part: 'seat' | 'back') {
  const parts: any[] = [];
  bench.traverse((node: any) => {
    if (node.userData.oseyBenchPart === part) parts.push(node);
    // Also recognize the previous untagged slats so RED runs expose the physical collision.
    else if (!node.userData.oseyBenchPart && node.geometry?.parameters.width > 1) {
      const { height, depth } = node.geometry.parameters;
      if (part === 'seat' && height < .1 && depth > .1 || part === 'back' && height > .1 && depth < .1) parts.push(node);
    }
  });
  assert.ok(parts.length, 'The rendered ' + part + ' boards must be measurable');
  return parts;
}

// A removed bench, an out-of-bounds placement or overlapping furniture must reduce usable capacity.
test('the beach and park provide twenty seats on ten separated, accessible benches', () => {
  const f = sceneFixture();
  try {
    const rendered = f.scene.children.filter((node: any) => node.userData.oseyBenchId);
    assert.equal(rendered.length, 10);
    assert.equal(HARBOR_SEATS.length, 20);
    assert.equal(new Set(HARBOR_SEATS.map(seat => seat.id)).size, 20);
    for (const bench of rendered) {
      assert.equal(HARBOR_SEATS.filter(seat => seat.benchId === bench.userData.oseyBenchId).length, 2);
      const bounds = new T.Box3().setFromObject(bench, true);
      assert.ok(bounds.min.x > -34.4 && bounds.max.x < 34.4 && bounds.min.z > 1.1 && bounds.max.z < 39,
        'Furniture must stay on the accessible beach or park seating patios');
    }
    for (let i = 0; i < rendered.length; i++) for (let j = i + 1; j < rendered.length; j++) {
      assert.ok(rendered[i].position.distanceTo(rendered[j].position) > 4, 'Neighboring benches must leave a walking route');
    }
  } finally { f.close(); }
});

// Narrow seat offsets or a reversed/local-space transform would overlap the actual weighted hair.
test('two real v2 avatars retain personal space on every bench, including rotated benches', async () => {
  const library = await avatarLibrary(), f = sceneFixture();
  try {
    for (const gender of ['male', 'female']) for (const layout of HARBOR_BENCHES) {
      const bench = f.scene.children.find((node: any) => node.userData.oseyBenchId === layout.id);
      const people = HARBOR_SEATS.filter(seat => seat.benchId === layout.id).map(seat => {
        const person = library.create({ gender });
        const actor = new T.Group(); actor.add(person.root); actor.position.set(seat.x, -.03, seat.z); actor.rotation.y = seat.rotation;
        person.animate(0, false, false, { action: 'sit', actionProgress: 1, seatHeight: seat.height + .03 });
        actor.updateMatrixWorld(true);
        return { person, bounds: boundsIn(person.root, bench) };
      });
      try {
        const boxes = people.map(person => person.bounds).sort((a, b) => a.min.x - b.min.x);
        assert.ok(boxes[1].min.x - boxes[0].max.x > .14, gender + ' heads need a clear gap on ' + layout.id);
      } finally { people.forEach(({ person }) => person.dispose()); }
    }
  } finally { f.close(); library.dispose(); }
});

// Entering before facing outward or releasing the pose before clearing the deck
// can still slice through the furniture even when the final seated frame fits.
for (const gender of ['male', 'female']) test(gender + ' actual seat entry and exit keep weighted geometry above the deck', async () => {
  const library = await avatarLibrary();
  let person: any;
  const f = sceneFixture(() => { person = library.create({ gender }); return person; });
  try {
    const bench = f.scene.children.find((node: any) => node.userData.oseyBenchId === 'west');
    const deck = new T.Box3(), back = new T.Box3();
    for (const part of benchParts(bench, 'seat')) deck.union(boundsIn(part, bench));
    for (const part of benchParts(bench, 'back')) back.union(boundsIn(part, bench));
    let sampled = 0, overDeck = 0;
    const inspect = (phase: string) => {
      sampled++;
      const support = surfaceSamples(person.root, bench, deck);
      if (support.length) {
        const lowest = Math.min(...support.map(point => point.y));
        assert.ok(lowest >= deck.max.y - .012, phase + ' crossed the seat deck by ' + (deck.max.y - lowest));
        overDeck++;
      }
      const points = verticesIn(person.root, bench).filter(point => point.y >= back.min.y && point.y <= back.max.y);
      if (points.length) assert.ok(Math.max(...points.map(point => point.z)) <= back.min.z - .025, phase + ' crossed the backrest');
    };
    assert.equal(f.world.setPose({ x: -5, z: 3, rotation: 0, moving: false }), true);
    assert.equal(f.world.sitOnBench('west'), true);
    let seated = false;
    for (let i = 0; i < 600; i++) {
      f.tick();
      const pose = f.world.getPose();
      if (pose.action === 'sit' && i % 3 === 0) inspect('Entering');
      if (pose.action === 'sit' && pose.actionProgress >= 1) { seated = true; break; }
    }
    assert.ok(seated, 'The real actor must finish its approach and sit');
    inspect('Seated');
    assert.ok(sampled > 6 && overDeck > 0, 'Inspect several actual transition frames, including contact with the deck');
    assert.equal(f.world.standUp(), true);
    let standing = false;
    for (let i = 0; i < 120; i++) {
      f.tick(); if (i % 3 === 0) inspect('Leaving');
      if (f.world.getPose().action !== 'sit') { standing = true; break; }
    }
    assert.ok(standing, 'The real actor must leave its seat before returning to idle');
  } finally { f.close(); library.dispose(); }
});

// Bone-center tests miss hair/back collisions and the pants passing through a too-deep seat deck.
for (const gender of ['male', 'female']) test(gender + ' weighted clothing rests on the rendered seat and clears the backrest', async context => {
  const library = await avatarLibrary(), f = sceneFixture();
  try {
    const layout = HARBOR_BENCHES.find(bench => bench.id === 'west')!;
    const bench = f.scene.children.find((node: any) => node.userData.oseyBenchId === layout.id);
    const deck = new T.Box3(), back = new T.Box3();
    for (const part of benchParts(bench, 'seat')) deck.union(boundsIn(part, bench));
    for (const part of benchParts(bench, 'back')) back.union(boundsIn(part, bench));
    const seat = HARBOR_SEATS.find(item => item.benchId === layout.id)!;
    const person = library.create({ gender }), actor = new T.Group(); actor.add(person.root);
    try {
      actor.position.set(seat.x, -.03, seat.z); actor.rotation.y = seat.rotation;
      person.animate(0, false, false, { action: 'sit', actionProgress: 1, seatHeight: seat.height + .03 });
      actor.updateMatrixWorld(true);
      const points = verticesIn(person.root, bench);
      const support = surfaceSamples(person.root, bench, deck);
      assert.ok(support.length > 100, 'Measure actual clothing triangles over the seat footprint');
      const lowest = Math.min(...support.map(point => point.y));
      assert.ok(lowest >= deck.max.y - .01, 'Weighted clothing penetrates the rendered seat: ' + (deck.max.y - lowest));
      assert.ok(lowest <= deck.max.y + .025, 'Clothing must meet the seat instead of hovering');
      const furthestBack = Math.max(...points.map(point => point.z));
      assert.ok(furthestBack <= back.min.z - .04, 'The actual hair and clothing must clear the backrest');
      const seatedTop = Math.max(...points.map(point => point.y));
      assert.ok(seatedTop + bench.position.y < 1.72, 'Sitting must lower the body below its standing height');
      context.diagnostic(JSON.stringify({
        contactOffset: +(lowest - deck.max.y).toFixed(4),
        backClearance: +(back.min.z - furthestBack).toFixed(4),
        seatedHeight: +(seatedTop + bench.position.y + .03).toFixed(4),
      }));
    } finally { person.dispose(); }
  } finally { f.close(); library.dispose(); }
});
