import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { SeaRoom, handleSeaRequest } from '../worker/sea-room.ts';
// @ts-expect-error Standalone browser module has no build step.
import { restoreRecoveryBackup } from '../public/sea/recovery-backup.js';
// @ts-expect-error Standalone browser module has no build step.
import { getBoatReplyToken } from '../public/sea/boat-replies-ui.js';

const ROOM='44444444-4444-4444-8444-444444444444';
const OTHER_ROOM='55555555-5555-4555-8555-555555555555';
const TOKEN='a'.repeat(64);
const source=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
const dispatcher=source.slice(source.indexOf('function locationMatchesRoom('),source.indexOf('function refreshEveningScene('));

function fixture() {
  const OriginalResponse=globalThis.Response,originalPair=(globalThis as any).WebSocketPair;
  class Socket {
    data:any; messages:string[]=[];
    send(message:string){this.messages.push(message);} close(){}
    serializeAttachment(value:unknown){this.data=structuredClone(value);} deserializeAttachment(){return structuredClone(this.data);}
  }
  globalThis.Response=class extends OriginalResponse {constructor(body?:BodyInit|null,init?:ResponseInit){super(body,{...init,status:init?.status===101?200:init?.status});}} as typeof Response;
  (globalThis as any).WebSocketPair=class {0=new Socket();1=new Socket();};
  const rooms=new Map<string,{db:DatabaseSync;room:SeaRoom;sockets:Socket[]}>();
  const env={SEA_ROOMS:{idFromName:(name:string)=>name,get:(id:unknown)=>({fetch:(request:Request)=>{
    let entry=rooms.get(String(id));
    if(!entry){
      const db=new DatabaseSync(':memory:'),sockets:Socket[]=[];
      const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{const statement=db.prepare(query);if(statement.columns().length)return statement.all(...values) as T[];statement.run(...values);return [];}},transactionSync<T>(fn:()=>T):T{db.exec('BEGIN');try{const result=fn();db.exec('COMMIT');return result;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:Socket)=>sockets.push(socket)};
      entry={db,room:new SeaRoom(ctx),sockets};rooms.set(String(id),entry);
    }
    return entry.room.fetch(request);
  }})}};
  const call=(path:string,body?:unknown,cookie?:string,method='POST',headers:Record<string,string>={})=>handleSeaRequest(new Request('https://osey.app/api/sea'+path,{method,headers:{Origin:'https://osey.app',...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
  const session=async(roomId=ROOM,cookie?:string,extra:Record<string,unknown>={})=>{const response=await call('/session',{roomId,...extra},cookie);assert.equal(response.status,200);return {cookie:cookie??response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; '),...await response.json()};};
  const create=async(cookie:string)=>{const response=await call(`/rooms/${ROOM}/recovery`,{action:'create'},cookie);assert.equal(response.status,200);return await response.json();};
  const restore=(cookie:string,code:string)=>restoreRecoveryBackup({backup:{roomId:ROOM,code},request:async(path:string,options:{body:unknown;method:string})=>{const response=await call(path.replace('/api/sea',''),options.body,cookie,options.method);const value=await response.json();if(!response.ok)throw Error(response.status+':'+value.error);return value;}});
  return {rooms,call,session,create,restore,close(){globalThis.Response=OriginalResponse;(globalThis as any).WebSocketPair=originalPair;for(const {db} of rooms.values())db.close();}};
}

function incoming(overrides:Record<string,unknown>={}) {
  const location=new URL('https://osey.app/sea?room='+ROOM+'#reply='+TOKEN),opened:string[]=[],travel:string[]=[];
  const context=createContext({window:new EventTarget(),location,URL,URLSearchParams,queueMicrotask,document:{hidden:false},history:{replaceState:(_state:unknown,_title:string,url:URL)=>{location.href=url.href;}},roomId:ROOM,snapshotEpoch:-1,socketEpoch:1,connected:false,ready:true,pendingMeet:null,pendingReply:TOKEN,pendingSkipping:null,pendingSledChallenge:null,panel:null,selectedId:null,stargazing:false,destroyed:false,getBoatReplyToken,worldControlsLocked:()=>Boolean(context.panel),dismissFirstStep(){},suppressDockGuidance(){},stopWalking(){},startTravel:(_destination:string,packet:{token:string})=>travel.push(packet.token),openPanel:(panel:string,token:string)=>{context.panel=panel;context.selectedId=token;opened.push(token);},...overrides});
  runInContext(dispatcher,context);
  return {context,location,opened,travel};
}

test('an incoming reply opens by HTTP when all 24 world socket seats are occupied',async()=>{
  const f=fixture();try{
    const owner=await f.session(),recipient=await f.session();
    const {boat}=await(await f.call(`/rooms/${ROOM}/boats`,{text:'SYNTHETIC CAPACITY LETTER'},owner.cookie)).json();
    const {thread}=await(await f.call(`/rooms/${ROOM}/boats`,{action:'reply-create',boatId:boat.id},owner.cookie)).json();
    for(let count=0;count<24;count++)assert.equal((await f.call(`/rooms/${ROOM}/socket`,undefined,owner.cookie,'GET',{Upgrade:'websocket'})).status,200);
    assert.equal((await f.call(`/rooms/${ROOM}/socket`,undefined,recipient.cookie,'GET',{Upgrade:'websocket'})).status,409);
    let opening:Promise<Response>|undefined;
    const {context}=incoming({pendingReply:thread.token,openPanel:(panel:string,token:string)=>{assert.equal(panel,'boat-reply-invite');opening=f.call(`/rooms/${ROOM}/boats`,{action:'reply-open',token},recipient.cookie);}});
    context.location.hash='#reply='+thread.token;
    context.openIncomingExperience();
    assert.ok(opening,'the disconnected recipient must reach the HTTP reply panel');
    assert.equal((await opening).status,200);
    const inbox=await(await f.call(`/rooms/${ROOM}/boats`,{action:'reply-list'},recipient.cookie)).json();
    assert.equal(inbox.threads[0].threadId,thread.threadId);
    assert.equal(f.rooms.get(ROOM)!.sockets.length,24,'reply access does not admit a world socket');
  }finally{f.close();}
});

test('initial UI readiness dispatches a queued reply before a world snapshot arrives',async()=>{
  const {context,opened}=incoming({ready:false});
  Object.assign(context,{setSeaLoading(){},root:{dataset:{}},contextButton:{disabled:true},$(){return {};},changeAction(){},world:{getPose(){return {};}},chrome:{},connect(){},initializeSledInbox(){},sledInbox:{load:async()=>{}},hasChosenProfile:()=>true,justRecovered:false,showArrivalGuidance(){}});
  const tail=source.slice(source.lastIndexOf("  setSeaLoading(root,'ready');"),source.indexOf('} catch (error) {\n  setSeaLoading'));
  runInContext(tail,context);
  await Promise.resolve();
  assert.deepEqual(opened,[TOKEN]);
});

test('queued HTTP replies respect overlays, hidden documents and pending meet travel order',()=>{
  for(const overrides of [{ready:false},{panel:'profile'},{stargazing:true},{document:{hidden:true}},{destroyed:true},{roomId:OTHER_ROOM}]){
    const {context,opened}=incoming(overrides);context.openIncomingExperience();assert.deepEqual(opened,[],JSON.stringify(overrides));assert.equal(context.pendingReply,TOKEN);
  }
  const {context,opened,travel}=incoming({pendingMeet:'meet-token',pendingSkipping:'skip-token'});
  context.openIncomingExperience();assert.deepEqual(opened,[]);assert.deepEqual(travel,[]);assert.equal(context.pendingReply,TOKEN);
  context.connected=true;context.openIncomingExperience();assert.deepEqual(travel,[],'meet travel still requires this socket snapshot');
  context.snapshotEpoch=1;context.openIncomingExperience();assert.deepEqual(travel,['meet-token']);assert.deepEqual(opened,[]);
  context.pendingMeet=null;context.connected=false;context.openIncomingExperience();assert.deepEqual(opened,[TOKEN]);assert.equal(context.pendingSkipping,'skip-token');
  context.panel=null;context.openIncomingExperience();assert.equal(context.pendingSkipping,'skip-token','world challenges still wait for a live socket snapshot');
});

test('a valid backup restores at the lifetime profile cap without allocating another profile',async()=>{
  const f=fixture();try{
    const owner=await f.session(ROOM,undefined,{nickname:'Saved owner'}),fresh=await f.session(OTHER_ROOM),backup=await f.create(owner.cookie),entry=f.rooms.get(ROOM)!;
    entry.db.exec("WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<2047) INSERT INTO sea_profiles(id,nickname,gender,color,badge,nextNumber,createdAt) SELECT printf('%064x',n),'fixture','male','cream','moon',1,10000 FROM seq");
    assert.equal((await f.call('/session',{roomId:ROOM},fresh.cookie)).status,409,'ordinary admission still respects the profile cap');
    assert.equal(await f.restore(fresh.cookie,backup.code),ROOM);
    assert.equal((await f.session(ROOM,fresh.cookie)).me.id,owner.me.id);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_profiles').get()!.n,2048);
    assert.equal(entry.sockets.length,0);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_recovery_codes').get()!.n,0);
    const outsider=await f.session(OTHER_ROOM);
    assert.equal((await f.call(`/rooms/${ROOM}/recovery`,{action:'redeem',code:backup.code},outsider.cookie)).status,400);
  }finally{f.close();}
});

test('profile-free recovery remains authenticated, atomic and restricted to the code owner',async()=>{
  const f=fixture();try{
    const owner=await f.session(),fresh=await f.session(OTHER_ROOM),backup=await f.create(owner.cookie),entry=f.rooms.get(ROOM)!;
    const redeem={action:'redeem',code:backup.code},path=`/rooms/${ROOM}/recovery`;
    assert.equal((await f.call(path,redeem)).status,401);
    assert.equal((await f.call(path,redeem,fresh.cookie,'POST',{Origin:'https://evil.example'})).status,403);
    assert.equal((await f.call(path,{action:'create'},fresh.cookie)).status,401);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`,{text:'unauthenticated room write'},fresh.cookie)).status,401);
    entry.db.exec("CREATE TRIGGER fixture_recovery_fail BEFORE INSERT ON sea_identity_aliases BEGIN SELECT RAISE(ABORT,'fixture failure'); END;");
    assert.equal((await f.call(path,redeem,fresh.cookie)).status,503);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_recovery_codes').get()!.n,1);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_recovery_receipts').get()!.n,0);
    entry.db.exec('DROP TRIGGER fixture_recovery_fail');
    entry.db.prepare('INSERT INTO sea_moderation_policies(targetId,expiresAt,reason) VALUES(?,?,?)').run(owner.me.id,Date.now()+60000,'safety');
    assert.equal((await f.call(path,redeem,fresh.cookie)).status,200);
    assert.equal((await f.call(path,redeem,fresh.cookie)).status,200,'same credential can confirm a lost commit response');
    assert.equal((await f.call(`/rooms/${ROOM}/boats`,{text:'cannot evade owner restriction'},fresh.cookie)).status,403);
    assert.equal((await f.session(ROOM,fresh.cookie)).me.id,owner.me.id);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_profiles').get()!.n,1);
  }finally{f.close();}
});

test('profile-free recovery prunes expired redeem counters while retaining active principal and room budgets',async()=>{
  const f=fixture();try{
    const owner=await f.session(),fresh=await f.session(OTHER_ROOM),backup=await f.create(owner.cookie),entry=f.rooms.get(ROOM)!,now=Date.now();
    const insert=entry.db.prepare('INSERT INTO sea_recovery_limits(id,windowAt,attempts) VALUES(?,?,?)');
    for(let index=0;index<60;index++)insert.run('redeem:expired-'+index,now-900000,5);
    insert.run('redeem:'+fresh.me.id,now,4);
    insert.run('redeem:room',now,59);
    insert.run('create:fixture',now-1800000,4);
    const createCounters=entry.db.prepare("SELECT * FROM sea_recovery_limits WHERE id LIKE 'create:%' ORDER BY id").all();
    const path=`/rooms/${ROOM}/recovery`;
    assert.equal((await f.call(path,{action:'redeem',code:backup.code},fresh.cookie)).status,200);
    const redeemCounters=entry.db.prepare("SELECT id,windowAt,attempts FROM sea_recovery_limits WHERE id LIKE 'redeem:%' ORDER BY id").all();
    assert.equal(redeemCounters.length,2,'expired anonymous principals must not accumulate across recovery windows');
    assert.deepEqual(redeemCounters.map(row=>({...row})),[
      {id:'redeem:'+fresh.me.id,windowAt:now,attempts:5},{id:'redeem:room',windowAt:now,attempts:60},
    ]);
    assert.deepEqual(entry.db.prepare("SELECT * FROM sea_recovery_limits WHERE id LIKE 'create:%' ORDER BY id").all(),createCounters);
    assert.equal((await f.call(path,{action:'redeem',code:'osey-'+'f'.repeat(64)},fresh.cookie)).status,429,'the active principal counter was not reset');
    const outsider=await f.session(OTHER_ROOM);
    assert.equal((await f.call(path,{action:'redeem',code:'osey-'+'f'.repeat(64)},outsider.cookie)).status,429,'changing a principal cannot reset the active room counter');
    assert.equal((await f.call(path,{action:'redeem',code:backup.code},fresh.cookie)).status,200,'a lost-response confirmation does not spend another attempt');
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_identity_aliases').get()!.n,1);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_recovery_codes').get()!.n,0);
    assert.equal(entry.db.prepare('SELECT COUNT(*) AS n FROM sea_profiles').get()!.n,1);
  }finally{f.close();}
});
