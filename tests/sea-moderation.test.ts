import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom } from '../worker/sea-room.ts';

const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64),OP='f'.repeat(64);
const uuid=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;

function fixture() {
  const db=new DatabaseSync(':memory:');
  const sockets:any[]=[];
  const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{
    const statement=db.prepare(query);
    if(statement.columns().length)return statement.all(...values) as T[];
    statement.run(...values);return [];
  }},transactionSync<T>(fn:()=>T):T{db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:any)=>sockets.push(socket)};
  let room=new SeaRoom(ctx);
  const request=(path:string,method='GET',body?:unknown,id:string|undefined=A,operator?:string)=>room.fetch(new Request(`https://sea.internal${path}`,{method,headers:{...(id?{'x-sea-guest-id':id}:{}),...(operator?{'x-sea-operator-id':operator}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})}));
  const action=(body:unknown)=>request('/operator/action','POST',body,'',OP);
  const guest=(id:string,nickname?:string)=>request('/session','POST',nickname?{nickname}:{},id);
  const socket=(me:any)=>{
    const value={data:{player:{...me,x:0,z:5,rotation:0,moving:false},lastPoseAt:Date.now()-100,windowAt:Date.now(),messages:0},messages:[] as string[],closed:[] as any[],send(message:string){this.messages.push(message);},close(code:number,reason:string){this.closed.push([code,reason]);},serializeAttachment(data:any){this.data=structuredClone(data);},deserializeAttachment(){return structuredClone(this.data);}};
    sockets.push(value);return value;
  };
  return {db,ctx,request,action,guest,socket,sockets,get room(){return room;},reload(){room=new SeaRoom(ctx);},close(){db.close();}};
}

test('operator summary requires its trusted identity and exposes public profile and pose only',async()=>{
  const f=fixture();try{
    const me=(await(await f.guest(A,'Harbor')).json()).me;
    await f.request('/boats','POST',{text:'SYNTHETIC PRIVATE LETTER'},A);
    const socket=f.socket({...me,text:'SYNTHETIC ATTACHMENT SECRET',nextNumber:99,recoveryCode:'SYNTHETIC CODE'});
    for(const operator of [undefined,'x','F'.repeat(64)])assert.equal((await f.request('/operator/summary','GET',undefined,'',operator)).status,401);
    const response=await f.request('/operator/summary','GET',undefined,'',OP);
    assert.equal(response.status,200);
    const result=await response.json();assert.equal(result.connections,1);assert.equal(result.limit,24);assert.equal(result.lockedUntil,null);assert.deepEqual(result.restrictions,[]);
    assert.deepEqual(result.players,[{...me,x:0,z:5,rotation:0,moving:false}]);
    assert.equal(JSON.stringify(result).includes('SYNTHETIC'),false);
    assert.equal(socket.closed.length,0);
  }finally{f.close();}
});

test('restriction closes duplicate sockets and blocks writes while preserving owner reads and recovery',async()=>{
  const f=fixture();try{
    const me=(await(await f.guest(A,'Owner')).json()).me;
    const boat=(await(await f.request('/boats','POST',{text:'SYNTHETIC PRIVATE LETTER'},A)).json()).boat;
    const one=f.socket(me),two=f.socket(me),other=(await(await f.guest(B,'Other')).json()).me;f.socket(other);
    const actionId=uuid(1),response=await f.action({actionId,kind:'restrict',targetId:A,durationMinutes:15,reason:'safety'});
    assert.equal(response.status,200);const receipt=await response.json();assert.equal(receipt.targetId,A);assert.equal(receipt.kind,'restrict');assert.equal(receipt.expiresAt-receipt.appliedAt,900000);
    for(const socket of [one,two])assert.deepEqual(socket.closed,[[4003,'temporarily_restricted']]);
    for(const [path,body] of [['/boats',{text:'blocked'}],['/mining',{action:'start',actionId:uuid(2)}],['/session',{nickname:'changed'}]] as const){const denied=await f.request(path,'POST',body,A);assert.equal(denied.status,403);assert.deepEqual(await denied.json(),{error:'temporarily_restricted'});}
    assert.equal((await f.request('/socket','GET',undefined,A)).status,403);
    const state=await(await f.request('/moderation-state')).json();assert.deepEqual(state,{canJoin:false,restrictedUntil:receipt.expiresAt,lockedUntil:null});
    const session=await(await f.guest(A)).json();assert.equal(session.me.nickname,'Owner');assert.equal(session.mine[0].text,'SYNTHETIC PRIVATE LETTER');
    const seeded=await f.request('/session','POST',{profileIfNew:true,nickname:'Cached',gender:'female',color:'rose',badge:'sun'},A);
    assert.equal(seeded.status,200,'cached preferences remain a read for an existing restricted profile');
    assert.deepEqual((await seeded.json()).me,session.me,'a seed flag cannot bypass the profile write restriction');
    assert.equal((await f.request(`/boats/${boat.id}`,'GET',undefined,A)).status,200);
    assert.equal((await f.request('/recovery','POST',{action:'create'},A)).status,200);
    assert.equal((await f.request(`/boats/${boat.id}`,'DELETE',undefined,A)).status,204);
    one.closed=[];const before=structuredClone(one.data);
    f.room.webSocketMessage(one,JSON.stringify({type:'pose',x:.1,z:5,rotation:0,moving:true}));
    assert.deepEqual(one.closed,[[4003,'temporarily_restricted']]);assert.deepEqual(one.data,before,'a stale socket must not checkpoint a restricted write');
    f.room.webSocketClose(one,4003,'temporarily_restricted',true);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_resting_poses WHERE id = ?').get(A) as any).n,0,'restricted close callbacks cannot save stale poses');
    f.reload();const summary=await(await f.request('/operator/summary','GET',undefined,'',OP)).json();assert.deepEqual(summary.restrictions,[{targetId:A,expiresAt:receipt.expiresAt,reason:'safety'}]);assert.equal(summary.players.some((player:any)=>player.id===A),false);
    assert.equal((await f.action({actionId:uuid(3),kind:'release',targetId:A,reason:'review-complete'})).status,200);
    assert.equal((await f.request('/boats','POST',{text:'allowed again'},A)).status,201);
  }finally{f.close();}
});

test('actions persist idempotent receipts, resolve canonical aliases, and roll back on storage failure',async()=>{
  const f=fixture();try{
    await f.guest(A,'Owner');await f.guest(B);f.db.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(B,A);
    const body={actionId:uuid(4),kind:'restrict',targetId:B,durationMinutes:60,reason:'spam'};
    const response=await f.action(body);assert.equal(response.status,200);const receipt=await response.json();assert.equal(receipt.targetId,A);
    f.reload();assert.deepEqual(await(await f.action(body)).json(),receipt);
    assert.equal((await f.action({...body,reason:'safety'})).status,409);
    assert.equal((await f.action({...body,targetId:A})).status,409,'retries must match the original request payload');
    assert.equal((await f.request('/boats','POST',{text:'blocked'},B)).status,403);
    await f.action({actionId:uuid(5),kind:'release',targetId:B,reason:'review-complete'});
    assert.equal((await f.request('/boats','POST',{text:'released'},B)).status,201);
    f.db.exec("CREATE TRIGGER fail_receipt BEFORE INSERT ON sea_moderation_receipts BEGIN SELECT RAISE(ABORT, 'test rollback'); END");
    assert.equal((await f.action({actionId:uuid(6),kind:'restrict',targetId:A,durationMinutes:15,reason:'safety'})).status,503);
    assert.equal((await(await f.request('/moderation-state','GET',undefined,B)).json()).canJoin,true,'failed receipt must roll back its policy');
  }finally{f.close();}
});

test('restrictions and room locks expire; locks preserve peers and deny admissions',async()=>{
  const f=fixture(),originalNow=Date.now;let now=1900000000000;Date.now=()=>now;
  try{
    const me=(await(await f.guest(A)).json()).me,peer=f.socket(me);
    const lock=await(await f.action({actionId:uuid(7),kind:'lock',durationMinutes:15,reason:'safety'})).json();
    assert.equal(lock.expiresAt,now+900000);assert.equal(peer.closed.length,0);
    assert.equal((await f.guest(B)).status,403);assert.equal((await f.request('/socket','GET',undefined,A)).status,403);
    assert.equal((await f.guest(A)).status,200,'existing ownership remains readable');
    now+=100;f.room.webSocketMessage(peer,JSON.stringify({type:'pose',x:.1,z:5,rotation:0,moving:true}));assert.equal(peer.data.player.x,.1);
    await f.action({actionId:uuid(8),kind:'restrict',targetId:A,durationMinutes:15,reason:'blocking'});
    now+=900001;
    assert.deepEqual(await(await f.request('/moderation-state')).json(),{canJoin:true,restrictedUntil:null,lockedUntil:null});
    assert.equal((await f.guest(B)).status,200);assert.equal((await f.request('/boats','POST',{text:'after expiry'},A)).status,201);
    await f.action({actionId:uuid(9),kind:'lock',durationMinutes:60,reason:'safety'});
    await f.action({actionId:uuid(10),kind:'unlock',reason:'review-complete'});
    assert.equal((await f.guest(C)).status,200);
  }finally{Date.now=originalNow;f.close();}
});

test('operator actions reject malformed, unknown, and unbounded policy requests',async()=>{
  const f=fixture();try{
    await f.guest(A);
    for(const body of [
      {actionId:uuid(11),kind:'restrict',targetId:A,durationMinutes:1,reason:'spam'},
      {actionId:uuid(11),kind:'restrict',targetId:A,durationMinutes:15,reason:'custom text'},
      {actionId:uuid(11),kind:'restrict',targetId:A,durationMinutes:15,reason:'spam',text:'private'},
      {actionId:'bad',kind:'lock',durationMinutes:15,reason:'safety'},
      {actionId:uuid(11),kind:'lock',targetId:A,durationMinutes:15,reason:'safety'},
      {actionId:uuid(11),kind:'release',targetId:A,durationMinutes:15,reason:'review-complete'},
      {actionId:uuid(11),kind:'unknown',reason:'safety'},
    ])assert.equal((await f.action(body)).status,400);
    assert.equal((await f.action({actionId:uuid(12),kind:'restrict',targetId:B,durationMinutes:15,reason:'spam'})).status,404);
    assert.equal((await f.request('/moderation-state','GET',undefined,B)).status,401);
  }finally{f.close();}
});

test('restriction retries finish closing stale sockets without reapplying a released policy',async()=>{
  const f=fixture();try{
    const me=(await(await f.guest(A)).json()).me;
    const body={actionId:uuid(13),kind:'restrict',targetId:A,durationMinutes:15,reason:'safety'};
    const receipt=await(await f.action(body)).json();
    const stale=f.socket(me);
    assert.deepEqual(await(await f.action(body)).json(),receipt);
    assert.deepEqual(stale.closed,[[4003,'temporarily_restricted']]);
    const released=await(await f.action({actionId:uuid(14),kind:'release',targetId:A,reason:'review-complete'})).json();assert.equal(released.expiresAt,null);
    const fresh=f.socket(me);
    assert.deepEqual(await(await f.action(body)).json(),receipt);
    assert.equal(fresh.closed.length,0);
    assert.equal((await(await f.request('/moderation-state')).json()).canJoin,true);
  }finally{f.close();}
});

test('prepared reports accept server identities only, preserve retries, and reject spoofed or nonexistent targets',async()=>{
  const f=fixture();try{
    await f.guest(A,'Reporter');await f.guest(B,'Target');await f.guest(C);
    f.db.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(C,A);
    await f.request('/boats','POST',{text:'SYNTHETIC PRIVATE LETTER'},B);
    const body={reportId:uuid(20),targetId:B,reason:'harassment'};
    const response=await f.request('/reports','POST',body,C);assert.equal(response.status,201);const result=await response.json();
    assert.deepEqual(Object.keys(result),['report']);assert.deepEqual(result.report,{id:uuid(20),reporterId:A,targetId:B,targetNickname:'Target',reason:'harassment',createdAt:result.report.createdAt});
    assert.equal(typeof result.report.createdAt,'number');assert.equal(JSON.stringify(result).includes('PRIVATE'),false);
    f.reload();assert.deepEqual(await(await f.request('/reports','POST',body,A)).json(),result);
    assert.equal((await f.request('/reports','POST',{...body,reason:'spam'},C)).status,409);
    assert.equal((await f.request('/reports','POST',{...body,reportId:uuid(21),targetId:A},C)).status,400);
    assert.equal((await f.request('/reports','POST',{...body,reportId:uuid(21),targetId:OP},A)).status,404);
    for(const change of [{reason:'custom narrative'},{targetNickname:'spoofed'},{reporterId:B},{text:'private letter'},{reason:'__proto__'},{reportId:'bad'}])assert.equal((await f.request('/reports','POST',{...body,...change},A)).status,400);
    assert.equal((await f.request('/reports','POST',body,OP)).status,401);
  }finally{f.close();}
});

test('report quotas follow canonical reporters and retries never consume quota',async()=>{
  const f=fixture(),originalNow=Date.now;let now=1900022400000;Date.now=()=>now;
  try{
    await f.guest(A);await f.guest(B);await f.guest(C);f.db.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(C,A);
    const send=(n:number,id=A)=>f.request('/reports','POST',{reportId:uuid(n),targetId:B,reason:'spam'},id);
    assert.equal((await send(30)).status,201);assert.equal((await send(30,C)).status,200);
    assert.equal((await send(31,C)).status,429);now+=30000;
    for(let n=31;n<=34;n++){assert.equal((await send(n,C)).status,201);now+=30000;}
    assert.equal((await send(35)).status,429);assert.equal((await send(30)).status,200);
    now=Math.floor(now/86400000)*86400000+86400000;
    assert.equal((await send(35,C)).status,201);
  }finally{Date.now=originalNow;f.close();}
});

test('report storage failure rolls back quota and prepared report atomically',async()=>{
  const f=fixture();try{
    await f.guest(A);await f.guest(B);
    f.db.exec("CREATE TRIGGER fail_report BEFORE INSERT ON sea_prepared_reports BEGIN SELECT RAISE(ABORT, 'test rollback'); END");
    const body={reportId:uuid(40),targetId:B,reason:'other'};
    assert.equal((await f.request('/reports','POST',body)).status,503);
    f.db.exec('DROP TRIGGER fail_report');assert.equal((await f.request('/reports','POST',body)).status,201);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_prepared_reports').get() as any).n,1);
  }finally{f.close();}
});

test('identity recovery preserves restrictions and report cooldown across the new canonical owner',async()=>{
  const f=fixture();try{
    await f.guest(A,'Owner');await f.guest(B);await f.guest(C,'Target');
    const report={reportId:uuid(60),targetId:C,reason:'spam'};
    const original=await(await f.request('/reports','POST',report,B)).json();
    const recovery=await(await f.request('/recovery','POST',{action:'create'},A)).json();
    const restriction=await(await f.action({actionId:uuid(61),kind:'restrict',targetId:B,durationMinutes:60,reason:'safety'})).json();
    assert.equal((await f.request('/recovery','POST',{action:'redeem',code:recovery.code},B)).status,200);
    assert.equal((await f.request('/boats','POST',{text:'cannot evade by recovering'},A)).status,403);
    assert.equal((await f.request('/boats','POST',{text:'cannot evade by recovering'},B)).status,403);
    const summary=await(await f.request('/operator/summary','GET',undefined,'',OP)).json();assert.deepEqual(summary.restrictions,[{targetId:A,expiresAt:restriction.expiresAt,reason:'safety'}]);
    assert.deepEqual(await(await f.request('/reports','POST',report,A)).json(),original,'the original prepared snapshot survives identity recovery');
    assert.equal((await f.request('/reports','POST',{...report,reportId:uuid(62)},A)).status,429);
    assert.equal((await f.action({actionId:uuid(63),kind:'release',targetId:B,reason:'review-complete'})).status,200);
    assert.equal((await f.request('/boats','POST',{text:'release covers canonical aliases'},B)).status,201);
  }finally{f.close();}
});

test('bounded receipts and prepared reports reject new records while retaining idempotent retries',async()=>{
  const f=fixture();try{
    await f.guest(A);await f.guest(B);
    const action={actionId:uuid(50),kind:'restrict',targetId:A,durationMinutes:15,reason:'spam'};
    const receipt=await(await f.action(action)).json();
    const report={reportId:uuid(51),targetId:B,reason:'other'};
    const prepared=await(await f.request('/reports','POST',report)).json();
    const insertReceipt=f.db.prepare('INSERT INTO sea_moderation_receipts(actionId,payload,receipt) VALUES(?,?,?)');
    const insertReport=f.db.prepare('INSERT INTO sea_prepared_reports(id,payload,reporterId,targetId,targetNickname,reason,createdAt) VALUES(?,?,?,?,?,?,?)');
    f.db.exec('BEGIN');
    for(let i=0;i<2047;i++)insertReceipt.run(uuid(10000+i),'{}','{}');
    for(let i=0;i<1999;i++)insertReport.run(uuid(20000+i),'{}',B,A,'Fixture','other',i);
    f.db.exec('COMMIT');
    assert.equal((await f.action({actionId:uuid(52),kind:'lock',durationMinutes:15,reason:'safety'})).status,429);
    assert.deepEqual(await(await f.action(action)).json(),receipt);
    assert.equal((await f.request('/reports','POST',{reportId:uuid(53),targetId:A,reason:'other'},B)).status,429);
    assert.deepEqual(await(await f.request('/reports','POST',report)).json(),prepared);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_moderation_receipts').get() as any).n,2048);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_prepared_reports').get() as any).n,2000);
  }finally{f.close();}
});

test('enum arrays cannot coerce into an unlock or report reason',async()=>{
 const f=fixture();try{
  await f.guest(A);await f.guest(B);
  await f.action({actionId:uuid(700),kind:'lock',durationMinutes:15,reason:'safety'});
  const before=await(await f.request('/moderation-state')).json();
  for(const body of [{actionId:uuid(701),kind:['unlock'],reason:'safety'},{actionId:uuid(702),kind:'unlock',reason:['safety']}])assert.equal((await f.action(body)).status,400);
  assert.deepEqual(await(await f.request('/moderation-state')).json(),before);
  assert.equal((await f.request('/reports','POST',{reportId:uuid(703),targetId:B,reason:['spam']},A)).status,400);
 }finally{f.close();}
});

test('capacity reserves an immutable undo receipt for each active restriction and room lock',async()=>{
  const f=fixture();try{
    await f.guest(A);
    const insert=f.db.prepare('INSERT INTO sea_moderation_receipts(actionId,payload,receipt) VALUES(?,?,?)');
    f.db.exec('BEGIN');for(let i=0;i<2044;i++)insert.run(uuid(30000+i),'{}','{}');f.db.exec('COMMIT');
    const restrict={actionId:uuid(800),kind:'restrict',targetId:A,durationMinutes:15,reason:'safety'};
    const lock={actionId:uuid(801),kind:'lock',durationMinutes:15,reason:'safety'};
    const restrictReceipt=await(await f.action(restrict)).json();
    assert.equal((await f.action(lock)).status,200);
    assert.equal((await f.action({actionId:uuid(802),kind:'lock',durationMinutes:60,reason:'safety'})).status,429,'a renewal cannot spend either undo reserve');
    assert.equal((await f.action({actionId:uuid(803),kind:'release',targetId:A,reason:'review-complete'})).status,200);
    assert.equal((await f.action({actionId:uuid(804),kind:'release',targetId:A,reason:'review-complete'})).status,429,'a no-op release cannot consume the lock reserve');
    assert.equal((await f.action({actionId:uuid(805),kind:'unlock',reason:'review-complete'})).status,200);
    assert.deepEqual(await(await f.request('/moderation-state')).json(),{canJoin:true,restrictedUntil:null,lockedUntil:null});
    assert.deepEqual(await(await f.action(restrict)).json(),restrictReceipt,'old receipts still replay without restoring released policies');
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_moderation_receipts').get() as any).n,2048);
    assert.equal((await f.action({actionId:uuid(806),kind:'lock',durationMinutes:15,reason:'safety'})).status,429);
  }finally{f.close();}
});

test('renewed restrictions retain their undo reserve and expired policies admit only ordinary capacity',async()=>{
  const f=fixture(),originalNow=Date.now;let now=1900000000000;Date.now=()=>now;
  try{
    await f.guest(A);
    const insert=f.db.prepare('INSERT INTO sea_moderation_receipts(actionId,payload,receipt) VALUES(?,?,?)');
    f.db.exec('BEGIN');for(let i=0;i<2045;i++)insert.run(uuid(40000+i),'{}','{}');f.db.exec('COMMIT');
    assert.equal((await f.action({actionId:uuid(810),kind:'restrict',targetId:A,durationMinutes:15,reason:'safety'})).status,200);
    assert.equal((await f.action({actionId:uuid(811),kind:'restrict',targetId:A,durationMinutes:60,reason:'spam'})).status,200,'renewal reserves one undo, not a second policy undo');
    assert.equal((await f.action({actionId:uuid(812),kind:'restrict',targetId:A,durationMinutes:15,reason:'spam'})).status,429);
    now+=3600001;
    assert.equal((await f.action({actionId:uuid(813),kind:'release',targetId:A,reason:'review-complete'})).status,200,'an expired no-op can use the final ordinary slot');
    assert.equal((await f.action({actionId:uuid(814),kind:'unlock',reason:'review-complete'})).status,429,'expiry does not allow growth beyond the receipt cap');
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_moderation_receipts').get() as any).n,2048);
  }finally{Date.now=originalNow;f.close();}
});

test('undo capacity counts recovered aliases as one active canonical policy and releases the entire alias group',async()=>{
  const f=fixture();try{
    await f.guest(A);await f.guest(B);await f.guest(C);
    f.db.prepare('INSERT INTO sea_identity_aliases(id,ownerId) VALUES(?,?)').run(B,A);
    const insertPolicy=f.db.prepare('INSERT INTO sea_moderation_policies(targetId,expiresAt,reason) VALUES(?,?,?)');
    insertPolicy.run(A,Date.now()+900000,'safety');insertPolicy.run(B,Date.now()+900000,'spam');
    const insert=f.db.prepare('INSERT INTO sea_moderation_receipts(actionId,payload,receipt) VALUES(?,?,?)');
    f.db.exec('BEGIN');for(let i=0;i<2045;i++)insert.run(uuid(50000+i),'{}','{}');f.db.exec('COMMIT');
    assert.equal((await f.action({actionId:uuid(820),kind:'restrict',targetId:C,durationMinutes:15,reason:'safety'})).status,200,'duplicate alias policy rows reserve one canonical undo');
    const released=await f.action({actionId:uuid(821),kind:'release',targetId:B,reason:'review-complete'});
    assert.equal(released.status,200);assert.equal((await released.json()).targetId,A);
    assert.equal((await f.action({actionId:uuid(822),kind:'release',targetId:C,reason:'review-complete'})).status,200);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_moderation_policies WHERE expiresAt>?').get(Date.now()) as any).n,0);
    assert.equal((f.db.prepare('SELECT COUNT(*) AS n FROM sea_moderation_receipts').get() as any).n,2048);
  }finally{f.close();}
});
