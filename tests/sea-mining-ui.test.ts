import test from 'node:test';
import assert from 'node:assert/strict';
import { createMiningController, miningBoatFields, publicBoatEffect } from '../public/sea/mining-ui.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const active = { actionId: 'mining-action-1', startedAt: 1000, endsAt: 9000 };

test('one confirmed active mining reward emits its nonce once, including an owner push before HTTP finish', async () => {
  const response = deferred<any>(), rewards: string[] = [];
  const controller = createMiningController({
    request: async (body: any) => body.action === 'finish' ? response.promise : { mining: { available: false, active } },
    beginMining: () => true, onReward: ({ actionId }: { actionId: string }) => rewards.push(actionId),
  });
  await controller.start({ actionId: active.actionId });
  controller.progress({ progress: 1, phase: 'complete' });
  assert.deepEqual(rewards, [], 'Local progress alone cannot create a reward coin');
  const pending = controller.finish({ actionId: active.actionId });
  controller.sync({ available: true });
  controller.sync({ available: true });
  response.resolve({ mining: { available: true } }); await pending;
  assert.deepEqual(rewards, [active.actionId]);
});

test('restoring a saved charge and a canceled or rejected action never replay the reward coin', async () => {
  const rewards: string[] = [];
  const controller = createMiningController({ request: async () => ({ mining: { available: false, active } }), beginMining: () => true,
    onReward: ({ actionId }: { actionId: string }) => rewards.push(actionId) });
  controller.sync({ available: true }); controller.sync({ available: false });
  await controller.start({ actionId: active.actionId }); controller.cancel();
  controller.sync({ available: true });
  assert.deepEqual(rewards, []);
});

test('an HTTP-confirmed finish celebrates once while a failed finish remains silent', async () => {
  for (const success of [true, false]) {
    const rewards: string[] = [];
    const controller = createMiningController({ request: async (body: any) => {
      if (body.action === 'finish') { if (!success) throw Error('unavailable'); return { mining: { available: true } }; }
      return { mining: { available: false, active } };
    }, beginMining: () => true, onReward: ({ actionId }: { actionId: string }) => rewards.push(actionId) });
    await controller.start({ actionId: active.actionId }); await controller.finish({ actionId: active.actionId });
    assert.deepEqual(rewards, success ? [active.actionId] : []);
  }
});

test('mining waits for the server and does not start duplicate work', async () => {
  const response = deferred<any>();
  const sent: any[] = [], begun: any[] = [];
  const controller = createMiningController({ request: (body: any) => { sent.push(body); return response.promise; }, beginMining: (value: any) => { begun.push(value); return true; } });
  const pending = controller.start({ actionId: active.actionId });
  assert.equal(controller.getState().status, 'starting');
  assert.equal(await controller.start({ actionId: active.actionId }), false);
  assert.deepEqual(begun, []);
  response.resolve({ mining: { available: false, active } });
  assert.equal(await pending, true);
  assert.deepEqual(sent, [{ action: 'start', actionId: 'mining-action-1' }]);
  assert.deepEqual(begun, [active]);
  controller.progress({ progress: .81, phase: 'found' });
  assert.equal(controller.getState().progress, .81);
  assert.equal(controller.getState().phase, 'found');
});

test('moving while start is pending cancels the late accepted action', async () => {
  const response = deferred<any>();
  const sent: any[] = []; let begun = 0, ended = 0;
  const controller = createMiningController({ request: (body: any) => { sent.push(body); return body.action === 'start' ? response.promise : Promise.resolve({ mining: { available: false } }); }, beginMining: () => { begun++; return true; }, endMining: () => { ended++; } });
  const pending = controller.start({ actionId: active.actionId });
  controller.cancel();
  assert.equal(controller.getState().status, 'idle');
  response.resolve({ mining: { available: false, active } });
  assert.equal(await pending, false);
  assert.equal(begun, 0);
  assert.ok(ended >= 1);
  assert.deepEqual(sent.at(-1), { action: 'cancel', actionId: 'mining-action-1' });
});

test('a world that can no longer begin cancels the server action', async () => {
  const sent: any[] = [];
  const controller = createMiningController({ request: async (body: any) => { sent.push(body); return { mining: { available: false, ...(body.action === 'start' ? { active } : {}) } }; }, beginMining: () => false });
  assert.equal(await controller.start({ actionId: active.actionId }), false);
  assert.equal(controller.getState().status, 'idle');
  assert.deepEqual(sent.at(-1), { action: 'cancel', actionId: 'mining-action-1' });
});

test('finish keeps the mining pose until server acknowledgement and grants one glow', async () => {
  const response = deferred<any>(); let finishes = 0, ended = 0;
  const controller = createMiningController({ request: async (body: any) => { if (body.action === 'finish') { finishes++; return response.promise; } return { mining: { available: false, active } }; }, beginMining: () => true, endMining: () => { ended++; } });
  await controller.start({ actionId: active.actionId });
  const pending = controller.finish({ actionId: active.actionId });
  assert.equal(controller.getState().status, 'finishing');
  assert.equal(await controller.finish({ actionId: active.actionId }), false);
  assert.equal(ended, 0);
  response.resolve({ mining: { available: true } });
  assert.equal(await pending, true);
  assert.equal(finishes, 1);
  assert.equal(ended, 1);
  assert.equal(controller.getState().available, true);
  assert.equal(controller.getState().status, 'reward');
});

test('failed finish resets the action and preserves the server-owned reward state', async () => {
  const errors: string[] = []; let ended = 0;
  const controller = createMiningController({ request: async (body: any) => { if (body.action === 'finish') throw new Error('connection lost'); return { mining: { available: false, ...(body.action === 'start' ? { active } : {}) } }; }, beginMining: () => true, endMining: () => { ended++; }, onError: (error: Error) => errors.push(error.message) });
  await controller.start({ actionId: active.actionId });
  assert.equal(await controller.finish({ actionId: active.actionId }), false);
  assert.equal(controller.getState().status, 'idle');
  assert.equal(controller.getState().available, false);
  assert.equal(ended, 1);
  assert.deepEqual(errors, ['connection lost']);
});

test('owner reward pushes settle active work without sending a cancellation', async () => {
  const sent: any[] = []; let ended = 0;
  const controller = createMiningController({ request: async (body: any) => { sent.push(body); return { mining: { available: false, active } }; }, beginMining: () => true, endMining: () => { ended++; } });
  await controller.start({ actionId: active.actionId });
  controller.sync({ available: true });
  assert.equal(controller.getState().status, 'reward');
  assert.equal(ended, 1);
  assert.deepEqual(sent, [{ action: 'start', actionId: 'mining-action-1' }]);
  controller.sync({ available: false });
  assert.equal(controller.getState().status, 'idle');
});

test('a delayed finish response cannot restore a glow already spent by another tab', async () => {
  const response = deferred<any>();
  const controller = createMiningController({ request: async (body: any) => body.action === 'finish' ? response.promise : { mining: { available: false, active } }, beginMining: () => true });
  await controller.start({ actionId: active.actionId });
  const pending = controller.finish({ actionId: active.actionId });
  controller.sync({ available: true });
  controller.sync({ available: false });
  response.resolve({ mining: { available: true } });
  assert.equal(await pending, false);
  assert.equal(controller.getState().available, false);
  assert.equal(controller.getState().status, 'idle');
});

test('HTTP snapshots captured before a newer owner push cannot overwrite that push', () => {
  const controller = createMiningController({ request: async () => ({ mining: { available: false } }), beginMining: () => true });
  controller.sync({ available: true });
  const launchRevision = controller.getRevision();
  controller.sync({ available: false });
  controller.sync({ available: true }, launchRevision);
  assert.equal(controller.getState().available, false, 'the late launch/profile snapshot must not revive a spent glow');
  const profileRevision = controller.getRevision();
  controller.sync({ available: true });
  controller.sync({ available: false }, profileRevision);
  assert.equal(controller.getState().available, true, 'the late launch/profile snapshot must not hide a new glow');
  controller.sync({ available: false }, controller.getRevision());
  assert.equal(controller.getState().available, false, 'an uncontested response remains authoritative');
});

test('a saved glow is restored and an existing charge does not start another pose', async () => {
  let begun = 0;
  const controller = createMiningController({ request: async () => ({ mining: { available: true } }), beginMining: () => { begun++; return true; } });
  controller.sync({ available: true });
  assert.equal(controller.getState().status, 'reward');
  assert.equal(await controller.start({ actionId: active.actionId }), false);
  assert.equal(begun, 0);
});

test('boat glow is explicitly optional and only a public whitelisted effect survives', () => {
  assert.deepEqual(miningBoatFields(true, false), {});
  assert.deepEqual(miningBoatFields(false, true), {});
  assert.deepEqual(miningBoatFields(true, true), { useMiningGlow: true });
  assert.equal(publicBoatEffect({ effect: 'mining-glow', text: 'private letter' }), 'mining-glow');
  assert.equal(publicBoatEffect({ effect: 'unknown', text: 'private letter' }), undefined);
});

test('repeat mining preserves an existing boat glow and cancellation never invents a new reward',async()=>{
 const sent:any[]=[],rewards:string[]=[];
 const controller=createMiningController({allowRepeat:true,request:async(body:any)=>{sent.push(body);return{mining:{available:true,...(body.action==='start'?{active}:{})}};},beginMining:()=>true,onReward:({actionId})=>rewards.push(actionId)});
 controller.sync({available:true});assert.equal(await controller.start({actionId:active.actionId}),true);
 assert.deepEqual(sent[0],{action:'start',actionId:active.actionId,collectCoin:true});
 assert.equal(controller.getState().available,true);assert.equal(controller.getState().status,'active');
 controller.cancel();await Promise.resolve();assert.equal(controller.getState().available,true);assert.equal(controller.getState().status,'reward');assert.deepEqual(rewards,[]);
 controller.sync({available:true});assert.deepEqual(rewards,[],'an unmarked cancellation push is not a confirmed completion');
});

test('repeat completion uses the confirmed action nonce once even when the glow was already available',async()=>{
 const response=deferred<any>(),rewards:string[]=[];
 const controller=createMiningController({allowRepeat:true,request:async(body:any)=>body.action==='finish'?response.promise:{mining:{available:true,active}},beginMining:()=>true,onReward:({actionId})=>rewards.push(actionId)});
 controller.sync({available:true,completedActionId:active.actionId});assert.deepEqual(rewards,[],'restoring an old receipt cannot replay its animation');
 await controller.start({actionId:active.actionId});const pending=controller.finish({actionId:active.actionId});
 controller.sync({available:true,completedActionId:active.actionId});controller.sync({available:true,completedActionId:active.actionId});
 response.resolve({mining:{available:true}});assert.equal(await pending,true);
 assert.deepEqual(rewards,[active.actionId]);assert.equal(controller.getState().active,null);
});

test('repeat finish can confirm through HTTP alone and old responses never overwrite a newer active cycle',async()=>{
 const old=deferred<any>(),rewards:string[]=[];let cycle=0;
 const next={...active,actionId:'mining-action-2'};
 const controller=createMiningController({allowRepeat:true,request:async(body:any)=>{
  if(body.action==='finish'&&body.actionId===active.actionId)return old.promise;
  if(body.action==='finish')return{mining:{available:true}};
  if(body.action==='start'){cycle++;return{mining:{available:true,active:cycle===1?active:next}};}
  return{mining:{available:true}};
 },beginMining:()=>true,onReward:({actionId})=>rewards.push(actionId)});
 controller.sync({available:true});await controller.start({actionId:active.actionId});const pending=controller.finish({actionId:active.actionId});
 controller.sync({available:true,completedActionId:active.actionId});await controller.start({actionId:next.actionId});
 old.resolve({mining:{available:true}});await pending;
 assert.equal(controller.getState().active?.actionId,next.actionId);assert.equal(controller.getState().status,'active');assert.deepEqual(rewards,[active.actionId]);
 assert.equal(await controller.finish({actionId:next.actionId}),true);assert.deepEqual(rewards,[active.actionId,next.actionId]);
});

test('repeat owner cancellation during finish is silent and a local cancel suppresses a late HTTP celebration',async()=>{
 for(const local of [false,true]){
  const response=deferred<any>(),rewards:string[]=[];
  const controller=createMiningController({allowRepeat:true,request:async(body:any)=>body.action==='finish'?response.promise:{mining:{available:true,active}},beginMining:()=>true,onReward:({actionId})=>rewards.push(actionId)});
  controller.sync({available:true});await controller.start({actionId:active.actionId});const pending=controller.finish({actionId:active.actionId});
  if(local)controller.cancel();else controller.sync({available:true});
  assert.deepEqual(rewards,[]);
  if(local)response.resolve({mining:{available:true}});else response.reject(Error('mining_action_mismatch'));
  await pending;assert.deepEqual(rewards,[]);assert.equal(controller.getState().available,true);
 }
});

test('a repeat start HTTP snapshot cannot revive a glow spent after the matching owner active push',async()=>{
 const response=deferred<any>();
 const controller=createMiningController({allowRepeat:true,request:async()=>response.promise,beginMining:()=>true});
 controller.sync({available:true});const pending=controller.start({actionId:active.actionId});
 controller.sync({available:true,active});controller.sync({available:false,active});
 response.resolve({mining:{available:true,active}});assert.equal(await pending,true);
 assert.equal(controller.getState().available,false);assert.equal(controller.getState().active?.actionId,active.actionId);
});
