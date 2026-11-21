import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SeaRoom, handleSeaRequest } from '../worker/sea-room.ts';
import { seaPose } from '../worker/sea-core.ts';
import { HARBOR_SEATS } from '../public/sea/harbor-actions.js';
import { benchApproach, PLAYER_CLEARANCE, isStandable } from '../public/sea/harbor-layout.js';
import { beachLifePosition } from '../public/sea/beach-life.js';

const ROOM = '11111111-1111-4111-8111-111111111111';
const OTHER_ROOM = '22222222-2222-4222-8222-222222222222';

test('a visit to a friend preserves the default beach and the guest’s saved boats', async () => {
  const f = fixture();
  try {
    const home = await f.call('/session', 'POST', { roomId: ROOM });
    const homeState = await home.json();
    const legacyCookies = f.cookies(home).split('; ').filter(cookie => !cookie.startsWith('osey_sea_home=')).join('; ');
    const saved = await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'A letter to return to' }, legacyCookies);
    assert.equal(saved.status, 201);
    const { boat } = await saved.json();

    const visit = await f.call('/session', 'POST', { roomId: OTHER_ROOM }, legacyCookies);
    const visitState = await visit.json();
    assert.equal(visitState.roomId, OTHER_ROOM);
    assert.equal(visitState.homeRoomId, ROOM);
    assert.equal(visitState.me.id, homeState.me.id);
    assert.deepEqual(visitState.mine, []);

    const edited = await f.call('/session', 'POST', { roomId: OTHER_ROOM, nickname: 'Friend visit' }, f.cookies(visit));
    assert.equal((await edited.json()).homeRoomId, ROOM);
    const returned = await f.call('/session', 'POST', {}, f.cookies(edited));
    const returnedState = await returned.json();
    assert.equal(returnedState.roomId, ROOM);
    assert.equal(returnedState.homeRoomId, ROOM);
    assert.deepEqual(returnedState.mine, [boat]);
  } finally { f.close(); }
});

test('instant travel is room-authoritative, separates guests and clears actions in every alias',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=10000;Date.now=()=>now;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const friend=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!;
    for(const id of [me.id,friend.id,me.id])await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    const [actor,peer,alias]=boundary.accepted;
    const travel=(socket:typeof actor,zone:unknown,extra={})=>entry.room.webSocketMessage(socket,JSON.stringify({type:'travel',zone,...extra}));
    const events=(socket:typeof actor)=>socket.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='travel');
    for(const zone of ['bad','constructor',null,{}])travel(actor,zone);
    travel(actor,'mining',{x:99});assert.equal(events(peer).length,0,'coordinates cannot be supplied by the client');
    travel(actor,'mining');assert.equal(events(peer).length,1);
    const event=events(peer)[0];assert.equal(event.zone,'mining');assert.ok(event.player.z>26);assert.equal(event.player.moving,false);
    assert.deepEqual(actor.data.player,event.player);assert.deepEqual(alias.data.player,event.player);
    travel(peer,'mining');const second=events(peer).at(-1).player;
    assert.ok(Math.hypot(second.x-event.player.x,second.z-event.player.z)>=PLAYER_CLEARANCE-.0001);
    now+=600;travel(alias,'dock');assert.equal(events(actor).at(-1).zone,'dock');
    const arrived=events(actor).at(-1).player;assert.ok(arrived.z<-4.5);assert.equal(arrived.action,undefined);
    assert.deepEqual(actor.data.player,alias.data.player);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('instant travel cancels mining, gestures and seats across aliases and persists the neutral arrival',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=10000;Date.now=()=>now;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const upgrade=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
    await upgrade();await upgrade();const [actor,alias]=boundary.accepted;
    const travel=(zone:string)=>entry.room.webSocketMessage(actor,JSON.stringify({type:'travel',zone}));
    const pose=(extra:Record<string,unknown>)=>{const {x,z,rotation}=actor.data.player;entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x,z,rotation,moving:false,...extra}));};
    const neutral=()=>{for(const socket of [actor,alias])for(const key of ['action','actionId','actionProgress','emote','seatId','seatLeaving','running'])assert.equal(socket.data.player[key],undefined,key+' must clear in every tab');};
    travel('mining');
    const actionId='33333333-3333-4333-8333-333333333333';
    const started=await entry.room.fetch(new Request('https://sea.internal/mining',{method:'POST',headers:{'x-sea-guest-id':me.id,'Content-Type':'application/json'},body:JSON.stringify({action:'start',actionId})}));
    assert.equal(started.status,200);assert.ok((await started.json()).mining.active);
    pose({action:'mine',actionId,actionProgress:0});assert.equal(alias.data.player.action,'mine');
    now+=600;travel('shore');neutral();
    const mining=entry.db.prepare('SELECT activeActionId,lastResult,available FROM sea_mining_state WHERE id = ?').get(me.id);
    assert.deepEqual({...mining},{activeActionId:'',lastResult:'cancelled',available:0},'travel cancels pending work without granting a coin');
    now+=100;pose({action:'emote',emote:'dance',actionId,actionProgress:0});assert.equal(alias.data.player.emote,'dance');
    now+=500;travel('bench');neutral();
    const arrived=actor.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='travel').at(-1);
    const seat=HARBOR_SEATS.find(seat=>seat.benchId===arrived.benchId&&Math.hypot(benchApproach(seat).x-actor.data.player.x,benchApproach(seat).z-actor.data.player.z)<.01)!;
    assert.ok(seat,'a bench destination must arrive at a real free seat approach');
    now+=100;pose({x:seat.x,z:seat.z,rotation:seat.rotation,action:'sit',seatId:seat.id,actionProgress:1});
    assert.equal(alias.data.player.action,'sit');
    now+=500;travel('dock');neutral();const destination={...actor.data.player};
    const saved=JSON.parse((entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(me.id) as {pose:string}).pose);
    assert.deepEqual(saved,{x:destination.x,z:destination.z,rotation:destination.rotation,moving:false});
    entry.ctx.getWebSockets().splice(0);f.reload();await upgrade();
    const restored=boundary.accepted.at(-1)!.data.player;
    assert.deepEqual(restored,destination,'room reload restores the arrived place rather than the old mine or occupied bench');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('instant travel cooldown survives a replacement alias and room-object reload',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=10000;Date.now=()=>now;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const upgrade=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
    await upgrade();const first=boundary.accepted[0];
    entry.room.webSocketMessage(first,JSON.stringify({type:'travel',zone:'mining'}));
    await upgrade();const replacement=boundary.accepted[1];
    entry.ctx.getWebSockets().splice(0,1);f.reload();now+=100;
    entry.room.webSocketMessage(replacement,JSON.stringify({type:'travel',zone:'dock'}));
    assert.equal(JSON.parse(replacement.messages.at(-1)!).type,'travel-blocked','a new tab cannot bypass the shared wait by replacing the earlier tab');
    assert.ok(replacement.data.player.z>26);
    now+=400;entry.room.webSocketMessage(replacement,JSON.stringify({type:'travel',zone:'dock'}));
    assert.equal(JSON.parse(replacement.messages.at(-1)!).type,'travel','the next valid trip is accepted at the exact cooldown boundary');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('instant travel ignores untrusted coordinates and never changes or broadcasts into another room',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>10000;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const other=(await(await f.call('/session','POST',{roomId:OTHER_ROOM})).json()).me;
    const ownRoom=f.rooms.get(ROOM)!,otherRoom=f.rooms.get(OTHER_ROOM)!;
    for(const [entry,id] of [[ownRoom,me.id],[otherRoom,other.id]] as const)await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    const [actor,outsider]=boundary.accepted,original={...actor.data.player},otherOriginal={...outsider.data.player};
    const otherMessages=outsider.messages.length;
    for(const extra of [{x:0,z:-5.9},{rotation:Math.PI},{playerId:other.id},{roomId:OTHER_ROOM},{player:{id:other.id,x:0,z:0}}])ownRoom.room.webSocketMessage(actor,JSON.stringify({type:'travel',zone:'dock',...extra}));
    assert.deepEqual(actor.data.player,original,'a malformed travel cannot supply even otherwise valid world coordinates');
    ownRoom.room.webSocketMessage(actor,JSON.stringify({type:'travel',zone:'mining'}));
    assert.ok(actor.data.player.z>26);assert.deepEqual(outsider.data.player,otherOriginal);assert.equal(outsider.messages.length,otherMessages);
    assert.equal(otherRoom.db.prepare('SELECT COUNT(*) AS n FROM sea_resting_poses').get()!.n,0,'a trip cannot create a checkpoint in a different room');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('dog petting binds the canonical nearby resting actor and rejects identity and pose forgery',async()=>{
  const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=10000;Date.now=()=>now;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,friend=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!;
    for(const id of [me.id,friend.id,me.id])await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    const [actor,peer,alias]=boundary.accepted;
    const events=(socket:typeof actor)=>socket.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='beach-life');
    const request=(extra={})=>entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'dog',actionId:crypto.randomUUID(),rotation:-123,...extra}));
    for(const [distance,extra] of [[1,{moving:true}],[1,{action:'jump',actionProgress:.2}],[1,{action:'emote',emote:'dance',actionProgress:.2}],[.79,{}],[1.13,{}],[3,{}]] as const) {
      now+=1000;const dog=creaturePosition('dog',creatureClock(actor.data.creatures?.dog,now/1000));
      entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:dog.x,z:dog.z+distance,rotation:.15,moving:false,...extra}));
      request();assert.equal(events(peer).length,0,'moving, active or unreachable actors cannot start a pet gesture');
    }
    now+=1000;const dog=creaturePosition('dog',creatureClock(actor.data.creatures?.dog,now/1000));
    for(const socket of [actor,alias]){socket.data.player={...socket.data.player,x:dog.x,z:dog.z+1,action:undefined,moving:false};socket.data.lastPoseAt=now;}
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:dog.x,z:dog.z+1,rotation:.15,moving:false}));
    assert.equal(actor.data.player.action,undefined);assert.equal(actor.data.player.moving,false);
    request({playerId:friend.id});assert.equal(events(peer).length,0,'the request cannot nominate a different actor');
    request();const event=events(peer).at(-1);
    assert.ok(event);assert.equal(event.playerId,me.id);assert.equal(event.id,'dog');assert.equal(event.action,'pet');
    const expected=((Math.atan2(dog.x-actor.data.player.x,dog.z-actor.data.player.z)%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
    assert.equal(event.rotation,expected,'the actor faces the dog from its server position, regardless of the supplied rotation');
    for(const socket of [actor,peer,alias])assert.deepEqual(events(socket),[event]);
    assert.equal(event.x,dog.x);assert.equal(event.z,dog.z);
    assert.equal(JSON.stringify(event).includes(friend.id),false);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('public actions validate finite progress, canonical seating and legacy idle poses', () => {
  const base = {x:0,z:5,rotation:0,moving:false};
  assert.deepEqual(seaPose(base),base);
  for(const point of [{x:-33,z:39},{x:33,z:4},{x:0,z:39}])assert.deepEqual(seaPose({...base,...point}),{...base,...point});
  assert.equal(seaPose({...base,moving:true,running:true})?.running,true);
  assert.equal(seaPose({...base,running:true})?.running,undefined);
  assert.equal(seaPose({...base,running:'fast'}),undefined);
  assert.equal(seaPose({...base,action:'jump',actionProgress:.5})?.action,'jump');
  for (const actionProgress of [NaN,Infinity,-.1,1.1,'half']) assert.equal(seaPose({...base,action:'jump',actionProgress}),undefined);
  assert.equal(seaPose({...base,action:'fly',actionProgress:.5}),undefined);
  const seat = HARBOR_SEATS[0];
  const seated = seaPose({...base,x:seat.x,z:seat.z-.6,rotation:0,action:'sit',seatId:seat.id,actionProgress:.5});
  assert.equal(seated?.seatId,seat.id);
  assert.equal(seated?.x,seat.x); assert.equal(seated?.z,seat.z);
  assert.equal(seated?.moving,false);
  assert.equal(seated?.rotation,seat.rotation);
  assert.equal(seaPose({...base,action:'sit',seatId:seat.id,actionProgress:1}),undefined,'a remote seat cannot teleport the sender');
});

test('seat exit direction is explicit only for canonical seated poses and rejects malformed flags', () => {
  const seat=HARBOR_SEATS[0],base={x:seat.x,z:seat.z-.6,rotation:0,moving:false};
  const sitting={...base,action:'sit',seatId:seat.id,actionProgress:.8};
  const leaving=seaPose({...sitting,seatLeaving:true});
  assert.deepEqual(leaving,{x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',actionProgress:.8,seatId:seat.id,seatLeaving:true});
  for(const value of [{...sitting},{...sitting,seatLeaving:false}, {...base,seatLeaving:true}, {...base,action:'jump',actionProgress:.2,seatLeaving:true}]) {
    const pose=seaPose(value);
    assert.ok(pose); assert.equal(Object.hasOwn(pose,'seatLeaving'),false,'only an active sit exit carries the optional flag');
  }
  for(const seatLeaving of [null,'true',0,1,{},[]]) {
    for(const pose of [base,sitting,{...base,action:'jump',actionProgress:.2}]) assert.equal(seaPose({...pose,seatLeaving}),undefined,'a non-boolean flag must reject the entire pose');
  }
  assert.equal(seaPose({...sitting,x:20,z:20,seatLeaving:true}),undefined,'direction cannot bypass the canonical seat-distance guard');
});

test('emote poses allow only known gestures and finite progress while keeping travel and seat metadata neutral', () => {
  const base={x:0,z:5,rotation:-Math.PI,moving:true,running:true};
  for(const emote of ['wave','cheer','dance','laugh','heart','sad']) {
    const pose=seaPose({...base,action:'emote',emote,actionProgress:.25,seatId:HARBOR_SEATS[0].id,seatLeaving:true});
    assert.deepEqual(pose,{x:0,z:5,rotation:Math.PI,moving:false,action:'emote',emote,actionProgress:.25});
  }
  for(const emote of [undefined,null,'','Wave','sleep','constructor','toString','__proto__',0,{}]) assert.equal(seaPose({...base,action:'emote',emote,actionProgress:.25}),undefined);
  for(const actionProgress of [undefined,null,NaN,Infinity,-.01,1.01,'half']) assert.equal(seaPose({...base,action:'emote',emote:'wave',actionProgress}),undefined);
  const seat=HARBOR_SEATS[0];
  for(const pose of [{...base},{...base,action:'jump',actionProgress:.3},{...base,x:seat.x,z:seat.z,action:'sit',seatId:seat.id,actionProgress:1}]) {
    const parsed=seaPose({...pose,emote:'wave'});assert.ok(parsed);assert.equal(Object.hasOwn(parsed,'emote'),false,'ordinary poses cannot retain stale emote metadata');
  }
});

test('transient action tokens accept UUIDs only and cannot remain on idle or seated poses',()=>{
  const base={x:0,z:5,rotation:0,moving:false},actionId='01234567-89AB-4CDE-8FAB-0123456789AB';
  for(const extra of [{action:'jump',actionProgress:.2},{action:'emote',emote:'wave',actionProgress:.2}]) {
    const pose=seaPose({...base,...extra,actionId});assert.equal(pose?.actionId,actionId.toLowerCase());
    assert.ok(seaPose({...base,...extra}),'legacy action packets remain supported without tokens');
  }
  const seat=HARBOR_SEATS[0];
  for(const extra of [{},{action:'sit',x:seat.x,z:seat.z,seatId:seat.id,actionProgress:1}]) assert.equal(Object.hasOwn(seaPose({...base,...extra,actionId})!,'actionId'),false);
  for(const actionId of [null,'','not-a-uuid','constructor','__proto__',42,false,{}]) {
    for(const extra of [{},{action:'jump',actionProgress:.2},{action:'emote',emote:'wave',actionProgress:.2}]) assert.equal(seaPose({...base,...extra,actionId}),undefined,'invalid supplied tokens reject the full update');
  }
});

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

test('two sled racers share one start, steer independently and receive the same records after reconnect', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000, alarmAt = 0;
    Date.now = () => now;
    const guest = async () => (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    const alice = await guest(), bob = await guest(), carol = await guest(), dana = await guest();
    const entry = f.rooms.get(ROOM)!;
    entry.ctx.storage.setAlarm = async (at: number) => { alarmAt = at; };
    const connect = async (id: string) => {
      await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
      return boundary.accepted.at(-1)!;
    };
    const actor = await connect(alice.id), peer = await connect(bob.id), viewer = await connect(carol.id), stale = await connect(dana.id);
    const send = (socket: typeof actor, type: string, payload = {}) => entry.room.webSocketMessage(socket, JSON.stringify({ type, ...payload }));
    const events = (socket: typeof actor, type: string) => socket.messages.map(message => JSON.parse(message)).filter(event => event.type === type);

    send(actor, 'sled-course', { revision: 2, extra: true });
    send(actor, 'sled-ready');
    assert.equal(events(actor, 'sled-blocked').at(-1)?.reason, 'update');
    send(stale, 'sled-course', { revision: 1 });
    send(stale, 'sled-start');
    assert.equal(events(stale, 'sled-blocked').at(-1)?.reason, 'update');
    const stalePose = stale.data.player;
    send(stale, 'travel', { zone: 'sled' });
    assert.equal(events(stale, 'travel-blocked').at(-1)?.reason, 'update');
    assert.deepEqual(stale.data.player, stalePose, 'an old page must not land on a ridge outside its map');
    for (const socket of [actor, peer, viewer]) send(socket, 'sled-course', { revision: 2 });
    send(actor, 'sled-ready');
    assert.equal(events(actor, 'sled-blocked').at(-1)?.reason, 'approach');
    send(actor, 'travel', { zone: 'sled' });
    send(peer, 'travel', { zone: 'sled' });
    assert.ok(actor.data.player.z > 50 && peer.data.player.z > 50);
    const blockEnd = now + 20000;
    entry.db.prepare('INSERT INTO sea_block_round VALUES (1,?,?,?)').run(ROOM, blockEnd, '[]');

    const peerLobbyEvents = events(peer, 'sled-lobby').length;
    send(actor, 'sled-ready', { playerId: bob.id });
    assert.equal(events(peer, 'sled-lobby').length, peerLobbyEvents);
    send(actor, 'sled-ready');
    assert.equal(events(peer, 'sled-lobby').at(-1).waitingId, alice.id);
    assert.equal(events(stale, 'sled-lobby').some(event => event.waitingId), false);
    assert.equal(events(peer, 'sled-race').length, 0);
    const alias = await connect(alice.id);
    assert.equal(events(alias, 'snapshot')[0].sledLobby.waitingId, null);
    send(alias, 'sled-unready');
    assert.equal(events(peer, 'sled-lobby').at(-1).waitingId, alice.id, 'a stale tab cannot cancel the new lobby');
    send(alias, 'sled-course', { revision: 2 });
    assert.equal(events(alias, 'sled-lobby').at(-1).waitingId, alice.id);
    send(alias, 'sled-ready');
    assert.equal(events(peer, 'sled-race').length, 0, 'two tabs are still one racer');
    now += 500;
    const spectatorHome = stale.data.player;
    const outsideRunner = { x: -2.85, z: 42.75 };
    assert.ok(isStandable(outsideRunner.x, outsideRunner.z));
    stale.data.player = { ...spectatorHome, ...outsideRunner };
    send(peer, 'sled-ready');
    assert.equal(events(peer, 'sled-blocked').at(-1)?.reason, 'busy', 'a spectator can occupy the space of an outward dismount');
    assert.equal(events(peer, 'sled-race').length, 0);
    stale.data.player = spectatorHome;
    send(peer, 'sled-ready');
    const start = events(viewer, 'sled-race').at(-1);
    assert.equal(start.race.mode, 'race');
    assert.equal(start.race.startedAt, now);
    assert.equal(start.race.courseRevision, 2);
    assert.deepEqual(start.race.riders.map((rider: {slot:number}) => rider.slot), [0, 1]);
    assert.deepEqual(start.race.riders.map((rider: {from:{x:number}}) => rider.from.x), [actor.data.player.x, peer.data.player.x].sort((a,b)=>a-b));
    assert.deepEqual(events(actor, 'sled-race').at(-1), start);
    assert.deepEqual(events(peer, 'sled-race').at(-1), start);
    assert.equal(events(stale, 'sled-race').length, 0);
    assert.equal(events(viewer, 'sled-lobby').at(-1).waitingId, null);
    assert.ok(alarmAt > now && alarmAt < blockEnd);

    now += 2800;
    send(viewer, 'sled-steer', { direction: -1 });
    send(actor, 'sled-steer', { direction: 0.5 });
    send(actor, 'sled-steer', { direction: -1, at: 1 });
    const command = { controlId: '33333333-3333-4333-8333-333333333333', sequence: 1, startedAt: start.race.startedAt };
    send(actor, 'sled-steer', { direction: -1, ...command, startedAt: start.race.startedAt - 1 });
    send(actor, 'sled-steer', { direction: -1, ...command, sequence: 0 });
    send(viewer, 'sled-steer', { direction: -1, ...command });
    send(actor, 'travel', { zone: 'dock' });
    assert.equal(events(viewer, 'sled-race').length, 1);
    assert.equal(events(actor, 'travel-blocked').at(-1)?.reason, 'unavailable');
    assert.equal(events(actor, 'sled-race').some(event => event.steerAck), false);
    send(actor, 'sled-steer', { direction: -1, ...command });
    const confirmed = events(actor, 'sled-race').at(-1);
    assert.deepEqual(confirmed.steerAck, { controlId: command.controlId, sequence: 1 });
    assert.deepEqual(confirmed.race, events(viewer, 'sled-race').at(-1).race);
    const confirmedInput = confirmed.race.riders.find((rider: {playerId:string}) => rider.playerId === alice.id).inputs.at(-1);
    assert.deepEqual(confirmedInput, { at: 2850, direction: -1 }, 'only the server receipt clock determines the scoring input');
    send(actor, 'sled-steer', { direction: -1, ...command, sequence: 2 });
    assert.deepEqual(events(actor, 'sled-race').at(-1).steerAck, { controlId: command.controlId, sequence: 2 });
    assert.equal(events(viewer, 'sled-race').length, 2, 'an unchanged direction is acknowledged without broadcasting a redundant race');
    assert.equal(events(viewer, 'sled-race').some(event => event.steerAck), false);
    send(peer, 'sled-steer', { direction: 1 });
    const steering = events(viewer, 'sled-race').at(-1);
    assert.equal(steering.race.riders.find((rider: {playerId:string}) => rider.playerId === alice.id).inputs.at(-1).direction, -1);
    assert.equal(steering.race.riders.find((rider: {playerId:string}) => rider.playerId === bob.id).inputs.at(-1).direction, 1);
    assert.equal(steering.race.startedAt, start.race.startedAt);

    entry.ctx.getWebSockets().splice(entry.ctx.getWebSockets().indexOf(alias), 1);
    entry.room.webSocketClose(alias, 1000, '', true);
    f.reload();
    const restored = await connect(alice.id);
    assert.equal(events(restored, 'snapshot')[0].sledRace, null);
    send(restored, 'sled-steer', { direction: 0 });
    assert.deepEqual(events(viewer, 'sled-race').at(-1), steering, 'a stale alias cannot steer the new race');
    send(restored, 'sled-course', { revision: 2 });
    assert.deepEqual(events(restored, 'sled-race').at(-1), steering);
    now = alarmAt;
    await entry.room.alarm();
    const result = events(viewer, 'sled-result').at(-1);
    assert.equal(result.results.length, 2);
    assert.ok(result.results.every((value:{timeMs:number})=>Number.isFinite(value.timeMs)));
    assert.ok(result.results[0].timeMs < result.results[1].timeMs, 'steering on a different line changes the record');
    assert.deepEqual(events(peer, 'sled-result').at(-1), result);
    assert.deepEqual(events(restored, 'sled-result').at(-1), result);
    for(const value of result.results){
      assert.equal(value.player.moving,false);
      assert.ok(isStandable(value.player.x,value.player.z),'the final pose is a walkable dismount');
      const saved=JSON.parse((entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(value.playerId) as {pose:string}).pose);
      assert.deepEqual([saved.x,saved.z],[value.player.x,value.player.z]);
    }
    const afterFinish=await connect(bob.id);
    assert.deepEqual(events(afterFinish, 'snapshot')[0].sledResult, result);
    assert.equal(alarmAt,blockEnd,'the room also preserves the next block verification alarm');
    await entry.room.alarm();
    assert.equal(events(viewer, 'sled-result').length, 1);
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

test('a sled pairing expires, can be cancelled, and leaves solo mode available', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000, alarmAt = 0;
    Date.now = () => now;
    const guest = async () => (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    const rider = await guest(), friend = await guest();
    const entry = f.rooms.get(ROOM)!;
    entry.ctx.storage.setAlarm = async (at: number) => { alarmAt = at; };
    for (const id of [rider.id,friend.id]) await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
    const [actor,peer] = boundary.accepted;
    const send = (socket: typeof actor, type: string, payload = {}) => entry.room.webSocketMessage(socket, JSON.stringify({ type, ...payload }));
    const latest = (socket: typeof actor, type: string) => socket.messages.map(message => JSON.parse(message)).filter(event => event.type === type).at(-1);
    for (const socket of [actor, peer]) send(socket, 'sled-course', { revision: 2 });
    send(actor,'travel',{zone:'sled'});send(peer,'travel',{zone:'sled'});
    entry.db.prepare('INSERT INTO sea_sled_activity VALUES (1,?)').run(JSON.stringify({ lobby: { waitingId: rider.id, expiresAt: now + 30000 } }));
    f.reload();
    send(peer, 'sled-ready');
    assert.equal(latest(peer, 'sled-race'), undefined, 'a restored legacy lobby cannot be matched on the new course');
    assert.equal(latest(peer, 'sled-lobby').waitingId, friend.id);
    send(peer, 'sled-unready');
    send(actor,'sled-ready');
    send(peer,'sled-unready');
    assert.equal(latest(peer,'sled-lobby').waitingId,rider.id,'another guest cannot clear the waiting slot');
    send(actor,'sled-unready');
    assert.equal(latest(peer,'sled-lobby').waitingId,null);
    send(actor,'sled-ready');
    assert.equal(alarmAt,now+90000);
    entry.room.webSocketClose(actor,1000,'background',true);
    const sockets = entry.ctx.getWebSockets();
    sockets.splice(sockets.indexOf(actor),1);
    await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': rider.id, Upgrade: 'websocket' } }));
    const resumed = boundary.accepted.at(-1)!;
    send(resumed,'sled-course',{revision:2});
    assert.equal(latest(resumed,'sled-lobby').waitingId,rider.id,'returning from a share keeps the waiting position');
    f.reload();now=alarmAt;
    await entry.room.alarm();
    assert.equal(latest(peer,'sled-lobby').waitingId,null);
    send(peer,'sled-start');
    assert.equal(latest(resumed,'sled-race').race.mode,'solo');
    assert.equal(latest(resumed,'sled-race').race.riders.length,1);
    now=alarmAt;await entry.room.alarm();
    assert.equal(latest(resumed,'sled-result').results[0].playerId,friend.id);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('an invited rider cannot replace a host who is returning from a mobile share', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000;
    Date.now = () => now;
    const guest = async () => (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    const host = await guest(), invitee = await guest();
    const entry = f.rooms.get(ROOM)!;
    const connect = async (id: string) => {
      await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
      return boundary.accepted.at(-1)!;
    };
    const actor = await connect(host.id), peer = await connect(invitee.id);
    const send = (socket: typeof actor, type: string, payload = {}) => entry.room.webSocketMessage(socket, JSON.stringify({ type, ...payload }));
    const latest = (socket: typeof actor, type: string) => socket.messages.map(message => JSON.parse(message)).filter(event => event.type === type).at(-1);
    for (const socket of [actor, peer]) {
      send(socket, 'sled-course', { revision: 2 });
      send(socket, 'travel', { zone: 'sled' });
    }
    send(actor, 'sled-ready');
    const expiresAt = latest(peer, 'sled-lobby').expiresAt;
    entry.room.webSocketClose(actor, 1000, 'background', true);
    const sockets = entry.ctx.getWebSockets();
    sockets.splice(sockets.indexOf(actor), 1);

    now += 1000;
    send(peer, 'sled-ready');
    assert.equal(latest(peer, 'sled-blocked')?.reason, 'waiting-reconnect');
    send(peer, 'sled-start');
    assert.equal(latest(peer, 'sled-blocked')?.reason, 'busy');
    assert.equal(latest(peer, 'sled-race'), undefined);
    assert.equal(latest(peer, 'sled-lobby').waitingId, host.id);

    f.reload();
    const resumed = await connect(host.id);
    send(peer, 'sled-ready');
    assert.equal(latest(peer, 'sled-blocked')?.reason, 'waiting-reconnect');
    assert.equal(latest(peer, 'sled-race'), undefined, 'a socket alone has not registered to race');
    send(resumed, 'sled-course', { revision: 2 });
    assert.equal(latest(resumed, 'sled-lobby').waitingId, host.id);
    assert.equal(latest(resumed, 'sled-lobby').expiresAt, expiresAt);
    send(peer, 'sled-ready');
    const race = latest(peer, 'sled-race');
    assert.deepEqual(new Set(race.race.riders.map((rider: { playerId: string }) => rider.playerId)), new Set([host.id, invitee.id]));
    assert.deepEqual(latest(resumed, 'sled-race'), race);
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

test('an unversioned sled checkpoint remains visible and steerable until its legacy finish', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 12800, alarmAt = 0;
    Date.now = () => now;
    const { me } = await (await f.call('/session', 'POST', { roomId: ROOM })).json();
    const entry = f.rooms.get(ROOM)!;
    entry.ctx.storage.setAlarm = async (at: number) => { alarmAt = at; };
    const race = {
      startedAt: 10000, mode: 'solo',
      riders: [{ playerId: me.id, slot: 0, from: { x: -10, z: 57.95, rotation: Math.PI }, inputs: [] }],
    };
    entry.db.prepare('INSERT INTO sea_sled_activity VALUES (1,?)').run(JSON.stringify({ race, lobby: { waitingId: null, expiresAt: null } }));
    f.reload();
    await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': me.id, Upgrade: 'websocket' } }));
    const [rider] = boundary.accepted;
    const latest = (type: string) => rider.messages.map(message => JSON.parse(message)).filter(event => event.type === type).at(-1);
    assert.deepEqual(latest('snapshot').sledRace, race);
    entry.room.webSocketMessage(rider, JSON.stringify({ type: 'sled-steer', direction: 1 }));
    assert.equal(latest('sled-race').race.riders[0].inputs[0].direction, 1);
    assert.equal(latest('sled-race').race.courseRevision, undefined);
    now = alarmAt;
    await entry.room.alarm();
    const [result] = latest('sled-result').results;
    assert.equal(result.playerId, me.id);
    assert.ok(result.timeMs > 3000 && result.timeMs < 5000);
    assert.ok(isStandable(result.player.x, result.player.z));
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

test('two different nearby guests verify the same block from different nodes in one room', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000, alarmAt = 0;
    Date.now = () => now;
    const guest = async () => (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    const alice = await guest(), bob = await guest(), carol = await guest();
    const entry = f.rooms.get(ROOM)!;
    entry.ctx.storage.setAlarm = async (at: number) => { alarmAt = at; };
    const savedPose = entry.db.prepare('INSERT INTO sea_resting_poses VALUES (?, ?, ?)');
    for (const [id, z] of [[alice.id, 31.1], [bob.id, 36.1], [carol.id, 28.9]]) {
      assert.equal(isStandable(-9.5, z), true);
      savedPose.run(id, JSON.stringify({ x: -9.5, z, rotation: 0, moving: false }), now);
    }
    const connect = async (id: string) => {
      await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
      return boundary.accepted.at(-1)!;
    };
    const a = await connect(alice.id), b = await connect(bob.id), c = await connect(carol.id);
    const events = (s: typeof a, type: string) => s.messages.map(m => JSON.parse(m)).filter(m => m.type === type);
    const verify = (s: typeof a, nodeId: string, extra = {}) => entry.room.webSocketMessage(s, JSON.stringify({ type: 'block-verify', nodeId, ...extra }));
    const state = (s: typeof a) => events(s, 'block-verification').at(-1);
    const error = (s: typeof a) => events(s, 'block-verify-error').at(-1)?.reason;

    verify(a, 'node-3');
    assert.equal(error(a), 'distance');
    verify(a, 'node-7', { playerId: bob.id });
    assert.deepEqual(state(b)?.results, []);
    verify(a, 'node-7');
    const first = state(a);
    assert.ok(first.roundId);
    assert.deepEqual(first.results, [{ nodeId: 'node-7', playerId: alice.id, verdict: 'valid' }]);
    assert.equal(first.endsAt, now + 120000);
    assert.equal(alarmAt, first.endsAt);
    assert.deepEqual(state(b), first);
    verify(c, 'node-7');
    assert.equal(error(c), 'occupied');
    now += 1000;
    entry.room.webSocketMessage(a, JSON.stringify({ type: 'pose', x: -9.5, z: 33.9, rotation: 0, moving: false }));
    assert.equal(a.data.player.z, 33.9);
    f.reload();
    const alias = await connect(alice.id);
    assert.deepEqual(state(alias), first, 'the round remains visible after room hibernation and reconnect');
    verify(alias, 'node-3');
    assert.equal(error(alias), 'duplicate', 'a second tab cannot become a second independent guest');
    assert.deepEqual(state(b), first);
    verify(b, 'node-3');
    const complete = state(a);
    assert.equal(complete.roundId, first.roundId);
    assert.equal(complete.endsAt, now + 20000);
    assert.equal(alarmAt, complete.endsAt);
    assert.deepEqual(complete.results, [...first.results, { nodeId: 'node-3', playerId: bob.id, verdict: 'valid' }]);
    assert.deepEqual(state(b), complete);
    assert.deepEqual(state(c), complete);

    now = complete.endsAt;
    await entry.room.alarm();
    assert.deepEqual(state(a), { type: 'block-verification', roundId: null, endsAt: 0, results: [] });
    assert.deepEqual(state(b), state(a));
    verify(c, 'node-7');
    assert.notEqual(state(a).roundId, first.roundId);
    assert.deepEqual(state(a).results, [{ nodeId: 'node-7', playerId: carol.id, verdict: 'valid' }]);
    const recovery = (id: string, body: unknown) => entry.room.fetch(new Request('https://sea.internal/recovery', {
      method: 'POST', headers: { 'x-sea-guest-id': id, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }));
    const { code } = await (await recovery(bob.id, { action: 'create' })).json();
    assert.equal((await recovery(carol.id, { action: 'redeem', code })).status, 200);
    const secondTab = await connect(carol.id);
    assert.equal(secondTab.data.player.id, bob.id);
    verify(secondTab, 'node-3');
    assert.equal(error(secondTab), 'duplicate', 'an account linked during the round cannot supply both checks');
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

test('a location link stores the server pose and brings a distinct guest beside it once', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000;
    Date.now = () => now;
    const guest = async (roomId: string) => (await (await f.call('/session', 'POST', { roomId })).json()).me;
    const host = await guest(ROOM), friend = await guest(ROOM), newcomer = await guest(ROOM), outsider = await guest(OTHER_ROOM);
    const entry = f.rooms.get(ROOM)!, otherRoom = f.rooms.get(OTHER_ROOM)!;
    const connect = async (id: string, room = entry) => {
      await room.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
      return boundary.accepted.at(-1)!;
    };
    const actor = await connect(host.id), peer = await connect(friend.id), other = await connect(outsider.id, otherRoom);
    const events = (s: typeof actor, type: string) => s.messages.map(m => JSON.parse(m)).filter(m => m.type === type);
    const send = (s: typeof actor, value: unknown, room = entry) => room.room.webSocketMessage(s, JSON.stringify(value));
    const anchor = { x: 7.42, z: 15.66 };
    now += 2000;
    send(actor, { type: 'pose', ...anchor, rotation: 0, moving: false });
    assert.equal(actor.data.player.x, anchor.x);
    assert.equal(actor.data.player.z, anchor.z);
    const requestId = crypto.randomUUID();
    send(actor, { type: 'meet-create', requestId, x: 1.8, z: 3.2 });
    assert.equal(events(actor, 'meet-created').length, 0, 'client coordinates cannot enter the invite');
    send(actor, { type: 'meet-create', requestId });
    const invite = events(actor, 'meet-created').at(-1);
    assert.match(invite?.token, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    assert.equal(invite.requestId, requestId);
    assert.equal(invite.expiresAt, now + 900000);
    assert.deepEqual(Object.keys(invite).sort(), ['expiresAt', 'requestId', 'token', 'type']);
    assert.equal(events(peer, 'meet-created').length, 0, 'the token is returned privately to the host');
    send(actor, { type: 'meet-create', requestId });
    assert.deepEqual(events(actor, 'meet-created').at(-1), invite, 'retrying the same request returns the same link');
    send(actor, { type: 'meet-arrive', token: invite.token });
    assert.equal(events(actor, 'travel').length, 0, 'the host cannot redeem their own link');
    send(other, { type: 'meet-arrive', token: invite.token }, otherRoom);
    assert.equal(events(other, 'meet-error').at(-1)?.reason, 'invalid');
    send(peer, { type: 'meet-arrive', token: crypto.randomUUID() });
    assert.equal(events(peer, 'meet-error').at(-1)?.reason, 'invalid');
    send(peer, { type: 'meet-arrive', token: invite.token, z: 12 });
    assert.equal(events(peer, 'travel').length, 0);

    now += 2000;
    send(actor, { type: 'pose', x: 15, z: 19, rotation: 0, moving: false });
    assert.equal(actor.data.player.x, 15, 'the host has moved away from the shared spot');
    f.reload();
    send(peer, { type: 'meet-arrive', token: invite.token });
    const arrival = events(peer, 'travel').at(-1);
    assert.equal(arrival?.zone, 'meet');
    assert.deepEqual(events(actor, 'travel').at(-1), arrival);
    assert.equal(arrival.player.id, friend.id);
    const distance = Math.hypot(arrival.player.x - anchor.x, arrival.player.z - anchor.z);
    assert.ok(distance >= PLAYER_CLEARANCE && distance <= 1.6);
    assert.equal(isStandable(arrival.player.x, arrival.player.z), true);
    const alias = await connect(friend.id);
    assert.deepEqual(alias.data.player, arrival.player);
    send(alias, { type: 'meet-arrive', token: invite.token });
    assert.equal(events(alias, 'meet-error').at(-1)?.reason, 'used');
    assert.equal(events(peer, 'travel').length, 1);
    const rejoined = await connect(newcomer.id);
    send(rejoined, { type: 'meet-arrive', token: invite.token });
    const second = events(rejoined, 'travel').at(-1)?.player;
    assert.ok(second && Math.hypot(second.x - arrival.player.x, second.z - arrival.player.z) >= PLAYER_CLEARANCE);
    now = invite.expiresAt;
    const late = await connect((await guest(ROOM)).id);
    send(late, { type: 'meet-arrive', token: invite.token });
    assert.equal(events(late, 'meet-error').at(-1)?.reason, 'expired');
    assert.equal(events(late, 'travel').length, 0);
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

test('a crowded dock leaves a location invitation available for a later safe landing', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    Date.now = () => 10000;
    const guests = [];
    for (let i = 0; i < 5; i++) guests.push((await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me);
    const entry = f.rooms.get(ROOM)!;
    const savedPose = entry.db.prepare('INSERT INTO sea_resting_poses VALUES (?, ?, ?)');
    const points = [{ x: 0, z: -6.45 }, { x: -1.1, z: -4.9 }, { x: 1.1, z: -4.9 }, { x: 0, z: -3.55 }];
    for (const [index, point] of points.entries()) {
      savedPose.run(guests[index].id, JSON.stringify({ ...point, rotation: 0, moving: false }), Date.now());
    }
    for (const guest of guests) {
      await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': guest.id, Upgrade: 'websocket' } }));
    }
    const [host, leaving, , , peer] = boundary.accepted;
    const send = (s: typeof host, value: unknown) => entry.room.webSocketMessage(s, JSON.stringify(value));
    const latest = (s: typeof host, type: string) => s.messages.map(m => JSON.parse(m)).findLast(m => m.type === type);
    send(host, { type: 'meet-create', requestId: crypto.randomUUID() });
    const request = { type: 'meet-arrive', token: latest(host, 'meet-created')?.token };
    const original = peer.data.player;
    send(peer, request);
    assert.equal(latest(peer, 'meet-error')?.reason, 'unavailable');
    assert.deepEqual(peer.data.player, original);
    assert.equal(latest(peer, 'travel'), undefined);

    entry.ctx.getWebSockets().splice(1, 1);
    entry.room.webSocketClose(leaving, 1000, '', true);
    send(peer, request);
    const arrival = latest(peer, 'travel')?.player;
    assert.ok(arrival && isStandable(arrival.x, arrival.z));
    assert.ok(Math.hypot(arrival.x - points[0].x, arrival.z - points[0].z) <= 2.8);
    for (const point of [points[0], ...points.slice(2)]) {
      assert.ok(Math.hypot(arrival.x - point.x, arrival.z - point.z) >= PLAYER_CLEARANCE);
    }
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});

async function collisionFixture(aPose:Record<string,unknown>={},bPose:Record<string,unknown>={}) {
  const f=fixture();
  const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
  const entry=f.rooms.get(ROOM)!;
  const actor=(profile:Record<string,unknown>,pose:Record<string,unknown>)=>{
    const result={data:{player:{...pose,...profile},lastPoseAt:1000,windowAt:1000,messages:0} as any,events:[] as any[],socket:null as any};
    result.socket={send:(value:string)=>result.events.push(JSON.parse(value)),close() {},deserializeAttachment:()=>structuredClone(result.data),serializeAttachment:(value:any)=>{result.data=structuredClone(value);}};
    entry.ctx.acceptWebSocket(result.socket);return result;
  };
  return {...f,entry,a:actor(a,{x:0,z:5,rotation:0,moving:false,...aPose}),b:actor(b,{x:1.5,z:5,rotation:0,moving:false,...bPose})};
}

test('distinct guests approaching head-on keep authoritative body clearance and receive explicit corrections',async()=>{
  const f=await collisionFixture(),originalNow=Date.now;
  try {
    assert.notEqual(f.a.data.player.id,f.b.data.player.id,'this checks different guests rather than duplicate tabs');
    for(let i=1;i<=6;i++) {
      Date.now=()=>1000+i*100;
      f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:i*.1,z:5,rotation:0,moving:true}));
      f.entry.room.webSocketMessage(f.b.socket,JSON.stringify({type:'pose',x:1.5-i*.1,z:5,rotation:Math.PI,moving:true}));
      assert.ok(Math.hypot(f.a.data.player.x-f.b.data.player.x,f.a.data.player.z-f.b.data.player.z)>=PLAYER_CLEARANCE-1e-8,'accepted head-on poses must not overlap');
    }
    assert.ok([...f.a.events,...f.b.events].some(event=>event.type==='pose-correction'&&event.reason==='player-blocked'));
  } finally {Date.now=originalNow;f.close();}
});

test('player collision sweeps the whole movement segment and retains a newly requested jump or emote at safe coordinates',async()=>{
  const f=await collisionFixture({}, {x:1.1}),originalNow=Date.now;
  try {
    const actionId='11111111-1111-4111-8111-111111111111';
    for(const [i,action] of [{action:'emote',emote:'dance',actionProgress:0,actionId},{action:'jump',actionProgress:.1,actionId:'22222222-2222-4222-8222-222222222222'},{}].entries()) {
      Date.now=()=>1100+i*100;
      f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:.2,z:5,rotation:1,moving:true,running:true,...action}));
      assert.equal(f.a.data.player.x,0,'a collision keeps the last accepted safe coordinate');
      assert.equal(f.a.data.player.moving,false);assert.equal(f.a.data.player.running,undefined);
      assert.equal(f.a.data.player.action,action.action);assert.equal(f.a.data.player.actionId,action.actionId);
      const correction=f.a.events.filter(event=>event.type==='pose-correction').at(-1);
      assert.equal(correction?.reason,'player-blocked');assert.equal(correction?.player.action,action.action);
      const broadcast=f.b.events.filter(event=>event.type==='pose').at(-1);
      assert.equal(broadcast?.player.x,0);assert.equal(broadcast?.player.actionId,action.actionId,'peers receive the corrected new action rather than losing it');
    }
    Date.now=()=>1800;
    f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:3,z:5,rotation:1,moving:true}));
    assert.equal(f.a.data.player.x,0,'safe endpoints cannot tunnel through the other guest in between');
  } finally {Date.now=originalNow;f.close();}
});

test('correction responses identify the validated request without storing or broadcasting that metadata',async()=>{
  const originalNow=Date.now,actionId='11111111-1111-4111-8111-111111111111';
  let f=await collisionFixture({}, {x:1.1});
  try {
    Date.now=()=>1100;
    f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:.2,z:5,rotation:0,moving:false,action:'emote',emote:'dance',actionProgress:.2,actionId,text:'SYNTHETIC EXTRA FIELD',requested:{action:'forged'}}));
    const correction=f.a.events.find(event=>event.type==='pose-correction');
    assert.equal(correction?.reason,'player-blocked');
    assert.deepEqual(correction?.requested,{action:'emote',actionId,emote:'dance'},'correlate with the requested action rather than the corrected player');
    assert.equal(Object.hasOwn(f.a.data.player,'requested'),false);
    assert.equal(Object.hasOwn(f.b.events.find(event=>event.type==='pose')!.player,'requested'),false);
    const checkpoint=JSON.parse((f.entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(f.a.data.player.id) as {pose:string}).pose);
    assert.equal(Object.hasOwn(checkpoint,'requested'),false);
  } finally {f.close();Date.now=originalNow;}
  const seat=HARBOR_SEATS[0];
  f=await collisionFixture({x:seat.x+1.4,z:seat.z-.7},{x:seat.x,z:seat.z,rotation:seat.rotation,action:'sit',seatId:seat.id,actionProgress:1});
  try {
    Date.now=()=>1100;
    f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z,rotation:0,moving:false,action:'sit',seatId:seat.id,seatLeaving:true,actionProgress:.8,actionId}));
    const correction=f.a.events.find(event=>event.type==='pose-correction');
    assert.equal(correction?.reason,'seat-taken');assert.equal(correction?.player.action,undefined);
    assert.deepEqual(correction?.requested,{action:'sit',seatId:seat.id,seatLeaving:true},'seat requests retain their identity even when corrected back to standing');
    assert.equal(Object.hasOwn(f.a.data.player,'requested'),false);
  } finally {f.close();Date.now=originalNow;}
});

test('a pre-existing player overlap permits only movement that escapes outward',async()=>{
  const f=await collisionFixture({}, {x:.5}),originalNow=Date.now;
  try {
    Date.now=()=>1100;f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:-.1,z:5,rotation:0,moving:true}));
    assert.equal(f.a.data.player.x,-.1,'legacy overlap cannot trap a guest who is walking away');
    Date.now=()=>1200;f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:0,z:5,rotation:0,moving:true}));
    assert.equal(f.a.data.player.x,-.1,'moving deeper into the overlap must be corrected');
    Date.now=()=>1500;f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:1.5,z:5,rotation:0,moving:true}));
    assert.equal(f.a.data.player.x,-.1,'an endpoint farther away cannot excuse crossing through the body');
  } finally {Date.now=originalNow;f.close();}
});

test('collision uses a seated peer actual entry phase and preserves a blocked seat claim',async()=>{
  const originalNow=Date.now,seat=HARBOR_SEATS[0],approach=benchApproach(seat);
  const tangent={x:Math.cos(seat.rotation),z:-Math.sin(seat.rotation)};
  const beside=(gap:number)=>({x:approach.x+tangent.x*gap,z:approach.z+tangent.z*gap});
  const start=beside(PLAYER_CLEARANCE+.1),target=beside(PLAYER_CLEARANCE-.16);
  assert.equal(isStandable(start.x,start.z),true);assert.equal(isStandable(target.x,target.z),true);
  assert.ok(Math.hypot(target.x-approach.x,target.z-approach.z)<PLAYER_CLEARANCE,'the target intersects the approaching body');
  assert.ok(Math.hypot(target.x-seat.x,target.z-seat.z)>PLAYER_CLEARANCE,'the target clears the fully seated body');
  let f=await collisionFixture(start,{...seat,action:'sit',seatId:seat.id,actionProgress:0});
  try {
    Date.now=()=>1100;f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',...target,rotation:0,moving:true}));
    assert.ok(Math.hypot(f.a.data.player.x-start.x,f.a.data.player.z-start.z)<1e-8,'entry collision must use the approach, not the canonical seat root');
    f.b.data.player.actionProgress=1;Date.now=()=>1200;
    f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',...target,rotation:0,moving:true}));
    assert.ok(Math.hypot(f.a.data.player.x-target.x,f.a.data.player.z-target.z)<1e-8,'the same ground point is clear after the peer finishes sitting');
  } finally {f.close();Date.now=originalNow;}
  const peer={x:(seat.x+approach.x)/2+tangent.x*(PLAYER_CLEARANCE-.03),z:(seat.z+approach.z)/2+tangent.z*(PLAYER_CLEARANCE-.03)};
  assert.equal(isStandable(peer.x,peer.z),true);
  assert.ok(Math.hypot(peer.x-approach.x,peer.z-approach.z)>PLAYER_CLEARANCE,'the scripted sweep starts clear');
  assert.ok(Math.hypot(peer.x-seat.x,peer.z-seat.z)>PLAYER_CLEARANCE,'only the middle of the scripted sweep is blocked');
  f=await collisionFixture({...seat,action:'sit',seatId:seat.id,actionProgress:0},peer);
  try {
    Date.now=()=>1400;f.entry.room.webSocketMessage(f.a.socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',seatId:seat.id,actionProgress:1}));
    assert.equal(f.a.data.player.seatId,seat.id);assert.equal(f.a.data.player.actionProgress,0,'a blocked seating sweep keeps its previous claim and phase');
    assert.equal(f.a.events.at(-1)?.reason,'player-blocked');
  } finally {f.close();Date.now=originalNow;}
});

test('resting restoration uses full player clearance instead of placing a reconnect inside another guest',async()=>{
  const f=await collisionFixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    const id=f.a.data.player.id;f.entry.ctx.getWebSockets().splice(0,1);
    f.entry.db.prepare('INSERT INTO sea_resting_poses(id,pose,updatedAt) VALUES(?,?,?)').run(id,JSON.stringify({x:.6,z:5,rotation:0,moving:false}),1000);
    Date.now=()=>1200;await f.entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    const restored=boundary.accepted.at(-1)!.data.player,peer=f.b.data.player;
    assert.ok(Math.hypot(restored.x-peer.x,restored.z-peer.z)>=PLAYER_CLEARANCE-1e-8,'a 0.9m gap is not enough for shared body clearance');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('rapid validated action transitions reach another guest while redundant samples remain throttled',async()=>{
  const f=fixture(),originalNow=Date.now;
  try {
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    let state:any={player:{...a,x:0,z:5,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0};
    const events:any[]=[],closed:number[]=[];
    const sender={send() {},close(code?:number) {if(code!==undefined)closed.push(code);},deserializeAttachment:()=>structuredClone(state),serializeAttachment:(value:any)=>{state=structuredClone(value);}};
    const observer={send:(value:string)=>events.push(JSON.parse(value)),close() {},deserializeAttachment:()=>({player:{...b,x:5,z:5,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0}),serializeAttachment() {}};
    entry.ctx.acceptWebSocket(sender);entry.ctx.acceptWebSocket(observer);
    const base={type:'pose',x:0,z:5,rotation:0,moving:false};
    const send=(now:number,extra:Record<string,unknown>)=>{Date.now=()=>now;entry.room.webSocketMessage(sender,JSON.stringify({...base,...extra}));};
    send(1100,{action:'emote',emote:'wave',actionProgress:0});
    send(1120,{action:'emote',emote:'dance',actionProgress:0});
    assert.equal(events.at(-1)?.player.emote,'dance','a rapid selection cannot be treated as a redundant movement sample');
    send(1140,{});assert.equal(events.at(-1)?.player.action,undefined,'a forced heartbeat carrying cancellation must reach peers immediately');
    send(1160,{action:'emote',emote:'wave',actionProgress:.8});
    send(1180,{action:'jump',actionProgress:0});assert.equal(events.at(-1)?.player.action,'jump');
    send(1200,{action:'emote',emote:'wave',actionProgress:.8});
    send(1220,{action:'emote',emote:'wave',actionProgress:0});assert.equal(events.at(-1)?.player.actionProgress,0,'same-ID progress reset is a discrete restart');
    const firstId='11111111-1111-4111-8111-111111111111',secondId='22222222-2222-4222-8222-222222222222';
    send(1240,{action:'emote',emote:'wave',actionProgress:0,actionId:firstId});
    send(1260,{action:'emote',emote:'wave',actionProgress:0,actionId:secondId});
    assert.equal(events.at(-1)?.player.actionId,secondId,'equal-progress restarts still have their own identity');
    const count=events.length;send(1280,{action:'emote',emote:'wave',actionProgress:.01,actionId:secondId});
    assert.equal(events.length,count,'ordinary progress samples still observe the80ms cadence');
    send(1290,{action:'emote',emote:'wave',actionProgress:0,actionId:'invalid'});assert.equal(events.length,count);
    send(1300,{moving:true});assert.equal(events.at(-1)?.player.moving,true);assert.equal(events.at(-1)?.player.actionId,undefined);
    send(1320,{moving:false});assert.equal(events.at(-1)?.player.moving,false,'a rapid stop cannot leave another guest walking');
    send(1340,{moving:true,running:true});assert.equal(events.at(-1)?.player.running,true);
    send(1360,{moving:true});assert.equal(events.at(-1)?.player.running,undefined,'a rapid release of run must clear the public flag');
    const beforeTeleport=events.length;send(1380,{x:20,z:20,action:'emote',emote:'dance',actionProgress:0});
    assert.equal(events.length,beforeTeleport,'semantic transitions still obey the movement-bound guard');
    for(let i=0;i<32;i++)send(1400+i*8,{action:'emote',emote:i%2?'wave':'cheer',actionProgress:0});
    assert.ok(closed.includes(1008),'semantic transitions still obey the existing30-message-per-second cap');
  } finally {Date.now=originalNow;f.close();}
});

for(const [emote,duration] of [['wave',2.8],['cheer',3.2],['dance',5],['laugh',3],['heart',3.2],['sad',3.2]] as const) {
  test(emote+' snapshots advance its real duration, profile broadcasts do not restart it and checkpoints never retain it',async()=>{
    const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
    try {
      Date.now=()=>1000;
      const aResponse=await f.call('/session','POST',{roomId:ROOM}),a=(await aResponse.json()).me;
      const b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
      const c=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
      const entry=f.rooms.get(ROOM)!;
      const actionId=crypto.randomUUID();
      const upgrade=(id:string)=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
      await upgrade(a.id);const sender=boundary.accepted[0],start=sender.data.player;
      Date.now=()=>1100;
      entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',x:start.x,z:start.z,rotation:1,moving:true,running:true,action:'emote',emote,actionProgress:.2,actionId,id:'forged',text:'SYNTHETIC PRIVATE PAYLOAD'}));
      assert.equal(sender.data.player.action,'emote');assert.equal(sender.data.player.emote,emote);
      assert.equal(sender.data.player.moving,false);assert.equal(sender.data.player.running,undefined);assert.equal(sender.data.player.id,a.id);
      assert.equal(sender.data.player.actionId,actionId);
      const accepted=structuredClone(sender.data.player);Date.now=()=>1200;
      entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',x:start.x,z:start.z,rotation:1,moving:false,action:'emote',emote:'unknown',actionProgress:.2}));
      assert.deepEqual(sender.data.player,accepted,'invalid gesture identifiers cannot change an accepted gesture');
      const checkpoint=JSON.parse((entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(a.id) as {pose:string}).pose);
      assert.equal(checkpoint.action,undefined);assert.equal(checkpoint.emote,undefined);assert.equal(checkpoint.actionProgress,undefined);
      assert.equal(Object.hasOwn(checkpoint,'actionId'),false);
      Date.now=()=>1100+duration*1000*.3;
      await f.call('/session','POST',{roomId:ROOM,nickname:'Changed profile'},f.cookies(aResponse));
      const profiled=JSON.parse(sender.messages.at(-1)!).players.find((player:any)=>player.id===a.id);
      assert.equal(profiled.nickname,'Changed profile');assert.ok(Math.abs(profiled.actionProgress-.5)<1e-8,'profile writes preserve the original gesture clock');
      assert.equal(profiled.actionId,actionId);
      assert.equal(JSON.stringify(profiled).includes('SYNTHETIC PRIVATE PAYLOAD'),false);
      await upgrade(b.id);
      const midway=JSON.parse(boundary.accepted.at(-1)!.messages[0]).players.find((player:any)=>player.id===a.id);
      assert.equal(midway.emote,emote);assert.ok(Math.abs(midway.actionProgress-.5)<1e-8,'late peers join the current phase instead of replaying from zero');
      assert.equal(midway.actionId,actionId);
      Date.now=()=>1100+duration*1000*.81;
      await f.call('/session','POST',{roomId:ROOM,color:'mint'},f.cookies(aResponse));
      const expired=JSON.parse(sender.messages.at(-1)!).players.find((player:any)=>player.id===a.id);
      for(const key of ['action','actionProgress','emote','actionId']) assert.equal(Object.hasOwn(expired,key),false,'an expired gesture cannot survive a profile broadcast');
      await upgrade(c.id);
      const late=JSON.parse(boundary.accepted.at(-1)!.messages[0]).players.find((player:any)=>player.id===a.id);
      for(const key of ['action','actionProgress','emote','actionId']) assert.equal(Object.hasOwn(late,key),false,'completed gesture metadata is absent in new snapshots');
    } finally {Date.now=originalNow;boundary.restore();f.close();}
  });
}

test('another tab clearing an emote cannot resurrect an older gesture when the newest tab closes',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>1000;const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!;
    const upgrade=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':a.id,Upgrade:'websocket'}}));
    await upgrade();const sender=boundary.accepted[0],point=sender.data.player;
    Date.now=()=>1100;entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',x:point.x,z:point.z,rotation:0,moving:false,action:'emote',emote:'dance',actionProgress:0}));
    Date.now=()=>1200;await upgrade();const duplicate=boundary.accepted[1];
    assert.equal(duplicate.data.player.emote,'dance');assert.ok(Math.abs(duplicate.data.player.actionProgress-.02)<1e-8);
    duplicate.data.messages=17;
    Date.now=()=>1300;entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',x:point.x,z:point.z,rotation:0,moving:false}));
    assert.equal(duplicate.data.player.emote,undefined,'all tabs keep the latest canonical gesture state');
    assert.equal(duplicate.data.player.action,undefined);
    assert.equal(duplicate.data.lastPoseAt,1300);assert.equal(duplicate.data.messages,17,'canonical avatar mirroring leaves each tab rate counter intact');
    Date.now=()=>1400;entry.room.webSocketClose(sender,1000,'tab closed',true);
    const remaining=JSON.parse(duplicate.messages.at(-1)!).players;
    assert.equal(remaining.length,1);assert.equal(remaining[0].emote,undefined);assert.equal(remaining[0].action,undefined);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('ordinary accepted actions clear socket emotes and a reconnect checkpoint restores only neutral standing',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>1000;const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const upgrade=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':a.id,Upgrade:'websocket'}}));
    await upgrade();const sender=boundary.accepted[0];let now=1100;
    const point={x:sender.data.player.x,z:sender.data.player.z,rotation:0,moving:false};
    for(const next of [{}, {action:'jump',actionProgress:.3}]) {
      Date.now=()=>now;entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',...point,action:'emote',emote:'heart',actionProgress:.2}));now+=100;
      assert.equal(sender.data.player.emote,'heart');
      Date.now=()=>now;entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',...point,...next}));now+=100;
      assert.equal(sender.data.player.emote,undefined);
    }
    Date.now=()=>now;entry.room.webSocketMessage(sender,JSON.stringify({type:'pose',...point,action:'emote',emote:'sad',actionProgress:.6}));
    entry.room.webSocketClose(sender,1000,'background',true);entry.ctx.getWebSockets().splice(0,1);f.reload();
    const stored=JSON.parse((entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(a.id) as {pose:string}).pose);
    assert.equal(stored.action,undefined);assert.equal(stored.emote,undefined);
    // Even an older or malformed persisted transient must not restart on reload.
    entry.db.prepare('UPDATE sea_resting_poses SET pose = ? WHERE id = ?').run(JSON.stringify({...point,action:'emote',emote:'sad',actionProgress:.6}),a.id);
    await upgrade();const restored=boundary.accepted.at(-1)!.data.player;
    assert.equal(restored.action,undefined);assert.equal(restored.emote,undefined);assert.equal(restored.actionProgress,undefined);
    assert.equal(restored.x,point.x);assert.equal(restored.z,point.z);assert.equal(restored.moving,false);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('sitting strips a previous socket gesture and retains the canonical seat and occupancy guards',async()=>{
  const f=fixture(),originalNow=Date.now;
  try {
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!,seat=HARBOR_SEATS[0];
    let data:any={player:{...me,x:seat.x,z:seat.z-.6,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0};
    const socket={send() {},close() {},deserializeAttachment:()=>structuredClone(data),serializeAttachment:(value:any)=>{data=structuredClone(value);}};
    entry.ctx.acceptWebSocket(socket);Date.now=()=>1100;
    entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z-.6,rotation:0,moving:false,action:'emote',emote:'wave',actionProgress:.1}));
    assert.equal(data.player.emote,'wave');Date.now=()=>1200;
    entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z-.6,rotation:0,moving:false,action:'sit',seatId:seat.id,actionProgress:1}));
    assert.equal(data.player.action,'sit');assert.equal(data.player.emote,undefined);
    assert.equal(data.player.x,seat.x);assert.equal(data.player.z,seat.z);assert.equal(data.player.seatId,seat.id);
  } finally {Date.now=originalNow;f.close();}
});

test('socket seat exits broadcast direction, clear it on false or omission and checkpoint only a final seated pose', async () => {
  const f=fixture(),originalNow=Date.now;
  try {
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!,seat=HARBOR_SEATS[0],events:any[]=[];
    let data:any={player:{...me,x:seat.x,z:seat.z-.7,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0};
    const socket={send() {},close() {},deserializeAttachment:()=>structuredClone(data),serializeAttachment:(value:any)=>{data=structuredClone(value);}};
    const observer={send:(value:string)=>events.push(JSON.parse(value)),close() {},deserializeAttachment:()=>({player:{...me,id:'f'.repeat(64),x:10,z:10,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0}),serializeAttachment() {}};
    entry.ctx.acceptWebSocket(socket);entry.ctx.acceptWebSocket(observer);
    const sit={type:'pose',x:seat.x,z:seat.z-.6,rotation:0,moving:false,action:'sit',seatId:seat.id,actionProgress:.9};
    Date.now=()=>1100;
    entry.room.webSocketMessage(socket,JSON.stringify({...sit,seatLeaving:true,id:'forged',nickname:'forged',text:'PRIVATE LETTER'}));
    assert.equal(events.at(-1)?.player.seatLeaving,true);
    assert.equal(events.at(-1)?.player.actionProgress,.9,'remapped public progress is kept with its explicit direction');
    assert.equal(events.at(-1)?.player.id,me.id);assert.equal(events.at(-1)?.player.x,seat.x);assert.equal(events.at(-1)?.player.z,seat.z);
    assert.equal(JSON.stringify(events).includes('PRIVATE LETTER'),false);
    const checkpoint=()=>JSON.parse((entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(me.id) as {pose:string}).pose);
    assert.equal(checkpoint().actionProgress,1);assert.equal(Object.hasOwn(checkpoint(),'seatLeaving'),false,'checkpoint must resume resting rather than restarting an exit');
    Date.now=()=>1200;
    const eventCount=events.length;
    entry.room.webSocketMessage(socket,JSON.stringify({...sit,seatLeaving:'true'}));
    assert.equal(events.length,eventCount);assert.equal(data.player.seatLeaving,true,'malformed direction cannot mutate the accepted pose');
    Date.now=()=>1300;
    entry.room.webSocketMessage(socket,JSON.stringify({...sit,actionProgress:.7,seatLeaving:false}));
    assert.equal(Object.hasOwn(data.player,'seatLeaving'),false);assert.equal(Object.hasOwn(events.at(-1).player,'seatLeaving'),false);
    Date.now=()=>1400;entry.room.webSocketMessage(socket,JSON.stringify({...sit,seatLeaving:true}));
    assert.equal(data.player.seatLeaving,true);
    Date.now=()=>1500;entry.room.webSocketMessage(socket,JSON.stringify(sit));
    assert.equal(Object.hasOwn(data.player,'seatLeaving'),false,'a legacy or entry pose must clear a prior exit flag');
    Date.now=()=>1600;entry.room.webSocketMessage(socket,JSON.stringify({...sit,seatLeaving:true}));
    Date.now=()=>1700;entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z-.6,rotation:0,moving:false,action:'jump',actionProgress:.1,seatLeaving:true}));
    assert.equal(data.player.action,'jump');assert.equal(Object.hasOwn(data.player,'seatLeaving'),false,'jump cannot retain seated exit metadata');
    Date.now=()=>1800;entry.room.webSocketMessage(socket,JSON.stringify({...sit,seatLeaving:true}));
    Date.now=()=>1900;entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:seat.x,z:seat.z-.6,rotation:0,moving:true,seatLeaving:true}));
    assert.equal(data.player.action,undefined);assert.equal(data.player.seatId,undefined);assert.equal(Object.hasOwn(data.player,'seatLeaving'),false);
    Date.now=()=>2000;entry.room.webSocketMessage(socket,JSON.stringify({...sit,actionProgress:.5,seatLeaving:true}));
    entry.room.webSocketClose(socket,1000,'background',true);
    assert.equal(checkpoint().action,'sit');assert.equal(checkpoint().actionProgress,1);assert.equal(Object.hasOwn(checkpoint(),'seatLeaving'),false);
  } finally {Date.now=originalNow;f.close();}
});

test('the room rejects an occupied seat and clears action metadata on standing', async () => {
  const f = fixture(), originalNow = Date.now;
  try {
    const me = (await (await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const friend = (await (await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry = f.rooms.get(ROOM)!, seat = HARBOR_SEATS[0];
    let occupied = {player:{...friend,x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',actionProgress:1,seatId:seat.id},lastPoseAt:1000,windowAt:1000,messages:0};
    let candidate = {player:{...me,x:seat.x+1.5,z:seat.z-.7,rotation:0,moving:false},lastPoseAt:1000,windowAt:1000,messages:0};
    const corrections: any[] = [];
    const owner = {send() {},close() {},deserializeAttachment:()=>structuredClone(occupied),serializeAttachment:(value:any)=>{occupied=structuredClone(value);}};
    const socket = {send:(value:string)=>corrections.push(JSON.parse(value)),close() {},deserializeAttachment:()=>structuredClone(candidate),serializeAttachment:(value:any)=>{candidate=structuredClone(value);}};
    entry.ctx.acceptWebSocket(owner); entry.ctx.acceptWebSocket(socket);
    Date.now=()=>1100;
    const sit = {type:'pose',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',actionProgress:1,seatId:seat.id,seatLeaving:true};
    entry.room.webSocketMessage(socket,JSON.stringify(sit));
    assert.equal(corrections.at(-1)?.type,'pose-correction');
    assert.equal(corrections.at(-1)?.reason,'seat-taken');
    assert.equal((candidate.player as any).action,undefined);
    Date.now=()=>1200;
    const departed={x:seat.x,z:seat.z-PLAYER_CLEARANCE-.42};
    assert.equal(isStandable(departed.x,departed.z),true);
    entry.room.webSocketMessage(owner,JSON.stringify({type:'pose',...departed,rotation:0,moving:false}));
    assert.equal((occupied.player as any).action,undefined);
    const dx=seat.x-candidate.player.x,dz=seat.z-candidate.player.z;
    const closest=Math.max(0,Math.min(1,((departed.x-candidate.player.x)*dx+(departed.z-candidate.player.z)*dz)/(dx*dx+dz*dz)));
    assert.ok(Math.hypot(candidate.player.x+dx*closest-departed.x,candidate.player.z+dz*closest-departed.z)>PLAYER_CLEARANCE,'the departed owner clears the whole renewed seat claim, not just its endpoint');
    Date.now=()=>1300;
    entry.room.webSocketMessage(socket,JSON.stringify(sit));
    assert.equal((candidate.player as any).seatId,seat.id);
    const checkpoint=entry.db.prepare('SELECT pose FROM sea_resting_poses WHERE id = ?').get(me.id) as {pose:string}|undefined;
    assert.equal(checkpoint&&JSON.parse(checkpoint.pose).seatId,seat.id,'seating is durable even if a worker restarts before socket close');
    Date.now=()=>1400;
    entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:seat.x+1.6,z:seat.z-.6,rotation:0,moving:true}));
    assert.equal((candidate.player as any).action,undefined);
    assert.equal((candidate.player as any).seatId,undefined);
  } finally {Date.now=originalNow;f.close();}
});

test('a guest retains identity, private letters and last room after durable object reload', async () => {
  const f = fixture();
  try {
    const response = await f.call('/session', 'POST', { roomId: ROOM, nickname: '파도', gender: 'female', color: 'rose' });
    assert.equal(response.status, 200);
    const cookie = f.cookies(response);
    assert.match(cookie, /osey_sea_guest=[a-f0-9]{64}/);
    assert.match(response.headers.getSetCookie()[0], /Max-Age=31536000; Path=\/api\/sea; Secure; HttpOnly; SameSite=Lax/);
    const first = await response.json();
    assert.equal(first.roomId, ROOM);
    assert.equal(first.me.nickname, '파도');
    assert.match(first.me.id, /^[a-f0-9]{64}$/);
    assert.equal(JSON.stringify(first).includes(cookie.split('=')[1].split(';')[0]), false);
    const sent = await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: '내 마음은 나만 읽어요 🌊', color: 'mint' }, cookie);
    assert.equal(sent.status, 201);
    const { boat } = await sent.json();
    assert.equal(boat.number, 1);
    f.reload();
    const again = await f.call('/session', 'POST', {}, cookie);
    const state = await again.json();
    assert.deepEqual(state.me, first.me);
    assert.equal(state.roomId, ROOM);
    assert.deepEqual(state.mine, [boat]);
    assert.equal(state.boats[0].text, undefined);
    assert.equal((await f.call(`/rooms/${ROOM}/boats/${boat.id}`, 'GET', undefined, cookie)).status, 200);
  } finally { f.close(); }
});

test('strangers see public boats but cannot read or delete a private letter; numbering survives deletion', async () => {
  const f = fixture();
  try {
    const owner = await f.call('/session', 'POST', { roomId: ROOM });
    const ownerCookie = f.cookies(owner);
    const first = (await (await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'PRIVATE LETTER' }, ownerCookie)).json()).boat;
    const friend = await f.call('/session', 'POST', { roomId: ROOM });
    const friendCookie = f.cookies(friend);
    const publicState = await friend.json();
    assert.equal(publicState.boats.length, 1);
    assert.deepEqual(publicState.mine, []);
    assert.equal(JSON.stringify(publicState).includes('PRIVATE LETTER'), false);
    for (const method of ['GET', 'DELETE']) assert.equal((await f.call(`/rooms/${ROOM}/boats/${first.id}`, method, undefined, friendCookie)).status, 404);
    assert.equal((await f.call(`/rooms/${OTHER_ROOM}/boats/${first.id}`, 'GET', undefined, ownerCookie)).status, 401);
    assert.equal((await f.call(`/rooms/${ROOM}/boats/${first.id}`, 'DELETE', undefined, ownerCookie)).status, 204);
    f.reload();
    const second = (await (await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: '두 번째' }, ownerCookie)).json()).boat;
    assert.equal(second.number, 2);
    assert.equal((await f.call(`/rooms/${ROOM}/boats/${first.id}`, 'GET', undefined, ownerCookie)).status, 404);
  } finally { f.close(); }
});

test('a lost boat launch response retries across reload without creating or resurrecting a boat', async () => {
  const f = fixture();
  try {
    const cookie = f.cookies(await f.call('/session', 'POST', { roomId: ROOM }));
    const boats = `/rooms/${ROOM}/boats`;
    const draft = { launchId: crypto.randomUUID(), text: 'PRIVATE LETTER', color: 'mint' };
    const launch = (value: Record<string, unknown> = draft, identity = cookie) => f.call(boats, 'POST', value, identity);
    const initial = await launch();
    assert.equal(initial.status, 201);
    const saved = await initial.json();
    f.reload();

    const retry = await launch({ ...draft, launchId: draft.launchId.toUpperCase(), useMiningGlow: false });
    assert.equal(retry.status, 200);
    assert.deepEqual(await retry.json(), saved);
    for (const fields of [{ text: 'changed' }, { color: 'blue' }, { useMiningGlow: true }]) {
      const conflict = await launch({ ...draft, ...fields });
      assert.equal(conflict.status, 409);
      assert.deepEqual(await conflict.json(), { error: 'boat_launch_mismatch' });
    }
    const malformed = await launch({ ...draft, launchId: 'not-a-uuid' });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await malformed.json(), { error: 'invalid_boat_launch_id' });

    const friend = f.cookies(await f.call('/session', 'POST', { roomId: ROOM }));
    const theirs = await launch({ ...draft, text: 'other guest' }, friend);
    assert.equal(theirs.status, 201);
    assert.notEqual((await theirs.json()).boat.id, saved.boat.id);
    assert.equal((await f.call(`${boats}/${saved.boat.id}`, 'DELETE', undefined, cookie)).status, 204);
    f.reload();
    const deleted = await launch();
    assert.equal(deleted.status, 410);
    assert.deepEqual(await deleted.json(), { error: 'boat_launch_deleted' });
    const next = await launch({ ...draft, launchId: crypto.randomUUID() });
    assert.equal(next.status, 201);
    assert.equal((await next.json()).boat.number, 2);
  } finally { f.close(); }
});

test('gateway rejects cross-origin, duplicate cookies, malformed identifiers and oversized streamed bodies', async () => {
  const f = fixture();
  try {
    assert.equal((await f.call('/session', 'POST', {}, undefined, { Origin: 'https://evil.test' })).status, 403);
    assert.equal((await f.call('/session', 'POST', {}, undefined, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    assert.equal((await f.call('/session', 'POST', {}, undefined, { 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await f.call('/session', 'POST', { roomId: 'oops' })).status, 400);
    assert.equal((await f.call('/session?token=secret', 'POST', {})).status, 400);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'no cookie' })).status, 401);
    const session = await f.call('/session', 'POST', { roomId: ROOM });
    const cookie = f.cookies(session);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: '🌊'.repeat(81) }, cookie)).status, 400);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'x' }, `${cookie}; ${cookie}`)).status, 401);
    const request = new Request('https://osey.app/api/sea/session', { method: 'POST', headers: { Origin: 'https://osey.app', 'Content-Type': 'application/json' }, body: new ReadableStream({ start(c) { c.enqueue(new Uint8Array(4097)); c.close(); } }), duplex: 'half' } as RequestInit);
    assert.equal((await handleSeaRequest(request, f.env)).status, 413);
    await f.call('/session', 'POST', { roomId: ROOM }, cookie, { Referer: 'https://osey.app/?private=1', 'CF-Connecting-IP': '192.0.2.1', 'x-sea-guest-id': 'forged' });
    assert.deepEqual([...f.forwarded()!.headers.keys()], ['content-type', 'x-sea-guest-id']);
  } finally { f.close(); }
});

test('guest boat capacity rejects excess without losing retained records', async () => {
  const f = fixture();
  try {
    const session = await f.call('/session', 'POST', { roomId: ROOM });
    const cookie = f.cookies(session);
    for (let n = 0; n < 32; n++) assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: `${n}` }, cookie)).status, 201);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'excess' }, cookie)).status, 409);
    assert.equal((await (await f.call('/session', 'POST', {}, cookie)).json()).mine.length, 32);
  } finally { f.close(); }
});

test('letters preserve user line breaks while measuring the eighty character limit in code points', async () => {
  const f = fixture();
  try {
    const session = await f.call('/session', 'POST', { roomId: ROOM });
    const cookie = f.cookies(session);
    const text = `첫 줄\n${'🌊'.repeat(75)}`;
    const response = await f.call(`/rooms/${ROOM}/boats`, 'POST', { text }, cookie);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).boat.text, text);
    assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: `${text} 🌊` }, cookie)).status, 400);
  } finally { f.close(); }
});

test('optional blank boats and multiline letters are preserved; only local HTTP development omits Secure', async () => {
  const f = fixture();
  try {
    const session = await f.call('/session', 'POST', { roomId: ROOM });
    const cookie = f.cookies(session);
    for (const body of [{}, { text: '' }, { text: ' 첫 줄\n\t둘째 줄 ' }]) {
      const response = await f.call(`/rooms/${ROOM}/boats`, 'POST', body, cookie);
      assert.equal(response.status, 201);
      assert.equal((await response.json()).boat.text, body.text ?? '');
    }
    for (const text of ['bad\0text', 'bad\rtext']) assert.equal((await f.call(`/rooms/${ROOM}/boats`, 'POST', { text }, cookie)).status, 400);
    for (const host of ['localhost', '127.0.0.1']) {
      const origin = `http://${host}:3001`;
      const local = await handleSeaRequest(new Request(`${origin}/api/sea/session`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ roomId: ROOM }) }), f.env);
      assert.equal(local.status, 200);
      assert.doesNotMatch(local.headers.getSetCookie()[0], /; Secure/);
      assert.match(local.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax/);
    }
    const insecure = await handleSeaRequest(new Request('http://osey.app/api/sea/session', { method: 'POST', headers: { Origin: 'http://osey.app', 'Content-Type': 'application/json' }, body: '{}' }), f.env);
    assert.equal(insecure.status, 403);
  } finally { f.close(); }
});

test('socket events and hibernation attachments contain no letters or client supplied identity', async () => {
  const f = fixture();
  const originalNow = Date.now;
  try {
    const session = await f.call('/session', 'POST', { roomId: ROOM, nickname: '선원' });
    const me = (await session.json()).me;
    const entry = f.rooms.get(ROOM)!;
    const messages: string[] = [];
    let data = { player: { ...me, x: 0, z: 5, rotation: 0, moving: false }, lastPoseAt: 1000, windowAt: 1000, messages: 0 };
    const socket = { send: (message: string) => messages.push(message), close: () => {}, serializeAttachment: (value: any) => { data = structuredClone(value); }, deserializeAttachment: () => structuredClone(data) };
    entry.ctx.acceptWebSocket(socket);
    const sent = await f.call(`/rooms/${ROOM}/boats`, 'POST', { text: 'SECRET IN LETTER' }, f.cookies(session));
    assert.equal(sent.status, 201);
    const boat = (await sent.json()).boat;
    assert.deepEqual(JSON.parse(messages.at(-1)!), { type: 'boat-upsert', boat: { id: boat.id, ownerId: me.id, number: 1, color: 'cream', createdAt: boat.createdAt }, animate: true });
    const observer: string[] = [];
    entry.ctx.acceptWebSocket({ ...socket, send: (message: string) => observer.push(message), deserializeAttachment: () => ({ ...data, player: { ...data.player, id: 'f'.repeat(64) } }) });
    Date.now = () => 1100;
    entry.room.webSocketMessage(socket, JSON.stringify({ type: 'pose', x: 0.3, z: 5, rotation: 1, moving: true, running:true, id: 'forged', nickname: 'forged', text: 'SECRET IN SOCKET' }));
    const event = JSON.parse(observer.at(-1)!);
    assert.equal(event.type, 'pose');
    assert.equal(event.player.id, me.id);
    assert.equal(event.player.nickname, '선원');
    assert.equal(event.player.x, 0.3);
    assert.equal(event.player.running,true);
    Date.now=()=>1200;
    entry.room.webSocketMessage(socket,JSON.stringify({type:'pose',x:.35,z:5,rotation:1,moving:true}));
    assert.equal(JSON.parse(observer.at(-1)!).player.running,undefined,'walking clears the previous running state');
    assert.equal(JSON.stringify([messages, observer, data]).includes('SECRET'), false);
    entry.room.webSocketClose(socket, 1000, '', true);
    assert.equal(JSON.parse(observer.at(-1)!).players.length, 1);
    assert.equal((await f.call(`/rooms/${ROOM}/boats/${boat.id}`, 'DELETE', undefined, f.cookies(session))).status, 204);
    assert.deepEqual(JSON.parse(observer.at(-1)!), { type: 'boat-remove', id: boat.id });
  } finally { Date.now = originalNow; f.close(); }
});

test('pose coordinates stay on beach or dock and invalid, teleporting, rapid or flooded updates are rejected', async () => {
  const f = fixture();
  const originalNow = Date.now;
  try {
    const session = await f.call('/session', 'POST', { roomId: ROOM });
    const me = (await session.json()).me;
    const entry = f.rooms.get(ROOM)!;
    let data = { player: { ...me, x: 0, z: 5, rotation: 0, moving: false }, lastPoseAt: 1000, windowAt: 1000, messages: 0 };
    const closes: number[] = [];
    const socket = { send: () => {}, close: (code: number) => closes.push(code), serializeAttachment: (value: any) => { data = structuredClone(value); }, deserializeAttachment: () => structuredClone(data) };
    const pose = (x: unknown, z: unknown) => JSON.stringify({ type: 'pose', x, z, rotation: 0, moving: true });
    Date.now = () => 1100;
    entry.room.webSocketMessage(socket, pose(9.7, 9.7));
    assert.equal(data.player.x, 0, 'teleport rejected');
    entry.room.webSocketMessage(socket, pose('1', 5));
    assert.equal(data.player.x, 0, 'invalid type rejected');
    entry.room.webSocketMessage(socket, pose(1, 5));
    assert.equal(data.player.x, 1);
    Date.now = () => 1120;
    entry.room.webSocketMessage(socket, pose(1.2, 5));
    assert.equal(data.player.x, 1, 'rapid pose ignored');
    Date.now = () => 3100;
    entry.room.webSocketMessage(socket, pose(2, -5));
    assert.equal(data.player.x, 1.23);
    assert.equal(data.player.z, -5);
    for (let n = 0; n < 31; n++) entry.room.webSocketMessage(socket, '{"type":"ping"}');
    assert.ok(closes.includes(1008), 'flood closed');
    entry.room.webSocketMessage(socket, 'x'.repeat(513));
    assert.ok(closes.includes(1009), 'oversize closed');
  } finally { Date.now = originalNow; f.close(); }
});

test('new guests receive separate live beach positions while duplicate tabs reuse the accepted pose', async () => {
  const f = fixture();
  const OriginalResponse = globalThis.Response;
  const originalPair = (globalThis as any).WebSocketPair;
  const originalNow = Date.now;
  try {
    const guests = [];
    for (let n = 0; n < 3; n++) guests.push((await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me);
    const entry = f.rooms.get(ROOM)!;
    const accepted: any[] = [];
    class Socket {
      messages: string[] = [];
      data: any;
      send(message: string) { this.messages.push(message); }
      close() {}
      serializeAttachment(value: unknown) { this.data = structuredClone(value); }
      deserializeAttachment() { return structuredClone(this.data); }
    }
    // Node rejects status101; replace only that response boundary. SQL and room handlers stay real.
    globalThis.Response = class extends OriginalResponse {
      constructor(body?: BodyInit | null, init?: ResponseInit) { super(body, { ...init, status: init?.status === 101 ? 200 : init?.status }); }
    } as typeof Response;
    (globalThis as any).WebSocketPair = class { 0 = new Socket(); 1 = new Socket(); constructor() { accepted.push(this[1]); } };
    Date.now = () => 1000;
    for (const guest of guests) await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': guest.id, Upgrade: 'websocket' } }));
    const server = accepted[0];
    assert.deepEqual(JSON.parse(server.messages[0]).players[0], { ...guests[0], x: 1.8, z: 3.2, rotation: 0, moving: false });
    const poses = accepted.map(socket => socket.data.player);
    for (const [index, pose] of poses.entries()) {
      assert.ok(pose.x >= -9.7 && pose.x <= 9.7 && pose.z >= 1.1 && pose.z <= 9.7, 'fresh guests start on the beach');
      for (const previous of poses.slice(0, index)) assert.ok(Math.hypot(pose.x - previous.x, pose.z - previous.z) >= 1.5 - 1e-8, 'distinct guests must not overlap on arrival');
      assert.equal(JSON.parse(accepted[index].messages[0]).players.length, index + 1);
    }
    Date.now = () => 1100;
    for (const [index, socket] of accepted.entries()) {
      const before = poses[index];
      entry.room.webSocketMessage(socket, JSON.stringify({ type: 'pose', x: before.x + 0.1, z: before.z, rotation: 0, moving: true }));
      assert.equal(socket.data.player.x, before.x + 0.1, 'each assigned spawn accepts the first ordinary movement');
      assert.equal(socket.data.lastPoseAt, 1100);
    }
    await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': guests[0].id, Upgrade: 'websocket' } }));
    const duplicate = accepted[3];
    assert.deepEqual(duplicate.data.player, server.data.player, 'a second tab does not invent another position for the same guest');
    assert.equal(JSON.parse(duplicate.messages[0]).players.length, 3);

    // Vacating the original spawn makes it the closest free location again.
    Date.now = () => 3100;
    const moved = [[1.8, 1.2], [3.4, 5.2], [0.2, 5.2]];
    for (const [index, socket] of accepted.slice(0, 3).entries()) entry.room.webSocketMessage(socket, JSON.stringify({ type: 'pose', x: moved[index][0], z: moved[index][1], rotation: 0, moving: false }));
    const next = (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': next.id, Upgrade: 'websocket' } }));
    assert.equal(accepted[4].data.player.x, 1.8, 'allocation reads the current socket positions');
    assert.equal(accepted[4].data.player.z, 3.2);
    // Backgrounding a tab closes its transport, not its place on the beach.
    Date.now = () => 6000;
    const seat = HARBOR_SEATS[0];
    const approach=benchApproach(seat);for(const socket of [server,duplicate])socket.data.player={...socket.data.player,...approach};
    entry.room.webSocketMessage(server,JSON.stringify({type:'pose',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',seatId:seat.id,actionProgress:1}));
    entry.room.webSocketClose(duplicate,1000,'background',true);
    entry.room.webSocketClose(server,1000,'background',true);
    const active = entry.ctx.getWebSockets();
    for (let index=active.length-1;index>=0;index--) if (active[index]===server || active[index]===duplicate) active.splice(index,1);
    f.reload();
    await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':guests[0].id,Upgrade:'websocket'}}));
    assert.equal(accepted[5].data.player.seatId,seat.id,'a reconnect restores the latest seated pose after object reload');
    assert.equal(accepted[5].data.player.action,'sit');
  } finally {
    globalThis.Response = OriginalResponse;
    (globalThis as any).WebSocketPair = originalPair;
    Date.now = originalNow;
    f.close();
  }
});

test('cached appearance seeds a new room while an existing or recovered profile remains authoritative', async () => {
  const f = fixture();
  try {
    const cached = { nickname: 'Cached look', gender: 'female', color: 'rose', badge: 'shell', profileIfNew: true };
    const initial = await f.call('/session', 'POST', { roomId: ROOM, ...cached });
    const cookie = f.cookies(initial);
    const first = (await initial.json()).me;
    assert.equal(first.nickname, cached.nickname);
    assert.equal(first.gender, cached.gender);
    assert.equal(first.color, cached.color);
    assert.equal(first.badge, cached.badge);

    const edited = await f.call('/session', 'POST', { roomId: ROOM, nickname: 'Mobile latest', gender: 'male', color: 'mint', badge: 'star' }, cookie);
    assert.equal(edited.status, 200);
    const latest = (await edited.json()).me;
    f.reload();
    const reloaded = await f.call('/session', 'POST', { roomId: ROOM, ...cached }, cookie);
    assert.deepEqual((await reloaded.json()).me, latest, 'stale preferences cannot become an implicit profile edit');

    const visited = await f.call('/session', 'POST', { roomId: OTHER_ROOM, ...cached }, cookie);
    const visitor = (await visited.json()).me;
    assert.equal(visitor.id, first.id);
    assert.equal(visitor.nickname, cached.nickname, 'a first visit to another room can reuse the chosen public appearance');
    assert.equal(visitor.color, cached.color);

    const explicit = await f.call('/session', 'POST', { roomId: ROOM, nickname: 'Explicit save' }, cookie);
    assert.equal((await explicit.json()).me.nickname, 'Explicit save', 'existing profile form callers still edit normally');
  } finally { f.close(); }
});

test('profile badge changes are whitelisted, persist across reloads and omission preserves the accepted badge', async () => {
  const f=fixture();
  try {
    const first=await f.call('/session','POST',{roomId:ROOM}),cookie=f.cookies(first),created=(await first.json()).me;
    assert.ok(['moon','star','wave','shell','crab','sun'].includes(created.badge));
    const updated=await f.call('/session','POST',{roomId:ROOM,nickname:'파도',badge:'shell',color:'blue'},cookie);
    assert.equal(updated.status,200);assert.equal((await updated.json()).me.badge,'shell');
    f.reload();
    const retained=(await(await f.call('/session','POST',{roomId:ROOM},cookie)).json()).me;
    assert.equal(retained.badge,'shell');assert.equal(retained.nickname,'파도');assert.equal(retained.color,'blue');
    for(const badge of [null,'', '🌊','constructor','__proto__',false,42,{}])assert.equal((await f.call('/session','POST',{roomId:ROOM,badge},cookie)).status,400);
    assert.equal((await(await f.call('/session','POST',{roomId:ROOM},cookie)).json()).me.badge,'shell','failed updates leave the accepted badge intact');
  } finally {f.close();}
});

test('legacy profiles migrate to deterministic badges and socket snapshots refresh every duplicate tab',async()=>{
  const f=fixture(),boundary=socketBoundary();
  try {
    const session=await f.call('/session','POST',{roomId:ROOM}),cookie=f.cookies(session),me=(await session.json()).me,entry=f.rooms.get(ROOM)!;
    entry.db.exec('ALTER TABLE sea_profiles DROP COLUMN badge');
    f.reload();
    const restored=(await(await f.call('/session','POST',{roomId:ROOM},cookie)).json()).me;
    assert.equal(restored.badge,me.badge);
    for(let n=0;n<2;n++)await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
    assert.equal(JSON.parse(boundary.accepted[0].messages[0]).players[0].badge,me.badge);
    await f.call('/session','POST',{roomId:ROOM,badge:'sun'},cookie);
    for(const socket of boundary.accepted)assert.equal(socket.data.player.badge,'sun');
    assert.equal(JSON.parse(boundary.accepted[1].messages.at(-1)!).players[0].badge,'sun');
  } finally {boundary.restore();f.close();}
});

test('quick greetings use canonical identity, per-guest cooldowns and room isolation without replay or durable chat',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>10000;
    const session=await f.call('/session','POST',{roomId:ROOM}),me=(await session.json()).me;
    const observer=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const elsewhere=(await(await f.call('/session','POST',{roomId:OTHER_ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!,otherEntry=f.rooms.get(OTHER_ROOM)!;
    const connect=(target:typeof entry,id:string)=>target.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    await connect(entry,me.id);await connect(entry,observer.id);await connect(entry,me.id);await connect(otherEntry,elsewhere.id);
    const [actor,peer,duplicate,other]=boundary.accepted;
    const events=(socket:typeof actor)=>socket.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='quick-chat');
    entry.room.webSocketMessage(actor,JSON.stringify({type:'quick-chat',phraseId:'hello'}));
    const expected={type:'quick-chat',playerId:me.id,phraseId:'hello',at:10};
    for(const socket of [actor,peer,duplicate])assert.deepEqual(events(socket),[expected]);
    assert.equal(events(other).length,0);
    Date.now=()=>10999;
    entry.room.webSocketMessage(duplicate,JSON.stringify({type:'quick-chat',phraseId:'walk'}));
    assert.equal(events(peer).length,1,'another tab cannot bypass the guest cooldown');
    Date.now=()=>11000;
    entry.room.webSocketMessage(duplicate,JSON.stringify({type:'quick-chat',phraseId:'walk'}));
    assert.equal(events(peer).length,2,'the next phrase is allowed at one full second');
    Date.now=()=>12000;
    for(const phraseId of ['private secret','constructor','__proto__',null,{},'Hello'])entry.room.webSocketMessage(actor,JSON.stringify({type:'quick-chat',phraseId}));
    entry.room.webSocketMessage(actor,JSON.stringify({type:'quick-chat',phraseId:'nice',text:'PRIVATE CHAT',playerId:'forged'}));
    assert.equal(events(peer).length,2);
    entry.room.webSocketMessage(actor,JSON.stringify({type:'quick-chat',phraseId:'nice'}));
    assert.deepEqual(events(peer).at(-1),{type:'quick-chat',playerId:me.id,phraseId:'nice',at:12});
    await connect(entry,observer.id);
    assert.equal(events(boundary.accepted.at(-1)!).length,0,'late arrivals receive no greeting replay');
    assert.equal(entry.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name LIKE '%chat%'").get()!.n,0,'greetings never enter persistent storage');
    assert.equal(JSON.stringify([actor.data,peer.messages]).includes('PRIVATE CHAT'),false);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('shared beach actions require nearby accepted poses and publish only canonical prop data within their room',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>20000;
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const outside=(await(await f.call('/session','POST',{roomId:OTHER_ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!,otherEntry=f.rooms.get(OTHER_ROOM)!;
    const connect=(room:typeof entry,id:string)=>room.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    await connect(entry,a.id);await connect(entry,b.id);await connect(entry,a.id);await connect(otherEntry,outside.id);
    const [actor,peer,duplicate,other]=boundary.accepted;
    const events=(socket:typeof actor)=>socket.messages.map(value=>JSON.parse(value)).filter(value=>value.type==='beach-life');
    const request={type:'beach-life',id:'sandcastle',actionId:'11111111-1111-4111-8111-000000000001',rotation:-Math.PI};
    entry.room.webSocketMessage(actor,JSON.stringify(request));
    assert.equal(events(peer).length,0,'being far from the prop cannot trigger it');
    Date.now=()=>23000;
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:-4.3,z:6.8,rotation:0,moving:false}));
    assert.equal(actor.data.player.x,-4.3);
    for(const extra of [{x:-5.3,z:6.8},{action:'steal'},{text:'PRIVATE'},{playerId:'forged'},{at:1}])entry.room.webSocketMessage(actor,JSON.stringify({...request,...extra}));
    assert.equal(events(peer).length,0,'only the minimal public request is accepted');
    entry.room.webSocketMessage(actor,JSON.stringify(request));
    const expected={type:'beach-life',id:'sandcastle',action:'build',actionId:request.actionId,at:23,x:-5.3,z:6.8,rotation:Math.PI,stage:1};
    for(const socket of [actor,peer,duplicate])assert.deepEqual(events(socket),[expected]);
    assert.equal(events(other).length,0);
    f.reload();
    Date.now=()=>24000;
    entry.room.webSocketMessage(duplicate,JSON.stringify(request));
    assert.equal(events(peer).length,1,'a replayed UUID cannot restart an effect');
    for(const id of ['constructor','__proto__','ocean',null,{}])entry.room.webSocketMessage(actor,JSON.stringify({...request,id,actionId:crypto.randomUUID()}));
    for(const rotation of [null,'0',{},1e400])entry.room.webSocketMessage(actor,JSON.stringify({...request,rotation,actionId:crypto.randomUUID()}));
    assert.equal(events(peer).length,1);
    await connect(entry,b.id);
    assert.deepEqual(JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects,[expected]);
    Date.now=()=>30000;
    f.reload();
    await connect(entry,b.id);
    assert.deepEqual(JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects,[expected],'castle state survives transient effect expiry');
    assert.equal(JSON.stringify([actor.data,peer.messages]).includes('PRIVATE'),false);
    assert.equal(entry.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name LIKE '%effect%'").get()!.n,0);
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('a shared ball keeps one settled snapshot and subsequent kicks start from that sampled endpoint',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>40000;
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!;
    for(const id of [a.id,b.id])await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    const [actor,peer]=boundary.accepted;
    Date.now=()=>43000;
    entry.room.webSocketMessage(peer,JSON.stringify({type:'pose',x:3.3,z:8,rotation:0,moving:false}));
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:2.4,z:4.4,rotation:Math.PI/2,moving:false}));
    assert.equal(actor.data.player.x,2.4,'the approach remains clear of the observer');
    entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'volleyball',actionId:'11111111-1111-4111-8111-000000000002'}));
    const first=JSON.parse(peer.messages.at(-1)!);
    assert.equal(first.type,'beach-life');assert.equal(first.action,'kick');assert.equal(first.x,3.4);assert.equal(first.z,4.4);assert.ok(Math.abs(first.rotation-Math.PI/2)<1e-8,'server derives kick direction from player contact');
    Date.now=()=>50000;
    f.reload();
    await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':b.id,Upgrade:'websocket'}}));
    const effects=JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects;
    assert.deepEqual(effects,[first],'one bounded ball record retains its shared endpoint');
    // Route below the stopped dog; the former straight line crossed its body.
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:3.4,z:4.2,rotation:0,moving:true}));
    Date.now=()=>51000;
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:5.56,z:4.2,rotation:0,moving:true}));
    Date.now=()=>52000;
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:5.56,z:5.4,rotation:0,moving:false}));
    entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'volleyball',actionId:'11111111-1111-4111-8111-000000000003',rotation:0}));
    const second=JSON.parse(peer.messages.at(-1)!);
    assert.equal(second.type,'beach-life');assert.ok(Math.abs(second.x-5.56)<1e-8);assert.equal(second.z,4.4);
    assert.equal(second.at,52);
    assert.equal(Object.hasOwn(second,'playerId'),false);
    assert.deepEqual(actor.data.effects,[second],'a newer kick replaces its checkpoint rather than appending history');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('room reload restores only bounded validated public prop checkpoints and ignores blank or closed sockets',async()=>{
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    Date.now=()=>60000;
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me;
    const entry=f.rooms.get(ROOM)!;
    const connect=(id:string)=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    await connect(a.id);await connect(b.id);
    const [actor,peer]=boundary.accepted;
    entry.ctx.acceptWebSocket({send(){},close(){},deserializeAttachment:()=>null,serializeAttachment(){throw new Error('blank');}});
    entry.ctx.acceptWebSocket({send(){throw new Error('closed');},close(){},deserializeAttachment(){throw new Error('closed');},serializeAttachment(){throw new Error('closed');}});
    Date.now=()=>63000;
    entry.room.webSocketMessage(peer,JSON.stringify({type:'pose',x:3.3,z:8,rotation:0,moving:false}));
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:3.4,z:5.4,rotation:0,moving:false}));
    const closingState=structuredClone(actor.data);
    entry.ctx.acceptWebSocket({send(){throw new Error('closing');},close(){},deserializeAttachment:()=>structuredClone(closingState),serializeAttachment(){throw new Error('closing');}});
    entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'volleyball',actionId:'11111111-1111-4111-8111-000000000004',rotation:0}));
    const accepted=JSON.parse(peer.messages.at(-1)!);
    assert.equal(accepted.type,'beach-life');
    assert.deepEqual(actor.data.effects,[accepted]);assert.deepEqual(peer.data.effects,[accepted]);
    entry.room.webSocketMessage(actor,JSON.stringify({type:'quick-chat',phraseId:'hello'}));
    assert.equal(JSON.parse(peer.messages.at(-1)!).type,'quick-chat','a closing duplicate also cannot block a public greeting');
    const identity=structuredClone(peer.data.player);
    Date.now=()=>64000;
    const invalid=[
      {...accepted,id:'constructor',at:63.5}, {...accepted,action:'pet',at:63.5},
      {...accepted,actionId:'not-a-uuid',at:63.5}, {...accepted,at:65}, {...accepted,at:NaN},
      {...accepted,x:Infinity,at:63.5}, {...accepted,x:33,z:4,at:63.5},
      {...accepted,rotation:NaN,at:63.5}, {...accepted,rotation:-1,at:63.5},
      {...accepted,playerId:'forged',nickname:'PRIVATE',at:63.5},
      {...accepted,id:'dog',action:'pet',x:8,z:7,at:63.5},
      {...accepted,id:'sandcastle',action:'build',x:-4,z:6.8,at:63.5},
      {...accepted,endX:accepted.x+.1,endZ:accepted.z+.5,at:63.5},
      {...accepted,endX:accepted.x,endZ:accepted.z+.09,at:63.5},
      {...accepted,endX:accepted.x,endZ:accepted.z+2.25,at:63.5},
      {...accepted,endX:Infinity,at:63.5}, {...accepted,endZ:undefined,at:63.5},
      {...accepted,id:'dog',action:'pet',x:3.6,z:7,endX:3.6,endZ:7,at:63.5},
    ];
    for(const effect of invalid) {
      actor.data.effects=[effect];f.reload();await connect(b.id);
      const snapshot=JSON.parse(boundary.accepted.at(-1)!.messages[0]);
      assert.deepEqual(snapshot.effects,[accepted],'an invalid newer checkpoint cannot replace a valid public state');
      assert.equal(JSON.stringify(snapshot).includes('PRIVATE'),false);
    }
    actor.data.effects=Array.from({length:6},()=>({...accepted,at:63.5}));
    f.reload();await connect(b.id);
    assert.deepEqual(JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects,[accepted],'oversized checkpoint lists are ignored entirely');
    assert.deepEqual(peer.data.player,identity,'public effects cannot replace authenticated guest metadata');
    const publicTables=entry.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(row=>row.name);
    assert.deepEqual(publicTables.sort(),['sea_block_round','sea_boat_launch_receipts','sea_boat_replies','sea_boats','sea_coin_ledger','sea_coin_wallet','sea_evening_memories','sea_evening_offers','sea_identity_aliases','sea_meet_invites','sea_mining_state','sea_moderation_policies','sea_moderation_receipts','sea_prepared_reports','sea_profiles','sea_recovery_codes','sea_recovery_limits','sea_recovery_receipts','sea_resting_poses','sea_skipping_attempts','sea_skipping_challenge_plays','sea_skipping_challenges','sea_skipping_scores','sea_sled_activity','sea_sled_bests','sea_sled_challenges','sea_sled_inbox','sea_sled_inbox_state','sea_wardrobe'],'beach prop effects add no storage beyond the explicit guest, boat, operations and game tables');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('stationary creature blockers survive silent full cycles, socket hibernation and reconnect, then departure resumes continuously',async()=>{
  const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try{
    let now=0;Date.now=()=>now;
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const connect=(id:string)=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
    await connect(a.id);const actor=boundary.accepted[0];
    now=1000;const blocker=creaturePosition('dog',8);
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',...blocker,rotation:0,moving:false}));
    assert.equal(actor.data.player.x,blocker.x);
    await connect(b.id);const peer=boundary.accepted[1];
    const clock=structuredClone(actor.data.creatures.dog);assert.ok(clock.stopAt!==null);
    assert.deepEqual(peer.data.creatures.dog,clock,'every peer checkpoints the same authoritative phase');
    const messages=peer.messages.length;
    for(now=1000;now<=140000;now+=125){const p=creaturePosition('dog',creatureClock(clock,now/1000));assert.ok(Math.hypot(p.x-blocker.x,p.z-blocker.z)>=.8);}
    assert.equal(peer.messages.length,messages,'a silent idle blocker requires no timer or motion packets');
    now=140000;f.reload();await connect(b.id);
    const rejoined=boundary.accepted.at(-1)!,snapshot=JSON.parse(rejoined.messages[0]);
    assert.equal(snapshot.type,'snapshot');assert.deepEqual(snapshot.creatures.dog,clock);assert.deepEqual(snapshot.effects,[]);
    const phase=creatureClock(clock,140);
    entry.room.webSocketClose(actor,1000,'',true);entry.ctx.getWebSockets().splice(entry.ctx.getWebSockets().indexOf(actor),1);
    const resumed=peer.data.creatures.dog;
    assert.ok(resumed.revision>clock.revision);assert.equal(resumed.stopAt,null);
    assert.equal(creatureClock(resumed,140),phase);assert.equal(creatureClock(resumed,141),phase+1);
  }finally{Date.now=originalNow;boundary.restore();f.close();}
});

test('accepted pet freezes the shared phase, survives hibernation, and replay cannot extend the hold',async()=>{
  const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try{
    let now=10000;Date.now=()=>now;
    const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const connect=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':a.id,Upgrade:'websocket'}}));
    await connect();const actor=boundary.accepted[0];
    now=11000;const point=creaturePosition('dog',creatureClock(actor.data.creatures.dog,11));
    entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:point.x,z:point.z-1,rotation:0,moving:false}));
    const request={type:'beach-life',id:'dog',actionId:crypto.randomUUID()};
    entry.room.webSocketMessage(actor,JSON.stringify(request));
    const event=actor.messages.map(value=>JSON.parse(value)).findLast(value=>value.type==='beach-life');assert.ok(event);
    const clock=structuredClone(actor.data.creatures.dog),phase=creatureClock(clock,11);
    for(const time of [11,12,14.19])assert.deepEqual(beachLifePosition('dog',time,event,{pathTime:creatureClock(clock,time)}),{x:event.x,z:event.z});
    now=12000;f.reload();await connect();const snapshot=JSON.parse(boundary.accepted.at(-1)!.messages[0]);
    assert.deepEqual(snapshot.creatures.dog,clock);assert.deepEqual(snapshot.effects,[event]);
    entry.room.webSocketMessage(actor,JSON.stringify(request));assert.deepEqual(actor.data.creatures.dog,clock);
    assert.equal(creatureClock(clock,14.2),phase);
    now=18000;f.reload();await connect();const expired=JSON.parse(boundary.accepted.at(-1)!.messages[0]);
    assert.deepEqual(expired.effects,[]);assert.ok(expired.creatures.dog,'the motion clock outlives transient effects');
  }finally{Date.now=originalNow;boundary.restore();f.close();}
});

test('a third visitor cannot enter an actively petted dog or displace its accepted anchor',async()=>{
 const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
 const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
 try{
   let now=10000;Date.now=()=>now;
   const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,b=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
   const connect=(id:string)=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':id,Upgrade:'websocket'}}));
   await connect(a.id);const actor=boundary.accepted[0];now=11000;
   const point=creaturePosition('dog',creatureClock(actor.data.creatures.dog,11));
   entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:point.x,z:point.z-1,rotation:0,moving:false}));
   entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'dog',actionId:crypto.randomUUID()}));
   const event=actor.data.effects.find((event:any)=>event.id==='dog');assert.ok(event);
   await connect(b.id);const visitor=boundary.accepted[1];now=12000;
   entry.room.webSocketMessage(visitor,JSON.stringify({type:'pose',...point,rotation:0,moving:false}));
   assert.ok(Math.hypot(visitor.data.player.x-point.x,visitor.data.player.z-point.z)>=.8);
   assert.ok(visitor.messages.map(value=>JSON.parse(value)).some(value=>value.type==='pose-correction'));
   assert.deepEqual(actor.data.effects.find((event:any)=>event.id==='dog'),event);
   for(const time of [12,13,14.19])assert.deepEqual(beachLifePosition('dog',time,event,{pathTime:creatureClock(actor.data.creatures.dog,time)}),point);
 }finally{Date.now=originalNow;boundary.restore();f.close();}
});

test('a kick reserves creature corridors and publishes one immutable endpoint that survives sleep',async()=>{
 const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
 const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
 try{
   let now=0;Date.now=()=>now;
   const a=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
   const connect=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':a.id,Upgrade:'websocket'}}));
   await connect();const actor=boundary.accepted[0];now=1000;
   entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:3.4,z:3.4,rotation:0,moving:false}));
   const request={type:'beach-life',id:'volleyball',actionId:crypto.randomUUID(),rotation:0};
   entry.room.webSocketMessage(actor,JSON.stringify({...request,endX:3.4,endZ:7}));
   assert.equal(actor.data.effects.length,0,'clients cannot supply roll endpoints');
   entry.room.webSocketMessage(actor,JSON.stringify(request));const event=actor.data.effects[0];
   assert.equal(event.id,'volleyball');assert.equal(event.endX,3.4);assert.ok(event.endZ<6.56 && event.endZ>4.4,'the northward roll ends before the dog corridor');
   const clocks=structuredClone(actor.data.creatures);
   for(let time=1;time<105;time+=.031){
     const ball=beachLifePosition('volleyball',time,event,{isStandable});
     for(const id of ['dog','crab'] as const){const animal=creaturePosition(id,creatureClock(clocks[id],time));assert.ok(Math.hypot(animal.x-ball.x,animal.z-ball.z)>=.58-1e-8,`${id} clears the rolling and settled ball at ${time}`);}
   }
   now=105000;f.reload();await connect();const snapshot=JSON.parse(boundary.accepted.at(-1)!.messages[0]);
   assert.deepEqual(snapshot.effects,[event]);assert.deepEqual(snapshot.creatures,clocks);
   assert.deepEqual(beachLifePosition('volleyball',200,event),{x:event.endX,z:event.endZ});
 }finally{Date.now=originalNow;boundary.restore();f.close();}
});


test('crowded shore travel chooses a creature-clear arrival and remains clear while guests stay silent',async()=>{
  const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=20000;Date.now=()=>now;
    const roster=[
      {x:1.6107779523823411,z:6.6236650261096655},{x:3.2800610010977835,z:3.990328097902238},
      {x:1.1296365332324059,z:4.702954480145126},{x:4.775048277014866,z:3.6857739805243908},
      {x:2.7269102536607535,z:1.742450475413352},{x:4.396510079642757,z:1.3927931712940333},
      {x:-.5693853528704493,z:3.297989125084132},{x:.7505304204765708,z:2.1006195737980304},
      {x:1.6988918428774924,z:3.397241467796266},
    ];
    const profiles=[];
    for(let i=0;i<=roster.length;i++)profiles.push((await(await f.call('/session','POST',{roomId:ROOM})).json()).me);
    const entry=f.rooms.get(ROOM)!;
    for(const profile of profiles)await entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':profile.id,Upgrade:'websocket'}}));
    const [actor,...peers]=boundary.accepted;
    const clocks={dog:{revision:99,phaseAt:0,clockAt:20,stopAt:20},crab:{revision:99,phaseAt:0,clockAt:20,stopAt:20}};
    actor.data.player={...actor.data.player,x:0,z:10};
    for(let i=0;i<peers.length;i++)peers[i].data.player={...peers[i].data.player,...roster[i]};
    for(const socket of boundary.accepted)socket.data.creatures=structuredClone(clocks);
    f.reload();
    entry.room.webSocketMessage(actor,JSON.stringify({type:'travel',zone:'shore'}));
    const event=actor.messages.map(message=>JSON.parse(message)).filter(event=>event.type==='travel').at(-1);
    assert.ok(event,'a safe crowded shore candidate is found');
    const arrival=event.player;
    assert.ok(isStandable(arrival.x,arrival.z,roster));
    const dog=creaturePosition('dog',clocks.dog.phaseAt);
    assert.ok(Math.hypot(arrival.x-dog.x,arrival.z-dog.z)>=.8,'travel cannot insert a guest inside the dog');
    const messages=actor.messages.length;
    for(let time=20;time<160;time+=.125)for(const id of ['dog','crab'] as const){
      const animal=creaturePosition(id,creatureClock(actor.data.creatures[id],time));
      for(const guest of [arrival,...roster])assert.ok(Math.hypot(animal.x-guest.x,animal.z-guest.z)>=.8-1e-8);
    }
    assert.equal(actor.messages.length,messages,'post-travel clearance needs no heartbeat');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});


for(const offset of [0,.4])test(`a legacy settled ball at overlap offset ${offset} can be kicked outward from a stopped dog with immutable sleep-safe endpoints`,async()=>{
  const {creatureClock,creaturePosition}=await import('../public/sea/creature-motion.js');
  const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
  try {
    let now=20000;Date.now=()=>now;
    const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
    const connect=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
    await connect();const actor=boundary.accepted[0];
    actor.data.player={...actor.data.player,x:3.6,z:8.1,rotation:Math.PI,moving:false};
    actor.data.creatures={dog:{revision:99,phaseAt:0,clockAt:20,stopAt:20},crab:{revision:99,phaseAt:0,clockAt:20,stopAt:20}};
    const legacy={type:'beach-life',id:'volleyball',action:'kick',actionId:crypto.randomUUID(),at:10,x:3.6,z:4.84-offset,rotation:0};
    actor.data.effects=[legacy];f.reload();
    assert.ok(Math.abs(beachLifePosition('volleyball',20,legacy)!.z-(7-offset))<1e-8);
    const request={type:'beach-life',id:'volleyball',actionId:crypto.randomUUID(),rotation:Math.PI};
    entry.room.webSocketMessage(actor,JSON.stringify({...request,endX:0,endZ:0}));
    assert.deepEqual(actor.data.effects,[legacy],'legacy overlap grants no client endpoint authority');
    entry.room.webSocketMessage(actor,JSON.stringify(request));const event=actor.data.effects[0];
    assert.equal(event.actionId,request.actionId);assert.ok(Math.abs(event.endZ-(4.84-offset))<1e-8,'outward kick must travel its normal bounded distance');
    assert.ok(Math.abs(event.endX-3.6)<1e-8);assert.ok(Math.hypot(event.endX-event.x,event.endZ-event.z)<=2.16+1e-8);
    const clock=actor.data.creatures.dog;
    let prior=offset;
    for(let time=20;time<23.001;time+=.01){
      const ball=beachLifePosition('volleyball',time,event,{isStandable}),dog=creaturePosition('dog',creatureClock(clock,time));
      const separation=Math.hypot(ball.x-dog.x,ball.z-dog.z);
      assert.ok(separation>=prior-1e-8,'the escaping ball never deepens the existing overlap');prior=separation;
    }
    now=120000;f.reload();await connect();
    const snapshot=JSON.parse(boundary.accepted.at(-1)!.messages[0]);
    assert.deepEqual(snapshot.effects,[event]);
    assert.equal(creatureClock(snapshot.creatures.dog,120),0,'a later replan resumes the held NPC without teleporting its phase');
    assert.ok(snapshot.creatures.dog.stopAt===null||snapshot.creatures.dog.stopAt>120,'the recovered ball allows the NPC to resume until its next predicted obstacle');
    assert.deepEqual(beachLifePosition('volleyball',120,snapshot.effects[0],{isStandable}),{x:event.endX,z:event.endZ});
    for(const socket of [actor,boundary.accepted.at(-1)!]){socket.data.player={...socket.data.player,x:event.endX,z:event.endZ+1};socket.data.lastPoseAt=now;}
    entry.room.webSocketMessage(actor,JSON.stringify({...request,actionId:crypto.randomUUID(),rotation:Math.PI/2}));
    const second=actor.data.effects[0];
    assert.equal(second.x,event.endX);assert.equal(second.z,event.endZ,'the next kick begins at the recovered shared endpoint');
  } finally {Date.now=originalNow;boundary.restore();f.close();}
});

test('castle counts three accepted hits, ignores duplicates, and survives sleep until recovery',async()=>{
 const f=fixture(),boundary=socketBoundary(),originalNow=Date.now;
 try{
  let now=20000;Date.now=()=>now;const me=(await(await f.call('/session','POST',{roomId:ROOM})).json()).me,entry=f.rooms.get(ROOM)!;
  const connect=()=>entry.room.fetch(new Request('https://sea.internal/socket',{headers:{'x-sea-guest-id':me.id,Upgrade:'websocket'}}));
  await connect();const actor=boundary.accepted[0];now=23000;entry.room.webSocketMessage(actor,JSON.stringify({type:'pose',x:-4.3,z:6.8,rotation:0,moving:false}));
  const hit=(id:string,extra={})=>entry.room.webSocketMessage(actor,JSON.stringify({type:'beach-life',id:'sandcastle',actionId:id,...extra}));
  const first=crypto.randomUUID();hit(first);hit(first);now+=1000;hit(crypto.randomUUID(),{stage:3});hit(crypto.randomUUID());now+=1000;hit(crypto.randomUUID());
  const events=actor.messages.map(x=>JSON.parse(x)).filter(x=>x.type==='beach-life');assert.deepEqual(events.map(x=>x.stage),[1,2,3]);
  now+=14000;f.reload();await connect();assert.equal(JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects.find((x:any)=>x.id==='sandcastle').stage,3);hit(first);assert.equal(actor.messages.map(x=>JSON.parse(x)).filter(x=>x.type==='beach-life').length,3,'older hit receipts remain idempotent after sleep');
  now+=46000;f.reload();await connect();assert.equal(JSON.parse(boundary.accepted.at(-1)!.messages[0]).effects.some((x:any)=>x.id==='sandcastle'),false);
 }finally{Date.now=originalNow;boundary.restore();f.close();}
});


test('a rematch reserves the previous opponent and resumes after the result sheet window', async () => {
  const f = fixture(), boundary = socketBoundary(), originalNow = Date.now;
  try {
    let now = 10000;
    Date.now = () => now;
    const guest = async () => (await (await f.call('/session', 'POST', { roomId: ROOM })).json()).me;
    const alice = await guest(), bob = await guest(), carol = await guest();
    const entry = f.rooms.get(ROOM)!;
    const connect = async (id: string) => {
      await entry.room.fetch(new Request('https://sea.internal/socket', { headers: { 'x-sea-guest-id': id, Upgrade: 'websocket' } }));
      return boundary.accepted.at(-1)!;
    };
    const actor = await connect(alice.id), peer = await connect(bob.id), other = await connect(carol.id);
    const send = (socket: typeof actor, type: string, payload = {}) => entry.room.webSocketMessage(socket, JSON.stringify({ type, ...payload }));
    const latest = (socket: typeof actor, type: string) => socket.messages.map(message => JSON.parse(message)).filter(event => event.type === type).at(-1);
    for (const socket of [actor, peer, other]) send(socket, 'sled-course', { revision: 2 });
    for (const socket of [actor, peer]) send(socket, 'travel', { zone: 'sled' });
    send(actor, 'sled-ready'); send(peer, 'sled-ready');
    const first = latest(peer, 'sled-race').race.startedAt;
    now += 15000;
    await entry.room.alarm();
    assert.equal(latest(actor, 'sled-result').startedAt, first);
    now += 16000;
    send(actor, 'travel', { zone: 'sled' });
    send(actor, 'sled-rematch', { startedAt: first });
    assert.equal(latest(peer, 'sled-lobby').invitedId, bob.id);
    assert.equal(latest(peer, 'sled-lobby').waitingId, alice.id);
    const deadline = latest(peer, 'sled-lobby').expiresAt;
    send(actor, 'sled-rematch', { startedAt: first });
    assert.equal(latest(peer, 'sled-lobby').expiresAt, deadline, 'duplicate clicks do not extend the reservation');
    send(other, 'travel', { zone: 'sled' });
    send(other, 'sled-ready');
    assert.equal(latest(other, 'sled-blocked').reason, 'reserved');
    send(other, 'sled-rematch', { startedAt: first });
    assert.equal(latest(other, 'sled-blocked').reason, 'expired');
    f.reload();
    now += 75000;
    send(peer, 'travel', { zone: 'sled' });
    send(peer, 'sled-rematch', { startedAt: first });
    const rematch = latest(peer, 'sled-race');
    assert.ok(rematch.race.startedAt > first);
    assert.deepEqual(new Set(rematch.race.riders.map((rider: { playerId: string }) => rider.playerId)), new Set([alice.id, bob.id]));
    assert.deepEqual(latest(actor, 'sled-race'), rematch);
    now += 15000;
    await entry.room.alarm();
    const second = latest(actor, 'sled-result').startedAt;
    now += 91000;
    send(actor, 'travel', { zone: 'sled' });
    send(actor, 'sled-rematch', { startedAt: second });
    assert.equal(latest(actor, 'sled-blocked').reason, 'expired');
  } finally { Date.now = originalNow; boundary.restore(); f.close(); }
});
