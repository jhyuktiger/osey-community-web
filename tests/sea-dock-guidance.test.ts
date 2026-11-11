import test from 'node:test';
import assert from 'node:assert/strict';
import { createDockGuidance } from '../public/sea/dock-guidance.js';

const shore = { x: 2, z: 1, nearDock: false };
const dockEdge = { x: 0, z: -4.6, nearDock: true };
const launchSpot = { x: 0, z: -5.9, nearDock: true };
function fixture() {
  const opened: { useMiningGlow: boolean }[] = [];
  const guide = createDockGuidance({ onOpen: intent => opened.push(intent) });
  guide.restore(shore);
  return { guide, opened };
}

test('an explicit instant arrival survives an old seated state and uses the accepted fallback landing',()=>{
  const {guide,opened}=fixture();
  guide.request({useMiningGlow:true});guide.observe(dockEdge,{action:'sit'});
  const accepted={x:0,z:-4.55,nearDock:true};
  assert.equal(guide.arrive(accepted,{useMiningGlow:true,action:'idle',canOpen:true}),true);
  assert.deepEqual(opened,[{useMiningGlow:true}]);
  assert.equal(guide.observe(accepted,{stopped:true}),false,'the arrival opens only once');
  assert.equal(guide.arrive(accepted,{canOpen:false}),false,'background or open panels cannot be overwritten');
  assert.equal(opened.length,1);
});

test('a requested dock trip waits for a real stop at the launch spot', () => {
  const { guide, opened } = fixture();
  guide.request({ useMiningGlow: true }); guide.moveStarted();
  guide.observe(dockEdge);
  guide.observe(dockEdge, { stopped: true });
  assert.deepEqual(opened, []);
  guide.moveStarted(); guide.observe(launchSpot);
  assert.deepEqual(opened, []);
  guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: true }]);
  assert.equal(guide.isWalkingToDock(), false);
  guide.observe(launchSpot, { stopped: true });
  assert.equal(opened.length, 1);
});

test('an occupied launch spot can redirect the same reward trip to an alternate free dock target', () => {
  const { guide, opened } = fixture();
  const alternate = { x: .72, z: -4.65, nearDock: true };
  guide.request({ useMiningGlow: true }); guide.moveStarted();
  assert.equal(typeof guide.setTarget, 'function');
  assert.equal(guide.setTarget(alternate), true);
  guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, [], 'the occupied original target is no longer an arrival');
  guide.moveStarted(); guide.observe(alternate);
  assert.deepEqual(opened, [], 'passing through the free target while moving cannot open a sheet');
  guide.observe(alternate, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: true }]);
});

test('a navigation target update cannot arm guidance after a snapshot restore or cancellation', () => {
  const { guide, opened } = fixture();
  assert.equal(typeof guide.setTarget, 'function');
  assert.equal(guide.setTarget(dockEdge), false);
  guide.request(); guide.restore(launchSpot);
  assert.equal(guide.setTarget(dockEdge), false);
  guide.observe(dockEdge, { stopped: true });
  guide.request(); guide.suppress();
  assert.equal(guide.setTarget(dockEdge), false);
  guide.observe(dockEdge, { stopped: true });
  assert.deepEqual(opened, []);
});

test('a later dock request restores the default target instead of reusing a previous alternate', () => {
  const { guide, opened } = fixture();
  guide.request();
  assert.equal(typeof guide.setTarget, 'function');
  guide.setTarget(dockEdge); guide.observe(dockEdge, { stopped: true });
  guide.request(); guide.observe(dockEdge, { stopped: true });
  assert.equal(opened.length, 1);
  guide.observe(launchSpot, { stopped: true });
  assert.equal(opened.length, 2);
});

test('a natural arrival opens once, then requires leaving and walking back in', () => {
  const { guide, opened } = fixture();
  guide.moveStarted(); guide.observe(dockEdge); guide.observe(dockEdge, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: false }]);
  guide.suppress(); guide.observe(dockEdge, { stopped: true }); guide.moveStarted(); guide.observe(launchSpot, { stopped: true });
  assert.equal(opened.length, 1);
  guide.observe(shore); guide.moveStarted(); guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: false }, { useMiningGlow: false }]);
});

test('restoring or reconnecting at the dock never invents an arrival', () => {
  const { guide, opened } = fixture();
  guide.request({ useMiningGlow: true }); guide.moveStarted();
  guide.restore(launchSpot); guide.observe(launchSpot, { stopped: true }); guide.moveStarted();
  guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, []);
  assert.equal(guide.isWalkingToDock(), false);
});

test('opening another panel, jumping or choosing another activity cancels pending guidance', () => {
  for (const interruption of ['panel', 'jump', 'activity']) {
    const { guide, opened } = fixture();
    guide.request({ useMiningGlow: true }); guide.moveStarted(); guide.observe(dockEdge);
    guide.suppress(); guide.observe(launchSpot, { stopped: true, action: interruption === 'jump' ? 'jump' : 'idle' });
    guide.observe(launchSpot, { stopped: true });
    assert.deepEqual(opened, [], interruption);
    assert.equal(guide.isWalkingToDock(), false);
  }
});

test('a blocked arrival is consumed rather than deferred until a panel closes', () => {
  const { guide, opened } = fixture();
  guide.moveStarted(); guide.observe(dockEdge);
  guide.observe(dockEdge, { stopped: true, canOpen: false });
  guide.observe(dockEdge, { stopped: true, canOpen: true });
  assert.deepEqual(opened, []);
});

test('jumping through the dock cannot produce a delayed compose sheet on landing', () => {
  const { guide, opened } = fixture();
  guide.moveStarted(); guide.observe(dockEdge, { action: 'jump' });
  guide.observe(launchSpot, { stopped: true, action: 'jump' });
  guide.observe(launchSpot, { stopped: true, action: 'idle' });
  assert.deepEqual(opened, []);
});

test('only the explicit reward trip selects glow and that intent never leaks to a later visit', () => {
  const { guide, opened } = fixture();
  guide.request({ useMiningGlow: true }); guide.moveStarted(); guide.observe(launchSpot, { stopped: true });
  guide.observe(shore); guide.moveStarted(); guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: true }, { useMiningGlow: false }]);
});

test('a deliberate dock request while already at the launch spot can reopen the sheet', () => {
  const { guide, opened } = fixture();
  guide.restore(launchSpot); guide.request(); guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, [{ useMiningGlow: false }]);
});

test('position changes without actual walking never open the compose sheet', () => {
  const { guide, opened } = fixture();
  guide.observe(dockEdge, { stopped: true }); guide.observe(shore); guide.observe(launchSpot, { stopped: true });
  assert.deepEqual(opened, []);
});
