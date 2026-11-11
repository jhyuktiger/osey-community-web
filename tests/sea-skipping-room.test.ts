import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {SeaRoom,handleSeaRequest} from '../worker/sea-room.ts';
import {MINING_SITE,MINING_DURATION_MS} from '../public/sea/mining-rules.js';
import {SKIPPING_SPOTS,SKIPPING_ATTEMPT_MS} from '../public/sea/skipping-rules.js';
const ROOM='11111111-1111-4111-8111-111111111111';
const OTHER='22222222-2222-4222-8222-222222222222';
function fixture() {
  const rooms = new Map<string, { db: DatabaseSync; ctx: any; room: SeaRoom }>();
  let forwarded: Request | undefined;
  const env = { SEA_ROOMS: { idFromName: (name: string) => name, get: (id: unknown) => ({ fetch: (request: Request) => {
    let entry = rooms.get(String(id));
    if (!entry) {
      const db = new DatabaseSync(':memory:');
      const sockets: any[] = [];
      const ctx = { storage: {
        sql: { exec<T extends Record<string, unknown>>(query: string, ...bindings: (string | number)[]): T[] {
          const statement = db.prepare(query);
          if (statement.columns().length) return statement.all(...bindings) as T[];
          statement.run(...bindings); return [];
        } },
        transactionSync<T>(fn: () => T): T {
          db.exec('BEGIN');
          try { const value = fn(); db.exec('COMMIT'); return value; }
          catch (error) { db.exec('ROLLBACK'); throw error; }
        },
      }, getWebSockets: () => sockets, acceptWebSocket: (socket: any) => sockets.push(socket) };
      entry = { db, ctx, room: new SeaRoom(ctx) };
      rooms.set(String(id), entry);
    }
    forwarded = request.clone();
    return entry.room.fetch(request);
  } }) } };
  const call = (path: string, method = 'POST', body?: unknown, cookie?: string, headers: Record<string, string> = {}) => handleSeaRequest(new Request(`https://osey.app/api/sea${path}`, {
    method, headers: { Origin: 'https://osey.app', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  }), env);
  const cookies = (response: Response) => response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  return { rooms, env, call, cookies, forwarded: () => forwarded, close: () => { for (const room of rooms.values()) room.db.close(); },
    reload: () => { for (const room of rooms.values()) room.room = new SeaRoom(room.ctx); } };
}

function socketBoundary() {
  const OriginalResponse=globalThis.Response,originalPair=(globalThis as any).WebSocketPair;
  class Socket {
    messages:string[]=[];data:any;
    send(message:string){this.messages.push(message);} close() {}
    serializeAttachment(value:unknown){this.data=structuredClone(value);} deserializeAttachment(){return structuredClone(this.data);}
  }
  const accepted:Socket[]=[];
  globalThis.Response=class extends OriginalResponse {
    constructor(body?:BodyInit|null,init?:ResponseInit){super(body,{...init,status:init?.status===101?200:init?.status});}
  } as typeof Response;
  (globalThis as any).WebSocketPair=class {0=new Socket();1=new Socket();constructor(){accepted.push(this[1]);}};
  return {accepted,restore(){globalThis.Response=OriginalResponse;(globalThis as any).WebSocketPair=originalPair;}};
}

async function guest(f:ReturnType<typeof fixture>,boundary:ReturnType<typeof socketBoundary>,roomId=ROOM) {
 const response=await f.call('/session','POST',{roomId}),cookie=f.cookies(response),me=(await response.json()).me;
 const entry=f.rooms.get(roomId)!;
 await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
 const socket=boundary.accepted.at(-1)!;
 const call=(body?:unknown)=>{if(body)socket.data.lastPoseAt=Date.now();return f.call('/rooms/'+roomId+'/skipping',body===undefined?'GET':'POST',body,cookie);};
 return {me,cookie,entry,socket,call};
}
function prepared(mode='practice'){return {action:'prepare',requestId:crypto.randomUUID(),mode};}
const throws=(socket:{messages:string[]})=>socket.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='skipping-throw');

test('skill controls reach the authoritative room and survive replay, retries and restore without supplied scores',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary),b=await guest(f,boundary);
  const {attempt}=await(await a.call(prepared())).json();now+=1000;
  const packet={action:'commit',attemptId:attempt.id,aim:.15,power:.76,angle:.2,spin:.65};
  assert.equal((await a.call({...packet,angle:undefined})).status,400);
  assert.equal((await a.call({...packet,spin:2})).status,400);
  assert.equal((await a.call({...packet,distance:1000})).status,400);
  const response=await a.call(packet);assert.equal(response.status,200);const result=(await response.json()).result;
  assert.equal(result.version,2);assert.equal(result.angle,.2);assert.equal(result.spin,.65);
  assert.equal(throws(b.socket).at(-1).angle,.2);
  assert.deepEqual((await(await a.call({...packet,spin:1})).json()).result,result,'same attempt never changes its confirmed skill inputs');
  f.reload();assert.deepEqual((await(await a.call()).json()).skipping.lastResult,result);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('new ranked and coin throws require skill inputs without consuming a pending reservation',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary);a.entry.db.prepare('INSERT INTO sea_coin_wallet(id,balance) VALUES(?,2)').run(a.me.id);
  for(const mode of ['daily','coin']){
   const {attempt}=await(await a.call(prepared(mode))).json();
   assert.equal(attempt.expiresAt,now+30_000);
   now+=1000;
   const legacy={action:'commit',attemptId:attempt.id,aim:0,power:.76};
   const rejected=await a.call(legacy);assert.equal(rejected.status,409);assert.equal((await rejected.json()).error,'skipping_controls_required');
   const pending=(await(await a.call()).json()).skipping;assert.equal(pending.dailyRemaining,3);assert.equal(pending.active.id,attempt.id);
   await a.call({action:'cancel',attemptId:attempt.id});assert.equal((await(await a.call()).json()).skipping.coins,2);
  }
  const {attempt}=await(await a.call(prepared())).json();now+=1000;
  const practiced=await a.call({action:'commit',attemptId:attempt.id,aim:0,power:.76});assert.equal(practiced.status,200);assert.equal((await practiced.json()).result.version,1,'unranked old controls remain usable');
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('skipping routes require an existing guest and prepare a canonical free shore slot',async()=>{
 const f=fixture(),boundary=socketBoundary();
 try{
  assert.equal((await f.call('/rooms/'+ROOM+'/skipping','GET')).status,401);
  const a=await guest(f,boundary),b=await guest(f,boundary);
  const initial=await a.call();assert.equal(initial.status,200);const initialState=(await initial.json()).skipping;
  assert.equal(initialState.coins,0);assert.equal(initialState.dailyRemaining,3);assert.deepEqual(initialState.leaders,[]);
  for(const body of [{action:['prepare'],requestId:crypto.randomUUID(),mode:'practice'},{action:'prepare',requestId:crypto.randomUUID(),mode:['coin']},{action:'constructor'},{action:'prepare',requestId:crypto.randomUUID(),mode:'__proto__'}])assert.equal((await a.call(body)).status,400);
  const request=prepared(),first=await a.call(request);assert.equal(first.status,200);const one=await first.json();
  assert.ok(one.attempt.id);assert.ok(SKIPPING_SPOTS.some(spot=>spot.id===one.attempt.spot.id));
  assert.equal(a.socket.data.player.x,one.attempt.spot.x);assert.equal(a.socket.data.player.moving,false);
  assert.deepEqual((await(await a.call(request)).json()).attempt,one.attempt,'a retried prepare does not reserve another slot');
  const two=await(await b.call(prepared())).json();assert.notEqual(two.attempt.spot.id,one.attempt.spot.id);
  assert.equal((await a.call({...prepared(),distance:99999})).status,400);
 }finally{boundary.restore();f.close();}
});

test('a server result is idempotent, replayed to the same room and never accepts a supplied distance',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary),b=await guest(f,boundary),other=await guest(f,boundary,OTHER);
  const {attempt}=await(await a.call(prepared('daily'))).json();now+=1000;
  const commit={action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.76};
  assert.equal((await a.call({...commit,distance:9999})).status,400);
  const response=await a.call(commit);assert.equal(response.status,200);const first=await response.json();
  assert.ok(first.result.distance>10&&first.result.distance<100);assert.equal(first.result.ranked,true);
  assert.equal(first.skipping.dailyRemaining,2);assert.equal(first.skipping.myRank,1);
  const again=await(await a.call(commit)).json();assert.deepEqual(again.result,first.result);assert.equal(again.skipping.dailyRemaining,2);
  assert.equal((await a.call(prepared())).status,409,'a second throw cannot overlap the previous replay');
  assert.equal(throws(a.socket).length,1);assert.equal(throws(b.socket).length,1);assert.equal(throws(other.socket).length,0);
  assert.equal(JSON.stringify(throws(b.socket)).includes('coins'),false,'private inventory is not broadcast');
  assert.equal((await b.call(commit)).status,404,'another guest cannot commit or recover an attempt');
  f.reload();const restored=(await(await a.call()).json()).skipping;assert.deepEqual(restored.lastResult,first.result);assert.equal(restored.bestDistance,first.result.distance);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('attempt expiry and cancellation release reservations and stale commits cannot consume a coin',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary);
  assert.equal((await a.call(prepared('coin'))).status,409);
  a.entry.db.prepare('INSERT INTO sea_coin_wallet(id,balance) VALUES(?,2)').run(a.me.id);
  const request=prepared('coin'),{attempt,skipping}=await(await a.call(request)).json();assert.equal(skipping.coins,1);
  assert.deepEqual((await(await a.call()).json()).skipping.active,attempt);
  f.reload();assert.deepEqual((await(await a.call(request)).json()).attempt,attempt);
  now+=SKIPPING_ATTEMPT_MS+1;
  assert.equal((await a.call({action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.76})).status,409);
  assert.equal((await(await a.call()).json()).skipping.coins,2);
  const next=(await(await a.call(prepared('coin'))).json()).attempt;
  assert.equal((await a.call({action:'cancel',attemptId:next.id})).status,200);
  assert.equal((await(await a.call()).json()).skipping.coins,2);
  assert.equal((await a.call({action:'commit',attemptId:next.id,aim:0,angle:.5,spin:1,power:.76})).status,409);
  const {attempt:practice}=await(await a.call(prepared())).json();
  assert.equal(practice.expiresAt,now+90_000);
  now=practice.expiresAt-1;
  assert.equal((await(await a.call()).json()).skipping.active.id,practice.id);
  now=practice.expiresAt;
  const expiredPractice=await a.call({action:'commit',attemptId:practice.id,aim:0,power:.76});
  assert.equal(expiredPractice.status,409);
  assert.deepEqual(await expiredPractice.json(),{error:'skipping_attempt_expired'});
  assert.equal((await a.call(prepared())).status,200);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('daily rank opportunities are capped while practice and cosmetic coin throws remain available',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary);a.entry.db.prepare('INSERT INTO sea_coin_wallet(id,balance) VALUES(?,2)').run(a.me.id);
  for(let i=0;i<3;i++){
   const {attempt}=await(await a.call(prepared('daily'))).json();now+=1000;
   const done=await(await a.call({action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.5+i*.1})).json();assert.equal(done.result.ranked,true);now+=5000;
  }
  assert.equal((await a.call(prepared('daily'))).status,409);
  for(const mode of ['practice','coin']){
   const {attempt}=await(await a.call(prepared(mode))).json();now+=1000;
   const done=await(await a.call({action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.76})).json();assert.equal(done.result.ranked,false);assert.equal(done.skipping.dailyRemaining,0);now+=5000;
  }
  const end=(await(await a.call()).json()).skipping;assert.equal(end.coins,1);assert.ok(end.title);assert.equal(end.leaders.length,1);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('completed mining credits one persistent coin while repeated work keeps the existing boat glow independent',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary),peer=await guest(f,boundary),point={x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0,moving:false};
  a.socket.data.player={...a.me,...point};
  const mining=(action:string,actionId:string,extra={})=>f.call('/rooms/'+ROOM+'/mining','POST',{action,actionId,...extra},a.cookie);
  const finish=async(actionId:string)=>{
   a.socket.data.lastPoseAt=now;
   const start=await mining('start',actionId,{collectCoin:true});assert.equal(start.status,200);assert.equal((await start.json()).mining.active.actionId,actionId);
   now+=MINING_DURATION_MS;a.entry.room.webSocketMessage(a.socket,JSON.stringify({type:'pose',...point,action:'mine',actionId,actionProgress:1}));
   const done=await mining('finish',actionId);assert.equal(done.status,200);assert.deepEqual(await done.json(),{mining:{available:true}});
  };
  const first=crypto.randomUUID(),second=crypto.randomUUID();
  await finish(first);assert.equal((await(await a.call()).json()).skipping.coins,1);
  assert.equal((await mining('finish',first)).status,200);assert.equal((await(await a.call()).json()).skipping.coins,1);
  await finish(second);assert.equal((await(await a.call()).json()).skipping.coins,2);
  const replay=await(await mining('start',first,{collectCoin:true})).json();assert.equal(replay.mining.active,undefined,'an old completion nonce cannot mint again');
  assert.equal((await(await a.call()).json()).skipping.coins,2);
  assert.equal(peer.socket.messages.map(value=>JSON.parse(value)).some(value=>value.type==='skipping-state'),false,'only owner aliases receive coin balances');
  f.reload();assert.equal((await(await a.call()).json()).skipping.coins,2);
  assert.equal(a.entry.db.prepare('SELECT COUNT(*) AS n FROM sea_coin_ledger WHERE ownerId = ?').get(a.me.id)!.n,2);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('coin commit rollback leaves the reservation and balance intact and a retry spends exactly once',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary);a.entry.db.prepare('INSERT INTO sea_coin_wallet(id,balance) VALUES(?,2)').run(a.me.id);
  const {attempt}=await(await a.call(prepared('coin'))).json();now+=1000;
  const commit={action:'commit',attemptId:attempt.id,aim:.1,angle:.5,spin:1,power:.76};
  a.entry.db.exec("CREATE TRIGGER skip_fail BEFORE INSERT ON sea_coin_ledger BEGIN SELECT RAISE(ABORT,'injected rollback'); END");
  assert.equal((await a.call(commit)).status,503);
  const after=(await(await a.call()).json()).skipping;assert.equal(after.coins,1);assert.equal(after.active.id,attempt.id);assert.equal(after.dailyRemaining,3);
  a.entry.db.exec('DROP TRIGGER skip_fail');
  const done=await(await a.call(commit)).json();assert.equal(done.skipping.coins,1);assert.equal(done.skipping.dailyRemaining,2);
  assert.equal((await(await a.call(commit)).json()).skipping.coins,1);
  assert.equal((await(await a.call({action:'cancel',attemptId:attempt.id})).json()).skipping.coins,1,'cancelling a completed throw does not refund');
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('rank ties share a title and rank while recovery preserves the owner wallet without merging a used guest',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary),b=await guest(f,boundary);
  for(const actor of [a,b]){
   const {attempt}=await(await actor.call(prepared('daily'))).json();now+=1000;
   const done=await(await actor.call({action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.76})).json();assert.equal(done.skipping.myRank,1);now+=5000;
  }
  const state=(await(await a.call()).json()).skipping;assert.deepEqual(state.leaders.map((row:any)=>row.rank),[1,1]);assert.ok(state.leaders.every((row:any)=>row.title));
  const recover=(cookie:string,body:unknown)=>f.call('/rooms/'+ROOM+'/recovery','POST',body,cookie);
  const code=(await(await recover(a.cookie,{action:'create'})).json()).code;
  assert.equal((await recover(b.cookie,{action:'redeem',code})).status,409,'a guest with game history cannot silently overwrite it');
  const fresh=await guest(f,boundary);assert.equal((await recover(fresh.cookie,{action:'redeem',code})).status,200);
  const recovered=(await(await fresh.call()).json()).skipping;assert.equal(recovered.bestDistance,state.bestDistance);assert.equal(recovered.myRank,1);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('a prepared coin is shared across duplicate tabs and invalid release input or leaving the spot spends nothing',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const a=await guest(f,boundary);a.entry.db.prepare('INSERT INTO sea_coin_wallet(id,balance) VALUES(?,1)').run(a.me.id);
  await a.entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':a.me.id,Upgrade:'websocket'}}));
  const alias=boundary.accepted.at(-1)!,request=prepared('coin'),first=await(await a.call(request)).json();
  assert.equal((await(await a.call(request)).json()).attempt.id,first.attempt.id);assert.equal(first.skipping.coins,0);
  assert.equal((await a.call(prepared('coin'))).status,409,'a second alias cannot reserve the same coin again');
  assert.deepEqual(alias.data.player,a.socket.data.player,'shore travel refreshes every alias');now+=1000;
  for(const input of [{aim:2,power:.76},{aim:0,angle:.5,spin:1,power:-1},{aim:null,power:.76},{aim:0,angle:.5,spin:1,power:'1'}])assert.equal((await a.call({action:'commit',attemptId:first.attempt.id,...input})).status,400);
  for(const socket of [a.socket,alias])socket.data.player.x=0;
  assert.equal((await a.call({action:'commit',attemptId:first.attempt.id,aim:0,angle:.5,spin:1,power:.76})).status,409);
  assert.equal(a.entry.db.prepare('SELECT balance FROM sea_coin_wallet WHERE id=?').get(a.me.id)!.balance,1);
  const cancelled=await(await a.call({action:'cancel',attemptId:first.attempt.id})).json();assert.equal(cancelled.skipping.coins,1);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('a daily attempt expires at Korean midnight before the new day conditions and quota begin',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=Date.parse('2026-11-08T14:59:59Z');Date.now=()=>now;
 try{
  const a=await guest(f,boundary),{attempt}=await(await a.call(prepared('daily'))).json();
  assert.equal(attempt.expiresAt,now+1000);now+=1001;
  assert.equal((await a.call({action:'commit',attemptId:attempt.id,aim:0,angle:.5,spin:1,power:.76})).status,409);
  const state=(await(await a.call()).json()).skipping;assert.equal(state.dailyRemaining,3);assert.equal(state.active,null);assert.equal(state.weekKey,'2026-11-09');
  assert.equal((await a.call(prepared('daily'))).status,200);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('a challenge shares an owned confirmed flight and compares one free response under the original seed',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const owner=await guest(f,boundary),friend=await guest(f,boundary),bystander=await guest(f,boundary),other=await guest(f,boundary,OTHER);
  const {attempt}=await(await owner.call(prepared())).json();
  const controls={aim:.2,power:.76,angle:.45,spin:.7};
  const share={action:'challenge-create',attemptId:attempt.id};
  assert.equal((await owner.call(share)).status,404);
  now+=1000;
  const {result:original}=await(await owner.call({action:'commit',attemptId:attempt.id,...controls})).json();
  assert.equal((await friend.call(share)).status,404,'another guest cannot share the receipt');
  assert.equal((await owner.call({...share,distance:200})).status,400);
  const shared=await owner.call(share);assert.equal(shared.status,200);
  const {challenge}=await shared.json();
  assert.match(challenge.token,/^[a-f0-9]{32}$/);
  assert.equal((await(await owner.call(share)).json()).challenge.token,challenge.token);
  assert.equal(challenge.original.distance,original.distance);
  assert.equal(challenge.original.bounces,original.bounces);
  assert.deepEqual(Object.keys(challenge.original).sort(),['aim','angle','bounces','distance','duration','power','quality','seed','spin','spot','version']);
  const read={action:'challenge-read',token:challenge.token};
  assert.equal((await other.call(read)).status,404);
  assert.equal((await(await friend.call(read)).json()).challenge.canAttempt,true);
  const prepare={...prepared('challenge'),challengeToken:challenge.token};
  assert.equal((await owner.call(prepare)).status,409,'the owner cannot respond to their own card');
  now+=86400000;
  f.reload();
  const {attempt:reply}=await(await friend.call(prepare)).json();
  assert.equal(reply.seed,attempt.seed);
  assert.equal(reply.mode,'challenge');
  assert.equal(reply.expiresAt,now+90_000);
  assert.deepEqual((await(await friend.call(prepare)).json()).attempt,reply);
  now=reply.expiresAt-1;
  const packet={action:'commit',attemptId:reply.id,...controls};
  assert.equal((await friend.call({...packet,spin:undefined})).status,400);
  const completed=await friend.call(packet);assert.equal(completed.status,200);
  const receipt=await completed.json();
  assert.equal(receipt.result.ranked,false);
  assert.equal(receipt.skipping.coins,0);
  assert.equal(receipt.skipping.dailyRemaining,3);
  assert.equal(receipt.skipping.bestDistance,0);
  assert.equal(receipt.skipping.myRank,null);
  assert.equal(receipt.challenge.response.distance,original.distance);
  assert.equal(receipt.challenge.response.bounces,original.bounces);
  assert.deepEqual((await(await friend.call({...packet,aim:0})).json()).challenge,receipt.challenge);
  assert.equal((await friend.call({...prepare,requestId:crypto.randomUUID()})).status,409);
  assert.equal((await(await bystander.call(read)).json()).challenge.response,null);
  assert.equal((await(await owner.call(read)).json()).challenge.response.distance,original.distance);
  now=challenge.expiresAt-1000;
  const latePrepare=await bystander.call({...prepare,requestId:crypto.randomUUID()});
  assert.equal(latePrepare.status,200);
  assert.equal((await latePrepare.json()).attempt.expiresAt,challenge.expiresAt);
  now=challenge.expiresAt+1;
  assert.ok([404,410].includes((await friend.call(read)).status));
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('an older aim-and-power flight remains comparable without angle and spin inputs',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const owner=await guest(f,boundary),friend=await guest(f,boundary);
  const {attempt}=await(await owner.call(prepared())).json();
  const controls={aim:.2,power:.76};
  now+=1000;
  const {result:original}=await(await owner.call({action:'commit',attemptId:attempt.id,...controls})).json();
  const {challenge}=await(await owner.call({action:'challenge-create',attemptId:attempt.id})).json();
  const {attempt:reply}=await(await friend.call({...prepared('challenge'),challengeToken:challenge.token})).json();
  now+=1000;
  const completed=await friend.call({action:'commit',attemptId:reply.id,...controls});assert.equal(completed.status,200);
  const receipt=await completed.json();
  assert.equal(receipt.challenge.original.version,1);
  assert.equal(receipt.challenge.response.version,1);
  assert.equal(receipt.challenge.response.distance,original.distance);
  assert.equal(receipt.challenge.response.bounces,original.bounces);
  assert.equal(receipt.challenge.response.angle,undefined);
  assert.equal(receipt.challenge.response.spin,undefined);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});

test('sixteen cancelled or expired friend reservations leave challenge capacity for a new guest',async()=>{
 const f=fixture(),boundary=socketBoundary(),oldNow=Date.now;let now=10000;Date.now=()=>now;
 try{
  const owner=await guest(f,boundary);
  const {attempt}=await(await owner.call(prepared())).json();
  now+=1000;
  assert.equal((await owner.call({action:'commit',attemptId:attempt.id,aim:0,power:.7})).status,200);
  const {challenge}=await(await owner.call({action:'challenge-create',attemptId:attempt.id})).json();
  const prepare=()=>({...prepared('challenge'),challengeToken:challenge.token});
  for(let index=0;index<16;index++){
   const player=await guest(f,boundary),request=prepare();
   const preparedResponse=await player.call(request);
   assert.equal(preparedResponse.status,200);
   const {attempt:reservation}=await preparedResponse.json();
   if(index%2===0)assert.equal((await player.call({action:'cancel',attemptId:reservation.id})).status,200);
   else now=reservation.expiresAt;
   const retry=await player.call(request);
   assert.equal(retry.status,409);
   assert.deepEqual(await retry.json(),{error:'skipping_attempt_expired'});
   const staleThrow=await player.call({action:'commit',attemptId:reservation.id,aim:0,power:.7});
   assert.equal(staleThrow.status,409);
   assert.deepEqual(await staleThrow.json(),{error:'skipping_attempt_expired'});
   const sockets=player.entry.ctx.getWebSockets();
   sockets.splice(sockets.indexOf(player.socket),1);
   now+=1000;
  }
  f.reload();
  const newcomer=await guest(f,boundary);
  const view=await(await newcomer.call({action:'challenge-read',token:challenge.token})).json();
  assert.equal(view.challenge.canAttempt,true);
  assert.equal((await newcomer.call(prepare())).status,200);
 }finally{Date.now=oldNow;boundary.restore();f.close();}
});
