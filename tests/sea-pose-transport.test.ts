import test from 'node:test';
import assert from 'node:assert/strict';

let createSeaPoseSender:any;
let resolveSeaPoseCorrection:any;
try {
  // @ts-expect-error Browser module is tested directly without declarations.
  ({createSeaPoseSender,resolveSeaPoseCorrection}=await import('../public/sea/pose-transport.js'));
}catch{}

function fixture() {
  assert.equal(typeof createSeaPoseSender,'function','the actual client transport must expose its lifecycle');
  let time=1000,visible=true,open=true,timerId=0;
  const messages:any[]=[],timers=new Map<number,{at:number;run:()=>void}>();
  const socket={get readyState(){return open?1:3;},send(value:string){messages.push(JSON.parse(value));}};
  const sender=createSeaPoseSender({getSocket:()=>socket,isVisible:()=>visible,now:()=>time,
    schedule:(run:()=>void,delay:number)=>{timers.set(++timerId,{at:time+delay,run});return timerId;},cancel:(id:number)=>timers.delete(id)});
  return {sender,messages,advance(ms:number){time+=ms;for(const [id,item] of [...timers])if(item.at<=time){timers.delete(id);item.run();}},hide(){visible=false;},close(){open=false;}};
}
const base={x:2,z:3,rotation:0,moving:false};
const actionA='11111111-1111-4111-8111-111111111111',actionB='22222222-2222-4222-8222-222222222222';

test('a delayed correction for an old action cannot swallow a newer jump or deliberate gesture replay',()=>{
 assert.equal(typeof resolveSeaPoseCorrection,'function');
 const current={...base,action:'jump',actionId:actionB,actionProgress:.4};
 assert.equal(resolveSeaPoseCorrection(current,{reason:'player-blocked',player:base,requested:{action:'idle'}}),null);
 const dance={...base,action:'emote',emote:'dance',actionId:actionB,actionProgress:.3};
 assert.equal(resolveSeaPoseCorrection(dance,{reason:'player-blocked',player:{...dance,actionId:actionA},requested:{action:'emote',emote:'dance',actionId:actionA}}),null);
 const standing={...base,action:'sit',seatId:'west-left',seatLeaving:true,actionProgress:.4};
 assert.equal(resolveSeaPoseCorrection(standing,{reason:'player-blocked',player:{...standing,seatLeaving:undefined},requested:{action:'sit',seatId:'west-left'}}),null,'an old entry correction cannot undo a deliberate stand');
});

test('current-instance collision corrections keep action time while authoritative seat phases can wait',()=>{
 assert.equal(typeof resolveSeaPoseCorrection,'function');
 const current={...base,action:'jump',actionId:actionB,actionProgress:.4};
 const correction={reason:'player-blocked',player:{...current,x:1.8,actionProgress:.2},requested:{action:'jump',actionId:actionB}};
 const accepted=resolveSeaPoseCorrection(current,correction);
 assert.equal(accepted.x,1.8);assert.equal(accepted.actionProgress,.4);
 const sitting={...base,action:'sit',seatId:'west-left',actionProgress:.4};
 const waiting=resolveSeaPoseCorrection(sitting,{reason:'player-blocked',player:{...sitting,actionProgress:.35},requested:{action:'sit',seatId:'west-left'}});
 assert.equal(waiting.actionProgress,.35);
 assert.deepEqual(resolveSeaPoseCorrection(sitting,{reason:'seat-taken',player:base,requested:{action:'sit',seatId:'west-left'}}),base);
});

test('expression switches, same-expression restarts, jumps and stops bypass position coalescing',()=>{
  const f=fixture();
  f.sender.send({...base,action:'emote',emote:'wave',actionId:actionA,actionProgress:0});
  f.advance(10);f.sender.send({...base,action:'emote',emote:'dance',actionId:actionB,actionProgress:0});
  f.advance(10);f.sender.send({...base,action:'emote',emote:'dance',actionId:actionA,actionProgress:0});
  f.advance(10);f.sender.send({...base,action:'jump',actionId:actionB,actionProgress:0});
  f.advance(10);f.sender.send({...base,moving:true});
  f.advance(10);f.sender.send(base);
  assert.deepEqual(f.messages.map(item=>[item.action||'idle',item.emote,item.actionId,item.moving]),[
    ['emote','wave',actionA,false],['emote','dance',actionB,false],['emote','dance',actionA,false],['jump',undefined,actionB,false],['idle',undefined,undefined,true],['idle',undefined,undefined,false],
  ]);
});

test('steady movement coalesces but a forced heartbeat cannot resurrect an old queued action',()=>{
  const f=fixture();f.sender.send({...base,moving:true});
  f.advance(10);f.sender.send({...base,x:2.01,moving:true});
  f.advance(10);f.sender.send({...base,x:2.02,moving:true});assert.equal(f.messages.length,1);
  f.advance(80);assert.equal(f.messages.at(-1).x,2.02);
  f.advance(10);f.sender.send({...base,action:'emote',emote:'dance',actionId:actionA,actionProgress:0});
  f.advance(10);f.sender.send({...base,action:'emote',emote:'dance',actionId:actionA,actionProgress:.01});
  f.advance(10);f.sender.send(base,true);f.advance(150);
  assert.equal(f.messages.at(-1).action,undefined);assert.equal(f.messages.at(-1).emote,undefined);
});

test('public transport excludes unrelated data and clears delayed sends on background/disposal',()=>{
  const f=fixture();f.sender.send({...base,text:'not-public',cookie:'not-public'});
  assert.deepEqual(f.messages,[{type:'pose',...base}]);
  f.advance(10);f.sender.send({...base,x:2.02});f.sender.reset();f.advance(100);assert.equal(f.messages.length,1);
  f.hide();f.sender.send({...base,action:'jump',actionId:actionA,actionProgress:0},true);assert.equal(f.messages.length,1);
  f.close();f.sender.reset();f.sender.send(base);assert.equal(f.messages.length,1);
});

test('mining carries the action nonce and stale mining corrections cannot swallow a newer attempt',()=>{
 const f=fixture();f.sender.send({...base,action:'mine',actionId:actionA,actionProgress:.2});
 assert.equal(f.messages[0].actionId,actionA);
 f.advance(5);f.sender.send({...base,action:'mine',actionId:actionB,actionProgress:0});assert.equal(f.messages.length,2);
 const current={...base,action:'mine',actionId:actionB,actionProgress:.6};
 assert.equal(resolveSeaPoseCorrection(current,{player:{...current,actionId:actionA},requested:{action:'mine',actionId:actionA}}),null);
 assert.equal(resolveSeaPoseCorrection(current,{player:{...current,actionProgress:.4},requested:{action:'mine',actionId:actionB}}).actionProgress,.6);
});

test('backpressure drops queued travel and rejects a closing socket without stale action replay',()=>{
 let time=0,bufferedAmount=0,timer:(()=>void)|null=null,throws=false;const messages:any[]=[];
 const socket={readyState:1,get bufferedAmount(){return bufferedAmount;},send(value:string){if(throws)throw Error('closed');messages.push(JSON.parse(value));}};
 const sender=createSeaPoseSender({getSocket:()=>socket,isVisible:()=>true,now:()=>time,schedule:(run:()=>void)=>{timer=run;return 1;},cancel:()=>{timer=null;}});
 sender.send({...base,moving:true});time=10;sender.send({...base,x:2.1,moving:true});assert.ok(timer);
 bufferedAmount=70000;assert.equal(sender.send({...base,action:'jump',actionId:actionA,actionProgress:0},true),false);assert.equal(timer,null);
 bufferedAmount=0;time=12;assert.equal(sender.send(base),true);assert.deepEqual(messages.at(-1),{type:'pose',...base});
 throws=true;assert.equal(sender.send({...base,action:'jump',actionId:actionB,actionProgress:0},true),false);
});

test('a transport suspension prevents a previously queued pose from crossing an instant-travel request',()=>{
  let time=0,travelling=false;
  const clock:{timer:(()=>void)|null}={timer:null};
  const messages:any[]=[],socket={readyState:1,send:(value:string)=>messages.push(JSON.parse(value))};
  const sender=createSeaPoseSender({getSocket:()=>socket,isVisible:()=>!travelling,now:()=>time,
    schedule:(run:()=>void)=>{clock.timer=run;return 1;},cancel:()=>{clock.timer=null;}});
  sender.send(base);time=10;sender.send({...base,x:2.1});assert.ok(clock.timer,'a normal movement sample is waiting to flush');
  travelling=true;socket.send(JSON.stringify({type:'travel',zone:'mining'}));
  time=95;const queued=clock.timer;queued();
  assert.equal(messages.length,2,'the sender checks suspension again when an already queued timer fires');
  assert.equal(sender.send({...base,x:2.2},true),false,'forced heartbeats are suspended too');
  travelling=false;const arrived={...base,x:-20,z:33.5};sender.send(arrived,true);
  assert.deepEqual(messages,[{type:'pose',...base},{type:'travel',zone:'mining'},{type:'pose',...arrived}]);
});
