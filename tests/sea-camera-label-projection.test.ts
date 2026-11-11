import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The browser engine is plain JavaScript.
import { createOseyWorld } from '../public/sea/world.js';
// @ts-expect-error The vendored distribution has no declarations.
import * as THREE from '../public/sea/vendor/three.module.js';
import { HARBOR_SEATS } from '../public/sea/harbor-actions.js';

function fixture(width = 410, height = 650) {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const set = (key: string, value: unknown) => { saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); };
  const frames = new Map<number, (time: number) => void>(), listeners = new Map<string, (event: any) => void>();
  let frameId = 0, time = 1000, scene: any, camera: any;
  const mount = { isConnected: true, clientWidth: width, clientHeight: height, appendChild(node: any) { node.parentNode = this; }, removeChild(node: any) { node.parentNode = null; } };
  const canvas = { style: {}, setAttribute() {}, addEventListener(type: string, listener: (event: any) => void) { listeners.set(type, listener); }, removeEventListener(type: string) { listeners.delete(type); }, setPointerCapture() {}, hasPointerCapture() { return false; } };
  const context = new Proxy({}, { get: () => () => {}, set: () => true });
  set('window', { devicePixelRatio: 1 });
  set('performance', { now: () => time });
  set('document', { hidden: false, body: null, addEventListener() {}, removeEventListener() {}, createElement() { return { getContext: () => context }; } });
  set('ResizeObserver', undefined); set('MutationObserver', undefined);
  set('requestAnimationFrame', (callback: (time: number) => void) => { frames.set(++frameId, callback); return frameId; });
  set('cancelAnimationFrame', (id: number) => frames.delete(id));
  class Renderer {
    domElement = canvas;
    setPixelRatio() {} setClearColor() {} setSize() {} dispose() {} forceContextLoss() {}
    render(value: unknown, view: unknown) { scene = value; camera = view; }
  }
  const world = createOseyWorld({ ...THREE, WebGLRenderer: Renderer }, mount, { createAvatar: () => ({ root: new THREE.Group(), animate() {}, dispose() {} }) });
  world.setLocalAvatar({ id: 'self' }); world.setPose({ x: 0, z: 5, rotation: 0 });
  function tick(count = 1) { for (let i = 0; i < count; i++) { const ready = [...frames.values()]; frames.clear(); time += 16; for (const callback of ready) callback(time); } }
  function angle(elevation: number) {
    if (Math.abs(elevation - .28) < .001) { tick(140); return; }
    listeners.get('pointerdown')?.({ pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    listeners.get('pointermove')?.({ pointerId: 1, clientX: 100, clientY: 100 + (elevation - .28) / .0045 });
    listeners.get('pointerup')?.({ pointerId: 1, clientX: 100, clientY: 100 + (elevation - .28) / .0045 });
    tick(140);
  }
  function person(id: string) { return scene.children.find((item: any) => item.userData.oseyPlayerId === id); }
  function anchor(id: string) {
    camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
    const point = person(id).localToWorld(new THREE.Vector3(0, 2.02, 0)).project(camera);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2 };
  }
  function peerAtScreenX(id: string, x: number) {
    camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
    const point = person('self').localToWorld(new THREE.Vector3(0, 2.02, 0));
    const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const unitsPerPixel = depth / (height / (2 * Math.tan(camera.fov * Math.PI / 360)));
    const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    point.addScaledVector(cameraRight, (x - anchor('self').x) * unitsPerPixel);
    return { id, nickname: 'Visible peer', x: point.x, z: point.z };
  }
  function rect(sprite: any) {
    camera.updateMatrixWorld(true); scene.updateMatrixWorld(true);
    const point = new THREE.Vector3(); sprite.getWorldPosition(point);
    const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const pixels = height / (2 * Math.tan(camera.fov * Math.PI / 360)) / depth;
    point.project(camera);
    return { x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, w: sprite.scale.x * pixels, h: sprite.scale.y * pixels };
  }
  return { world, tick, angle, person, anchor, peerAtScreenX, rect,
    friend() { world.syncPlayers([{ id: 'friend', nickname: 'Friend', x: Math.cos(.32) * 1.4, z: 5 - Math.sin(.32) * 1.4 }]); },
    close() { world.destroy(); for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); } },
  };
}

test('nameplates remain readable and separate in the camera plane throughout the supported orbit', () => {
  for (const elevation of [.16, .28, .70, 1.05]) {
    const f = fixture();
    try {
      f.friend(); f.angle(elevation);
      const own = f.rect(f.person('self').getObjectByName('name-tag')), friend = f.rect(f.person('friend').getObjectByName('name-tag'));
      for (const rect of [own, friend]) { assert.ok(rect.w >= 175 && rect.w <= 181, 'names retain approximately 180px reading width'); assert.ok(rect.h >= 31 && rect.h <= 33); }
      assert.ok(Math.abs(own.y - friend.y) >= (own.h + friend.h) / 2 + 5, 'vertical separation uses actual projected label rectangles at elevation ' + elevation);
    } finally { f.close(); }
  }
});

test('speech uses readable screen dimensions and reserves room above both participants names', () => {
  const f = fixture();
  try {
    f.friend(); f.angle(1.05);
    for (const id of ['self', 'friend']) assert.equal(f.world.showQuickChat({ playerId: id, phraseId: 'hello', at: Date.now() / 1000 }), true);
    f.tick(25);
    const rectangles = ['self', 'friend'].flatMap(id => ['name-tag', 'speech-bubble'].map(name => ({ name, ...f.rect(f.person(id).getObjectByName(name)) })));
    for (const rectangle of rectangles) {
      assert.ok(Math.abs(rectangle.w - 180) < 1);
      assert.ok(Math.abs(rectangle.h - (rectangle.name === 'speech-bubble' ? 35 : 32)) < 1);
    }
    for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
      const a = rectangles[i], b = rectangles[j];
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 5 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + 5, 'a greeting cannot cover a name or another greeting');
    }
    f.tick(260);
    for (const id of ['self', 'friend']) assert.equal(f.person(id).getObjectByName('speech-bubble'), undefined);
  } finally { f.close(); }
});

for (const viewport of [{ width: 320, height: 740, minLabelWidth: 140 }, { width: 390, height: 844, minLabelWidth: 171 }]) {
  for (const edge of ['left', 'right']) test(`${viewport.width}px on-screen ${edge} peer keeps its readable name and greeting inside the viewport`, () => {
    const f = fixture(viewport.width, viewport.height);
    try {
      f.tick(100);
      f.world.syncPlayers([f.peerAtScreenX('friend', edge === 'left' ? 24 : viewport.width - 24)]); f.tick(25);
      const anchor = f.anchor('friend');
      assert.ok(anchor.x > 8 && anchor.x < viewport.width - 8 && anchor.y > 8 && anchor.y < viewport.height - 8, 'the peer anchor is actually on screen');
      for (const id of ['self', 'friend']) assert.equal(f.world.showQuickChat({ playerId: id, phraseId: 'hello', at: Date.now() / 1000 }), true);
      f.tick(25);
      const rectangles = ['self', 'friend'].flatMap(id => ['name-tag', 'speech-bubble'].map(name => {
        const sprite = f.person(id).getObjectByName(name);
        assert.equal(sprite.visible, true, 'an on-screen peer keeps its identity visible');
        return { id, name, ...f.rect(sprite) };
      }));
      for (const rectangle of rectangles) {
        assert.ok(rectangle.w >= viewport.minLabelWidth && rectangle.w <= 181, 'edge fitting retains the readable label width');
        assert.ok(rectangle.x - rectangle.w / 2 >= 7.9 && rectangle.x + rectangle.w / 2 <= viewport.width - 7.9,
          `${rectangle.id} ${rectangle.name} stays inside the 8px horizontal margins: ${JSON.stringify(rectangle)}`);
      }
      for (let i = 0; i < rectangles.length; i++) for (let j = i + 1; j < rectangles.length; j++) {
        const a = rectangles[i], b = rectangles[j];
        assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 5 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 + 5, 'fitting an edge label cannot cover another name or greeting');
      }
    } finally { f.close(); }
  });

  test(`${viewport.width}px fully off-screen peers do not gain on-screen labels or greetings`, () => {
    const f = fixture(viewport.width, viewport.height);
    try {
      f.tick(100);
      f.world.syncPlayers([f.peerAtScreenX('left', -120), f.peerAtScreenX('right', viewport.width + 120)]); f.tick(25);
      for (const id of ['left', 'right']) assert.equal(f.world.showQuickChat({ playerId: id, phraseId: 'hello', at: Date.now() / 1000 }), true);
      f.tick(25);
      assert.ok(f.anchor('left').x < 0 && f.anchor('right').x > viewport.width, 'control peers remain off screen');
      for (const id of ['left', 'right']) for (const name of ['name-tag', 'speech-bubble']) {
        const sprite = f.person(id).getObjectByName(name), rectangle = f.rect(sprite);
        assert.ok(!sprite.visible || rectangle.x + rectangle.w / 2 <= 0 || rectangle.x - rectangle.w / 2 >= viewport.width,
          'viewport fitting cannot pull a fully off-screen participant into view');
      }
    } finally { f.close(); }
  });
}

test('screen sizing preserves jump and sitting anchors without accumulating an old camera-plane offset', () => {
  const f = fixture();
  try {
    f.friend(); f.angle(1.05); f.world.syncPlayers([]); f.tick(100);
    f.world.jump(); f.tick(18);
    const own = f.person('self'), tag = own.getObjectByName('name-tag'), jump = own.children[0].position.y;
    assert.ok(jump > .1);
    assert.ok(Math.abs(tag.position.y - (2.02 + jump)) < .001);
    assert.ok(Math.abs(tag.position.x) < .001 && Math.abs(tag.position.z) < .001, 'the old overlap offset disappears after the neighboring guest leaves');
    const seat = HARBOR_SEATS[0];
    f.world.setPose({ ...seat, action: 'sit', seatId: seat.id, actionProgress: 1 }); f.tick(2);
    assert.ok(Math.abs(f.person('self').getObjectByName('name-tag').position.y - 1.84) < .001);
    for (const preset of ['preset-near', 'preset-wide']) {
      f.world.adjustCamera(preset); f.tick(100);
      const rectangle = f.rect(f.person('self').getObjectByName('name-tag'));
      assert.ok(Math.abs(rectangle.w - 180) < 1, 'changing camera distance retains readable names');
    }
  } finally { f.close(); }
});
