import test from 'node:test';
import assert from 'node:assert/strict';
import { creatureClock, creatureHeading, creaturePosition, planCreatureMotion, readCreatureMotion, creatureMoveBlocked, creatureRollBlocked, CREATURE_CLEARANCE, CREATURE_ROUTE_DURATIONS } from '../public/sea/creature-motion.js';

test('the crab faces across each walking segment of its shared path',()=>{
  let movingSamples=0;
  for(let time=0;time<CREATURE_ROUTE_DURATIONS.crab;time+=.025){
    const a=creaturePosition('crab',time),b=creaturePosition('crab',time+.001);
    const dx=b.x-a.x,dz=b.z-a.z,distance=Math.hypot(dx,dz);
    if(distance<1e-6)continue;
    const yaw=creatureHeading('crab',time);
    assert.ok(Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))/distance<.01,'the crab advances along its side axis');
    movingSamples++;
  }
  assert.ok(movingSamples>500);
});

test('the corgi alternates a regular walk with brief bursts along its shared path',()=>{
  const step=.025,bursts:number[]=[];
  let runningFor=0,walkingFor=0,previousSpeed=0;
  for(let time=0;time<CREATURE_ROUTE_DURATIONS.dog;time+=step){
    const a=creaturePosition('dog',time),b=creaturePosition('dog',time+step);
    const speed=Math.hypot(b.x-a.x,b.z-a.z)/step;
    assert.ok(Math.abs(speed-previousSpeed)<.09,'the dog accelerates and slows continuously');
    previousSpeed=speed;
    if(speed>.75)runningFor+=step;
    else {
      if(runningFor)bursts.push(runningFor);
      runningFor=0;
      if(speed>.20)walkingFor+=step;
    }
  }
  assert.ok(bursts.length>=2);
  assert.ok(bursts.every(duration=>duration>.55&&duration<2));
  assert.ok(walkingFor>20);
});

for(const id of ['dog','crab'] as const) test(`${id} stops before an idle visitor for many periods and resumes continuously`,()=>{
  const blocker=creaturePosition(id,7),initial={revision:0,phaseAt:0,clockAt:0,stopAt:null};
  const state=planCreatureMotion(id,initial,0,[blocker]);
  assert.notEqual(state.stopAt,null);assert.ok(state.stopAt!<7);
  for(let now=0;now<140;now+=.017){const p=creaturePosition(id,creatureClock(state,now));assert.ok(Math.hypot(p.x-blocker.x,p.z-blocker.z)>=CREATURE_CLEARANCE-1e-6);}
  const phase=creatureClock(state,140),resumed=planCreatureMotion(id,state,140,[]);
  assert.equal(creatureClock(resumed,140),phase);assert.equal(creatureClock(resumed,141),phase+1);
  assert.equal(resumed.stopAt,null);assert.ok(resumed.revision>state.revision);
});

test('full-period prediction finds a blocker beyond a short lookahead',()=>{
 const initial={revision:0,phaseAt:0,clockAt:0,stopAt:null};
 const p=creaturePosition('dog',21); const state=planCreatureMotion('dog',initial,0,[{x:p.x-.88,z:p.z}]);
 assert.ok(state.stopAt!>10 && state.stopAt!<34);
});

test('action hold uses real time, survives recomputation, then resumes from the same phase',()=>{
 const initial={revision:0,phaseAt:0,clockAt:0,stopAt:null};
 const held=planCreatureMotion('dog',initial,10,[],13.2);
 assert.equal(creatureClock(held,10),10);assert.equal(creatureClock(held,13.2),10);assert.equal(creatureClock(held,14.2),11);
 const replanned=planCreatureMotion('dog',held,11,[]);
 assert.equal(creatureClock(replanned,12),10);assert.equal(creatureClock(replanned,14.2),11);
});

test('wire and hibernation clocks round-trip and reject invalid or stale revisions',()=>{
 const value={revision:4,phaseAt:6,clockAt:10,stopAt:20};
 assert.deepEqual(readCreatureMotion(JSON.parse(JSON.stringify(value))),value);
 assert.equal(readCreatureMotion(value,4),null);assert.equal(readCreatureMotion({...value,revision:3},4),null);
 for(const changed of [{stopAt:9},{phaseAt:NaN},{revision:.5},{clockAt:-1},{stopAt:Infinity},{injected:1}])assert.equal(readCreatureMotion({...value,...changed}),null);
 for(const t of [0,10,15,20,1000])assert.equal(creatureClock(value,t),creatureClock(readCreatureMotion(value),t));
});

test('swept guest guard blocks crossing, admits pet distance and lets legacy overlap escape',()=>{
 const p=creaturePosition('dog',0),states={dog:{revision:0,phaseAt:0,clockAt:0,stopAt:0}};
 assert.equal(creatureMoveBlocked({x:p.x-2,z:p.z},{x:p.x+2,z:p.z},states,0),true);
 assert.equal(creatureMoveBlocked({x:p.x,z:p.z+1},{x:p.x,z:p.z+.82},states,0),false);
 assert.equal(creatureMoveBlocked(p,{x:p.x,z:p.z+1},states,0),false);
 assert.equal(creatureMoveBlocked({x:p.x,z:p.z+.2},p,states,0),true);
});

test('two blockers produce an order-independent stop and cannot release one another',()=>{
 const guests=[creaturePosition('dog',7),creaturePosition('dog',24)];
 const first=planCreatureMotion('dog',null,0,guests),reversed=planCreatureMotion('dog',null,0,[...guests].reverse());
 assert.deepEqual(first,reversed);
 const phase=creatureClock(first,80),still=planCreatureMotion('dog',first,80,guests);
 assert.equal(creatureClock(still,160),phase);
 const cleared=planCreatureMotion('dog',still,160,[]);assert.equal(creatureClock(cleared,160),phase);
});


for(const id of ['dog','crab'] as const)for(const offset of [0,.4])test(`${id} legacy ball overlap at offset ${offset} can escape only away from its forecast corridor`,()=>{
  const phase=id==='dog'?17:0,now=20;
  const states={[id]:{revision:1,phaseAt:phase,clockAt:now,stopAt:now}};
  const animal=creaturePosition(id,phase),direction=id==='dog'?{x:0,z:-1}:{x:-1,z:0};
  const start={x:animal.x+direction.x*offset,z:animal.z+direction.z*offset};
  assert.equal(creatureRollBlocked(start,states,now),true);
  for(let step=1;step<=24;step++){
    const point={x:start.x+direction.x*step*.09,z:start.z+direction.z*step*.09};
    assert.equal(creatureRollBlocked(point,states,now,start),false,'an outward roll must leave an existing overlap');
    assert.equal(creatureRollBlocked(point,JSON.parse(JSON.stringify(states)),now+100,start),false,'a stopped NPC has the same escape corridor after room sleep');
  }
  assert.equal(creatureRollBlocked({x:start.x-direction.x*.09,z:start.z-direction.z*.09},states,now,start),true,'an inward step into the current or forecast corridor is rejected');
  if(offset){
    assert.equal(creatureRollBlocked({x:start.x-direction.x*1.5,z:start.z-direction.z*1.5},states,now,start),true,'an endpoint on the other side cannot excuse crossing through the NPC');
  }
});

test('separated ball reservations retain normal forward blocking and cannot acquire overlap escape',()=>{
  const states={dog:{revision:1,phaseAt:17,clockAt:20,stopAt:20}};
  const start={x:3.4,z:4.4};
  for(let step=1;step<=24;step++){
    const point={x:start.x,z:start.z+step*.09};
    assert.equal(creatureRollBlocked(point,states,20,start),creatureRollBlocked(point,states,20));
  }
  const animal=creaturePosition('dog',17);
  assert.equal(creatureRollBlocked(animal,states,20,start),true);
});

test('long shared routes cover clear sand and forecast silent guests for a full circuit', async()=>{
 const {isStandable}=await import('../public/sea/harbor-layout.js');
 for(const id of ['dog','crab'] as const){
  const period=CREATURE_ROUTE_DURATIONS[id];assert.ok(period>34);
  const points=[];for(let t=0;t<period;t+=.05){const p=creaturePosition(id,t);points.push(p);assert.ok(isStandable(p.x,p.z));for(let a=0;a<8;a++)assert.ok(isStandable(p.x+.3*Math.cos(a*Math.PI/4),p.z+.3*Math.sin(a*Math.PI/4)));assert.ok(Math.hypot(p.x+5.3,p.z-6.8)>1.05);assert.ok(Math.hypot(p.x-8.1,p.z-9.2)>1.08);}
  assert.ok(Math.max(...points.map(p=>p.z))-Math.min(...points.map(p=>p.z))>5);
  const blocker=creaturePosition(id,period*.7),state=planCreatureMotion(id,null,0,[blocker]);assert.notEqual(state.stopAt,null);
  for(let t=0;t<period*2;t+=.1){const p=creaturePosition(id,creatureClock(state,t));assert.ok(Math.hypot(p.x-blocker.x,p.z-blocker.z)>=CREATURE_CLEARANCE-1e-6);}
 }
});
