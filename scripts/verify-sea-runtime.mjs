import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { HARBOR_SEATS, EMOTES, emoteById } from '../public/sea/harbor-actions.js';
import { benchApproach, PLAYER_CLEARANCE, findHarborPath } from '../public/sea/harbor-layout.js';
import { MINING_SITE } from '../public/sea/mining-rules.js';

// This active test creates disposable rooms and boats. Never run it against production.
const base = new URL(process.env.SEA_TEST_BASE_URL || 'http://127.0.0.1:8770');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname) && ['http:', 'https:'].includes(base.protocol), 'Sea runtime checks are loopback-only');
assert.ok(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, 'Use a plain loopback origin');
const origin = base.origin;
const roomId = crypto.randomUUID();
const isolatedRoomId = crypto.randomUUID();
const privateText = `private-runtime-fixture-${crypto.randomUUID()}`;
const jars = { a: new Map(), b: new Map(), c: new Map() };
const connections = [];
const retainedBoats = [];
let checks = 0;
const pass = label => { checks++; process.stdout.write(`PASS ${label}\n`); };
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const cookie = jar => [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

async function request(path, { method = 'POST', body, jar, headers = {} } = {}) {
  const response = await fetch(`${origin}/api/sea${path}`, {
    method,
    headers: { Origin: origin, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(jar?.size ? { Cookie: cookie(jar) } : {}), ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(8000),
  });
  for (const value of response.headers.getSetCookie()) {
    const pair = value.split(';')[0];
    const equals = pair.indexOf('=');
    if (jar) jar.set(pair.slice(0, equals), pair.slice(equals + 1));
  }
  return response;
}
async function json(response, status, label) {
  assert.equal(response.status, status, `${label}: HTTP status`);
  assert.equal(response.headers.get('cache-control'), 'no-store', `${label}: private responses must not be cached`);
  return response.json();
}
function hasTextKey(value) {
  return !!value && typeof value === 'object' && (Object.hasOwn(value, 'text') || Object.values(value).some(hasTextKey));
}
async function connect(jar, room) {
  const url = new URL(`/api/sea/rooms/${room}/socket`, origin);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(url, { headers: { Origin: origin, Cookie: cookie(jar) }, handshakeTimeout: 8000 });
  const events = [];
  const listeners = new Set();
  let fault;
  ws.on('error', () => { fault = new Error('WebSocket transport failed'); for (const listener of listeners) listener(); });
  ws.on('message', raw => {
    try {
      const event = JSON.parse(String(raw));
      assert.ok(!hasTextKey(event), 'Public WebSocket event must omit every private text field');
      assert.ok(!JSON.stringify(event).includes(privateText), 'Private letter leaked into public WebSocket event');
      events.push(event);
    } catch { fault = new Error('WebSocket event violated the public protocol'); }
    for (const listener of listeners) listener();
  });
  const connection = {
    ws, events, mark: () => events.length,
    waitFor(predicate, label, after = 0) {
      return new Promise((resolve, reject) => {
        let timer;
        const check = () => {
          if (fault) { cleanup(); reject(fault); return; }
          const value = events.slice(after).find(predicate);
          if (value) { cleanup(); resolve(value); }
        };
        const cleanup = () => { clearTimeout(timer); listeners.delete(check); };
        timer = setTimeout(() => { cleanup(); reject(new Error(`Timed out: ${label}`)); }, 8000);
        listeners.add(check);
        check();
      });
    },
    async close() {
      if (ws.readyState === WebSocket.CLOSED) return;
      await new Promise(resolve => {
        const timer = setTimeout(() => { ws.terminate(); resolve(); }, 1000);
        ws.once('close', () => { clearTimeout(timer); resolve(); });
        ws.close();
      });
    },
  };
  connections.push(connection);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', () => reject(new Error('WebSocket upgrade failed'))); });
  return connection;
}

async function verifyEmoteRuntime() {
  // Separate disposable rooms keep these action checks away from existing state.
  const room=crypto.randomUUID(),otherRoom=crypto.randomUUID();
  const ownerJar=new Map(),peerJar=new Map(),lateJar=new Map(),otherJar=new Map();
  const session=async(jar,name,roomId)=>json(await request('/session',{body:{roomId,nickname:name},jar}),200,'Emote fixture session');
  const owner=await session(ownerJar,'Emote owner',room);
  await session(peerJar,'Emote peer',room);await session(lateJar,'Emote late peer',room);await session(otherJar,'Emote isolated',otherRoom);
  const sender=await connect(ownerJar,room),peer=await connect(peerJar,room),isolated=await connect(otherJar,otherRoom);
  const initial=await sender.waitFor(event=>event.type==='snapshot','emote owner snapshot');
  await peer.waitFor(event=>event.type==='snapshot','emote peer snapshot');await isolated.waitFor(event=>event.type==='snapshot','emote isolated snapshot');
  await isolated.waitFor(event=>event.type==='block-verification','emote isolated verification state');
  const isolationMark=isolated.mark(),point=initial.players.find(player=>player.id===owner.me.id);
  const body={type:'pose',x:point.x,z:point.z,rotation:0,moving:false};
  for(const gesture of EMOTES) {
    await delay(120);const mark=peer.mark();
    sender.ws.send(JSON.stringify({...body,moving:true,running:true,action:'emote',emote:gesture.id,actionProgress:.1,id:'ignored-client-identity',text:privateText}));
    const event=await peer.waitFor(value=>value.type==='pose'&&value.player.id===owner.me.id&&value.player.emote===gesture.id,'real emote delivery',mark);
    assert.equal(event.player.action,'emote');assert.equal(event.player.actionProgress,.1);
    assert.equal(event.player.moving,false);assert.equal(event.player.running,undefined);assert.equal(event.player.nickname,owner.me.nickname);
  }
  pass('all six emotes reach a real peer with neutral movement and no private payload');

  await delay(120);
  const firstActionId=crypto.randomUUID(),secondActionId=crypto.randomUUID();
  const transition=async(extra,label)=>{
    const after=peer.mark();sender.ws.send(JSON.stringify({...body,...extra}));
    return peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.action===extra.action&&event.player.emote===extra.emote&&event.player.actionId===extra.actionId,label,after);
  };
  await transition({action:'emote',emote:'wave',actionProgress:0,actionId:firstActionId},'rapid wave start');
  await delay(20);await transition({action:'emote',emote:'dance',actionProgress:0,actionId:secondActionId},'rapid dance switch');
  await delay(20);await transition({},'rapid emote cancellation');
  await delay(20);await transition({action:'jump',actionProgress:0,actionId:crypto.randomUUID()},'rapid jump after emote');
  await delay(20);await transition({action:'emote',emote:'wave',actionProgress:.8,actionId:firstActionId},'gesture before same-ID restart');
  await delay(20);const restarted=await transition({action:'emote',emote:'wave',actionProgress:0,actionId:firstActionId},'rapid same-ID progress reset');
  assert.equal(restarted.player.actionProgress,0);
  await delay(20);await transition({action:'emote',emote:'wave',actionProgress:0,actionId:secondActionId},'equal-progress gesture with new action token');
  await delay(20);const moved=await transition({moving:true},'movement cancels gesture immediately');
  assert.equal(moved.player.moving,true);assert.equal(moved.player.actionId,undefined);
  await delay(20);const stopped=await transition({},'rapid movement release');assert.equal(stopped.player.moving,false);
  pass('rapid action switches, same-gesture restarts and movement releases reach distinct peers');

  await delay(120);const invalidMark=peer.mark();
  sender.ws.send(JSON.stringify({...body,action:'emote',emote:'__proto__',actionProgress:0}));
  await delay(150);assert.equal(peer.events.slice(invalidMark).some(event=>event.type==='pose'&&event.player.id===owner.me.id),false,'Unknown gesture must not broadcast');
  let mark=peer.mark();sender.ws.send(JSON.stringify({...body,action:'emote',emote:'wave',actionProgress:.2}));
  await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.emote==='wave','wave before late join',mark);
  await delay(180);
  const late=await connect(lateJar,room),snapshot=await late.waitFor(event=>event.type==='snapshot','mid-emote late join');
  const ongoing=snapshot.players.find(player=>player.id===owner.me.id);
  assert.equal(ongoing.emote,'wave');assert.ok(ongoing.actionProgress>.2&&ongoing.actionProgress<1,'Late snapshot must use elapsed phase');
  await delay((1-ongoing.actionProgress)*emoteById('wave').duration*1000+180);
  mark=peer.mark();await json(await request('/session',{body:{roomId:room,color:'mint'},jar:ownerJar}),200,'Profile after emote expiry');
  const expired=await peer.waitFor(event=>event.type==='players','expired emote profile broadcast',mark);
  const neutral=expired.players.find(player=>player.id===owner.me.id);
  assert.equal(neutral.action,undefined);assert.equal(neutral.actionProgress,undefined);assert.equal(neutral.emote,undefined);
  pass('late WebSocket joins receive current emote progress and expired gestures clear on broadcasts');

  const duplicate=await connect(ownerJar,room);await duplicate.waitFor(event=>event.type==='snapshot','emote second tab');
  await delay(120);mark=peer.mark();
  sender.ws.send(JSON.stringify({...body,action:'emote',emote:'dance',actionProgress:.1}));
  await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.emote==='dance','dance before another tab clears it',mark);
  await delay(120);mark=peer.mark();duplicate.ws.send(JSON.stringify(body));
  const cleared=await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id,'other tab clears emote',mark);
  assert.equal(cleared.player.action,undefined);assert.equal(cleared.player.emote,undefined);
  mark=peer.mark();await duplicate.close();
  const remaining=await peer.waitFor(event=>event.type==='players','emote second tab leaves',mark);
  assert.equal(remaining.players.find(player=>player.id===owner.me.id).emote,undefined,'Closing the latest tab cannot resurrect an old gesture');
  pass('real same-guest tabs clear emotes without resurrecting stale actions');

  await delay(120);mark=peer.mark();sender.ws.send(JSON.stringify({...body,action:'emote',emote:'heart',actionProgress:.4}));
  await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.emote==='heart','emote before background close',mark);
  await sender.close();const restored=await connect(ownerJar,room);
  const resting=(await restored.waitFor(event=>event.type==='snapshot','emote neutral reconnect')).players.find(player=>player.id===owner.me.id);
  assert.equal(resting.action,undefined);assert.equal(resting.actionProgress,undefined);assert.equal(resting.emote,undefined);assert.equal(resting.moving,false);
  assert.equal(resting.x,point.x);assert.equal(resting.z,point.z);
  assert.equal(isolated.events.slice(isolationMark).length,0,'A different disposable room receives no gesture events');
  pass('transient emotes stay out of resting checkpoints and other rooms');
}

async function verifyPlayerCollisionRuntime() {
  const room=crypto.randomUUID(),aJar=new Map(),bJar=new Map();
  const a=await json(await request('/session',{body:{roomId:room,nickname:'Collision A'},jar:aJar}),200,'Collision A session');
  const b=await json(await request('/session',{body:{roomId:room,nickname:'Collision B'},jar:bJar}),200,'Collision B session');
  const first=await connect(aJar,room),second=await connect(bJar,room);
  const initialA=await first.waitFor(event=>event.type==='snapshot','collision first snapshot');
  const initialB=await second.waitFor(event=>event.type==='snapshot','collision second snapshot');
  let acceptedA=initialA.players.find(player=>player.id===a.me.id),acceptedB=initialB.players.find(player=>player.id===b.me.id);
  assert.notEqual(a.me.id,b.me.id,'collision fixture needs genuinely distinct guests');
  const distance=Math.hypot(acceptedB.x-acceptedA.x,acceptedB.z-acceptedA.z),dx=(acceptedB.x-acceptedA.x)/distance,dz=(acceptedB.z-acceptedA.z)/distance;
  const gap=()=>Math.hypot(acceptedA.x-acceptedB.x,acceptedA.z-acceptedB.z);
  const send=async(connection,observer,id,body,label)=>{
    const after=observer.mark();connection.ws.send(JSON.stringify({type:'pose',rotation:0,moving:true,...body}));
    return (await observer.waitFor(event=>event.type==='pose'&&event.player.id===id,label,after)).player;
  };
  for(let i=0;i<8;i++) {
    await delay(96);
    acceptedA=await send(first,second,a.me.id,{x:acceptedA.x+dx*.096,z:acceptedA.z+dz*.096},'head-on A accepted pose');
    assert.ok(gap()>=PLAYER_CLEARANCE-1e-8,'server A admission preserves body clearance');
    acceptedB=await send(second,first,b.me.id,{x:acceptedB.x-dx*.096,z:acceptedB.z-dz*.096},'head-on B accepted pose');
    assert.ok(gap()>=PLAYER_CLEARANCE-1e-8,'server B admission preserves body clearance');
  }
  assert.ok([...first.events,...second.events].some(event=>event.type==='pose-correction'&&event.reason==='player-blocked'));
  pass('distinct real guests moving head-on every96ms keep canonical body clearance');

  const jumpId=crypto.randomUUID(),jumpMark=first.mark();
  acceptedA=await send(first,second,a.me.id,{x:acceptedA.x+dx*.05,z:acceptedA.z+dz*.05,action:'jump',actionProgress:0,actionId:jumpId,running:true},'blocked jump preserves action');
  const jumpCorrection=await first.waitFor(event=>event.type==='pose-correction'&&event.reason==='player-blocked','jump coordinate correction',jumpMark);
  assert.equal(acceptedA.action,'jump');assert.equal(acceptedA.actionId,jumpId);assert.equal(acceptedA.moving,false);assert.equal(acceptedA.running,undefined);
  assert.equal(jumpCorrection.player.actionId,jumpId);
  const danceId=crypto.randomUUID(),danceMark=second.mark();
  acceptedB=await send(second,first,b.me.id,{x:acceptedB.x-dx*.05,z:acceptedB.z-dz*.05,action:'emote',emote:'dance',actionProgress:0,actionId:danceId},'blocked dance preserves action');
  const danceCorrection=await second.waitFor(event=>event.type==='pose-correction'&&event.reason==='player-blocked','dance coordinate correction',danceMark);
  assert.equal(acceptedB.emote,'dance');assert.equal(acceptedB.actionId,danceId);assert.equal(danceCorrection.player.actionId,danceId);assert.ok(gap()>=PLAYER_CLEARANCE-1e-8);
  pass('blocked movement preserves simultaneous jump and dance identities for both guests');

  await delay(240);const safe={x:acceptedA.x,z:acceptedA.z};
  acceptedA=await send(first,second,a.me.id,{x:acceptedB.x+dx*1.5,z:acceptedB.z+dz*1.5},'swept crossing is corrected');
  assert.ok(Math.hypot(acceptedA.x-safe.x,acceptedA.z-safe.z)<1e-8,'a clear endpoint cannot tunnel through a peer');
  await delay(96);const escape={x:acceptedA.x-dx*.15,z:acceptedA.z-dz*.15};
  acceptedA=await send(first,second,a.me.id,escape,'walking away from peer remains possible');
  assert.ok(Math.hypot(acceptedA.x-escape.x,acceptedA.z-escape.z)<1e-8);assert.ok(gap()>=PLAYER_CLEARANCE-1e-8);
  pass('real peer sweeps prevent crossing through bodies without trapping outward movement');
}

async function verifySocialBeachRuntime() {
  const room=crypto.randomUUID(),otherRoom=crypto.randomUUID();
  const ownerJar=new Map(),peerJar=new Map(),isolatedJar=new Map();
  const owner=await json(await request('/session',{body:{roomId:room,nickname:'Beach owner',gender:'female',color:'blue',badge:'wave'},jar:ownerJar}),200,'Social owner session');
  const fixtureBoat=await json(await request(`/rooms/${room}/boats`,{body:{text:privateText},jar:ownerJar}),201,'Social private fixture');
  retainedBoats.push({room,jar:ownerJar,id:fixtureBoat.boat.id});
  const peerProfile=await json(await request('/session',{body:{roomId:room,nickname:'Beach peer',badge:'crab'},jar:peerJar}),200,'Social peer session');
  await json(await request('/session',{body:{roomId:otherRoom,nickname:'Beach isolated'},jar:isolatedJar}),200,'Social isolated session');
  assert.notEqual(owner.me.id,peerProfile.me.id,'Social delivery needs independent authenticated guests');
  assert.equal(owner.me.badge,'wave');assert.equal(peerProfile.me.badge,'crab');
  assert.equal(peerProfile.mine.length,0);assert.equal(hasTextKey(peerProfile.boats),false);
  const sender=await connect(ownerJar,room),peer=await connect(peerJar,room),duplicate=await connect(ownerJar,room),isolated=await connect(isolatedJar,otherRoom);
  const ownerSnapshot=await sender.waitFor(event=>event.type==='snapshot','social owner snapshot');
  const peerSnapshot=await peer.waitFor(event=>event.type==='snapshot','social peer snapshot');
  const duplicateSnapshot=await duplicate.waitFor(event=>event.type==='snapshot','social duplicate snapshot');
  await isolated.waitFor(event=>event.type==='snapshot','social isolated snapshot');
  await isolated.waitFor(event=>event.type==='block-verification','social isolated verification state');
  assert.equal(duplicateSnapshot.players.length,2,'Duplicate tabs keep one public avatar');
  let ownerPose=ownerSnapshot.players.find(player=>player.id===owner.me.id),peerPose=peerSnapshot.players.find(player=>player.id===peerProfile.me.id);
  assert.ok(ownerPose&&peerPose,'Both canonical starting poses appear in real snapshots');
  assert.equal(ownerPose.badge,'wave');assert.equal(peerPose.badge,'crab');
  const isolationMark=isolated.mark(),profileMarks=[sender,peer,duplicate].map(connection=>connection.mark());
  const updated=await json(await request('/session',{body:{roomId:room,badge:'shell',color:'rose'},jar:ownerJar}),200,'Social badge update');
  assert.equal(updated.me.id,owner.me.id);assert.equal(updated.me.badge,'shell');assert.equal(updated.me.color,'rose');
  for(const [index,connection] of [sender,peer,duplicate].entries()) {
    const event=await connection.waitFor(value=>value.type==='players'&&value.players.some(player=>player.id===owner.me.id&&player.badge==='shell'),'public badge refresh',profileMarks[index]);
    const player=event.players.find(value=>value.id===owner.me.id);
    assert.equal(player.nickname,owner.me.nickname);assert.equal(player.gender,'female');assert.equal(player.color,'rose');
  }
  const retained=await json(await request('/session',{body:{roomId:room},jar:ownerJar}),200,'Omitted social badge');
  assert.equal(retained.me.badge,'shell');assert.equal(retained.me.color,'rose');
  assert.equal((await request('/session',{body:{roomId:room,badge:'__proto__'},jar:ownerJar})).status,400);
  pass('HTTP badge updates reach both real guests and duplicate tabs while omitted choices persist');

  const invalidChatMark=peer.mark();
  for(const body of [{type:'quick-chat',phraseId:privateText},{type:'quick-chat',phraseId:'constructor'},{type:'quick-chat',phraseId:'hello',text:privateText,playerId:'forged'}])sender.ws.send(JSON.stringify(body));
  await delay(180);
  assert.equal(peer.events.slice(invalidChatMark).some(event=>event.type==='quick-chat'),false,'Free text and forged chat identity must not relay');
  const helloMarks=[sender,peer,duplicate].map(connection=>connection.mark()),sentAt=Date.now()/1000;
  sender.ws.send(JSON.stringify({type:'quick-chat',phraseId:'hello'}));
  const greetings=await Promise.all([sender,peer,duplicate].map((connection,index)=>connection.waitFor(event=>event.type==='quick-chat'&&event.playerId===owner.me.id&&event.phraseId==='hello','canonical real greeting',helloMarks[index])));
  const greeting=greetings[0];
  assert.deepEqual(greeting,{type:'quick-chat',playerId:owner.me.id,phraseId:'hello',at:greeting.at});
  assert.ok(Number.isFinite(greeting.at)&&greeting.at>=sentAt-1&&greeting.at<=Date.now()/1000+1,'Greeting time comes from the room clock');
  for(const event of greetings)assert.deepEqual(event,greeting,'Each live tab receives the same public greeting');
  const replyMark=sender.mark();peer.ws.send(JSON.stringify({type:'quick-chat',phraseId:'thanks'}));
  const reply=await sender.waitFor(event=>event.type==='quick-chat'&&event.playerId===peerProfile.me.id,'independent peer reply',replyMark);
  assert.deepEqual(reply,{type:'quick-chat',playerId:peerProfile.me.id,phraseId:'thanks',at:reply.at});
  for(const connection of [sender,peer,duplicate])assert.equal(JSON.stringify(connection.events).includes(privateText),false);
  pass('preset greetings and replies cross real peer sockets with canonical identity and no private payload');

  // Travel through short, acknowledged steps; neither the test nor the server
  // grants a privileged pose or teleports a visitor beside the shared ball.
  const walk=async(connection,observer,id,start,target,people)=>{
    const path=findHarborPath(start,target,people);
    assert.ok(path.length,'The disposable guest has a clear route to the beach activity');
    let accepted=start;
    for(const waypoint of path) {
      const from={x:accepted.x,z:accepted.z},dx=waypoint.x-from.x,dz=waypoint.z-from.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.35));
      for(let index=1;index<=steps;index++) {
        await delay(100);const after=observer.mark(),x=from.x+dx*index/steps,z=from.z+dz*index/steps;
        connection.ws.send(JSON.stringify({type:'pose',x,z,rotation:Math.atan2(dx,dz),moving:index<steps}));
        accepted=(await observer.waitFor(event=>event.type==='pose'&&event.player.id===id,'acknowledged social fixture walk',after)).player;
        assert.ok(Math.hypot(accepted.x-x,accepted.z-z)<1e-6,'The room accepts every ordinary approach step');
      }
    }
    return accepted;
  };
  // Keep this prop fixture outside the creatures' patrols at every clock phase.
  peerPose=await walk(peer,sender,peerProfile.me.id,peerPose,{x:6.2,z:6},[ownerPose]);
  ownerPose=await walk(sender,peer,owner.me.id,ownerPose,{x:2.4,z:4.4},[peerPose]);
  assert.ok(Math.hypot(ownerPose.x-3.4,ownerPose.z-4.4)<1.55,'The authenticated visitor actually reaches kicking distance');
  const actionId=crypto.randomUUID(),invalidBeachMark=peer.mark();
  sender.ws.send(JSON.stringify({type:'beach-life',id:'volleyball',actionId,action:'kick',at:1,x:99,z:99,rotation:Math.PI/2,text:privateText}));
  await delay(180);
  assert.equal(peer.events.slice(invalidBeachMark).some(event=>event.type==='beach-life'),false,'Claimed coordinates and arbitrary payload cannot start a prop action');
  const kickMarks=[sender,peer,duplicate].map(connection=>connection.mark()),kickedAt=Date.now()/1000;
  sender.ws.send(JSON.stringify({type:'beach-life',id:'volleyball',actionId,rotation:0}));
  const kicks=await Promise.all([sender,peer,duplicate].map((connection,index)=>connection.waitFor(event=>event.type==='beach-life'&&event.actionId===actionId,'minimal shared ball relay',kickMarks[index])));
  const kick=kicks[0];
  const {endX,endZ,...action}=kick;
  assert.deepEqual(action,{type:'beach-life',id:'volleyball',action:'kick',actionId,at:kick.at,x:3.4,z:4.4,rotation:kick.rotation});
  assert.ok(Number.isFinite(kick.at)&&kick.at>=kickedAt-1&&kick.at<=Date.now()/1000+1);
  assert.ok(Math.abs(kick.rotation-Math.PI/2)<1e-8,'The room derives the kick from the accepted approach');
  assert.ok(Number.isFinite(endX)&&Number.isFinite(endZ)&&endX>kick.x&&endX<=kick.x+2.16+1e-8&&Math.abs(endZ-kick.z)<1e-8,'The room fixes the roll endpoint along the kick direction');
  for(const event of kicks)assert.deepEqual(event,kick,'The room sends one canonical prop position and time to all peers');
  pass('a normal accepted approach and minimal WebSocket request relay one canonical shared ball action');

  await duplicate.close();await sender.close();
  const rejoined=await connect(ownerJar,room),snapshot=await rejoined.waitFor(event=>event.type==='snapshot','social effect reconnect');
  assert.deepEqual(snapshot.effects,[kick],'Reconnect retains only the latest public ball checkpoint');
  const returning=snapshot.players.find(player=>player.id===owner.me.id);
  assert.equal(returning.badge,'shell');assert.equal(returning.color,'rose');
  await delay(120);
  assert.equal(rejoined.events.some(event=>event.type==='quick-chat'),false,'Preset greetings never replay for a late socket');
  assert.equal(isolated.events.slice(isolationMark).length,0,'Another disposable room receives no profile, greeting or prop events');
  pass('real reconnect snapshots retain the ball and badge without greeting replay or cross-room events');
}

async function verifyMiningRuntime() {
  const room=crypto.randomUUID(),ownerJar=new Map(),peerJar=new Map();
  const owner=await json(await request('/session',{body:{roomId:room,nickname:'Mining owner'},jar:ownerJar}),200,'Mining owner session');
  const peerProfile=await json(await request('/session',{body:{roomId:room,nickname:'Mining peer'},jar:peerJar}),200,'Mining peer session');
  assert.deepEqual(owner.mining,{available:false});assert.deepEqual(peerProfile.mining,{available:false});
  const sender=await connect(ownerJar,room),peer=await connect(peerJar,room);
  const snapshot=await sender.waitFor(event=>event.type==='snapshot','mining owner snapshot'),peerSnapshot=await peer.waitFor(event=>event.type==='snapshot','mining peer snapshot');
  assert.deepEqual(snapshot.mining,{available:false});assert.deepEqual(peerSnapshot.mining,{available:false});
  const mining=(action,actionId,extra={})=>request(`/rooms/${room}/mining`,{body:{action,actionId,...extra},jar:ownerJar});
  const firstId=crypto.randomUUID(),wrongId=crypto.randomUUID();
  assert.equal((await mining('start',firstId)).status,409,'A remote HTTP claim cannot start work away from the rock');
  assert.equal((await mining('finish',firstId)).status,409);
  assert.equal((await mining('start',firstId,{available:true})).status,400,'Claimed reward data is rejected');
  let position=peerSnapshot.players.find(player=>player.id===owner.me.id),other=peerSnapshot.players.find(player=>player.id===peerProfile.me.id);
  const forgedMark=peer.mark();
  sender.ws.send(JSON.stringify({type:'pose',x:MINING_SITE.x,z:MINING_SITE.z+1.85,rotation:0,moving:false,action:'mine',actionId:firstId,actionProgress:1}));
  await delay(180);assert.equal(peer.events.slice(forgedMark).some(event=>event.type==='pose'&&event.player.action==='mine'),false,'An unauthenticated action nonce cannot produce a mining avatar');
  const target={x:MINING_SITE.x,z:MINING_SITE.z+MINING_SITE.approachRadius};
  // Use the inland side of the crab patrol for a deterministic live approach.
  const checkpoints=[position,{x:0,z:.8},{x:-6,z:.8},target];
  const legs=checkpoints.slice(1).map((point,index)=>findHarborPath(checkpoints[index],point,[other]));
  assert.ok(legs.every(path=>path.length),'The disposable miner has an ordinary walkable approach to the rock');
  for(const waypoint of legs.flat()) {
    const from={x:position.x,z:position.z},dx=waypoint.x-from.x,dz=waypoint.z-from.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.35));
    for(let index=1;index<=steps;index++) {
      await delay(100);const mark=peer.mark(),x=from.x+dx*index/steps,z=from.z+dz*index/steps;
      sender.ws.send(JSON.stringify({type:'pose',x,z,rotation:Math.atan2(dx,dz),moving:index<steps}));
      position=(await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id,'ordinary mining approach step',mark)).player;
      assert.ok(Math.hypot(position.x-x,position.z-z)<1e-6,'The normal approach never bypasses the room movement guards');
    }
  }
  const basePose={type:'pose',x:position.x,z:position.z,rotation:Math.PI,moving:false};
  const first=await json(await mining('start',firstId),200,'Server mining start');
  assert.equal(first.mining.active.actionId,firstId);assert.equal(first.mining.active.endsAt-first.mining.active.startedAt,8000);
  assert.deepEqual((await json(await mining('start',firstId),200,'Repeated mining start')).mining,first.mining,'A duplicated start retains its server timer');
  let mark=peer.mark();sender.ws.send(JSON.stringify({...basePose,action:'mine',actionId:firstId,actionProgress:1,moving:true,running:true}));
  const initialMine=(await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.action==='mine','server-derived mining phase',mark)).player;
  assert.ok(initialMine.actionProgress>=0&&initialMine.actionProgress<.15,'Client progress=1 cannot finish a fresh action');
  assert.equal(initialMine.moving,false);assert.equal(initialMine.running,undefined);
  assert.equal((await mining('finish',firstId)).status,409,'A matching mine pose still cannot beat the server clock');
  assert.equal((await mining('finish',wrongId)).status,409);
  assert.deepEqual((await json(await mining('cancel',firstId),200,'Mining cancellation')).mining,{available:false});
  assert.equal((await mining('finish',firstId)).status,409,'Cancelled work cannot grant a reward later');
  pass('real mining requires an accepted approach, matching action nonce and server-timed work; cancellation gives no reward');

  const actionId=crypto.randomUUID(),started=await json(await mining('start',actionId),200,'Second mining action');
  mark=peer.mark();const minePose={...basePose,action:'mine',actionId,actionProgress:1};sender.ws.send(JSON.stringify(minePose));
  await peer.waitFor(event=>event.type==='pose'&&event.player.id===owner.me.id&&event.player.actionId===actionId,'second mining pose',mark);
  const duplicate=await connect(ownerJar,room),duplicateSnapshot=await duplicate.waitFor(event=>event.type==='snapshot','mining duplicate tab');
  assert.deepEqual(duplicateSnapshot.mining,started.mining,'Only this same guest receives the active mining state in its snapshot');
  const heartbeat=setInterval(()=>sender.ws.send(JSON.stringify(minePose)),750);
  let earned;
  try {
    await delay(Math.max(0,started.mining.active.endsAt-Date.now())+150);
    earned=await json(await mining('finish',actionId),200,'Timed mining completion');
  } finally {clearInterval(heartbeat);}
  assert.deepEqual(earned.mining,{available:true});
  await sender.waitFor(event=>event.type==='mining-reward'&&event.mining.available===true,'owner mining reward');
  await duplicate.waitFor(event=>event.type==='mining-reward'&&event.mining.available===true,'same-guest reward sync');
  assert.equal(peer.events.some(event=>event.type==='mining-reward'),false,'The independent visitor never receives another guest reward state');
  const refreshed=await json(await request('/session',{body:{roomId:room},jar:ownerJar}),200,'Earned charge refresh');assert.deepEqual(refreshed.mining,{available:true});
  const peerRefreshed=await json(await request('/session',{body:{roomId:room},jar:peerJar}),200,'Peer charge refresh');assert.deepEqual(peerRefreshed.mining,{available:false});
  pass('eight seconds of real live mining grants one persistent charge and synchronizes only the owner tabs');

  const boats=`/rooms/${room}/boats`;
  assert.equal((await request(boats,{body:{text:'x'.repeat(81),useMiningGlow:true},jar:ownerJar})).status,400);
  assert.deepEqual((await json(await request('/session',{body:{roomId:room},jar:ownerJar}),200,'Charge after invalid boat')).mining,{available:true});
  const plain=await json(await request(boats,{body:{text:''},jar:ownerJar}),201,'Free plain boat with an earned charge');
  retainedBoats.push({room,jar:ownerJar,id:plain.boat.id});assert.equal(plain.boat.effect,undefined);assert.deepEqual(plain.mining,{available:true});
  mark=peer.mark();const ownerMark=duplicate.mark();
  const glowing=await json(await request(boats,{body:{text:privateText,color:'mint',useMiningGlow:true},jar:ownerJar}),201,'Optional glowing boat');
  retainedBoats.push({room,jar:ownerJar,id:glowing.boat.id});assert.equal(glowing.boat.effect,'mining-glow');assert.deepEqual(glowing.mining,{available:false});
  const publicGlow=await peer.waitFor(event=>event.type==='boat-upsert'&&event.boat.id===glowing.boat.id,'public glowing boat cosmetic',mark);
  assert.equal(publicGlow.boat.effect,'mining-glow');assert.equal(hasTextKey(publicGlow),false);
  await duplicate.waitFor(event=>event.type==='mining-reward'&&event.mining.available===false,'spent charge owner sync',ownerMark);
  assert.equal((await request(boats,{body:{useMiningGlow:true},jar:ownerJar})).status,409,'The optional reward cannot be spent twice');
  assert.deepEqual((await json(await mining('finish',actionId),200,'Spent completion replay')).mining,{available:false});
  assert.deepEqual((await json(await mining('start',actionId),200,'Spent start replay')).mining,{available:false});
  const retained=await json(await request('/session',{body:{roomId:room},jar:ownerJar}),200,'Glowing boat refresh');
  assert.deepEqual(retained.mining,{available:false});assert.equal(retained.mine.find(boat=>boat.id===glowing.boat.id).effect,'mining-glow');
  assert.equal(retained.mine.find(boat=>boat.id===glowing.boat.id).text,privateText);
  const stranger=await json(await request('/session',{body:{roomId:room},jar:peerJar}),200,'Public glow refresh');
  assert.equal(stranger.boats.find(boat=>boat.id===glowing.boat.id).effect,'mining-glow');assert.equal(JSON.stringify(stranger).includes(privateText),false);
  assert.equal(peer.events.some(event=>event.type==='mining-reward'),false);
  pass('glow spending is single-use, failed boats retain the charge and refresh exposes only the public cosmetic');

  const abandonedId=crypto.randomUUID();
  await json(await mining('start',abandonedId),200,'Work before disconnect');
  mark=peer.mark();sender.ws.send(JSON.stringify({...minePose,actionId:abandonedId}));
  await peer.waitFor(event=>event.type==='pose'&&event.player.actionId===abandonedId,'live work before disconnect',mark);
  await duplicate.close();await sender.close();
  const returning=await connect(ownerJar,room),returnSnapshot=await returning.waitFor(event=>event.type==='snapshot','neutral mining reconnect');
  assert.deepEqual(returnSnapshot.mining,{available:false});assert.equal(returnSnapshot.players.find(player=>player.id===owner.me.id).action,undefined);
  assert.equal((await mining('finish',abandonedId)).status,409,'Disconnected work cannot finish after returning');
  pass('last disconnect cancels active work and reconnect restores a neutral visitor without a background reward');
}

try {
  const a = await json(await request('/session', { body: { roomId, nickname: 'Runtime A', gender: 'female', color: 'rose' }, jar: jars.a }), 200, 'Guest A session');
  const saved = await json(await request(`/rooms/${roomId}/boats`, { body: { text: privateText, color: 'mint' }, jar: jars.a }), 201, 'Save private boat');
  retainedBoats.push({ room: roomId, jar: jars.a, id: saved.boat.id });
  assert.ok(saved.boat.text === privateText && saved.boat.number === 1, 'Owner receives its private letter and stable first number');
  const refreshed = await json(await request('/session', { body: {}, jar: jars.a }), 200, 'Refresh session');
  assert.ok(refreshed.roomId === roomId && refreshed.me.id === a.me.id, 'Refresh retains room and guest identity');
  assert.ok(refreshed.mine.some(boat => boat.id === saved.boat.id && boat.text === privateText), 'Refresh retains the owner letter');
  assert.ok(!hasTextKey(refreshed.boats), 'Room boat metadata must omit text');
  pass('private boat and guest identity survive session refresh');

  const b = await json(await request('/session', { body: { roomId, nickname: 'Runtime B', gender: 'male', color: 'blue' }, jar: jars.b }), 200, 'Guest B session');
  assert.ok(a.me.id !== b.me.id && b.mine.length === 0 && b.boats.some(boat => boat.id === saved.boat.id), 'Independent guest sees only public boat metadata');
  assert.ok(!hasTextKey(b.boats) && !JSON.stringify(b).includes(privateText), 'A stranger receives no private letters');
  for (const method of ['GET', 'DELETE']) {
    assert.equal((await request(`/rooms/${roomId}/boats/${saved.boat.id}`, { method, jar: jars.b })).status, 404, 'Foreign letter reads and deletion return404');
  }
  const ownRead = await json(await request(`/rooms/${roomId}/boats/${saved.boat.id}`, { method: 'GET', jar: jars.a }), 200, 'Owner letter read');
  assert.ok(ownRead.boat.text === privateText, 'Owner still reads the unchanged letter');
  pass('independent guests cannot read or delete each other’s letters');

  const socketA = await connect(jars.a, roomId);
  const snapshotA = await socketA.waitFor(event => event.type === 'snapshot', 'A initial snapshot');
  assert.equal(snapshotA.players.length, 1);
  assert.ok(snapshotA.players[0].id === a.me.id && snapshotA.players[0].x === 1.8 && snapshotA.players[0].z === 3.2 && snapshotA.players[0].rotation === 0, 'First socket starts at the engine spawn');
  assert.ok(snapshotA.boats.some(boat => boat.id === saved.boat.id), 'Initial snapshot contains saved public boat');
  const joinMark = socketA.mark();
  const socketB = await connect(jars.b, roomId);
  const snapshotB = await socketB.waitFor(event => event.type === 'snapshot', 'B initial snapshot');
  assert.equal(snapshotB.players.length, 2);
  const arrivalB = snapshotB.players.find(player => player.id === b.me.id);
  assert.ok(arrivalB && arrivalB.x >= -9.7 && arrivalB.x <= 9.7 && arrivalB.z >= 1.1 && arrivalB.z <= 9.7, 'A friend arrives on the beach');
  assert.ok(Math.hypot(arrivalB.x - 1.8, arrivalB.z - 3.2) >= 1.5 - 1e-8, 'A friend has a separate arrival position');
  await socketA.waitFor(event => event.type === 'players' && event.players.length === 2, 'friend join', joinMark);
  pass('real WebSocket upgrades deliver saved snapshots and friend joins');

  await delay(120);
  const poseMark = socketB.mark();
  socketA.ws.send(JSON.stringify({ type: 'pose', x: 1.95, z: 3.2, rotation: Math.PI, moving: true, running:true, id: 'ignored-client-identity', text: privateText }));
  const moved = await socketB.waitFor(event => event.type === 'pose' && event.player.id === a.me.id, 'remote movement', poseMark);
  assert.ok(moved.player.x === 1.95 && moved.player.z === 3.2 && moved.player.nickname === a.me.nickname, 'Authoritative pose ignores client identity fields');
  assert.equal(moved.player.running,true);
  await delay(120);const walkMark=socketB.mark();
  socketA.ws.send(JSON.stringify({type:'pose',x:1.95,z:3.2,rotation:Math.PI,moving:true}));
  const walked=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id,'return from run to walk',walkMark);
  assert.equal(walked.player.running,undefined,'Walking clears the previous public running state');
  pass('real run and walk delivery preserve the server identity and clear running state');

  const boatMark = socketB.mark();
  const second = await json(await request(`/rooms/${roomId}/boats`, { body: { text: privateText, color: 'cream' }, jar: jars.a }), 201, 'Second private boat');
  retainedBoats.push({ room: roomId, jar: jars.a, id: second.boat.id });
  assert.equal(second.boat.number, 2);
  const upsert = await socketB.waitFor(event => event.type === 'boat-upsert' && event.boat.id === second.boat.id, 'public boat upsert', boatMark);
  assert.ok(upsert.animate === true && upsert.boat.ownerId === a.me.id && !hasTextKey(upsert), 'Launch event contains public metadata only');
  const removeMark = socketB.mark();
  assert.equal((await request(`/rooms/${roomId}/boats/${second.boat.id}`, { method: 'DELETE', jar: jars.a })).status, 204);
  await socketB.waitFor(event => event.type === 'boat-remove' && event.id === second.boat.id, 'public boat removal', removeMark);
  pass('boat launch and removal broadcast without letter contents');

  const duplicate = await connect(jars.a, roomId);
  const duplicateSnapshot = await duplicate.waitFor(event => event.type === 'snapshot', 'same-guest second tab');
  assert.equal(duplicateSnapshot.players.length, 2, 'Same guest has one public avatar across tabs');
  const duplicatePose = duplicateSnapshot.players.find(player => player.id === a.me.id);
  assert.ok(duplicatePose.x === moved.player.x && duplicatePose.z === moved.player.z, 'A second tab reuses the current accepted guest position');
  const duplicateCloseMark = socketB.mark();
  await duplicate.close();
  await socketB.waitFor(event => event.type === 'players' && event.players.length === 2, 'duplicate tab close', duplicateCloseMark);
  const leaveMark = socketB.mark();
  await socketA.close();
  const left = await socketB.waitFor(event => event.type === 'players' && event.players.length === 1, 'guest leave', leaveMark);
  assert.equal(left.players[0].id, b.me.id);
  pass('same-guest tabs deduplicate and final departure removes the avatar');

  const rejoined = await connect(jars.a,roomId);
  const rejoinedSnapshot = await rejoined.waitFor(event=>event.type==='snapshot','restored resting position');
  const restored = rejoinedSnapshot.players.find(player=>player.id===a.me.id);
  assert.ok(restored.x===moved.player.x&&restored.z===moved.player.z&&!restored.moving,'Transport reconnect retains the last accepted position at rest');
  await delay(120);
  const jumpMark=socketB.mark();
  rejoined.ws.send(JSON.stringify({type:'pose',x:restored.x,z:restored.z,rotation:0,moving:false,action:'jump',actionProgress:.35}));
  const jumped=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id&&event.player.action==='jump','remote jump',jumpMark);
  assert.equal(jumped.player.actionProgress,.35);
  await delay(120);
  const landMark=socketB.mark();
  rejoined.ws.send(JSON.stringify({type:'pose',x:restored.x,z:restored.z,rotation:0,moving:false}));
  const landed=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id,'remote landing',landMark);
  assert.equal(landed.player.action,undefined,'A resting pose clears the prior jump');
  pass('jump and landing are delivered to a real peer without stale action state');

  const approachMark=socketB.mark();
  rejoined.ws.send(JSON.stringify({type:'travel',zone:'bench'}));
  const approach=await socketB.waitFor(event=>event.type==='travel'&&event.zone==='bench'&&event.player.id===a.me.id,'server-selected bench approach',approachMark);
  const seat=HARBOR_SEATS.find(candidate=>{
    const point=benchApproach(candidate);
    return candidate.benchId===approach.benchId&&Math.hypot(point.x-approach.player.x,point.z-approach.player.z)<1e-6;
  });
  assert.ok(seat,'Bench travel arrives at the approach for a real seat');
  const seatMark=socketB.mark();
  const seatedPose={type:'pose',x:seat.x,z:seat.z,rotation:seat.rotation,moving:false,action:'sit',seatId:seat.id,actionProgress:1};
  rejoined.ws.send(JSON.stringify(seatedPose));
  const seated=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id&&event.player.action==='sit','remote seating',seatMark);
  assert.equal(seated.player.seatId,seat.id); assert.equal(seated.player.x,seat.x);
  const peerApproachMark=socketB.mark();
  socketB.ws.send(JSON.stringify({type:'travel',zone:'bench'}));
  await socketB.waitFor(event=>event.type==='travel'&&event.zone==='bench'&&event.player.id===b.me.id,'peer bench approach',peerApproachMark);
  await delay(120);
  const correctionMark=socketB.mark();
  socketB.ws.send(JSON.stringify(seatedPose));
  const corrected=await socketB.waitFor(event=>event.type==='pose-correction','seat occupancy correction',correctionMark);
  assert.equal(corrected.reason,'seat-taken'); assert.equal(corrected.player.id,b.me.id);
  await delay(120);
  let directionMark=socketB.mark();
  rejoined.ws.send(JSON.stringify({...seatedPose,actionProgress:.8,seatLeaving:true}));
  const leaving=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id,'remote standing direction',directionMark);
  assert.equal(leaving.player.seatLeaving,true); assert.equal(leaving.player.actionProgress,.8);
  await delay(120); directionMark=socketB.mark();
  rejoined.ws.send(JSON.stringify(seatedPose));
  const directionCleared=await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id,'standing direction cleared',directionMark);
  assert.equal(directionCleared.player.seatLeaving,undefined);
  await delay(120); directionMark=socketB.mark();
  rejoined.ws.send(JSON.stringify({...seatedPose,actionProgress:.8,seatLeaving:true}));
  await socketB.waitFor(event=>event.type==='pose'&&event.player.id===a.me.id,'standing direction before reconnect',directionMark);
  await rejoined.close();
  const reseated=await connect(jars.a,roomId);
  const reseatedSnapshot=await reseated.waitFor(event=>event.type==='snapshot','seated reconnect');
  assert.equal(reseatedSnapshot.players.find(player=>player.id===a.me.id).seatId,seat.id);
  assert.equal(reseatedSnapshot.players.find(player=>player.id===a.me.id).seatLeaving,undefined);
  assert.equal(reseatedSnapshot.players.find(player=>player.id===a.me.id).actionProgress,1);
  pass('real seating is canonical, rejects occupied seats and survives reconnect');

  const c = await json(await request('/session', { body: { roomId: isolatedRoomId, nickname: 'Runtime C' }, jar: jars.c }), 200, 'Isolated room session');
  assert.equal(c.boats.length, 0);
  const socketC = await connect(jars.c, isolatedRoomId);
  const isolatedSnapshot = await socketC.waitFor(event => event.type === 'snapshot', 'isolated snapshot');
  assert.ok(isolatedSnapshot.players.length === 1 && isolatedSnapshot.boats.length === 0, 'Other room has its own players and boats');
  await socketC.waitFor(event => event.type === 'block-verification', 'isolated verification state');
  const isolationMark = socketC.mark();
  const finalBoat = await json(await request(`/rooms/${roomId}/boats`, { body: { text: '' }, jar: jars.a }), 201, 'Blank boat after deletion');
  retainedBoats.push({ room: roomId, jar: jars.a, id: finalBoat.boat.id });
  assert.equal(finalBoat.boat.number, 3, 'Sequence stays monotonic after deletion');
  await socketB.waitFor(event => event.type === 'boat-upsert' && event.boat.id === finalBoat.boat.id, 'same room final launch');
  await delay(350);
  assert.equal(socketC.events.slice(isolationMark).length, 0, 'Other room receives no room A activity');
  assert.equal((await request(`/rooms/${isolatedRoomId}/boats/${saved.boat.id}`, { method: 'GET', jar: jars.a })).status, 401, 'Owner identity in another room has no implicit profile or letter access');
  pass('rooms isolate both HTTP state and real WebSocket events');

  await verifyEmoteRuntime();
  await verifyPlayerCollisionRuntime();
  await verifySocialBeachRuntime();
  await verifyMiningRuntime();

  assert.equal((await request('/session', { body: {}, jar: jars.a, headers: { Origin: 'https://outside.invalid' } })).status, 403);
  assert.equal((await request(`/rooms/${roomId}/boats`, { body: { text: '' } })).status, 401);
  pass('real gateway enforces same-origin and guest-session boundaries');

  process.stdout.write(`Sea runtime verification: ${checks}/${checks} checks passed.\n`);
} catch (error) {
  // Never dump requests, cookies, identities or letter payloads on failure.
  process.stderr.write(`Sea runtime verification failed: ${error instanceof Error ? error.message : 'unknown failure'}\n`);
  process.exitCode = 1;
} finally {
  for (const entry of retainedBoats) await request(`/rooms/${entry.room}/boats/${entry.id}`, { method: 'DELETE', jar: entry.jar }).catch(() => {});
  await Promise.all(connections.map(connection => connection.close()));
}
