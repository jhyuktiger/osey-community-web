import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser geometry helper is exercised directly.
import * as parkCamera from '../public/sea/park-camera.js';
// @ts-expect-error The browser uses the local Three.js distribution directly.
import * as THREE from '../public/sea/vendor/three.module.js';
// @ts-expect-error Integration exercises the standalone browser world.
import { createOseyWorld } from '../public/sea/world.js';
const { fitParkView } = parkCamera;
const bounds={min:{x:-25,y:0,z:26},max:{x:-4,y:4,z:39}},target={x:-15,y:1.3,z:32.5};
test('park framing fits its real bounds on both portrait and desktop screens',()=>{
 for(const aspect of [390/844,1280/800]){const yaw=Math.PI,elevation=.42,fov=aspect<.8?72:58,distance=fitParkView({bounds,target,aspect,yaw,elevation,fov});assert.ok(Number.isFinite(distance)&&distance>10&&distance<95);
  const tanV=Math.tan(fov*Math.PI/360),tanH=tanV*aspect;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const dx=x-target.x,dy=y-target.y,dz=z-target.z,depth=distance-(dx*Math.sin(yaw)*Math.cos(elevation)+dy*Math.sin(elevation)+dz*Math.cos(yaw)*Math.cos(elevation)),u=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(depth*tanH),v=(-dx*Math.sin(yaw)*Math.sin(elevation)+dy*Math.cos(elevation)-dz*Math.cos(yaw)*Math.sin(elevation))/(depth*tanV);assert.ok(Math.abs(u)<=.90+.0001);assert.ok(Math.abs(v)<=.74+.0001);}
 }
});
test('park framing is finite for unavailable bounds and scales to a wider installation',()=>{
 assert.equal(fitParkView({bounds:null,target,aspect:0,yaw:NaN,elevation:.4,fov:72}),17);
 assert.ok(fitParkView({bounds:{...bounds,max:{...bounds.max,x:10}},target,aspect:.46,yaw:Math.PI,elevation:.42,fov:72})>fitParkView({bounds,target,aspect:.46,yaw:Math.PI,elevation:.42,fov:72}));
});

const realBounds = { min: { x: -25.18, y: -.068424, z: 26.18 }, max: { x: -4.12, y: 5.226118, z: 38.82 } };
const realTarget = { x: -15, y: 1.403961, z: 32.5 };
const defaultRect = { left: -.96, right: .96, bottom: -.92, top: .92 };
function frame(options: any) {
  assert.equal(typeof parkCamera.fitParkFrame, 'function', 'asymmetric park framing must be available');
  return parkCamera.fitParkFrame(options);
}
function corners(box: any) {
  const points: any[] = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) points.push(new THREE.Vector3(x, y, z));
  return points;
}
function projection(options: any, result: any, width: number, height: number, zoom = 1) {
  const camera = new THREE.PerspectiveCamera(options.fov, width / height, .1, 130);
  const distance = result.distance * zoom, { yaw, elevation, target } = options;
  camera.position.set(target.x + Math.sin(yaw) * Math.cos(elevation) * distance, target.y + Math.sin(elevation) * distance, target.z + Math.cos(yaw) * Math.cos(elevation) * distance);
  camera.lookAt(new THREE.Vector3(target.x, target.y, target.z));
  camera.setViewOffset(width, height, -result.offsetX * width / 2, result.offsetY * height / 2, width, height);
  camera.updateMatrixWorld(true);
  return { camera, points: corners(options.bounds).map(point => point.project(camera)) };
}
function assertInside(points: any[], rect: any, tolerance = .00001) {
  for (const point of points) {
    assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z));
    assert.ok(point.x >= rect.left - tolerance && point.x <= rect.right + tolerance, `horizontal ${point.x}: ${JSON.stringify(rect)}`);
    assert.ok(point.y >= rect.bottom - tolerance && point.y <= rect.top + tolerance, `vertical ${point.y}: ${JSON.stringify(rect)}`);
    assert.ok(point.z > -1 && point.z < 1, 'every default overview corner stays within the real camera near/far planes');
  }
}

test('real Three.js projection contains the complete park inside asymmetric HUD-safe rectangles', () => {
  const cases = [
    { width: 390, height: 844, safeRect: { left: -.92, right: .92, bottom: -.52, top: .44 } },
    { width: 568, height: 320, safeRect: { left: -.55, right: .80, bottom: -.44, top: .38 } },
    { width: 844, height: 390, safeRect: { left: -.72, right: .86, bottom: -.54, top: .44 } },
    { width: 1440, height: 900, safeRect: { left: -.60, right: .88, bottom: -.70, top: .72 } },
  ];
  for (const { width, height, safeRect } of cases) {
    const portrait = width / height < .78;
    const options = { bounds: realBounds, target: realTarget, aspect: width / height, yaw: Math.PI - (portrait ? 1.31 : .49), elevation: portrait ? .52 : .46, fov: portrait ? 72 : 58, safeRect };
    const result = frame(options), { points } = projection(options, result, width, height);
    assertInside(points, safeRect);
    const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
    const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
    assert.ok(Math.abs((minX + maxX) / 2 - (safeRect.left + safeRect.right) / 2) < .00001);
    assert.ok(Math.abs((minY + maxY) / 2 - (safeRect.bottom + safeRect.top) / 2) < .00001);
    assert.ok(Math.max((maxX - minX) / (safeRect.right - safeRect.left), (maxY - minY) / (safeRect.top - safeRect.bottom)) > .98, 'default framing uses its available space');
  }
});

test('recentering the same full bounds tightens framing without reducing the old numeric helper contract', () => {
  for (const [width, height] of [[390, 844], [568, 320], [844, 390], [1440, 900]]) {
    const portrait = width / height < .78;
    const options = { bounds: realBounds, target: realTarget, aspect: width / height, yaw: Math.PI - (portrait ? 1.31 : .49), elevation: portrait ? .52 : .46, fov: portrait ? 72 : 58 };
    const result = frame(options);
    assert.ok(result.distance < fitParkView(options) * .9, 'remove unused symmetric framing space');
    assertInside(projection(options, result, width, height).points, defaultRect);
  }
});

test('invalid geometry falls back finitely and invalid rectangles retain the safe default fit', () => {
  const options = { bounds: realBounds, target: realTarget, aspect: 390 / 844, yaw: 1.8, elevation: .52, fov: 72 };
  for (const invalid of [{ bounds: null }, { aspect: 0 }, { yaw: NaN }, { elevation: Infinity }, { fov: 0 }, { fov: 180 }, { bounds: { min: realBounds.max, max: realBounds.min } }]) {
    assert.deepEqual(frame({ ...options, ...invalid }), { distance: 17, offsetX: 0, offsetY: 0 });
  }
  for (const safeRect of [null, {}, { left: 0, right: 0, top: 1, bottom: -1 }, { left: -2, right: 1, top: 1, bottom: -1 }, { left: -1, right: 1, top: Infinity, bottom: -1 }]) {
    assert.deepEqual(frame({ ...options, safeRect }), frame(options));
  }
});

test('projection offsets remain finite during deliberate relative zoom without recomputing behind-camera corners', () => {
  const options = { bounds: realBounds, target: realTarget, aspect: 568 / 320, yaw: Math.PI - .49, elevation: .46, fov: 58 };
  const result = frame(options);
  for (const zoom of [6.8 / 17, .7, 1, 17.5 / 17]) {
    const { camera } = projection(options, result, 568, 320, zoom);
    assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
    const anchor = new THREE.Vector3(realTarget.x, realTarget.y, realTarget.z).project(camera);
    assert.ok(Math.abs(anchor.x - result.offsetX) < .00001);
    assert.ok(Math.abs(anchor.y - result.offsetY) < .00001);
  }
});

function worldFixture() {
  const saved = new Map<string, PropertyDescriptor | undefined>(), frames = new Map<number, (time: number) => void>(), listeners = new Map<string, (event: any) => void>();
  let frameId = 0, clock = 1000, camera: any, scene: any;
  const setGlobal = (name: string, value: any) => { saved.set(name, Object.getOwnPropertyDescriptor(globalThis, name)); Object.defineProperty(globalThis, name, { configurable: true, writable: true, value }); };
  const mount = { isConnected: true, clientWidth: 390, clientHeight: 844, appendChild(node: any) { node.parentNode = this; }, removeChild(node: any) { node.parentNode = null; } };
  const canvas = { style: {}, parentNode: null, setAttribute() {}, addEventListener(name: string, callback: any) { listeners.set(name, callback); }, removeEventListener(name: string) { listeners.delete(name); }, setPointerCapture() {}, hasPointerCapture() { return false; } };
  const paint = new Proxy({}, { get() { return () => {}; }, set() { return true; } });
  setGlobal('window', { devicePixelRatio: 1 });
  setGlobal('document', { hidden: false, body: null, createElement: () => ({ width: 0, height: 0, getContext: () => paint }), addEventListener() {}, removeEventListener() {} });
  setGlobal('performance', { now: () => clock });
  setGlobal('ResizeObserver', undefined); setGlobal('MutationObserver', undefined);
  setGlobal('requestAnimationFrame', (callback: (time: number) => void) => { frames.set(++frameId, callback); return frameId; });
  setGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  class Renderer {
    domElement = canvas;
    setPixelRatio() {} setClearColor() {} setSize() {} dispose() {} forceContextLoss() {}
    render(value: any, view: any) { scene = value; camera = view; }
  }
  const notifications: boolean[] = [];
  const world = createOseyWorld({ ...THREE, WebGLRenderer: Renderer }, mount, { createAvatar: () => ({ root: new THREE.Group(), animate() {}, dispose() {} }), onMineViewChange: (value: boolean) => notifications.push(value) });
  const tick = (count = 160) => { for (let index = 0; index < count; index++) { const callbacks = [...frames.values()]; frames.clear(); clock += 16; for (const callback of callbacks) callback(clock); } };
  return { world, tick, notifications, camera: () => camera, scene: () => scene,
    wheel: (deltaY: number) => listeners.get('wheel')?.({ deltaY, preventDefault() {} }),
    resize: (width: number, height: number) => { mount.clientWidth = width; mount.clientHeight = height; world.resize(); },
    close() { world.destroy(); for (const [name, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, name, descriptor); else Reflect.deleteProperty(globalThis, name); } },
  };
}

test('the real world caches safe rectangles, preserves relative zoom and clears projection when restoring its orbit', () => {
  const f = worldFixture();
  try {
    assert.equal(typeof f.world.setParkSafeRect, 'function');
    const safeRect = { left: -.90, right: .80, bottom: -.62, top: .40 };
    assert.equal(f.world.setParkSafeRect(safeRect), true, 'the app may cache layout before entering overview');
    const before = f.camera().position.clone(), pose = f.world.getPose(), view = f.world.getCameraState();
    assert.equal(f.world.focusMining(), true);
    assert.deepEqual(f.notifications, [true]);
    safeRect.left = -.1;
    f.tick();
    assert.equal(f.camera().view.enabled, true);
    f.camera().updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(f.scene().getObjectByName('OseyMiningSite'));
    assertInside(corners(box).map(point => point.project(f.camera())), { left: -.90, right: .80, bottom: -.62, top: .40 }, .001);
    assert.equal(f.world.getPose().x, pose.x); assert.equal(f.world.getPose().z, pose.z);
    const offsetX = f.camera().view.offsetX, offsetY = f.camera().view.offsetY;
    f.wheel(-500); f.tick();
    assert.ok(f.world.getCameraState().distance < 17);
    assert.ok(Math.abs(f.camera().view.offsetX - offsetX) < .001);
    assert.ok(Math.abs(f.camera().view.offsetY - offsetY) < .001);
    assert.ok(f.camera().projectionMatrix.elements.every(Number.isFinite));
    assert.equal(f.world.setParkSafeRect({ left: 1, right: -1, bottom: -1, top: 1 }), false);
    f.resize(844, 390); f.tick();
    assert.equal(f.camera().view.fullWidth, 844); assert.equal(f.camera().view.fullHeight, 390);
    f.world.resetView(); f.tick();
    assert.equal(f.camera().view.enabled, false);
    assert.ok(f.camera().position.distanceTo(before) < .03);
    for (const key of ['yaw', 'elevation', 'distance']) assert.ok(Math.abs(f.world.getCameraState()[key] - view[key]) < .00001);
    assert.equal(f.world.setParkSafeRect(null), true);
  } finally { f.close(); }
});

test('park projection does not leak into photography, skipping or sky viewing', () => {
  const f = worldFixture();
  try {
    assert.equal(typeof f.world.setParkSafeRect, 'function');
    f.world.setParkSafeRect({ left: -.9, right: .7, bottom: -.6, top: .5 });
    f.world.focusMining(); f.tick();
    assert.equal(f.world.beginPhoto(), true);
    assert.equal(f.camera().view.enabled, false);
    f.world.endPhoto(); f.tick();
    assert.equal(f.camera().view.enabled, true);
    f.world.setSkippingMode(true); f.tick();
    assert.equal(f.camera().view.enabled, false);
    f.world.setSkippingMode(false); f.world.focusMining(); f.tick();
    assert.equal(f.world.setStargazing(true), true); f.tick();
    assert.equal(f.camera().view.enabled, false);
  } finally { f.close(); }
});
