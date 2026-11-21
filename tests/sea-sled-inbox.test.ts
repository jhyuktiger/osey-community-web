import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SeaRoom} from '../worker/sea-room.ts';
import {SLED_COURSE} from '../public/sea/sled-course.js';

const DAY=86400000;
function fixture(){
 const db=new DatabaseSync(':memory:'),sockets:any[]=[];let now=10000,fault=false,alarmAt:number|undefined;const originalNow=Date.now;Date.now=()=>now;
 const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{if(fault&&query.startsWith('INSERT INTO sea_sled_inbox('))throw new Error('synthetic receipt failure');const stmt=db.prepare(query);if(stmt.columns().length)return stmt.all(...values) as T[];stmt.run(...values);return[];}},transactionSync<T>(run:()=>T):T{db.exec('BEGIN');try{const value=run();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}},async setAlarm(at:number){alarmAt=at;}},getWebSockets:()=>sockets,acceptWebSocket:(socket:any)=>sockets.push(socket)};
 let room=new SeaRoom(ctx);
 const call=(id:string,body?:unknown,path='/sled')=>room.fetch(new Request('https://sea.internal'+path,{method:body===undefined?'GET':'POST',headers:{'x-sea-guest-id':id,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}));
 const send=(socket:any,type:string,extra={})=>room.webSocketMessage(socket,JSON.stringify({type,...extra}));
 const latest=(socket:any,type:string)=>socket.messages.filter((event:any)=>event.type===type).at(-1);
 const connect=(me:any)=>{const socket={messages:[] as any[],data:{player:{...me,...SLED_COURSE.approach,rotation:0,moving:false},windowAt:now,messages:0,lastPoseAt:now,sledCourseRevision:2},send(raw:string){this.messages.push(JSON.parse(raw));},close(){},serializeAttachment(value:any){this.data=structuredClone(value);},deserializeAttachment(){return structuredClone(this.data);}};sockets.push(socket);return socket;};
 const guest=async(char:string)=>{const id=char.length===64?char:char.repeat(64),{me}=await(await call(id,{},'/session')).json();return{id,me,socket:connect(me)};};
 const finish=async()=>{now+=15000;await room.alarm();};
 const share=async(owner:any)=>{send(owner.socket,'sled-start');await finish();return(await(await call(owner.id,{action:'create-challenge'})).json()).challenge;};
 const attempt=async(friend:any,token:string)=>{Object.assign(friend.socket.data.player,SLED_COURSE.approach);send(friend.socket,'sled-challenge',{token});assert.equal(latest(friend.socket,'sled-race')?.race.ghost?.token,token);await finish();return latest(friend.socket,'sled-result');};
 return{db,ctx,call,send,latest,guest,connect,finish,share,attempt,get room(){return room;},get now(){return now;},get alarmAt(){return alarmAt;},clearAlarm(){alarmAt=undefined;},advance(ms:number){now+=ms;},reload(){room=new SeaRoom(ctx);},fault(value:boolean){fault=value;},close(){Date.now=originalNow;db.close();}};
}

test('a friend completion is durable while its owner is offline and only the owner receives private summaries',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b'),peer=await f.guest('c');
  const result=await f.attempt(friend,challenge.token);f.reload();const response=await f.call(owner.id);assert.equal(response.status,200);const value=await response.json();assert.ok(value.inbox,'GET includes the durable owner inbox');assert.equal(value.inbox.unreadCount,1);assert.equal(value.inbox.entries.length,1);
  const receipt=value.inbox.entries[0];assert.match(receipt.id,/^[a-f0-9]{32}$/);assert.equal(receipt.version,1);assert.equal(receipt.targetTimeMs,challenge.record.timeMs);assert.equal(receipt.timeMs,result.results[0].timeMs);assert.equal(receipt.deltaMs,receipt.timeMs-receipt.targetTimeMs);
  assert.deepEqual(Object.keys(receipt).sort(),['challengerNickname','completedAt','deltaMs','expiresAt','id','targetTimeMs','timeMs','unread','version']);assert.equal(receipt.expiresAt,receipt.completedAt+30*DAY);
  assert.equal((await(await f.call(friend.id)).json()).inbox.unreadCount,0);assert.equal(peer.socket.messages.some((event:any)=>event.type==='sled-inbox'),false);
  const one=f.connect(owner.me),two=f.connect(owner.me);await f.attempt(friend,challenge.token);
  for(const socket of[one,two])assert.equal(f.latest(socket,'sled-inbox').inbox.entries[0].version,2);
  assert.equal(friend.socket.messages.some((event:any)=>event.type==='sled-inbox'),false);
  const publicEvents=friend.socket.messages.filter((event:any)=>['sled-race','sled-result'].includes(event.type));assert.equal(JSON.stringify(publicEvents).includes('challengeRun'),false);assert.equal(JSON.stringify(publicEvents).includes(owner.id),false);assert.equal(JSON.stringify(publicEvents).includes('recipientId'),false);
 }finally{f.close();}
});

test('latest attempts coalesce, exact-version acknowledgements preserve unseen replacements, and duplicates remain read',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);
  const first=(await(await f.call(owner.id)).json()).inbox.entries[0];assert.ok(first,'the first attempt has a receipt');
  const ack=async(receipts:unknown[])=>f.call(owner.id,{action:'ack-results',receipts});
  const seen=(await(await ack([{id:first.id,version:first.version}])).json()).inbox;assert.equal(seen.unreadCount,0);const revision=seen.revision;
  await f.room.alarm();f.reload();assert.equal((await(await f.call(owner.id)).json()).inbox.revision,revision,'settlement retry cannot duplicate or mark read results unread');
  await f.attempt(friend,challenge.token);const newer=(await(await f.call(owner.id)).json()).inbox;assert.equal(newer.entries.length,1);assert.equal(newer.entries[0].id,first.id);assert.equal(newer.entries[0].version,2);assert.ok(newer.revision>revision);
  const stale=(await(await ack([{id:first.id,version:1}])).json()).inbox;assert.equal(stale.unreadCount,1);assert.equal(stale.revision,newer.revision);
  const foreign=await f.call(friend.id,{action:'ack-results',receipts:[{id:first.id,version:2}]});assert.equal(foreign.status,200);assert.equal((await(await f.call(owner.id)).json()).inbox.unreadCount,1);
  const current=(await(await ack([{id:first.id,version:2}])).json()).inbox;assert.equal(current.unreadCount,0);assert.ok(current.revision>newer.revision);
 }finally{f.close();}
});

test('the private admission binding survives source expiry and pruning without leaking into a race packet',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');
  f.advance(challenge.expiresAt-f.now-1000);f.send(friend.socket,'sled-challenge',{token:challenge.token});const race=f.latest(friend.socket,'sled-race').race;
  const checkpoint=JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value);assert.equal(checkpoint.challengeRun.ownerId,owner.id);assert.equal(checkpoint.challengeRun.challengerId,friend.id);assert.equal(checkpoint.challengeRun.startedAt,race.startedAt);assert.equal(race.challengeRun,undefined);
  f.advance(2000);f.db.prepare('DELETE FROM sea_sled_challenges').run();f.reload();await f.finish();const inbox=(await(await f.call(owner.id)).json()).inbox;assert.equal(inbox.unreadCount,1);assert.equal(inbox.entries[0].targetTimeMs,challenge.record.timeMs);assert.equal(JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value).challengeRun,undefined);
 }finally{f.close();}
});

test('self-challenges and malformed completion checkpoints cannot create inbox results',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);await f.attempt(owner,challenge.token);assert.equal((await(await f.call(owner.id)).json()).inbox.unreadCount,0);assert.equal(owner.socket.messages.some((event:any)=>event.type==='sled-inbox'),false);
  f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');f.send(friend.socket,'sled-challenge',{token:challenge.token});const checkpoint=JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value);checkpoint.race.riders[0].inputs=[{at:2400,direction:7}];f.db.prepare('UPDATE sea_sled_activity SET value=?').run(JSON.stringify(checkpoint));f.reload();await f.finish();assert.equal((await(await f.call(owner.id)).json()).inbox.unreadCount,0);
 }finally{f.close();}
});

test('receipt, personal best and result checkpoint commit atomically and a retry delivers once',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');f.send(friend.socket,'sled-challenge',{token:challenge.token});f.fault(true);
  await assert.rejects(async()=>f.finish(),/synthetic receipt failure/);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_bests WHERE ownerId=?').get(friend.id)!.n,0);assert.ok(JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value).race);
  f.fault(false);f.reload();await f.room.alarm();const inbox=(await(await f.call(owner.id)).json()).inbox;assert.equal(inbox.entries.length,1);assert.equal(inbox.entries[0].version,1);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_bests WHERE ownerId=?').get(friend.id)!.n,1);
 }finally{f.close();}
});

test('a counter uses the exact stored attempt and its actual challenger owns the return path',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const entry=(await(await f.call(owner.id)).json()).inbox.entries[0];assert.ok(entry);
  const counter=await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version});assert.equal(counter.status,200);const returned=await counter.json();assert.equal(returned.challenge.record.timeMs,entry.timeMs);assert.equal(returned.challenge.isOwner,false);assert.ok(returned.inbox.entries[0].unread,'counter preparation never implicitly acknowledges');
  assert.deepEqual((await(await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version})).json()).challenge,returned.challenge);
  assert.equal((await f.call(friend.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version})).status,404);
  await f.attempt(friend,challenge.token);assert.equal((await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version})).status,409);
  const oldRecord=(await(await f.call(owner.id,{action:'open-challenge',token:returned.challenge.token})).json()).challenge.record;assert.deepEqual(oldRecord,returned.challenge.record,'coalescing does not mutate issued counter links');
  f.ctx.getWebSockets().splice(0);owner.socket=f.connect(owner.me);await f.attempt(owner,returned.challenge.token);assert.equal((await(await f.call(friend.id)).json()).inbox.unreadCount,1);
 }finally{f.close();}
});

test('recipient caps keep the latest 32 friends and expiry notifies every affected owner with a newer revision',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);owner.socket=f.connect(owner.me);Object.assign(owner.socket.data.player,{x:-13.3,z:68.5});
  for(let index=1;index<=33;index++){const friend=await f.guest(index.toString(16).padStart(64,'0'));await f.attempt(friend,challenge.token);f.ctx.getWebSockets().splice(f.ctx.getWebSockets().indexOf(friend.socket),1);}
  const capped=(await(await f.call(owner.id)).json()).inbox;assert.equal(capped.entries.length,32);assert.equal(capped.unreadCount,32);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,32);assert.equal(f.latest(owner.socket,'sled-inbox').inbox.revision,capped.revision);
  const other=await f.guest('e');const base=f.db.prepare('SELECT * FROM sea_sled_inbox LIMIT 1').get() as any;const columns=Object.keys(base);const values={...base,id:'f'.repeat(32),recipientId:other.id,sourceToken:'e'.repeat(32),challengerId:owner.id,expiresAt:f.now-1};f.db.prepare(`INSERT INTO sea_sled_inbox(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`).run(...columns.map(key=>values[key]));
  f.advance(30*DAY);const empty=(await(await f.call(owner.id)).json()).inbox;assert.equal(empty.entries.length,0);assert.equal(empty.unreadCount,0);assert.ok(empty.revision>capped.revision);
  assert.equal(f.latest(owner.socket,'sled-inbox').inbox.entries.length,0);assert.equal(f.latest(other.socket,'sled-inbox').inbox.entries.length,0,'expiry discovered by one guest privately updates all affected owners');
  assert.equal((await f.call(owner.id,{action:'counter-challenge',receiptId:capped.entries[0].id,version:1})).status,404);
 }finally{f.close();}
});

test('room-wide eviction is bounded and notifies the evicted recipient as well as the new result owner',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const base=f.db.prepare('SELECT * FROM sea_sled_inbox').get() as any;f.db.prepare('DELETE FROM sea_sled_inbox').run();
  const victims=[];for(let index=0;index<16;index++){const victim=await f.guest((100+index).toString(16).padStart(64,'0'));victims.push(victim);}
  const columns=Object.keys(base),insert=f.db.prepare(`INSERT INTO sea_sled_inbox(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`);
  for(let index=0;index<512;index++){const row={...base,id:index.toString(16).padStart(32,'0'),recipientId:victims[Math.floor(index/32)].id,sourceToken:index.toString(16).padStart(32,'0'),challengerId:friend.id,completedAt:index+1};insert.run(...columns.map(key=>row[key]));}
  f.ctx.getWebSockets().splice(0);const victimSocket=f.connect(victims[0].me);Object.assign(victimSocket.data.player,{x:-13.3,z:68.5});owner.socket=f.connect(owner.me);Object.assign(owner.socket.data.player,{x:-6.7,z:68.5});friend.socket=f.connect(friend.me);
  await f.attempt(friend,challenge.token);assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,512);assert.equal((await(await f.call(victims[0].id)).json()).inbox.entries.length,31);assert.equal(f.latest(victimSocket,'sled-inbox').inbox.entries.length,31);assert.equal(f.latest(owner.socket,'sled-inbox').inbox.unreadCount,1);
 }finally{f.close();}
});

test('counter cards have a separate room budget and never consume the challenger manual share admissions',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);let entry=(await(await f.call(owner.id)).json()).inbox.entries[0];
  const row=f.db.prepare('SELECT record FROM sea_sled_inbox').get() as any,insert=f.db.prepare('INSERT INTO sea_sled_challenges(token,ownerId,recordedAt,record,expiresAt,kind) VALUES(?,?,?,?,?,?)');
  for(let index=0;index<8;index++)insert.run((100+index).toString(16).padStart(32,'0'),friend.id,index,row.record,f.now+7*DAY,'share');
  for(let index=0;index<503;index++)insert.run((2000+index).toString(16).padStart(32,'0'),'e'.repeat(64),2000+index,row.record,f.now+7*DAY,'share');
  const counter=(await(await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version})).json()).challenge;assert.ok(counter);assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM sea_sled_challenges WHERE ownerId=? AND kind='share'").get(friend.id)!.n,8);assert.equal(f.db.prepare('SELECT kind FROM sea_sled_challenges WHERE token=?').get(counter.token)!.kind,'counter');
  assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM sea_sled_challenges WHERE kind='share'").get()!.n,512,'a full manual room budget still permits a counter');
  for(let index=1;index<512;index++)insert.run((1000+index).toString(16).padStart(32,'0'),owner.id,1000+index,row.record,f.now+7*DAY,'counter');
  await f.attempt(friend,challenge.token);entry=(await(await f.call(owner.id)).json()).inbox.entries[0];const limited=await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version});assert.equal(limited.status,409);assert.equal((await limited.json()).error,'sled_counter_limit');
  f.db.prepare("DELETE FROM sea_sled_challenges WHERE kind='share' AND token != ?").run(challenge.token);f.ctx.getWebSockets().splice(0);const fresh=await f.guest('d');const manual=await f.share(fresh);assert.ok(manual.token,'a full counter budget leaves ordinary share creation available');f.reload();assert.equal((await f.call(owner.id,{action:'open-challenge',token:counter.token})).status,200);
 }finally{f.close();}
});

test('validation rejects forged receipts, metadata, scores and cross-room references without changing the inbox',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const inbox=(await(await f.call(owner.id)).json()).inbox,entry=inbox.entries[0];
  for(const receipts of[{},null,Array(33).fill({id:entry.id,version:1}),[{id:entry.id,version:1.1}],[{id:entry.id,version:1,ownerId:owner.id}],[{id:entry.id,version:1},{id:entry.id,version:1}],[{id:'../sled',version:1}]])assert.equal((await f.call(owner.id,{action:'ack-results',receipts})).status,400);
  for(const body of[{action:'counter-challenge',receiptId:entry.id,version:1,timeMs:1},{action:'counter-challenge',receiptId:entry.id,version:0},{action:'ack-results',receipts:[],ownerId:friend.id},{action:'save-result',timeMs:1}])assert.equal((await f.call(owner.id,body)).status,400);
  assert.equal((await f.call(owner.id,{action:'counter-challenge',receiptId:'f'.repeat(32),version:1})).status,404);assert.deepEqual((await(await f.call(owner.id)).json()).inbox,inbox);
  const other=fixture();try{await other.guest('a');assert.equal((await other.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:1})).status,404);assert.equal((await other.call(owner.id,{action:'open-challenge',token:challenge.token})).status,404);}finally{other.close();}
 }finally{f.close();}
});

test('recovered credentials keep recipient ownership and an existing inbox identity is never an empty recovery target',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const inbox=(await(await f.call(owner.id)).json()).inbox,entry=inbox.entries[0];
  const code=(await(await f.call(owner.id,{action:'create'},'/recovery')).json()).code,target=await f.guest('c');assert.equal((await f.call(target.id,{action:'redeem',code},'/recovery')).status,200);f.reload();assert.deepEqual((await(await f.call(target.id)).json()).inbox,inbox);
  assert.equal((await f.call(target.id,{action:'counter-challenge',receiptId:entry.id,version:1})).status,200);assert.equal((await(await f.call(target.id,{action:'ack-results',receipts:[{id:entry.id,version:1}]})).json()).inbox.unreadCount,0);
  const another=(await(await f.call(owner.id,{action:'create'},'/recovery')).json()).code;f.db.prepare('DELETE FROM sea_sled_bests WHERE ownerId=?').run(friend.id);f.db.prepare('DELETE FROM sea_wardrobe WHERE ownerId=?').run(friend.id);
  const rejected=await f.call(friend.id,{action:'redeem',code:another},'/recovery');assert.equal(rejected.status,409);assert.equal((await rejected.json()).error,'recovery_target_not_empty','an inbox challenger identity protects its history even if source achievement rows were removed');
 }finally{f.close();}
});

test('counter preparation uses the completed challenge attempt even when the challenger already owns a faster personal best',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');f.send(friend.socket,'sled-start');await f.finish();const best=(await(await f.call(friend.id)).json()).best;
  Object.assign(friend.socket.data.player,SLED_COURSE.approach);f.send(friend.socket,'sled-challenge',{token:challenge.token});f.advance(2400);f.send(friend.socket,'sled-steer',{direction:1});await f.finish();const entry=(await(await f.call(owner.id)).json()).inbox.entries[0];assert.ok(entry.timeMs>best.timeMs);assert.equal((await(await f.call(friend.id)).json()).best.timeMs,best.timeMs);
  const {challenge:counter}=await(await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version})).json();assert.equal(counter.record.timeMs,entry.timeMs);assert.equal(counter.record.race.riders[0].inputs[0].direction,1);assert.equal(entry.targetTimeMs,challenge.record.timeMs);
 }finally{f.close();}
});

test('an absent or mismatched private binding cannot invent a challenge recipient during checkpoint recovery',async()=>{
 for(const mutation of[(state:any)=>delete state.challengeRun,(state:any)=>state.challengeRun.token='f'.repeat(32),(state:any)=>state.challengeRun.startedAt--]){const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');f.send(friend.socket,'sled-challenge',{token:challenge.token});const state=JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value);mutation(state);f.db.prepare('UPDATE sea_sled_activity SET value=?').run(JSON.stringify(state));f.reload();await f.finish();assert.equal((await(await f.call(owner.id)).json()).inbox.entries.length,0);assert.ok((await(await f.call(friend.id)).json()).best,'the authoritative finish still settles without inventing private ownership');
 }finally{f.close();}}
});

test('an orphaned restored rider cannot block race cleanup or invent a private outcome',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');f.send(friend.socket,'sled-challenge',{token:challenge.token});f.db.prepare('DELETE FROM sea_profiles WHERE id=?').run(friend.id);f.reload();await f.finish();
  assert.equal((await(await f.call(owner.id)).json()).inbox.entries.length,0);assert.equal(JSON.parse((f.db.prepare('SELECT value FROM sea_sled_activity').get() as any).value).race,undefined);
 }finally{f.close();}
});

test('a direct expired counter commits cleanup and private unread revision even though the action is rejected',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const before=(await(await f.call(owner.id)).json()).inbox,entry=before.entries[0],socket=f.connect(owner.me);
  f.advance(entry.expiresAt-f.now);const rejected=await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:entry.version});assert.equal(rejected.status,404);assert.equal((await rejected.json()).error,'sled_result_missing');
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,0,'an expected missing-result error cannot roll back the expiry');const notice=f.latest(socket,'sled-inbox').inbox;assert.ok(notice.revision>before.revision);assert.equal(notice.unreadCount,0);assert.equal(notice.entries.length,0);
 }finally{f.close();}
});

test('a quiet room schedules the exact inbox deadline and its alarm expires unread state without a GET',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const before=(await(await f.call(owner.id)).json()).inbox,deadline=before.entries[0].expiresAt,one=f.connect(owner.me),two=f.connect(owner.me);
  f.advance(90000);await f.room.alarm();assert.equal(f.alarmAt,deadline,'the next alarm remains scheduled after the transient race result expires');
  f.advance(deadline-f.now-1);await f.room.alarm();assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,1);assert.equal(f.alarmAt,deadline);
  f.advance(1);await f.room.alarm();assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,0);for(const socket of[one,two]){const inbox=f.latest(socket,'sled-inbox').inbox;assert.ok(inbox.revision>before.revision);assert.equal(inbox.unreadCount,0);}
 }finally{f.close();}
});

test('last disconnect and constructor recovery preserve the next inbox expiry alarm without live guests',async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const deadline=(await(await f.call(owner.id)).json()).inbox.entries[0].expiresAt;
  f.advance(90000);await f.room.alarm();f.clearAlarm();f.room.webSocketClose(friend.socket,1000,'leaving',true);assert.equal(f.alarmAt,deadline,'the final departure preserves the durable expiry wakeup');
  f.ctx.getWebSockets().splice(0);f.clearAlarm();f.reload();assert.equal(f.alarmAt,deadline,'constructor recovery restores the pending expiry wakeup');f.advance(deadline-f.now);await f.room.alarm();assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox').get()!.n,0);
 }finally{f.close();}
});

for(const failure of['stale','quota'])test(`expiry of another recipient commits and notifies even when a counter fails for ${failure}`,async()=>{
 const f=fixture();try{
  const owner=await f.guest('a'),challenge=await f.share(owner);f.ctx.getWebSockets().splice(0);const friend=await f.guest('b');await f.attempt(friend,challenge.token);const entry=(await(await f.call(owner.id)).json()).inbox.entries[0],expired=await f.guest('c');
  const base=f.db.prepare('SELECT * FROM sea_sled_inbox').get() as any,columns=Object.keys(base),row={...base,id:'f'.repeat(32),recipientId:expired.id,sourceToken:'f'.repeat(32),expiresAt:f.now};f.db.prepare(`INSERT INTO sea_sled_inbox(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`).run(...columns.map(key=>row[key]));
  if(failure==='quota'){const insert=f.db.prepare('INSERT INTO sea_sled_challenges(token,ownerId,recordedAt,record,expiresAt,kind) VALUES(?,?,?,?,?,?)');for(let i=0;i<512;i++)insert.run(i.toString(16).padStart(32,'0'),'e'.repeat(64),i,base.record,f.now+DAY,'counter');}
  const response=await f.call(owner.id,{action:'counter-challenge',receiptId:entry.id,version:failure==='stale'?2:1});assert.equal(response.status,409);assert.equal((await response.json()).error,failure==='stale'?'sled_result_changed':'sled_counter_limit');assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_sled_inbox WHERE recipientId=?').get(expired.id)!.n,0);assert.equal(f.latest(expired.socket,'sled-inbox').inbox.unreadCount,0);
 }finally{f.close();}
});
