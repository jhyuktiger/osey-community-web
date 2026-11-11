import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom, handleSeaRequest } from '../worker/sea-room.ts';
import { seaPose } from '../worker/sea-core.ts';
import { MINING_SITE } from '../public/sea/mining-rules.js';

const ROOM='33333333-3333-4333-8333-333333333333';
const ACTION='11111111-1111-4111-8111-111111111111';
const OTHER_ACTION='22222222-2222-4222-8222-222222222222';
const point={x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0,moving:false};

// Exercise the real gateway, SQLite transactions and room methods. Only the
// platform socket transport and wall clock are replaced by this local fixture.
async function fixture() {
  const db=new DatabaseSync(':memory:'),sockets:any[]=[],originalNow=Date.now;
  let now=10000;
  Date.now=()=>now;
  const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{
    const statement=db.prepare(query);
    if(statement.columns().length)return statement.all(...values) as T[];
    statement.run(...values);return [];
  }},transactionSync<T>(fn:()=>T):T{db.exec('BEGIN');try{const value=fn();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:any)=>sockets.push(socket)};
  let room=new SeaRoom(ctx);
  const env={SEA_ROOMS:{idFromName:(name:string)=>name,get:()=>({fetch:(request:Request)=>room.fetch(request)})}};
  const call=(path:string,body?:unknown,cookie?:string,method='POST',extra:Record<string,string>={})=>handleSeaRequest(new Request(`https://osey.app/api/sea${path}`,{method,headers:{Origin:'https://osey.app',...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
  const session=await call('/session',{roomId:ROOM}),cookie=session.headers.getSetCookie().map(value=>value.split(';')[0]).join('; '),owner=await session.json();
  const peerSession=await call('/session',{roomId:ROOM}),peerCookie=peerSession.headers.getSetCookie().map(value=>value.split(';')[0]).join('; '),peer=await peerSession.json();
  const socket=(profile:any,pose:Record<string,unknown>)=>{
    const actor={data:{player:{...profile,...pose},lastPoseAt:now,windowAt:now,messages:0} as any,events:[] as any[],socket:null as any};
    actor.socket={send:(raw:string)=>actor.events.push(JSON.parse(raw)),close(){},deserializeAttachment:()=>structuredClone(actor.data),serializeAttachment:(value:any)=>{actor.data=structuredClone(value);}};
    sockets.push(actor.socket);return actor;
  };
  const a=socket(owner.me,point),b=socket(peer.me,{x:8,z:8,rotation:0,moving:false});
  const mining=(action:string,actionId:unknown=ACTION,extra:Record<string,unknown>={})=>call(`/rooms/${ROOM}/mining`,{action,actionId,...extra},cookie);
  const pose=(extra:Record<string,unknown>={})=>room.webSocketMessage(a.socket,JSON.stringify({type:'pose',...point,...extra}));
  return {db,ctx,sockets,a,b,owner,peer,cookie,peerCookie,call,mining,pose,advance:(ms:number)=>{now+=ms;},reload:()=>{room=new SeaRoom(ctx);},room:()=>room,
    state:async()=> (await(await call('/session',{roomId:ROOM},cookie)).json()).mining,
    close:()=>{Date.now=originalNow;db.close();}};
}

test('mine pose validation requires a nearby UUID action and strips movement metadata',()=>{
  const parsed=seaPose({...point,action:'mine',actionId:ACTION,actionProgress:.7,moving:true,running:true,seatId:'forged',emote:'wave'});
  assert.deepEqual(parsed,{...point,action:'mine',actionId:ACTION,actionProgress:.7});
  for(const extra of [{actionId:undefined},{actionId:'forged'},{x:4,z:5},{actionProgress:NaN},{actionProgress:2}])assert.equal(seaPose({...point,action:'mine',actionId:ACTION,actionProgress:0,...extra}),undefined);
});

test('mining gateway enforces origin, session, method and exact action fields',async()=>{
  const f=await fixture();try{
    assert.equal((await f.call(`/rooms/${ROOM}/mining`,{action:'start',actionId:ACTION})).status,401);
    assert.equal((await f.call(`/rooms/${ROOM}/mining`,{action:'start',actionId:ACTION},f.cookie,'POST',{Origin:'https://evil.test'})).status,403);
    assert.equal((await f.call(`/rooms/${ROOM}/mining`,undefined,f.cookie,'GET')).status,405);
    for(const body of [{action:'reward',actionId:ACTION},{action:['start'],actionId:ACTION},{action:['finish'],actionId:ACTION},{action:null,actionId:ACTION},{action:'start',actionId:'bad'},{action:'start',actionId:ACTION,available:true},{action:'finish',actionId:ACTION,startedAt:0}])assert.equal((await f.call(`/rooms/${ROOM}/mining`,body,f.cookie)).status,400);
    assert.deepEqual(await f.state(),{available:false});
  }finally{f.close();}
});

test('only a live nearby standing guest starts one authoritative eight-second action',async()=>{
  const f=await fixture();try{
    f.a.data.player.x=5;assert.equal((await f.mining('start')).status,409);
    f.a.data.player={...f.a.data.player,...point,action:'jump',actionProgress:.1};assert.equal((await f.mining('start')).status,409);
    f.a.data.player={...f.a.data.player,action:'sit',seatId:'harbor-left-1'};assert.equal((await f.mining('start')).status,409);
    delete f.a.data.player.action;delete f.a.data.player.actionProgress;
    f.advance(5000);assert.equal((await f.mining('start')).status,409,'silent stale sockets are not live');
    f.pose();
    const response=await f.mining('start'),value=await response.json();assert.equal(response.status,200);
    assert.deepEqual(value,{mining:{available:false,active:{actionId:ACTION,startedAt:15000,endsAt:23000}}});
    f.advance(100);assert.deepEqual(await(await f.mining('start')).json(),value,'duplicate start cannot reset its timer');
    assert.equal((await f.mining('start',OTHER_ACTION)).status,409,'a second nonce cannot replace active work');
    assert.equal(f.b.events.some(event=>event.type==='mining-reward'),false,'owner state must never reach a different guest');
  }finally{f.close();}
});

test('a legacy standing checkpoint inside the new rock cannot start mining from inside its physical body',async()=>{
  const f=await fixture();try{
    f.a.data.player.x=MINING_SITE.x;f.a.data.player.z=MINING_SITE.z;
    assert.equal((await f.mining('start')).status,409);
    assert.deepEqual(await f.state(),{available:false});
  }finally{f.close();}
});

test('mine packets require the active nonce and use bounded server time instead of client progress',async()=>{
  const f=await fixture();try{
    f.pose({action:'mine',actionId:ACTION,actionProgress:1});assert.equal(f.a.data.player.action,undefined);
    await f.mining('start');f.advance(2000);
    f.pose({action:'mine',actionId:OTHER_ACTION,actionProgress:1});assert.equal(f.a.data.player.action,undefined);
    f.pose({action:'mine',actionId:ACTION,actionProgress:1,moving:true,running:true});
    assert.equal(f.a.data.player.action,'mine');assert.equal(f.a.data.player.actionProgress,.25);assert.equal(f.a.data.player.moving,false);assert.equal(f.a.data.player.running,undefined);
    f.advance(9000);f.pose({action:'mine',actionId:ACTION,actionProgress:0});assert.equal(f.a.data.player.actionProgress,1);
    const peer=f.b.events.filter(event=>event.type==='pose').at(-1).player;assert.equal(peer.actionProgress,1);assert.equal(Object.hasOwn(peer,'available'),false);
  }finally{f.close();}
});

test('finish requires elapsed time and the same live nearby mine pose, then remains idempotent',async()=>{
  const f=await fixture();try{
    assert.equal((await f.mining('finish')).status,409);
    await f.mining('start');f.pose({action:'mine',actionId:ACTION,actionProgress:1});
    assert.equal((await f.mining('finish')).status,409);
    f.advance(8000);assert.equal((await f.mining('finish',OTHER_ACTION)).status,409);
    assert.equal((await f.mining('finish')).status,409,'stale mine pose cannot finish in the background');
    f.pose({action:'mine',actionId:ACTION,actionProgress:0});
    const response=await f.mining('finish');assert.equal(response.status,200);assert.deepEqual(await response.json(),{mining:{available:true}});
    assert.deepEqual(await(await f.mining('finish')).json(),{mining:{available:true}});
    const refreshed=await f.state();assert.deepEqual(refreshed,{available:true});
    assert.equal(f.b.events.some(event=>event.type==='mining-reward'),false);assert.deepEqual(f.a.events.filter(event=>event.type==='mining-reward').at(-1),{type:'mining-reward',mining:{available:true}});
    assert.deepEqual(f.a.events.filter(event=>event.type==='mining-reward'&&event.completedActionId),[{type:'mining-reward',mining:{available:true},completedActionId:ACTION}],'only the fresh finish announces a completion token');
    assert.deepEqual(await(await f.mining('start',OTHER_ACTION)).json(),{mining:{available:true}},'charges never stack');
  }finally{f.close();}
});

test('cancel, moving away and last disconnect clear active work without rewarding or losing an existing charge',async()=>{
  const f=await fixture();try{
    await f.mining('start');assert.equal((await f.mining('cancel',OTHER_ACTION)).status,409);
    assert.deepEqual(await(await f.mining('cancel')).json(),{mining:{available:false}});
    assert.equal((await f.mining('finish')).status,409);
    await f.mining('start',OTHER_ACTION);f.pose({action:'mine',actionId:OTHER_ACTION,actionProgress:0});f.advance(100);f.pose({x:point.x+.2,moving:true});
    assert.deepEqual(await f.state(),{available:false});
    await f.mining('start',crypto.randomUUID());
    f.room().webSocketClose(f.a.socket,1000,'closed',true);f.sockets.splice(0,1);f.advance(9000);
    assert.deepEqual(await f.state(),{available:false});
    f.reload();assert.deepEqual(await f.state(),{available:false});
  }finally{f.close();}
});

async function earn(f:Awaited<ReturnType<typeof fixture>>,actionId=ACTION){
  assert.equal((await f.mining('start',actionId)).status,200);f.advance(8000);f.pose({action:'mine',actionId,actionProgress:0});
  assert.equal((await f.mining('finish',actionId)).status,200);
}

test('glow boat validates before atomic single-charge spending, survives refresh and keeps letters private',async()=>{
  const f=await fixture();try{
    await earn(f);
    assert.deepEqual(await(await f.mining('cancel',OTHER_ACTION)).json(),{mining:{available:true}},'cancellation cannot discard an earned charge');
    const boatPath=`/rooms/${ROOM}/boats`;
    for(const body of [{text:'x'.repeat(81),useMiningGlow:true},{color:'bad',useMiningGlow:true},{useMiningGlow:'true'}])assert.equal((await f.call(boatPath,body,f.cookie)).status,400);
    assert.deepEqual(await f.state(),{available:true});
    const plain=await(await f.call(boatPath,{text:'plain'},f.cookie)).json();assert.equal(plain.boat.effect,undefined);assert.deepEqual(plain.mining,{available:true});
    const draft={launchId:crypto.randomUUID(),text:'SYNTHETIC PRIVATE LETTER',color:'mint',useMiningGlow:true};
    const launched=await f.call(boatPath,draft,f.cookie),result=await launched.json();
    assert.equal(launched.status,201);assert.equal(result.boat.effect,'mining-glow');assert.deepEqual(result.mining,{available:false});
    const retry=await f.call(boatPath,draft,f.cookie);
    assert.equal(retry.status,200);
    assert.deepEqual(await retry.json(),result,'retry succeeds even after the first request spent the glow');
    assert.equal(f.b.events.filter(event=>event.type==='boat-upsert'&&event.boat.id===result.boat.id).length,1,'retry does not broadcast another launch');
    assert.equal((await f.call(boatPath,{text:'again',useMiningGlow:true},f.cookie)).status,409);
    assert.deepEqual(await(await f.mining('finish')).json(),{mining:{available:false}},'replaying completion after spending never creates a new charge');
    assert.deepEqual(await(await f.mining('start')).json(),{mining:{available:false}},'same completed start cannot turn into another timed grant');
    assert.equal((await f.mining('start',OTHER_ACTION)).status,200);
    assert.equal((await f.mining('finish')).status,409,'an older finish cannot complete a fresh nonce');
    f.pose({action:'mine',actionId:OTHER_ACTION,actionProgress:1});
    assert.equal((await f.mining('finish',OTHER_ACTION)).status,409,'a new start always needs another full timed action');
    await f.mining('cancel',OTHER_ACTION);
    f.reload();const refreshed=await(await f.call('/session',{roomId:ROOM},f.cookie)).json();
    assert.deepEqual(refreshed.mining,{available:false});assert.equal(refreshed.mine.find((boat:any)=>boat.id===result.boat.id).effect,'mining-glow');
    const peer=await(await f.call('/session',{roomId:ROOM},f.peerCookie)).json(),publicBoat=peer.boats.find((boat:any)=>boat.id===result.boat.id);
    assert.equal(publicBoat.effect,'mining-glow');assert.equal(Object.hasOwn(publicBoat,'text'),false);assert.equal(JSON.stringify(peer).includes('SYNTHETIC PRIVATE LETTER'),false);
    const event=f.b.events.find(event=>event.type==='boat-upsert'&&event.boat.id===result.boat.id);assert.equal(event.boat.effect,'mining-glow');assert.equal(Object.hasOwn(event.boat,'text'),false);
  }finally{f.close();}
});

test('mining completion rejects far, standing and seated poses without treating a client phase as evidence',async()=>{
  const f=await fixture();try{
    await f.mining('start');f.advance(8000);
    f.a.data.lastPoseAt=18000;
    assert.equal((await f.mining('finish')).status,409,'standing near the rock cannot finish work');
    f.a.data.player={...f.a.data.player,action:'mine',actionId:ACTION,actionProgress:1,x:9,z:9};
    assert.equal((await f.mining('finish')).status,409,'a forged matching mine action far away cannot finish');
    f.a.data.player={...f.a.data.player,...point,action:'sit',actionId:ACTION};
    assert.equal((await f.mining('finish')).status,409);
    assert.deepEqual(await f.state(),{available:false,active:{actionId:ACTION,startedAt:10000,endsAt:18000}});
  }finally{f.close();}
});

test('additive boat migration leaves old plain boat inserts and reads compatible',async()=>{
  const db=new DatabaseSync(':memory:');
  const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{const statement=db.prepare(query);if(statement.columns().length)return statement.all(...values) as T[];statement.run(...values);return [];}},transactionSync<T>(fn:()=>T):T{return fn();}},getWebSockets:()=>[],acceptWebSocket(){}};
  try{
    db.exec('CREATE TABLE sea_boats(id TEXT PRIMARY KEY,ownerId TEXT NOT NULL,number INTEGER NOT NULL,color TEXT NOT NULL,createdAt INTEGER NOT NULL,text TEXT NOT NULL) WITHOUT ROWID');
    const id='a'.repeat(64);
    db.prepare('INSERT INTO sea_boats(id,ownerId,number,color,createdAt,text) VALUES(?,?,?,?,?,?)').run(ACTION,id,1,'cream',1000,'LEGACY FIXTURE');
    const room=new SeaRoom(ctx);
    db.prepare('INSERT INTO sea_boats(id,ownerId,number,color,createdAt,text) VALUES(?,?,?,?,?,?)').run(OTHER_ACTION,id,2,'blue',2000,'ROLLBACK FIXTURE');
    const response=await room.fetch(new Request('https://sea.internal/session',{method:'POST',headers:{'x-sea-guest-id':id,'Content-Type':'application/json'},body:'{}'})),value=await response.json();
    assert.equal(response.status,200);assert.equal(value.boats.length,2);
    for(const boat of [...value.boats,...value.mine])assert.equal(Object.hasOwn(boat,'effect'),false,'nullable column does not change the legacy optional effect contract');
    assert.deepEqual(value.mining,{available:false});
    const effect=(db.prepare('PRAGMA table_info(sea_boats)').all() as any[]).find(column=>column.name==='effect');assert.equal(effect.notnull,0,'old code can continue inserting without a new value');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sea_mining_state').get()!.n,0,'nonparticipants do not accumulate reward records');
  }finally{db.close();}
});

test('ordinary pose updates cannot cross the mining rock even when both endpoints are standable',async()=>{
  const f=await fixture();try{
    f.a.data.player={...f.a.data.player,x:MINING_SITE.x-1.6,z:MINING_SITE.z};f.advance(1000);
    f.pose({x:MINING_SITE.x+1.6,z:MINING_SITE.z,moving:true,running:true});
    assert.equal(f.a.data.player.x,MINING_SITE.x-1.6);assert.equal(f.a.data.player.z,MINING_SITE.z);assert.equal(f.a.data.player.moving,false);
    assert.ok(f.a.events.some(event=>event.type==='pose-correction'),'a forged segment crossing the physical rock is corrected');
  }finally{f.close();}
});

test('ordinary pose updates can cross the former ore location after the park moves inland',async()=>{
  const f=await fixture();try{
    f.a.data.player={...f.a.data.player,x:-13.6,z:7.4};f.advance(1000);
    f.pose({x:-10.4,z:7.4,moving:true,running:true});
    assert.equal(f.a.data.player.x,-10.4);assert.equal(f.a.data.player.z,7.4);assert.equal(f.a.data.player.moving,true);
    assert.equal(f.a.events.some(event=>event.type==='pose-correction'),false,'the old rock does not retain an invisible server obstacle');
  }finally{f.close();}
});

test('boat capacity failure and storage rollback retain the earned glow',async()=>{
  const f=await fixture();try{
    await earn(f);
    for(let n=0;n<32;n++)assert.equal((await f.call(`/rooms/${ROOM}/boats`,{},f.cookie)).status,201);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`,{useMiningGlow:true},f.cookie)).status,409);assert.deepEqual(await f.state(),{available:true});
    f.db.prepare('DELETE FROM sea_boats').run();
    f.db.exec("CREATE TRIGGER fixture_fail_boat BEFORE INSERT ON sea_boats BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
    assert.equal((await f.call(`/rooms/${ROOM}/boats`,{useMiningGlow:true},f.cookie)).status,503);assert.deepEqual(await f.state(),{available:true});
    f.db.exec('DROP TRIGGER fixture_fail_boat');
    assert.equal((await f.call(`/rooms/${ROOM}/boats`,{useMiningGlow:true},f.cookie)).status,201);assert.deepEqual(await f.state(),{available:false});
  }finally{f.close();}
});

test('room reload preserves an earned charge but disconnect or refresh cannot complete abandoned work',async()=>{
  const f=await fixture();try{
    await earn(f);f.reload();assert.deepEqual(await f.state(),{available:true});
    await f.call(`/rooms/${ROOM}/boats`,{useMiningGlow:true},f.cookie);
    f.pose();f.advance(100);await f.mining('start',OTHER_ACTION);f.pose({action:'mine',actionId:OTHER_ACTION,actionProgress:0});
    f.sockets.splice(0,1);f.advance(8000);f.reload();assert.deepEqual(await f.state(),{available:false});assert.equal((await f.mining('finish',OTHER_ACTION)).status,409);
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_mining_state').get()!.n,1,'bounded state stores one record per participating profile');
  }finally{f.close();}
});
