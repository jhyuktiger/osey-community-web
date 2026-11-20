import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom,handleSeaRequest } from '../worker/sea-room.ts';

const ROOM='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
function fixture(){
  const db=new DatabaseSync(':memory:'),sockets:any[]=[],accepted:any[]=[];
  const OriginalResponse=globalThis.Response,originalPair=(globalThis as any).WebSocketPair;
  class Socket{data:any;messages:any[]=[];send(raw:string){this.messages.push(JSON.parse(raw));}close(){}serializeAttachment(value:unknown){this.data=structuredClone(value);}deserializeAttachment(){return structuredClone(this.data);}}
  globalThis.Response=class extends OriginalResponse{constructor(body?:BodyInit|null,init?:ResponseInit){super(body,{...init,status:init?.status===101?200:init?.status});}} as typeof Response;
  (globalThis as any).WebSocketPair=class{0=new Socket();1=new Socket();constructor(){accepted.push(this[1]);}};
  const ctx={storage:{sql:{exec<T extends Record<string,unknown>>(query:string,...values:(string|number)[]):T[]{const statement=db.prepare(query);if(statement.columns().length)return statement.all(...values) as T[];statement.run(...values);return [];}},transactionSync<T>(run:()=>T):T{db.exec('BEGIN');try{const value=run();db.exec('COMMIT');return value;}catch(error){db.exec('ROLLBACK');throw error;}}},getWebSockets:()=>sockets,acceptWebSocket:(socket:any)=>sockets.push(socket)};
  let room=new SeaRoom(ctx);
  const env={SEA_ROOMS:{idFromName:(id:string)=>id,get:()=>({fetch:(request:Request)=>room.fetch(request)})}};
  const call=(path:string,method='GET',body?:unknown,cookie?:string,headers:Record<string,string>={})=>handleSeaRequest(new Request('https://osey.app/api/sea'+path,{method,headers:{Origin:'https://osey.app',...(cookie?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})}),env);
  const session=async(cookie?:string)=>{const response=await call('/session','POST',{roomId:ROOM},cookie);return {...await response.json(),cookie:cookie??response.headers.getSetCookie().map(value=>value.split(';')[0]).join('; ')};};
  const connect=async(cookie:string)=>{assert.equal((await call('/rooms/'+ROOM+'/socket','GET',undefined,cookie,{Upgrade:'websocket'})).status,200);return accepted.at(-1);};
  const wardrobe=(cookie:string)=>call('/rooms/'+ROOM+'/wardrobe','GET',undefined,cookie);
  const equip=(cookie:string,slot:string,itemId:string|null,extra:Record<string,unknown>={})=>call('/rooms/'+ROOM+'/wardrobe/equip','POST',{slot,itemId,...extra},cookie);
  return {db,sockets,session,connect,call,wardrobe,equip,reload(){room=new SeaRoom(ctx);},close(){globalThis.Response=OriginalResponse;(globalThis as any).WebSocketPair=originalPair;db.close();}};
}

test('the wardrobe gateway requires the existing guest, same origin, exact method and server-owned inventory',async()=>{
  const f=fixture();try{
    const owner=await f.session(),path='/rooms/'+ROOM+'/wardrobe';
    assert.equal((await f.wardrobe('')).status,401);
    assert.equal((await f.call(path,'GET',undefined,owner.cookie,{Origin:'https://other.test'})).status,403);
    assert.equal((await f.call(path,'POST',{},owner.cookie)).status,405);
    assert.equal((await f.call(path+'/equip','GET',undefined,owner.cookie)).status,405);
    assert.equal((await f.equip(owner.cookie,'hat','beach-bucket-hat',{unlocked:['beach-bucket-hat']})).status,400);
    assert.equal((await f.equip(owner.cookie,'hat','beach-bucket-hat')).status,409);
    assert.deepEqual(await(await f.wardrobe(owner.cookie)).json(),{unlocked:[],equipped:{hat:null,trail:null,boat:null}});
    assert.deepEqual(Object.keys(owner.me).sort(),['badge','color','gender','id','nickname'],'the public profile shape is stable');
  }finally{f.close();}
});

test('safe historical server records seed permanent unlocks without implicitly equipping items',async()=>{
  const f=fixture();try{
    const owner=await f.session();
    f.db.prepare('UPDATE sea_profiles SET nextNumber=2 WHERE id=?').run(owner.me.id);
    f.db.prepare('INSERT INTO sea_coin_wallet(id,best10) VALUES(?,200)').run(owner.me.id);
    f.db.prepare('INSERT INTO sea_sled_bests(ownerId,timeMs,recordedAt,record) VALUES(?,13500,10000,?)').run(owner.me.id,'{}');
    const state=await(await f.wardrobe(owner.cookie)).json();
    assert.deepEqual(state,{unlocked:['beach-bucket-hat','shore-footprints','paper-boat-stars'],equipped:{hat:null,trail:null,boat:null}});
    f.db.prepare('DELETE FROM sea_sled_bests').run();f.db.prepare('DELETE FROM sea_coin_wallet').run();f.db.prepare('UPDATE sea_profiles SET nextNumber=1 WHERE id=?').run(owner.me.id);f.reload();
    assert.deepEqual(await(await f.wardrobe(owner.cookie)).json(),state);
    const empty=await f.session();
    f.db.prepare('INSERT INTO sea_coin_wallet(id,best10) VALUES(?,199)').run(empty.me.id);
    assert.deepEqual((await(await f.wardrobe(empty.cookie)).json()).unlocked,[],'old rows below 20m or without evidence do not unlock');
  }finally{f.close();}
});

test('two owner tabs share private inventory while peers see only equipment, including offline boat owners',async()=>{
  const f=fixture();try{
    const owner=await f.session(),friend=await f.session(),one=await f.connect(owner.cookie),two=await f.connect(owner.cookie),peer=await f.connect(friend.cookie);
    const launched=await f.call('/rooms/'+ROOM+'/boats','POST',{text:'SYNTHETIC PRIVATE LETTER'},owner.cookie);assert.equal(launched.status,201);
    for(const socket of [one,two])assert.ok(socket.messages.some((event:any)=>event.type==='wardrobe-state'&&event.wardrobe.unlocked.includes('paper-boat-stars')));
    assert.equal(peer.messages.some((event:any)=>event.type==='wardrobe-state'),false);
    const equipped=await(await f.equip(owner.cookie,'boat','paper-boat-stars')).json();
    for(const socket of [one,two,peer])assert.deepEqual(socket.messages.filter((event:any)=>event.type==='wardrobe').at(-1),{type:'wardrobe',guestId:owner.me.id,equipped:equipped.equipped});
    assert.equal(JSON.stringify(peer.messages).includes('unlocked'),false);assert.equal(JSON.stringify(peer.messages).includes('SYNTHETIC PRIVATE LETTER'),false);
    f.sockets.splice(f.sockets.indexOf(one),1);f.sockets.splice(f.sockets.indexOf(two),1);f.reload();
    const latest=await f.connect(friend.cookie),snapshot=latest.messages.find((event:any)=>event.type==='snapshot');
    assert.deepEqual(snapshot.wardrobe[owner.me.id],equipped.equipped,'a saved boat retains stars when its owner is offline');
    assert.equal(JSON.stringify(snapshot.wardrobe).includes('unlocked'),false);
    const fresh=await f.session(),code=await(await f.call('/rooms/'+ROOM+'/recovery','POST',{action:'create'},owner.cookie)).json();
    assert.equal((await f.call('/rooms/'+ROOM+'/recovery','POST',{action:'redeem',code:code.code},fresh.cookie)).status,200);
    f.reload();assert.deepEqual(await(await f.wardrobe(fresh.cookie)).json(),equipped);
    assert.deepEqual((await f.session(fresh.cookie)).wardrobeState,equipped,'recovery uses the canonical wardrobe without copying rows');
    assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM sea_wardrobe').get()!.n,1);
  }finally{f.close();}
});
