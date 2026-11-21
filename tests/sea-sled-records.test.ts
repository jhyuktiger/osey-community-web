import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom, handleSeaRequest } from '../worker/sea-room.ts';
import { SLED_COURSE } from '../public/sea/sled-course.js';
import { SLED_RACE, sampleSledRace } from '../public/sea/sled-race.js';
import { readSledRecord, readSledChallenge, sampleSledGhost } from '../public/sea/sled-records.js';

const ROOM='11111111-1111-4111-8111-111111111111';
function fixture(){
  const db=new DatabaseSync(':memory:'),sockets:any[]=[];
  const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...bindings:(string|number)[]):T[]{const statement=db.prepare(query);if(statement.columns().length)return statement.all(...bindings) as T[];statement.run(...bindings);return[];}},transactionSync<T>(fn:()=>T):T{db.exec('BEGIN');try{const value=fn();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:any)=>sockets.push(socket)};
  let room=new SeaRoom(ctx),now=10000;const realNow=Date.now;Date.now=()=>now;
  const call=(id:string,path='/sled',body?:unknown)=>room.fetch(new Request('https://sea.internal'+path,{method:body===undefined?'GET':'POST',headers:{'x-sea-guest-id':id,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}));
  const send=(socket:any,type:string,payload={})=>room.webSocketMessage(socket,JSON.stringify({type,...payload}));
  const latest=(socket:any,type:string)=>socket.messages.map((message:string)=>JSON.parse(message)).filter((event:any)=>event.type===type).at(-1);
  const guest=async(char:string,x=SLED_COURSE.approach.x)=>{const id=char.repeat(64),response=await call(id,'/session',{}),{me}=await response.json();const socket={messages:[] as string[],data:{player:{...me,...SLED_COURSE.approach,x,rotation:0,moving:false},lastPoseAt:now,windowAt:now,messages:0,sledCourseRevision:2},send(message:string){this.messages.push(message);},close(){},serializeAttachment(value:any){this.data=structuredClone(value);},deserializeAttachment(){return structuredClone(this.data);}};sockets.push(socket);return{id,socket};};
  return{db,ctx,call,send,latest,guest,get room(){return room;},setNow(value:number){now=value;},advance(ms:number){now+=ms;},reload(){room=new SeaRoom(ctx);},close(){Date.now=realNow;db.close();}};
}

test('a server-completed personal best survives reload, expired results, duplicate settlement and recovery aliases',async()=>{
 const f=fixture();try{
  const {id,socket}=await f.guest('a');
  const empty=await f.call(id);assert.equal(empty.status,200);assert.deepEqual(await empty.json(),{best:null,inbox:{revision:0,unreadCount:0,entries:[]}});
  f.send(socket,'sled-start');const race=f.latest(socket,'sled-race').race;
  assert.deepEqual(await(await f.call(id)).json(),{best:null,inbox:{revision:0,unreadCount:0,entries:[]}},'starting and client clocks never grant a result');
  f.advance(15000);await f.room.alarm();const result=f.latest(socket,'sled-result');
  assert.equal(result.results[0].isPersonalBest,true);
  const {best}=await(await f.call(id)).json();assert.equal(best.timeMs,result.results[0].timeMs);assert.equal(best.courseRevision,2);
  assert.equal(best.race.riders.length,1);assert.equal(best.race.riders[0].playerId,'sled-record-0');
  assert.equal(best.race.startedAt,0);assert.equal(best.recordedAt,race.startedAt);
  f.advance(120000);f.reload();await f.room.alarm();await f.room.alarm();
  assert.deepEqual((await(await f.call(id)).json()).best,best);
  const alias='b'.repeat(64);f.db.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(alias,id);
  assert.deepEqual((await(await f.call(alias)).json()).best,best,'recovered credentials read the original canonical record');
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_bests').get()!.n,1);
 }finally{f.close();}
});

test('two-racer bests retain both authoritative input paths for collision-accurate ghosts',async()=>{
 const f=fixture();try{
  const a=await f.guest('a',-11.8),b=await f.guest('b',-8.2);
  f.send(a.socket,'sled-ready');f.send(b.socket,'sled-ready');
  f.advance(2400);f.send(a.socket,'sled-steer',{direction:1});f.send(b.socket,'sled-steer',{direction:-1});
  const race=f.latest(a.socket,'sled-race').race;
  f.advance(15000);await f.room.alarm();
  for(const actor of[a,b]){const {best}=await(await f.call(actor.id)).json();assert.ok(best);assert.equal(best.race.mode,'race');assert.equal(best.race.riders.length,2);const original=sampleSledRace(race,SLED_RACE.maxMs).find(row=>row.playerId===actor.id)!;const replay=sampleSledRace(best.race,SLED_RACE.maxMs).find(row=>row.slot===best.riderSlot)!;assert.equal(best.timeMs,Math.round(original.finishMs!-SLED_RACE.goMs));assert.equal(replay.finishMs,original.finishMs);}
 }finally{f.close();}
});

test('immutable opaque challenge links can be retried and ridden by multiple friends while their owner is offline',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a');f.send(owner.socket,'sled-start');f.advance(15000);await f.room.alarm();
  const created=await f.call(owner.id,'/sled',{action:'create-challenge'});assert.equal(created.status,200);const {challenge}=await created.json();assert.match(challenge.token,/^[a-f0-9]{32}$/);
  assert.deepEqual((await(await f.call(owner.id,'/sled',{action:'create-challenge'})).json()).challenge,challenge);
  assert.equal(JSON.stringify(challenge).includes(owner.id),false,'link payload contains no identities or letters');
  f.ctx.getWebSockets().splice(0);f.reload();
  for(const char of['b','c']){
   const friend=await f.guest(char);const opened=await f.call(friend.id,'/sled',{action:'open-challenge',token:challenge.token});assert.equal(opened.status,200);assert.equal((await opened.json()).challenge.isOwner,false);
   f.send(friend.socket,'sled-challenge',{token:challenge.token,timeMs:1});assert.equal(f.latest(friend.socket,'sled-race'),undefined,'client scores make the request malformed');
   f.send(friend.socket,'sled-challenge',{token:challenge.token});const race=f.latest(friend.socket,'sled-race').race;
   assert.equal(race.mode,'solo');assert.equal(race.riders.length,1);assert.deepEqual(race.ghost.record,challenge.record);
   f.advance(15000);await f.room.alarm();const result=f.latest(friend.socket,'sled-result');assert.equal(result.ghost.timeMs,challenge.record.timeMs);assert.equal(result.ghost.deltaMs,result.results[0].timeMs-challenge.record.timeMs);f.ctx.getWebSockets().splice(0);
  }
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_challenges').get()!.n,1);
 }finally{f.close();}
});

test('challenge requests preserve another rider’s lobby, validate tokens and expire after seven days',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a');f.send(owner.socket,'sled-start');f.advance(15000);await f.room.alarm();
  const {challenge}=await(await f.call(owner.id,'/sled',{action:'create-challenge'})).json();f.ctx.getWebSockets().splice(0);
  const a=await f.guest('b',-11.8),b=await f.guest('c',-8.2);f.send(a.socket,'sled-ready');const lobby=f.latest(a.socket,'sled-lobby');
  f.send(b.socket,'sled-challenge',{token:challenge.token});assert.equal(f.latest(b.socket,'sled-blocked').reason,'busy');assert.deepEqual(f.latest(a.socket,'sled-lobby'),lobby);
  for(const token of['../boats','a'.repeat(33),{},null,'A'.repeat(32)])assert.equal((await f.call(b.id,'/sled',{action:'open-challenge',token})).status,400);
  assert.equal((await f.call(b.id,'/sled',{action:'open-challenge',token:'f'.repeat(32)})).status,404);
  f.setNow(challenge.expiresAt);assert.equal((await f.call(b.id,'/sled',{action:'open-challenge',token:challenge.token})).status,410);
  f.send(b.socket,'sled-challenge',{token:challenge.token});assert.equal(f.latest(b.socket,'sled-blocked').reason,'expired');
 }finally{f.close();}
});

test('record routes reject forged scores and gateway query, method and origin bypasses',async()=>{
 const f=fixture();try{
  const a=await f.guest('a');for(const body of[{action:'save',timeMs:1},{action:'create-challenge',timeMs:1},{action:'create-challenge',race:{}},{action:'open-challenge',token:'a'.repeat(32),ownerId:a.id}])assert.equal((await f.call(a.id,'/sled',body)).status,400);
  assert.equal((await f.call(a.id,'/sled',{action:'create-challenge'})).status,404);
  let forwarded='';const env={SEA_ROOMS:{idFromName:(name:string)=>name,get:()=>({fetch:async(request:Request)=>{forwarded=new URL(request.url).pathname;return new Response('{}',{headers:{'Content-Type':'application/json'}});}})}};
  const request=(suffix='',method='GET',origin='https://osey.app')=>handleSeaRequest(new Request(`https://osey.app/api/sea/rooms/${ROOM}/sled${suffix}`,{method,headers:{Origin:origin,Cookie:'osey_sea_guest='+ 'a'.repeat(64),'Content-Type':'application/json'},...(method==='POST'?{body:'{"action":"create-challenge"}'}:{})}),env);
  assert.equal((await request()).status,200);assert.equal(forwarded,'/sled');assert.equal((await request('','POST')).status,200);assert.equal((await request('?token=a')).status,400);assert.equal((await request('','DELETE')).status,405);assert.equal((await request('','POST','https://other.test')).status,403);
 }finally{f.close();}
});

test('a faster finish replaces only the best row while an issued challenge keeps its original ride',async()=>{
 const f=fixture();try{
  const actor=await f.guest('a');f.send(actor.socket,'sled-start');f.advance(2400);f.send(actor.socket,'sled-steer',{direction:1});f.advance(15000);await f.room.alarm();
  const first=(await(await f.call(actor.id)).json()).best;const {challenge}=await(await f.call(actor.id,'/sled',{action:'create-challenge'})).json();
  actor.socket.data.player={...actor.socket.data.player,...SLED_COURSE.approach,moving:false};f.send(actor.socket,'sled-start');const secondRace=f.latest(actor.socket,'sled-race').race;
  f.advance(3000);f.reload();f.advance(12000);await f.room.alarm();
  const second=(await(await f.call(actor.id)).json()).best;assert.ok(second.timeMs<first.timeMs);assert.equal(second.recordedAt,secondRace.startedAt);
  const old=(await(await f.call(actor.id,'/sled',{action:'open-challenge',token:challenge.token})).json()).challenge;assert.deepEqual(old,challenge);
  const newest=(await(await f.call(actor.id,'/sled',{action:'create-challenge'})).json()).challenge;assert.notEqual(newest.token,challenge.token);assert.equal(newest.record.timeMs,second.timeMs);
  actor.socket.data.player={...actor.socket.data.player,...SLED_COURSE.approach,moving:false};f.send(actor.socket,'sled-start');f.advance(15000);await f.room.alarm();
  assert.deepEqual((await(await f.call(actor.id)).json()).best,second,'an equal or slower run cannot replace the saved path');assert.equal(f.latest(actor.socket,'sled-result').results[0].isPersonalBest,false);
 }finally{f.close();}
});

test('two tabs recover one challenge ride and the ghost retains the recorded two-rider contact path',async()=>{
 const f=fixture();try{
  const a=await f.guest('a',-11.8),b=await f.guest('b',-8.2);f.send(a.socket,'sled-ready');f.send(b.socket,'sled-ready');f.advance(2400);f.send(a.socket,'sled-steer',{direction:1});f.send(b.socket,'sled-steer',{direction:-1});f.advance(15000);await f.room.alarm();
  const {challenge}=await(await f.call(a.id,'/sled',{action:'create-challenge'})).json();f.ctx.getWebSockets().splice(0);
  const friend=await f.guest('c');f.send(friend.socket,'sled-challenge',{token:challenge.token});const race=f.latest(friend.socket,'sled-race').race;
  const alias={...friend.socket,messages:[] as string[],data:structuredClone(friend.socket.data)};f.ctx.acceptWebSocket(alias);
  f.advance(2600);f.send(alias,'sled-challenge',{token:challenge.token});assert.deepEqual(f.latest(alias,'sled-race').race,race,'retry reuses the active server clock');
  f.reload();f.send(alias,'sled-challenge',{token:challenge.token});assert.deepEqual(f.latest(alias,'sled-race').race.ghost,challenge.isOwner?{token:challenge.token,record:challenge.record,expiresAt:challenge.expiresAt}:null);
  for(const at of[0,1700,5000,12000]){const ghost=sampleSledGhost(race.ghost,at)!;const original=sampleSledRace(challenge.record.race,at).find(row=>row.slot===challenge.record.riderSlot)!;assert.deepEqual(ghost,original);}
  f.advance(15000);await f.room.alarm();assert.deepEqual(f.latest(alias,'sled-result'),f.latest(friend.socket,'sled-result'));assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_bests WHERE ownerId = ?').get(friend.id)!.n,1);
 }finally{f.close();}
});

test('legacy and malformed checkpoint races never become current-course bests',async()=>{
 for(const revision of[undefined,1,3,2]){const f=fixture();try{
  const actor=await f.guest('a');f.send(actor.socket,'sled-start');const race=f.latest(actor.socket,'sled-race').race;
  if(revision===undefined)delete race.courseRevision;else race.courseRevision=revision;
  if(revision===2)race.riders[0].inputs=[{at:2400,direction:7}];
  f.db.prepare('UPDATE sea_sled_activity SET value = ? WHERE slot = 1').run(JSON.stringify({race,lobby:{waitingId:null,expiresAt:null}}));f.reload();f.advance(15000);await f.room.alarm();
  assert.deepEqual((await(await f.call(actor.id)).json()).best,null);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_bests').get()!.n,0);
 }finally{f.close();}}
});

test('record parsing rejects forged time, oversized inputs and stale courses and strips unrelated fields',async()=>{
 const f=fixture();try{
  const a=await f.guest('a');f.send(a.socket,'sled-start');f.advance(15000);await f.room.alarm();const {best}=await(await f.call(a.id)).json();
  for(const mutation of[(v:any)=>v.timeMs=1,(v:any)=>v.courseRevision=1,(v:any)=>v.race.riders[0].inputs=Array(161).fill({at:2400,direction:1}),(v:any)=>v.race.riders[0].from.x=999,(v:any)=>v.race.riders[0].inputs=[{at:2401,direction:1}]]){const value=structuredClone(best);mutation(value);assert.equal(readSledRecord(value),null);}
  const extra=structuredClone(best);extra.text='PRIVATE LETTER';extra.race.riders[0].nickname='PRIVATE';assert.deepEqual(readSledRecord(extra),best);
  assert.equal(readSledChallenge({token:'a'.repeat(32),expiresAt:Infinity,record:best}),null);assert.equal(sampleSledGhost({token:'invalid',record:best},5000),null);
 }finally{f.close();}
});

test('challenge storage caps unexpired links and reclaims them after their lifetime',async()=>{
 const f=fixture();try{
  const a=await f.guest('a');f.send(a.socket,'sled-start');f.advance(15000);await f.room.alarm();const {best}=await(await f.call(a.id)).json();
  const insert=f.db.prepare('INSERT INTO sea_sled_challenges(token,ownerId,recordedAt,record,expiresAt) VALUES(?,?,?,?,?)');
  for(let index=0;index<8;index++)insert.run(index.toString(16).padStart(32,'0'),a.id,index,JSON.stringify(best),99999999);
  assert.equal((await f.call(a.id,'/sled',{action:'create-challenge'})).status,409);
  f.setNow(99999999);assert.equal((await f.call(a.id,'/sled',{action:'create-challenge'})).status,200);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_challenges').get()!.n,1);
 }finally{f.close();}
});

for(const originalMode of['solo','offset-solo','race-left','race-right'])test(`a ${originalMode} record keeps the same physical start and zero-steer time for its challenger`,async()=>{
 const f=fixture();try{
  const left=await f.guest('a',-11.8);let owner=left;
  if(originalMode.startsWith('race')){
   const right=await f.guest('b',-8.2);f.send(left.socket,'sled-ready');f.send(right.socket,'sled-ready');if(originalMode==='race-right')owner=right;
  }else{
   if(originalMode==='offset-solo'){const blocker=await f.guest('b');Object.assign(blocker.socket.data.player,SLED_COURSE.start);}
   f.send(owner.socket,'sled-start');
  }
  const originalRace=f.latest(owner.socket,'sled-race').race;
  if(originalMode==='solo')assert.equal(originalRace.riders[0].start,undefined,'an ordinary solo still uses its original center start');
  if(originalMode==='offset-solo')assert.deepEqual(originalRace.riders[0].start,SLED_RACE.starts[0]);
  f.advance(15000);await f.room.alarm();const {challenge}=await(await f.call(owner.id,'/sled',{action:'create-challenge'})).json();
  const originalRecord=structuredClone(challenge.record),target=originalRecord.race.riders[originalRecord.riderSlot];
  const targetStart=target.start??(originalRecord.race.mode==='solo'?SLED_COURSE.start:SLED_RACE.starts[originalRecord.riderSlot]);
  f.ctx.getWebSockets().splice(0);const friend=await f.guest('c');f.send(friend.socket,'sled-challenge',{token:challenge.token});
  const race=f.latest(friend.socket,'sled-race').race,liveStart=race.riders[0].start;
  assert.deepEqual(liveStart??SLED_COURSE.start,targetStart,'a challenge uses the exact recorded gate without a terrain-dependent handicap');
  const live=sampleSledRace(race,SLED_RACE.goMs)[0],ghost=sampleSledGhost(race.ghost,SLED_RACE.goMs)!;assert.equal(live.x,ghost.x);assert.equal(live.z,ghost.z);
  assert.deepEqual(race.ghost.record,originalRecord,'the stored path is never shifted for presentation');
  f.advance(15000);await f.room.alarm();const result=f.latest(friend.socket,'sled-result');assert.equal(result.ghost.timeMs,originalRecord.timeMs);assert.equal(result.results[0].timeMs,originalRecord.timeMs,'identical zero-steer physics give exactly the recorded time');
  assert.deepEqual((await(await f.call(owner.id,'/sled',{action:'open-challenge',token:challenge.token})).json()).challenge.record,originalRecord,'starting and finishing the challenge leaves its original score and full replay intact');
 }finally{f.close();}
});

test('an occupied recorded gate blocks the challenge while ordinary solo keeps its normal fallback',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a');f.send(owner.socket,'sled-start');f.advance(15000);await f.room.alarm();const {challenge}=await(await f.call(owner.id,'/sled',{action:'create-challenge'})).json();
  f.ctx.getWebSockets().splice(0);const friend=await f.guest('b',-11.8),blocker=await f.guest('c');Object.assign(blocker.socket.data.player,SLED_COURSE.start);
  f.send(friend.socket,'sled-challenge',{token:challenge.token});assert.equal(f.latest(friend.socket,'sled-race'),undefined);assert.equal(f.latest(friend.socket,'sled-blocked').reason,'busy','a challenge never trades a blocked start for a slower gate');
  f.send(friend.socket,'sled-start');const race=f.latest(friend.socket,'sled-race').race;assert.deepEqual(race.riders[0].start,SLED_RACE.starts[0],'ordinary solo keeps its existing gate fallback');assert.equal(race.ghost,undefined);
 }finally{f.close();}
});
