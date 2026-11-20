import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom, handleSeaRequest } from '../worker/sea-room.ts';
import { MINING_SITE } from '../public/sea/mining-rules.js';
// @ts-expect-error Standalone browser module has no build step.
import { formatRecoveryBackup, parseRecoveryBackup, restoreRecoveryBackup } from '../public/sea/recovery-backup.js';

const ROOM='44444444-4444-4444-8444-444444444444';
const OTHER_ROOM='55555555-5555-4555-8555-555555555555';
const ACTION='66666666-6666-4666-8666-666666666666';
const point={x:MINING_SITE.x,z:MINING_SITE.z-MINING_SITE.approachRadius,rotation:0,moving:false};

function fixture() {
  const originalNow=Date.now,OriginalResponse=globalThis.Response,originalPair=(globalThis as any).WebSocketPair;
  let now=10000;
  Date.now=()=>now;
  class Socket {
    data:any;messages:string[]=[];closed:any[]=[];
    send(message:string){this.messages.push(message);}close(...args:any[]){this.closed.push(args);}
    serializeAttachment(value:unknown){this.data=structuredClone(value);}deserializeAttachment(){return structuredClone(this.data);}
  }
  const accepted:Socket[]=[];
  globalThis.Response=class extends OriginalResponse {constructor(body?:BodyInit|null,init?:ResponseInit){super(body,{...init,status:init?.status===101?200:init?.status});}} as typeof Response;
  (globalThis as any).WebSocketPair=class {0=new Socket();1=new Socket();constructor(){accepted.push(this[1]);}};
  const rooms=new Map<string,{db:DatabaseSync;ctx:any;room:SeaRoom;sockets:Socket[]}>();
  const env={SEA_ROOMS:{idFromName:(name:string)=>name,get:(id:unknown)=>({fetch:(request:Request)=>{
    let entry=rooms.get(String(id));
    if(!entry){
      const db=new DatabaseSync(':memory:'),sockets:Socket[]=[];
      const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{const statement=db.prepare(query);if(statement.columns().length)return statement.all(...values) as T[];statement.run(...values);return [];}},transactionSync<T>(fn:()=>T):T{db.exec('BEGIN');try{const value=fn();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:Socket)=>sockets.push(socket)};
      entry={db,ctx,room:new SeaRoom(ctx),sockets};rooms.set(String(id),entry);
    }
    return entry.room.fetch(request);
  }})}};
  const call=(path:string,body?:unknown,cookie?:string,method='POST',extra:Record<string,string>={})=>handleSeaRequest(new Request(`https://osey.app/api/sea${path}`,{method,headers:{Origin:'https://osey.app',...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
  const cookies=(response:Response)=>response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ');
  const session=async(cookie?:string,roomId=ROOM,extra:Record<string,unknown>={})=>{const response=await call('/session',{roomId,...extra},cookie);return {response,cookie:cookie??cookies(response),...await response.json()};};
  const recovery=(cookie:string,body:unknown,roomId=ROOM)=>call(`/rooms/${roomId}/recovery`,body,cookie);
  const create=async(cookie:string,roomId=ROOM)=>{const response=await recovery(cookie,{action:'create'},roomId);assert.equal(response.status,200);return await response.json();};
  const connect=async(cookie:string,roomId=ROOM)=>{const response=await call(`/rooms/${roomId}/socket`,undefined,cookie,'GET',{Upgrade:'websocket'});assert.equal(response.status,200);return accepted.at(-1)!;};
  return {call,cookies,session,recovery,create,connect,rooms,now:()=>now,advance:(ms:number)=>{now+=ms;},reload:()=>{for(const entry of rooms.values())entry.room=new SeaRoom(entry.ctx);},close:()=>{Date.now=originalNow;globalThis.Response=OriginalResponse;(globalThis as any).WebSocketPair=originalPair;for(const entry of rooms.values())entry.db.close();}};
}

test('a one-use room recovery preserves canonical ownership, private text and both device credentials across reload',async()=>{
  const f=fixture();try{
    const owner=await f.session(undefined,ROOM,{nickname:'Owner',gender:'female',color:'rose'}),target=await f.session();
    const launched=await(await f.call(`/rooms/${ROOM}/boats`,{text:'SYNTHETIC RECOVERY LETTER'},owner.cookie)).json();
    const before=f.rooms.get(ROOM)!.db.prepare('SELECT * FROM sea_boats').all();
    const created=await f.create(owner.cookie);
    assert.match(created.code,/^osey-[a-f0-9]{64}$/);assert.equal(created.expiresAt,10000+30*24*60*60*1000);
    const result=await f.recovery(target.cookie,{action:'redeem',code:created.code});
    assert.equal(result.status,200);assert.deepEqual(await result.json(),{recovered:true});assert.equal(result.headers.get('Cache-Control'),'no-store');
    f.reload();
    for(const cookie of [owner.cookie,target.cookie]){
      const restored=await f.session(cookie);assert.deepEqual(restored.me,owner.me);assert.deepEqual(restored.mine,[launched.boat]);
      const read=await f.call(`/rooms/${ROOM}/boats/${launched.boat.id}`,undefined,cookie,'GET');assert.equal((await read.json()).boat.text,'SYNTHETIC RECOVERY LETTER');
    }
    assert.deepEqual(f.rooms.get(ROOM)!.db.prepare('SELECT * FROM sea_boats').all(),before,'linking never moves or rewrites a boat');
    const third=await f.session();assert.deepEqual(await(await f.recovery(third.cookie,{action:'redeem',code:created.code})).json(),{error:'recovery_invalid'});
  }finally{f.close();}
});

test('a response lost after redemption can be retried by the same device across reload without reusing the code on another device',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),third=await f.session(),created=await f.create(owner.cookie);
    const committed=await f.recovery(target.cookie,{action:'redeem',code:created.code});
    assert.equal(committed.status,200);
    // The browser did not receive this response or its cookies.
    f.reload();
    const retry=await f.recovery(target.cookie,{action:'redeem',code:created.code});
    assert.equal(retry.status,200);assert.deepEqual(await retry.json(),{recovered:true});
    assert.equal((await f.session(target.cookie)).me.id,owner.me.id);
    assert.equal((await f.recovery(third.cookie,{action:'redeem',code:created.code})).status,400);
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:'osey-'+'b'.repeat(64)})).status,400);
    const db=f.rooms.get(ROOM)!.db;
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sea_identity_aliases').get()!.n,1);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM sea_recovery_receipts').all()).includes(created.code),false);
  }finally{f.close();}
});

test('cross-device recovery selects the restored beach as home and keeps the guest credential private',async()=>{
  const f=fixture();try{
    const owner=await f.session(),fresh=await f.session(undefined,OTHER_ROOM),created=await f.create(owner.cookie);
    await f.session(fresh.cookie,ROOM);
    const response=await f.recovery(fresh.cookie,{action:'redeem',code:created.code});
    assert.equal(response.status,200);
    const updates=response.headers.getSetCookie();
    assert.equal(updates.length,2);
    assert.ok(updates.some(value=>value.startsWith('osey_sea_home='+ROOM+';')));
    assert.ok(updates.some(value=>value.startsWith('osey_sea_room='+ROOM+';')));
    assert.ok(updates.every(value=>value.endsWith('; Secure; HttpOnly; SameSite=Lax')));
    assert.ok(updates.every(value=>!value.includes(created.code)&&!value.includes('osey_sea_guest')));
    const cookie=String(fresh.cookie).split('; ').filter(value=>value.startsWith('osey_sea_guest=')).concat(updates.map(value=>value.split(';')[0])).join('; ');
    const next=await(await f.call('/session',{},cookie)).json();
    assert.equal(next.roomId,ROOM);assert.equal(next.homeRoomId,ROOM);assert.equal(next.me.id,owner.me.id);
    f.advance(900000);f.reload();
    assert.equal((await f.recovery(fresh.cookie,{action:'redeem',code:created.code})).status,400,'confirmation receipts expire while the restored identity remains linked');
  }finally{f.close();}
});

test('a confirmation retry cannot consume a newly rotated backup or link an already recovered device to another owner',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),other=await f.session(),fresh=await f.session();
    const original=await f.create(owner.cookie);
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:original.code})).status,200);
    const rotated=await f.create(owner.cookie),otherBackup=await f.create(other.cookie);
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:original.code})).status,200);
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:otherBackup.code})).status,409);
    assert.equal((await f.session(target.cookie)).me.id,owner.me.id);
    assert.equal((await f.recovery(fresh.cookie,{action:'redeem',code:rotated.code})).status,200);
    const next=await f.session();
    assert.equal((await f.recovery(next.cookie,{action:'redeem',code:otherBackup.code})).status,200);
  }finally{f.close();}
});

test('the browser backup flow restores a private letter from another initial beach and retries a dropped commit response',async()=>{
  const f=fixture();try{
    const owner=await f.session(undefined,ROOM,{nickname:'Saved owner',gender:'female',color:'rose'});
    const launched=await(await f.call(`/rooms/${ROOM}/boats`,{text:'SYNTHETIC CROSS DEVICE LETTER'},owner.cookie)).json();
    const created=await f.create(owner.cookie),fresh=await f.session(undefined,OTHER_ROOM);
    const backup=parseRecoveryBackup(formatRecoveryBackup(created.code,ROOM),OTHER_ROOM);
    let cookie:string=fresh.cookie,dropResponse=true;
    const request=async(path:string,options:{method:string;body:any})=>{
      const response=await f.call(path.replace('/api/sea',''),options.body,cookie,options.method);
      if(path.endsWith('/recovery')&&dropResponse){dropResponse=false;assert.equal(response.status,200);throw Error('response lost after commit');}
      const jar=new Map(cookie.split('; ').map(value=>value.split('=') as [string,string]));
      for(const update of response.headers.getSetCookie()){
        const [key,value]=update.split(';')[0].split('=');jar.set(key,value);
      }
      cookie=[...jar].map(([key,value])=>key+'='+value).join('; ');
      const value=await response.json();if(!response.ok)throw Error(value.error);return value;
    };
    await assert.rejects(restoreRecoveryBackup({request,backup}),/response lost after commit/);
    f.reload();
    assert.equal(await restoreRecoveryBackup({request,backup}),ROOM);
    const restored=await request('/api/sea/session',{method:'POST',body:{}});
    assert.equal(restored.roomId,ROOM);assert.equal(restored.homeRoomId,ROOM);
    assert.deepEqual(restored.me,owner.me);assert.deepEqual(restored.mine,[launched.boat]);
    const outsider=await f.session();
    assert.equal((await f.recovery(outsider.cookie,{action:'redeem',code:created.code})).status,400);
  }finally{f.close();}
});

test('creation rotates only the authenticated canonical owner code and stores no plaintext credential',async()=>{
  const f=fixture();try{
    const owner=await f.session(),peer=await f.session(),target=await f.session();
    const first=await f.create(owner.cookie),peerCode=await f.create(peer.cookie),next=await f.create(owner.cookie);
    assert.notEqual(first.code,next.code);
    const invalid=await f.recovery(target.cookie,{action:'redeem',code:first.code});assert.equal(invalid.status,400);assert.deepEqual(await invalid.json(),{error:'recovery_invalid'});
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:next.code})).status,200);
    const fourth=await f.session();assert.equal((await f.recovery(fourth.cookie,{action:'redeem',code:peerCode.code})).status,200);
    const renewed=await f.create(target.cookie),db=f.rooms.get(ROOM)!.db;
    const codeRows=db.prepare('SELECT * FROM sea_recovery_codes').all();assert.equal(codeRows.length,1);assert.equal(codeRows[0].ownerId,owner.me.id);
    const persisted=JSON.stringify(codeRows);for(const raw of [first.code,next.code,peerCode.code,renewed.code,...[owner.cookie,target.cookie].flatMap(cookie=>cookie.match(/[a-f0-9]{64}/g)??[])])assert.equal(persisted.includes(raw),false);
    assert.equal((await f.recovery(peer.cookie,{action:'create',ownerId:owner.me.id})).status,400);
    assert.equal((await f.recovery(peer.cookie,{action:'redeem',code:renewed.code,ownerId:owner.me.id})).status,400);
  }finally{f.close();}
});

test('wrong, expired, replayed and other-room codes have the same generic failure without consuming a valid code',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),outside=await f.session(undefined,OTHER_ROOM),created=await f.create(owner.cookie);
    for(const [code,roomId,cookie] of [['osey-'+'a'.repeat(64),ROOM,target.cookie],[created.code,OTHER_ROOM,outside.cookie],['x'.repeat(1000),ROOM,target.cookie],[null,ROOM,target.cookie]] as const){
      const response=await f.recovery(cookie,{action:'redeem',code},roomId);assert.equal(response.status,400);assert.deepEqual(await response.json(),{error:'recovery_invalid'});assert.equal(response.headers.get('Cache-Control'),'no-store');
    }
    f.advance(30*24*60*60*1000);f.reload();
    const expired=await f.recovery(target.cookie,{action:'redeem',code:created.code});assert.equal(expired.status,400);assert.deepEqual(await expired.json(),{error:'recovery_invalid'});
    const fresh=await f.create(owner.cookie);assert.equal((await f.recovery(target.cookie,{action:'redeem',code:fresh.code})).status,200);
    const again=await f.recovery(outside.cookie,{action:'redeem',code:fresh.code},ROOM);assert.equal(again.status,400,'a consumed code cannot admit a device with no profile in the saved room');
    const replayTarget=await f.session();const replay=await f.recovery(replayTarget.cookie,{action:'redeem',code:fresh.code});assert.deepEqual(await replay.json(),{error:'recovery_invalid'});
  }finally{f.close();}
});

test('recovery rejects target data and preserves the unused code instead of merging or hiding it',async()=>{
  for(const kind of ['boat','deleted-boat','mining-charge','active-mining','mining-history','custom-profile','own-code']){
    const f=fixture();try{
      const owner=await f.session(),target=await f.session(),created=await f.create(owner.cookie),entry=f.rooms.get(ROOM)!;
      if(kind==='boat'||kind==='deleted-boat'){
        const boat=await(await f.call(`/rooms/${ROOM}/boats`,{text:'TARGET SYNTHETIC LETTER'},target.cookie)).json();
        if(kind==='deleted-boat')await f.call(`/rooms/${ROOM}/boats/${boat.boat.id}`,undefined,target.cookie,'DELETE');
      }else if(kind==='custom-profile')await f.session(target.cookie,ROOM,{nickname:'Existing target'});
      else if(kind==='own-code')await f.create(target.cookie);
      else entry.db.prepare('INSERT INTO sea_mining_state(id,available,activeActionId,startedAt,endsAt,lastActionId,lastResult) VALUES(?,?,?,?,?,?,?)').run(target.me.id,kind==='mining-charge'?1:0,kind==='active-mining'?ACTION:'',kind==='active-mining'?10000:0,kind==='active-mining'?18000:0,kind==='mining-history'?ACTION:'',kind==='mining-history'?'finished':'');
      const before=entry.db.prepare('SELECT * FROM sea_boats').all();
      const response=await f.recovery(target.cookie,{action:'redeem',code:created.code});assert.equal(response.status,409,kind);assert.deepEqual(await response.json(),{error:'recovery_target_not_empty'},kind);
      assert.equal((await f.session(target.cookie)).me.id,target.me.id,kind);assert.deepEqual(entry.db.prepare('SELECT * FROM sea_boats').all(),before,kind);
      const empty=await f.session();assert.equal((await f.recovery(empty.cookie,{action:'redeem',code:created.code})).status,200,`${kind} must not consume the backup code`);
    }finally{f.close();}
  }
});

test('recovery is atomic under duplicate redemption and storage failure',async()=>{
  const f=fixture();try{
    const owner=await f.session(),a=await f.session(),b=await f.session(),created=await f.create(owner.cookie),db=f.rooms.get(ROOM)!.db;
    db.exec("CREATE TRIGGER fixture_recovery_fail BEFORE INSERT ON sea_identity_aliases BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
    assert.equal((await f.recovery(a.cookie,{action:'redeem',code:created.code})).status,503);
    db.exec('DROP TRIGGER fixture_recovery_fail');
    const results=await Promise.all([f.recovery(a.cookie,{action:'redeem',code:created.code}),f.recovery(b.cookie,{action:'redeem',code:created.code})]);assert.deepEqual(results.map(value=>value.status).sort(),[200,400]);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sea_identity_aliases').get()!.n,1);
  }finally{f.close();}
});

test('recovery attempts and creation are rate limited through reload with a bounded retry time',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),created=await f.create(owner.cookie);
    for(let i=0;i<5;i++)assert.equal((await f.recovery(target.cookie,{action:'redeem',code:'osey-'+'0'.repeat(64)})).status,400);
    f.reload();const limited=await f.recovery(target.cookie,{action:'redeem',code:created.code});assert.equal(limited.status,429);assert.deepEqual(await limited.json(),{error:'recovery_rate_limited'});assert.equal(Number(limited.headers.get('Retry-After')),900);
    f.advance(900000);assert.equal((await f.recovery(target.cookie,{action:'redeem',code:created.code})).status,200);
    for(let i=0;i<4;i++)await f.create(owner.cookie);
    assert.equal((await f.recovery(target.cookie,{action:'create'})).status,429,'linked devices share the canonical creation budget');
    f.advance(3600000);assert.equal((await f.recovery(target.cookie,{action:'create'})).status,200);
  }finally{f.close();}
});

test('new aliases share canonical sockets and mining ledger without reviving the old target avatar',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),original=await f.connect(owner.cookie),stale=await f.connect(target.cookie),entry=f.rooms.get(ROOM)!;
    original.data.player={...original.data.player,...point};
    assert.equal((await f.call(`/rooms/${ROOM}/mining`,{action:'start',actionId:ACTION},owner.cookie)).status,200);
    const created=await f.create(owner.cookie);assert.equal((await f.recovery(target.cookie,{action:'redeem',code:created.code})).status,200);assert.ok(stale.closed.length);
    const restored=await f.session(target.cookie);assert.equal(restored.mining.active.actionId,ACTION);
    const recovered=await f.connect(target.cookie);assert.equal(recovered.data.player.id,owner.me.id);assert.deepEqual(recovered.data.player,original.data.player);
    const snapshot=JSON.parse(recovered.messages[0]);assert.equal(snapshot.players.length,1);assert.equal(snapshot.players[0].id,owner.me.id);
    f.advance(8000);entry.room.webSocketMessage(stale,JSON.stringify({type:'pose',...point,x:point.x+.2}));assert.equal(stale.data.player.id,target.me.id,'stale attachment is rejected, never reassigned');
    entry.room.webSocketMessage(recovered,JSON.stringify({type:'pose',...point,action:'mine',actionId:ACTION,actionProgress:0}));
    assert.equal((await f.call(`/rooms/${ROOM}/mining`,{action:'finish',actionId:ACTION},target.cookie)).status,200);
    for(const cookie of [owner.cookie,target.cookie])assert.deepEqual((await f.session(cookie)).mining,{available:true});
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_mining_state').get()!.n,1);
    const sent=await(await f.call(`/rooms/${ROOM}/boats`,{text:'RECOVERED SYNTHETIC LETTER',useMiningGlow:true},target.cookie)).json();assert.equal(sent.boat.ownerId,owner.me.id);assert.deepEqual((await f.session(owner.cookie)).mining,{available:false});
  }finally{f.close();}
});

test('aliases stay room local and later recovered devices always point directly to the original owner',async()=>{
  const f=fixture();try{
    const owner=await f.session(),target=await f.session(),outside=await f.session(target.cookie,OTHER_ROOM),created=await f.create(owner.cookie);
    assert.equal((await f.recovery(target.cookie,{action:'redeem',code:created.code})).status,200);
    assert.equal((await f.session(target.cookie,OTHER_ROOM)).me.id,outside.me.id);
    const next=await f.create(target.cookie),third=await f.session();assert.equal((await f.recovery(third.cookie,{action:'redeem',code:next.code})).status,200);
    assert.equal((await f.session(third.cookie)).me.id,owner.me.id);
    const aliases=f.rooms.get(ROOM)!.db.prepare('SELECT * FROM sea_identity_aliases').all();assert.equal(aliases.length,2);assert.ok(aliases.every(row=>row.ownerId===owner.me.id&&row.id!==row.ownerId));
    const selfCode=await f.create(owner.cookie);assert.equal((await f.recovery(owner.cookie,{action:'redeem',code:selfCode.code})).status,400);
    const aliasConflict=await f.recovery(target.cookie,{action:'redeem',code:selfCode.code});assert.equal(aliasConflict.status,409);
    const empty=await f.session();assert.equal((await f.recovery(empty.cookie,{action:'redeem',code:selfCode.code})).status,200);
  }finally{f.close();}
});

test('recovery gateway retains strict origin, query, credential and cookie policies without token leakage',async()=>{
  const f=fixture();try{
    const owner=await f.session(),path=`/rooms/${ROOM}/recovery`;
    assert.equal((await f.call(path,{action:'create'})).status,401);
    assert.equal((await f.call(path,undefined,owner.cookie,'GET')).status,405);
    assert.equal((await f.call(path,{action:'create'},owner.cookie,'POST',{Origin:'https://evil.test'})).status,403);
    assert.equal((await f.call(path+'?code=forbidden',{action:'create'},owner.cookie)).status,400);
    assert.equal((await f.call(path,{action:'create'},owner.cookie,'POST',{'Content-Type':'text/plain'})).status,415);
    for(const body of [{},{action:['create']},{action:'invalid'},{action:'create',code:'x'},{action:'redeem',code:'x',roomId:ROOM}])assert.equal((await f.recovery(owner.cookie,body)).status,400);
    const response=await f.recovery(owner.cookie,{action:'create'}),text=await response.text();assert.equal(response.status,200);assert.equal(response.headers.has('Set-Cookie'),false);assert.equal(response.headers.get('Cache-Control'),'no-store');
    const guestToken=owner.cookie.match(/osey_sea_guest=([a-f0-9]{64})/)![1];assert.equal(text.includes(guestToken),false);
    for(const cookie of owner.response.headers.getSetCookie()){assert.match(cookie,/; Secure; HttpOnly; SameSite=Lax$/);assert.match(cookie,/Max-Age=31536000; Path=\/api\/sea/);}
  }finally{f.close();}
});

test('room recovery budget bounds attempts even when a visitor changes empty browser principals',async()=>{
  const f=fixture();try{
    const owner=await f.session(),created=await f.create(owner.cookie);
    for(let n=0;n<12;n++){
      const target=await f.session();for(let attempt=0;attempt<5;attempt++)assert.equal((await f.recovery(target.cookie,{action:'redeem',code:'osey-'+'f'.repeat(64)})).status,400);
    }
    f.reload();const fresh=await f.session();assert.equal((await f.recovery(fresh.cookie,{action:'redeem',code:created.code})).status,429);
    f.advance(900000);assert.equal((await f.recovery(fresh.cookie,{action:'redeem',code:created.code})).status,200);
  }finally{f.close();}
});

test('an empty canonical owner with recovered devices cannot become an alias and hide those device links',async()=>{
  const f=fixture();try{
    const first=await f.session(),linked=await f.session(),other=await f.session(),firstCode=await f.create(first.cookie);
    assert.equal((await f.recovery(linked.cookie,{action:'redeem',code:firstCode.code})).status,200);
    const otherCode=await f.create(other.cookie);
    assert.equal((await f.recovery(first.cookie,{action:'redeem',code:otherCode.code})).status,409);
    assert.equal((await f.session(linked.cookie)).me.id,first.me.id);
    const empty=await f.session();assert.equal((await f.recovery(empty.cookie,{action:'redeem',code:otherCode.code})).status,200);
  }finally{f.close();}
});

test('connection capacity diagnosis is authenticated, read only and matches raw socket admission',async()=>{
  const f=fixture();try{
    const owner=await f.session(),path=`/rooms/${ROOM}/connection`;
    assert.equal((await f.call(path,undefined,undefined,'GET')).status,401);
    assert.equal((await f.call(path,{},owner.cookie)).status,405);
    const response=await f.call(path,undefined,owner.cookie,'GET');assert.equal(response.status,200);assert.deepEqual(await response.json(),{available:true,connections:0,limit:24});assert.equal(response.headers.get('Cache-Control'),'no-store');
    const socket=await f.connect(owner.cookie),entry=f.rooms.get(ROOM)!;
    while(entry.sockets.length<24)entry.sockets.push(socket);
    assert.deepEqual(await(await f.call(path,undefined,owner.cookie,'GET')).json(),{available:false,connections:24,limit:24});
    assert.equal((await f.call(`/rooms/${ROOM}/socket`,undefined,owner.cookie,'GET',{Upgrade:'websocket'})).status,409);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_boats').get()!.n,0);
  }finally{f.close();}
});
