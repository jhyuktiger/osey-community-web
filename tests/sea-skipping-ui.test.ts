import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkippingController, createSkippingGame, bindSkippingHold } from '../public/sea/skipping-ui.js';
const attempt={id:'11111111-1111-4111-8111-111111111111',mode:'practice',createdAt:100000,expiresAt:130000,spot:{id:'west',x:-3,z:2,rotation:Math.PI},seed:42};
const result={id:attempt.id,mode:'practice',actorId:'actor',at:100,spot:attempt.spot,aim:0,power:.76,seed:42,distance:42.6,bounces:5,duration:4.8,quality:'good',ranked:false};
const skipping={coins:2,dailyRemaining:3,bestDistance:0,leaders:[],myRank:null,title:null,weekKey:'week'};
function deferred(){let resolve!:(value:any)=>void,reject!:(error:Error)=>void;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}
async function flush(){for(let i=0;i<8;i++)await Promise.resolve();}
function fixture(request?: (body?:any)=>Promise<any>){
 const calls:any[]=[],replays:any[]=[],ready:any[]=[],changes:any[]=[],timers=new Map<number,()=>void>();let clock=0,seq=0;
 const c=createSkippingController({request:async(body?:any)=>{calls.push(body);return request?request(body):!body?{skipping}:body.action==='prepare'?{skipping,attempt}:{skipping,result};},now:()=>clock,wallNow:()=>100000+clock,newId:()=>`22222222-2222-4222-8222-${String(++seq).padStart(12,'0')}`,schedule:(fn:()=>void)=>{timers.set(++seq,fn);return seq;},cancel:(id:number)=>timers.delete(id),onReplay:(v:any)=>replays.push(v),onReady:(v:any)=>{ready.push(v);},onChange:(v:any)=>changes.push(v)});
 return{c,calls,replays,ready,changes,setTime:(ms:number)=>clock=ms,finish(){for(const fn of [...timers.values()])fn();timers.clear();}};
}
test('a skipping session waits for server preparation before enabling a hold and publishes real balances',async()=>{
 const pending=deferred(),f=fixture(async body=>!body?{skipping}:body.action==='prepare'?pending.promise:{skipping});
 const entering=f.c.enter();assert.equal(f.c.isOpen(),true);assert.equal(f.c.beginHold(),false);await flush();
 assert.equal(f.c.getState().status,'preparing');pending.resolve({skipping,attempt});assert.equal(await entering,true);
 assert.equal(f.c.getState().status,'ready');assert.equal(f.c.getState().skipping.coins,2);assert.deepEqual(f.ready,[attempt]);
});
test('exiting while prepare is pending cancels the late reservation without reopening or framing it',async()=>{
 const pending=deferred(),f=fixture(async body=>!body?{skipping}:body.action==='prepare'?pending.promise:{skipping});
 const entering=f.c.enter({mode:'coin'});await flush();f.c.exit();pending.resolve({skipping,attempt:{...attempt,mode:'coin'}});await entering;await Promise.resolve();
 assert.equal(f.c.isOpen(),false);assert.equal(f.ready.length,0);assert.equal(f.replays.length,0);assert.equal(f.calls.at(-1).action,'cancel');assert.equal(f.calls.at(-1).attemptId,attempt.id);
});
test('hold power uses elapsed time rather than animation frames and one release commits exactly once',async()=>{
 const f=fixture();await f.c.enter();assert.equal(f.c.beginHold(),true);f.setTime(1100);await f.c.releaseHold();await f.c.tapSpin();await f.c.releaseHold();
 const commits=f.calls.filter(v=>v?.action==='commit');assert.equal(commits.length,1);assert.ok(Math.abs(commits[0].power-.76)<.002);assert.equal(commits[0].aim,0);assert.equal(f.replays.length,1);assert.equal(f.c.getState().status,'replaying');f.finish();assert.equal(f.c.getState().status,'result');
});
test('canceling a press or losing connection never commits or consumes a coin',async()=>{
 const f=fixture();await f.c.enter({mode:'coin'});f.c.beginHold();f.setTime(1100);f.c.cancelHold();assert.equal(f.c.getState().status,'ready');assert.equal(f.calls.some(v=>v?.action==='commit'),false);
 f.c.beginHold();f.c.setConnected(false);await f.c.releaseHold();assert.equal(f.calls.some(v=>v?.action==='commit'),false);assert.equal(f.c.getState().error,'해변과 다시 연결한 뒤 던져 주세요.');
});
test('an uncertain commit retries the identical attempt and input instead of reserving another coin',async()=>{
 let fail=true;const f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:body.action==='commit'&&fail?(fail=false,Promise.reject(Error('network internal secret'))):{skipping,result});
 await f.c.enter();f.c.setAim(.24);f.c.beginHold();f.setTime(900);await f.c.releaseHold();await f.c.tapSpin();assert.equal(f.c.getState().status,'error');assert.equal(f.c.getState().error.includes('secret'),false);
 await f.c.retry();const commits=f.calls.filter(v=>v?.action==='commit');assert.equal(commits.length,2);assert.deepEqual(commits[0],commits[1]);assert.equal(f.calls.filter(v=>v?.action==='prepare').length,1);assert.equal(f.replays.length,1);
});
test('socket confirmation before HTTP completion replays once, while an exited session never reopens',async()=>{
 const pending=deferred(),f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:pending.promise);
 await f.c.enter();f.c.beginHold();f.setTime(1000);await f.c.releaseHold();const finishing=f.c.tapSpin();f.c.applyEvent({type:'skipping-throw',...result,playerId:'actor'});pending.resolve({skipping,result});await finishing;
 assert.equal(f.replays.length,1);f.c.exit();f.c.applyEvent({type:'skipping-throw',...result,playerId:'actor'});assert.equal(f.c.isOpen(),false);
});
test('an HTTP result arriving after exit may refresh balance but cannot replay or reopen the game',async()=>{
 const pending=deferred(),f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:body.action==='cancel'?{skipping}:pending.promise);
 await f.c.enter();f.c.beginHold();f.setTime(1000);await f.c.releaseHold();const finishing=f.c.tapSpin();f.c.exit();pending.resolve({skipping:{...skipping,coins:1},result});await finishing;assert.equal(f.c.isOpen(),false);assert.equal(f.replays.length,0);
});
class Surface {
 listeners=new Map<string,Set<(event:any)=>void>>();disabled=false;ownerDocument:any=null;captures=new Set<number>();
 addEventListener(type:string,fn:(event:any)=>void){if(!this.listeners.has(type))this.listeners.set(type,new Set());this.listeners.get(type)!.add(fn);}
 removeEventListener(type:string,fn:(event:any)=>void){this.listeners.get(type)?.delete(fn);}
 setPointerCapture(id:number){this.captures.add(id);}releasePointerCapture(id:number){this.captures.delete(id);}
 emit(type:string,extra:any={}){const e={pointerId:1,button:0,key:'',repeat:false,target:this,preventDefault(){},stopPropagation(){},...extra};for(const fn of [...this.listeners.get(type)??[]])fn(e);return e;}
}
test('pointer cancellation and an outside release respect pointer ownership and never double-throw',()=>{
 const button=new Surface(),target=new Surface(),counts={start:0,release:0,cancel:0};
 const dispose=bindSkippingHold({button,target,isEnabled:()=>true,onStart:()=>{counts.start++;return true;},onRelease:()=>counts.release++,onCancel:()=>counts.cancel++});
 button.emit('pointerdown');target.emit('pointerup',{pointerId:2});assert.equal(counts.release,0);target.emit('pointerup');button.emit('pointerup');assert.equal(counts.release,1);
 button.emit('pointerdown');button.emit('pointercancel');target.emit('pointerup');assert.equal(counts.release,1);assert.equal(counts.cancel,1);dispose();assert.equal(target.listeners.get('pointerup')?.size,0);
});
test('rotating the viewport cancels a held throw while a browser toolbar resize preserves it',()=>{
 const button=new Surface(),target=Object.assign(new Surface(),{innerWidth:390,innerHeight:844});
 let releases=0,cancellations=0;
 const dispose=bindSkippingHold({button,target,isEnabled:()=>true,onStart:()=>true,onRelease:()=>releases++,onCancel:()=>cancellations++});
 button.emit('pointerdown');target.innerHeight=790;target.emit('resize');target.emit('pointerup');
 assert.equal(releases,1);assert.equal(cancellations,0);
 button.emit('pointerdown');Object.assign(target,{innerWidth:844,innerHeight:390});target.emit('resize');target.emit('pointerup');
 assert.equal(releases,1);assert.equal(cancellations,1);assert.equal(button.captures.size,0);dispose();
});
test('Space is captured only in an enabled game outside editable fields and blur cancels the hold',()=>{
 const button=new Surface(),target=new Surface();let enabled=false,start=0,release=0,canceled=0,prevented=0;
 const dispose=bindSkippingHold({button,target,isEnabled:()=>enabled,onStart:()=>{start++;return true;},onRelease:()=>release++,onCancel:()=>canceled++});
 const press=(extra={})=>target.emit('keydown',{key:' ',code:'Space',preventDefault(){prevented++;},...extra});
 press();enabled=true;press({target:{tagName:'TEXTAREA',isContentEditable:false}});assert.equal(start,0);assert.equal(prevented,0);
 press();press({repeat:true});assert.equal(start,1);assert.equal(prevented,2);target.emit('blur');target.emit('keyup',{key:' ',code:'Space'});assert.equal(canceled,1);assert.equal(release,0);dispose();
});
test('Space keeps other controls native, including their descendants and shadow event paths',()=>{
 const button=new Surface(),target=new Surface();let starts=0,releases=0,prevented=0;
 const dispose=bindSkippingHold({button,target,isEnabled:()=>true,onStart:()=>{starts++;return true;},onRelease:()=>releases++,onCancel:()=>{}});
 const press=(node:any,extra={})=>target.emit('keydown',{key:' ',code:'Space',target:node,preventDefault(){prevented++;},...extra});
 try {
  for(const tagName of ['BUTTON','A','SUMMARY','INPUT','TEXTAREA','SELECT']){
   const control={tagName},child={tagName:'SPAN',parentNode:control};
   press(control);press(child);
  }
  press({tagName:'SPAN',parentNode:{isContentEditable:true}});
  press({tagName:'CUSTOM-CONTROL'},{composedPath:()=>[{tagName:'SPAN'},{tagName:'BUTTON'},target]});
  assert.equal(starts,0);assert.equal(prevented,0);
  press({tagName:'SPAN',parentNode:button});
  assert.equal(starts,1);assert.equal(prevented,1);
  target.emit('keyup',{key:' ',code:'Space',target:{tagName:'BUTTON'}});
  assert.equal(releases,1);
 } finally {dispose();}
});
test('Space during IME composition does not start or consume a hold',()=>{
 const button=new Surface(),target=new Surface();let starts=0,prevented=0;
 const dispose=bindSkippingHold({button,target,isEnabled:()=>true,onStart:()=>{starts++;return true;},onRelease:()=>{},onCancel:()=>{}});
 try {
  for(const extra of [{isComposing:true},{keyCode:229}])target.emit('keydown',{key:' ',code:'Space',preventDefault(){prevented++;},...extra});
  assert.equal(starts,0);assert.equal(prevented,0);
 } finally {dispose();}
});

test('an empty coin wallet or exhausted daily quota shows a recoverable choice instead of staying in loading',async()=>{
 for(const mode of ['coin','daily'] as const) {
  const f=fixture(async()=>({skipping:{...skipping,coins:0,dailyRemaining:0}}));
  assert.equal(await f.c.enter({mode}),false);assert.equal(f.c.getState().status,'error');assert.ok(f.c.getState().error.length>0);assert.equal(f.c.getState().mode,mode);
  assert.equal(f.calls.filter(v=>v?.action==='prepare').length,0);
 }
});
test('a definitively expired commit prepares a new attempt rather than retrying the invalid release forever',async()=>{
 let number=0;const f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt:{...attempt,id:++number===1?attempt.id:'second'}}:body.action==='commit'?Promise.reject(Object.assign(Error('already translated'),{code:'skipping_attempt_expired'})):{skipping});
 await f.c.enter();f.c.beginHold();f.setTime(1000);await f.c.releaseHold();await f.c.tapSpin();assert.equal(f.c.getState().retryCommit,false);await f.c.retry();assert.equal(f.calls.filter(v=>v?.action==='prepare').length,2);assert.equal(f.c.getState().status,'ready');
});
test('assistive button activation can start and finish a hold without duplicating pointer clicks',()=>{
 const button=new Surface(),target=new Surface();let started=0,released=0;
 const dispose=bindSkippingHold({button,target,isEnabled:()=>true,onStart:()=>{started++;return true;},onRelease:()=>released++,onCancel:()=>{}});
 button.emit('click',{detail:0});assert.equal(started,1);button.emit('click',{detail:1});assert.equal(released,0);button.emit('click',{detail:0});assert.equal(released,1);dispose();
});
test('recovering a throw after its replay time shows the saved result without replaying an empty sea',async()=>{
 const f=fixture();await f.c.enter();f.setTime(9000);f.c.applyEvent({type:'skipping-throw',...result,playerId:'actor'});
 assert.equal(f.c.getState().status,'result');assert.equal(f.c.getState().result.distance,42.6);assert.equal(f.replays.length,0);
});

class FakeElement extends Surface {
 tagName:string;className='';children:FakeElement[]=[];parentNode:any=null;hidden=false;isConnected=true;isContentEditable=false;style:any={};attributes=new Map<string,string>();textContent='';dataset:any={};value='';type='';min='';max='';step='';
 classList={add:(name:string)=>{this.className+=' '+name;},toggle:(name:string,show:boolean)=>{const parts=new Set(this.className.split(' ').filter(Boolean));show?parts.add(name):parts.delete(name);this.className=[...parts].join(' ');}};
 constructor(tag:string,doc:any){super();this.tagName=tag.toUpperCase();this.ownerDocument=doc;}
 append(...nodes:FakeElement[]){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
 replaceChildren(...nodes:FakeElement[]){this.children=[];this.append(...nodes);}
 contains(node:FakeElement|null):boolean {return node===this||this.children.some(child=>child.contains(node));}
 setAttribute(name:string,value:string){this.attributes.set(name,value);}
 focus(){this.ownerDocument.activeElement=this;}
 find(className:string):FakeElement|undefined {if(this.className.split(' ').includes(className))return this;for(const child of this.children){const value=child.find(className);if(value)return value;}return undefined;}
}
function viewFixture(mode='practice', request?: (body?:any)=>Promise<any>, getChallengeUrl?: (token:string)=>string){
 const target=new Surface(),doc:any=new Surface();doc.defaultView=target;doc.createElement=(tag:string)=>new FakeElement(tag,doc);target.ownerDocument=doc;
 const mount=new FakeElement('section',doc),outside=new FakeElement('canvas',doc),timers=new Map<number,()=>void>(),calls:any[]=[],shown:any[]=[],replays:any[]=[];let clock=0,seq=0;
 const game=createSkippingGame({mount:mount as any,getSelfId:()=> 'actor',getChallengeUrl,request:async(body?:any)=>{
  calls.push(body);return request?request(body):!body?{skipping:{...skipping,coins:1}}:body.action==='prepare'?{skipping:{...skipping,coins:mode==='coin'?0:1},attempt:{...attempt,mode}}:{skipping,result:{...result,mode}};
 },onReplay:(value,allowLaunch?:boolean)=>{replays.push({id:value.id,allowLaunch});},onResultShown:value=>{shown.push({id:value.id,distance:mount.find('skipping-distance')!.textContent,visible:!mount.find('skipping-result')!.hidden});},now:()=>clock,wallNow:()=>100000+clock,newId:()=>attempt.id,schedule:(fn:()=>void)=>{timers.set(++seq,fn);return seq;},cancel:(id:number)=>timers.delete(id)});
 const pointer=(type:string,element:FakeElement=outside,extra={})=>{
  const effects={prevented:false,stopped:false};
  target.emit(type,{target:element,pointerType:'mouse',clientX:10,clientY:10,detail:1,preventDefault(){effects.prevented=true;},stopPropagation(){effects.stopped=true;},...extra});
  return effects;
 };
 return{game,mount,calls,shown,replays,outside,pointer,target,setTime:(ms:number)=>clock=ms,finish(){for(const fn of [...timers.values()])fn();timers.clear();}};
}

test('a charge-release compatibility click cannot activate the newly visible spin button',async()=>{
 const f=viewFixture();
 try {
  await f.game.enter();const charge=f.mount.find('skipping-charge')!,spin=f.mount.find('skipping-spin')!;
  charge.emit('pointerdown',{pointerType:'touch'});f.setTime(1100);f.pointer('pointerup',charge,{pointerType:'touch'});
  assert.equal(f.game.getState().status,'spin');
  // Browsers retarget this same gesture's click after charge becomes hidden.
  const compatibility=f.pointer('click',spin,{pointerType:'touch'});
  if(!compatibility.prevented)spin.emit('click',{detail:1,pointerType:'touch'});
  await flush();
  assert.equal(f.game.getState().status,'spin');assert.equal(f.calls.some(call=>call?.action==='commit'),false);
  assert.equal(compatibility.prevented,true);assert.equal(compatibility.stopped,true);
  f.setTime(1700);f.pointer('pointerdown',spin,{pointerId:2,pointerType:'touch'});f.pointer('pointerup',spin,{pointerId:2,pointerType:'touch'});
  const intentional=f.pointer('click',spin,{pointerId:2,pointerType:'touch'});
  if(!intentional.prevented)spin.emit('click',{detail:1,pointerId:2,pointerType:'touch'});
  await flush();assert.equal(intentional.prevented,false);assert.equal(f.calls.filter(call=>call?.action==='commit').length,1);
  assert.equal(f.calls.find(call=>call?.action==='commit').spin,1);
 } finally {f.game.destroy();}
});
test('the next intentional touch works when the hold browser emitted no compatibility click',async()=>{
 const f=viewFixture();
 try {
  await f.game.enter();const charge=f.mount.find('skipping-charge')!,spin=f.mount.find('skipping-spin')!;
  charge.emit('pointerdown',{pointerType:'touch'});f.setTime(1100);f.pointer('pointerup',charge,{pointerType:'touch'});
  // Touch pointer IDs may be reused, so a fresh down owns a fresh activation.
  f.pointer('pointerdown',spin,{pointerType:'touch'});f.pointer('pointerup',spin,{pointerType:'touch'});
  const click=f.pointer('click',spin,{pointerType:'touch'});if(!click.prevented)spin.emit('click',{detail:1,pointerType:'touch'});
  await flush();assert.equal(click.prevented,false);assert.equal(f.calls.filter(call=>call?.action==='commit').length,1);
 } finally {f.game.destroy();}
});
test('keyboard and assistive spin activation stay native after a physical charge release',async()=>{
 const f=viewFixture();
 try {
  await f.game.enter();const charge=f.mount.find('skipping-charge')!,spin=f.mount.find('skipping-spin')!;
  charge.emit('pointerdown',{pointerType:'touch'});f.setTime(1100);f.pointer('pointerup',charge,{pointerType:'touch'});
  const click=f.pointer('click',spin,{detail:0,pointerId:-1,pointerType:''});if(!click.prevented)spin.emit('click',{detail:0});
  await flush();assert.equal(click.prevented,false);assert.equal(f.calls.filter(call=>call?.action==='commit').length,1);
 } finally {f.game.destroy();}
});

test('opening keeps Space on the focused beach button available for its native activation',async()=>{
 const f=viewFixture();
 try {
  await f.game.enter();await flush();
  const close=f.mount.find('skipping-close')!;let prevented=false;
  assert.equal(close.ownerDocument.activeElement,close);
  f.target.emit('keydown',{key:' ',code:'Space',target:close,preventDefault(){prevented=true;}});
  assert.equal(prevented,false);assert.equal(f.game.getState().status,'ready');
  close.emit('click',{detail:0});assert.equal(f.game.isOpen(),false);
 } finally {f.game.destroy();}
});

for(const [label,input,topic] of [
 ['low power',{version:2,power:.15,angle:.4,spin:.8},'더 길게'],
 ['excess power',{version:2,power:1,angle:.5,spin:1},'더 일찍'],
 ['low angle',{version:2,power:.76,angle:.05,spin:1},'높여'],
 ['high angle',{version:2,power:.76,angle:.95,spin:1},'낮춰'],
 ['spin with a greater score cost than angle',{version:2,power:.76,angle:.1,spin:.3},'회전 막대'],
 ['ideal current controls',{version:2,power:.76,angle:.5,spin:1},'기억'],
 ['legacy power',{version:1,power:.3},'더 길게'],
 ['ideal legacy power',{version:1,power:.76},'기억'],
] as const)test(`the result gives one actionable tip for ${label}`,async()=>{
 const saved={...result,...input};
 const f=viewFixture('practice',async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:{skipping,result:saved});
 try {
  await f.game.enter();assert.equal(f.mount.find('skipping-tip')?.hidden,true);
  f.game.beginHold();f.setTime(1100);await f.game.releaseHold();await f.game.tapSpin();
  assert.equal(f.mount.find('skipping-tip')?.hidden,true);
  f.finish();
  const tip=f.mount.find('skipping-tip')!;
  assert.equal(tip.hidden,false);assert.ok(tip.textContent.includes(topic),tip.textContent);
  assert.equal(tip.textContent.split(/[.!?]/).filter(Boolean).length,1);
  if(input.version===1)assert.doesNotMatch(tip.textContent,/각도|회전/);
  assert.equal(f.mount.find('skipping-distance')!.textContent,'42.6m');
  f.mount.find('skipping-again')!.emit('click');await flush();assert.equal(tip.hidden,true);
 } finally {f.game.destroy();}
});

test('a legacy challenge result places its power tip beside the saved comparison',async()=>{
 const token='0123456789abcdef0123456789abcdef';
 const original={version:1,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:0,power:.76,seed:42,distance:68.5,bounces:7,duration:4.8,quality:'perfect'};
 const response={...original,power:.3,distance:20,bounces:4,quality:'good'};
 const challenge={token,expiresAt:200000,original,response:null,isOwner:false,canAttempt:true};
 const f=viewFixture('challenge',async body=>body.action==='challenge-read'?{challenge}:body.action==='prepare'?{skipping,attempt:{...attempt,mode:'challenge',spot:original.spot}}:{skipping,result:{...result,...response,mode:'challenge'},challenge:{...challenge,response,canAttempt:false}});
 try {
  await f.game.enter({challengeToken:token});await f.game.prepare('challenge');
  f.game.beginHold();f.setTime(500);await f.game.releaseHold();f.finish();
  const card=f.mount.find('skipping-challenge-card')!,tip=f.mount.find('skipping-tip')!;
  assert.equal(card.hidden,false);assert.equal(tip.hidden,false);assert.equal(tip.parentNode,card);
  assert.match(tip.textContent,/더 길게/);assert.doesNotMatch(tip.textContent,/각도|회전/);
 } finally {f.game.destroy();}
});

for(const socketFirst of [true,false])test(`the own result signals once when visible with ${socketFirst?'socket':'HTTP'} confirmation first`,async()=>{
 const pending=deferred(),f=viewFixture('practice',async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:pending.promise);
 try {
  await f.game.enter();f.game.beginHold();f.setTime(1100);await f.game.releaseHold();const finishing=f.game.tapSpin();
  assert.equal(f.game.applyEvent({...result,type:'skipping-throw',playerId:'someone-else'}),false);
  const applyOwn=()=>f.game.applyEvent({...result,type:'skipping-throw',playerId:'actor'});
  if(socketFirst)applyOwn();
  pending.resolve({skipping,result:{...result,playerId:'actor'}});await finishing;
  if(!socketFirst)applyOwn();
  assert.deepEqual(f.shown,[]);
  f.finish();
  assert.deepEqual(f.shown,[{id:result.id,distance:'42.6m',visible:true}]);
  applyOwn();f.game.sync({...skipping,lastResult:result});
  assert.equal(f.shown.length,1);
 } finally { f.game.destroy(); }
});

for(const [recoveredAt,replayRemains] of [[2000,true],[9000,false]] as const)test(`a restored local throw ${replayRemains?'within':'outside'} the replay window stays silent`,async()=>{
 const pending=deferred(),f=viewFixture('practice',async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:pending.promise);
 try {
  await f.game.enter();f.game.beginHold();f.setTime(1100);await f.game.releaseHold();const finishing=f.game.tapSpin();
  f.game.setConnected(false);f.setTime(recoveredAt);f.game.setConnected(true);f.game.sync({...skipping,lastResult:result});
  pending.resolve({skipping,result});await finishing;f.finish();
  assert.equal(f.mount.find('skipping-distance')!.textContent,'42.6m');
  assert.deepEqual(f.replays,replayRemains?[{id:result.id,allowLaunch:false}]:[]);
  assert.deepEqual(f.shown,[]);
 } finally { f.game.destroy(); }
});

test('outside mouse click exits while inside inputs, pointer drags and touches keep the panel open',async()=>{
 const f=viewFixture();
 try {
  await f.game.enter();
  const aim=f.mount.find('skipping-aim')!;
  const click=(node=f.outside,extra={})=>{
   f.pointer('pointerdown',node,extra);f.pointer('pointerup',node,extra);return f.pointer('click',node,extra);
  };
  assert.deepEqual(click(aim),{prevented:false,stopped:false});
  f.pointer('pointerdown',aim);f.pointer('pointerup');f.pointer('click');
  f.pointer('pointerdown');f.pointer('pointermove',f.outside,{clientX:70});f.pointer('pointerup');
  assert.deepEqual(f.pointer('click'),{prevented:false,stopped:false});
  f.pointer('pointerdown');f.pointer('pointercancel');f.pointer('pointerup');f.pointer('click');
  assert.deepEqual(click(f.outside,{pointerType:'touch'}),{prevented:false,stopped:false});
  assert.equal(f.game.isOpen(),true);
  assert.deepEqual(click(),{prevented:true,stopped:true});
  assert.equal(f.game.isOpen(),false);await flush();
  assert.equal(f.calls.at(-1).action,'cancel');
 } finally { f.game.destroy(); }
});

test('outside mouse dismissal lets a pending commit settle without cancel, reopening or a result cue',async()=>{
 const pending=deferred(),f=viewFixture('coin',async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt:{...attempt,mode:'coin'}}:pending.promise);
 try {
  await f.game.enter({mode:'coin'});f.game.beginHold();f.setTime(1100);await f.game.releaseHold();const finishing=f.game.tapSpin();
  f.pointer('pointerdown');f.pointer('pointerup');f.pointer('click');
  assert.equal(f.game.isOpen(),false);
  pending.resolve({skipping:{...skipping,coins:1},result:{...result,mode:'coin'}});await finishing;await flush();
  assert.equal(f.game.getState().skipping.coins,1);
  assert.equal(f.calls.some(body=>body?.action==='cancel'),false);
  assert.deepEqual(f.shown,[]);
  assert.equal(f.mount.hidden,true);
 } finally { f.game.destroy(); }
});
test('the DOM watch phase leaves only a compact status until flight ends, then reveals distance and rankings',async()=>{
 const f=viewFixture();try{
  await f.game.enter();assert.equal(f.mount.find('skipping-modes')!.hidden,false);
  f.game.beginHold();f.setTime(1100);await f.game.releaseHold();await f.game.tapSpin();
  assert.equal(f.game.getState().status,'replaying');
  for(const name of ['skipping-stats','skipping-modes','skipping-aim','skipping-gauge','skipping-charge','skipping-result','skipping-rankings','skipping-note'])assert.equal(f.mount.find(name)!.hidden,true,name);
  assert.equal(f.mount.find('skipping-status')!.hidden,false);assert.equal(f.mount.find('skipping-close')!.hidden,false);
  f.finish();assert.equal(f.game.getState().status,'result');assert.equal(f.mount.find('skipping-result')!.hidden,false);assert.equal(f.mount.find('skipping-rankings')!.hidden,false);assert.equal(f.mount.find('skipping-distance')!.textContent,'42.6m');
 }finally{f.game.destroy();}
});
test('a reserved coin is described as prepared and never shows the empty-wallet mining prompt',async()=>{
 const f=viewFixture('coin');try{
  await f.game.enter({mode:'coin'});assert.equal(f.game.getState().skipping.coins,0);assert.equal(f.mount.find('skipping-mine')!.hidden,true);assert.ok(f.mount.find('skipping-wallet')!.textContent.includes('1개 준비 중'));assert.ok(f.mount.find('skipping-my-record')!.textContent.startsWith('내 최고 기록'));
 }finally{f.game.destroy();}
});

test('reconnecting removes only the temporary connection notice and keeps the ready throw usable',async()=>{
 const f=fixture();await f.c.enter();f.c.setConnected(false);
 assert.equal(f.c.getState().error,'해변과 다시 연결한 뒤 던져 주세요.');
 f.c.setConnected(true);assert.equal(f.c.getState().error,'');assert.equal(f.c.getState().status,'ready');
 assert.equal(f.c.beginHold(),true);f.c.cancelHold();f.c.destroy();
});

test('angle and spin timing are submitted once; retry keeps the same packet and exit cancels before tap',async()=>{
 let fail=true;const f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:body.action==='commit'&&fail?(fail=false,Promise.reject(Error('network'))):{skipping,result});
 await f.c.enter();assert.equal(f.c.setAngle(.2),true);f.c.beginHold();f.setTime(1100);await f.c.releaseHold();assert.equal(f.c.getState().status,'spin');assert.equal(f.calls.some(v=>v?.action==='commit'),false);
 f.setTime(1600);await f.c.tapSpin();assert.equal(f.c.getState().status,'error');await f.c.retry();const commits=f.calls.filter(v=>v?.action==='commit');assert.equal(commits.length,2);assert.deepEqual(commits[0],commits[1]);assert.equal(commits[0].angle,.2);assert.ok(commits[0].spin>=0&&commits[0].spin<=1);
 const g=fixture();await g.c.enter();g.c.beginHold();g.setTime(1100);await g.c.releaseHold();g.c.exit();assert.equal(await g.c.tapSpin(),false);await flush();assert.equal(g.calls.some(v=>v?.action==='commit'),false);assert.equal(g.calls.at(-1).action,'cancel');
});

test('the instructions describe power release followed by a separate spin tap',async()=>{
 const f=viewFixture();try{
  await f.game.enter();assert.ok(f.mount.find('skipping-steps')!.textContent.includes('1.'));assert.ok(f.mount.find('skipping-steps')!.textContent.includes('2.'));assert.ok(f.mount.find('skipping-steps')!.textContent.includes('3.'));
  f.game.beginHold();assert.ok(f.mount.find('skipping-charge')!.textContent.includes('회전'));f.setTime(1100);await f.game.releaseHold();assert.equal(f.game.getState().status,'spin');assert.ok(f.mount.find('skipping-hint')!.textContent.includes('던져'));
 }finally{f.game.destroy();}
});

test('charging and spin keep the active control visible while secondary content is hidden',async()=>{
 const f=viewFixture();try{
  await f.game.enter();f.game.beginHold();
  for(const name of ['skipping-stats','skipping-modes','skipping-description','skipping-steps','skipping-aim','skipping-angle','skipping-rankings','skipping-note'])assert.equal(f.mount.find(name)!.hidden,true,name);
  assert.equal(f.mount.find('skipping-charge')!.hidden,false);assert.equal(f.mount.find('skipping-gauge')!.hidden,false);
  f.setTime(1100);await f.game.releaseHold();assert.equal(f.mount.find('skipping-charge')!.hidden,true);assert.equal(f.mount.find('skipping-spin')!.hidden,false);assert.equal(f.mount.find('skipping-gauge')!.hidden,false);
 }finally{f.game.destroy();}
});
test('outdated controls error asks for a refresh without exposing server internals',async()=>{
 const f=fixture(async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:body.action==='commit'?Promise.reject(Object.assign(Error('internal'),{code:'skipping_controls_required'})):{skipping});
 await f.c.enter();f.c.beginHold();f.setTime(1100);await f.c.releaseHold();await f.c.tapSpin();assert.ok(f.c.getState().error.includes('새로고침'));assert.equal(f.c.getState().retryCommit,false);
});

test('a shared card loads without reserving a throw and the recipient explicitly starts a free challenge',async()=>{
 const token='0123456789abcdef0123456789abcdef';
 const original={version:2,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:0,power:.76,angle:.5,spin:1,seed:42,distance:68.5,bounces:7,duration:4.8,quality:'perfect'};
 const challenge={token,expiresAt:200000,original,response:null,isOwner:false,canAttempt:true};
 const reply={...attempt,mode:'challenge',spot:original.spot};
 const f=fixture(async body=>!body?{skipping}:body.action==='challenge-read'?{challenge}:body.action==='prepare'?{skipping,attempt:reply}:{skipping,result:{...result,...original,mode:'challenge'},challenge:{...challenge,response:original,canAttempt:false}});
 assert.equal(await f.c.enter({challengeToken:token}),true);
 assert.equal(f.c.getState().status,'challenge');
 assert.equal(f.c.getState().challenge.original.bounces,7);
 assert.equal(f.calls.some(body=>body?.action==='prepare'),false);
 assert.equal(await f.c.prepare('challenge'),true);
 assert.equal(f.calls.find(body=>body?.action==='prepare').challengeToken,token);
 assert.equal(await f.c.prepare('coin'),false,'an active challenge cannot change mode');
 f.c.beginHold();f.setTime(1100);await f.c.releaseHold();await f.c.tapSpin();f.finish();
 assert.equal(f.c.getState().challenge.response.bounces,7);
 assert.equal(f.c.getState().status,'result');
 assert.equal(await f.c.prepare('challenge'),false,'the same friend can only submit once');
});

test('the confirmed result can create an opaque share link and copy it without another throw',async()=>{
 const token='0123456789abcdef0123456789abcdef';
 const original={version:2,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:0,power:.76,angle:.5,spin:1,seed:42,distance:68.5,bounces:7,duration:4.8,quality:'perfect'};
 const challenge={token,expiresAt:200000,original,response:null,isOwner:true,canAttempt:false};
 const url='https://osey.app/sea?room=public-room&skip='+token,clipboard:string[]=[];
 const f=viewFixture('practice',async body=>!body?{skipping}:body.action==='prepare'?{skipping,attempt}:body.action==='challenge-create'?{challenge}:{skipping,result},()=>url);
 Object.assign(f.target,{navigator:{clipboard:{writeText:async(text:string)=>clipboard.push(text)}}});
 try{
  const create=f.mount.find('skipping-challenge-create')!;
  await f.game.enter();assert.equal(create.hidden,true);
  f.game.beginHold();f.setTime(1100);await f.game.releaseHold();await f.game.tapSpin();f.finish();
  assert.equal(create.hidden,false);
  create.emit('click');await flush();
  assert.deepEqual(f.calls.at(-1),{action:'challenge-create',attemptId:attempt.id});
  assert.equal(f.mount.find('skipping-share-link')!.value,url);
  f.mount.find('skipping-share-copy')!.emit('click');await flush();
  assert.deepEqual(clipboard,[url]);
  assert.equal(f.calls.filter(body=>body?.action==='commit').length,1);
 }finally{f.game.destroy();}
});

test('a card replays the stored trajectory locally without an attempt, world effect or result cue',async()=>{
 const token='0123456789abcdef0123456789abcdef';
 const original={version:2,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:0,power:.76,angle:.5,spin:1,seed:42,distance:68.5,bounces:7,duration:4.8,quality:'perfect'};
 const challenge={token,expiresAt:200000,original,response:null,isOwner:false,canAttempt:true};
 const f=viewFixture('practice',async()=>({challenge}));
 const dots:number[][]=[],frames=new Map<number,(time:number)=>void>();let frameId=0;
 const noop=()=>{};
 Object.assign(f.target,{
  requestAnimationFrame:(fn:(time:number)=>void)=>{frames.set(++frameId,fn);return frameId;},
  cancelAnimationFrame:(id:number)=>frames.delete(id),
 });
 const canvas=f.mount.find('skipping-challenge-replay')!;
 Object.assign(canvas,{getContext:()=>({
  scale:noop,clearRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,ellipse:noop,fill:noop,
  arc:(x:number,y:number)=>dots.push([x,y]),
 })});
 function frame(time:number) {const callback=frames.get(frameId)!;frames.delete(frameId);callback(time);}
 try{
  await f.game.enter({challengeToken:token});assert.equal(canvas.hidden,true);
  f.mount.find('skipping-challenge-preview-button')!.emit('click');
  assert.equal(canvas.hidden,false);frame(0);frame(1000);frame(2200);
  assert.equal(dots.length,2);
  assert.ok(dots[0][0]<dots[1][0]);
  assert.equal(f.calls.length,1);assert.deepEqual(f.replays,[]);assert.deepEqual(f.shown,[]);
  f.game.exit();assert.equal(frames.size,0);
 }finally{f.game.destroy();}
});

test('a challenge retries a lost preparation response with the same reservation request',async()=>{
 const token='0123456789abcdef0123456789abcdef';
 const original={version:2,spot:{id:'skip-0',x:12,z:2.4,rotation:Math.PI},aim:0,power:.76,angle:.5,spin:1,seed:42,distance:68.5,bounces:7,duration:4.8,quality:'perfect'};
 const challenge={token,expiresAt:200000,original,response:null,isOwner:false,canAttempt:true};
 let first=true;
 const f=fixture(async body=>{
  if(body.action==='challenge-read')return {challenge};
  if(body.action==='prepare'&&first){first=false;throw Error('network timeout');}
  return {skipping,attempt:{...attempt,mode:'challenge',spot:original.spot}};
 });
 await f.c.enter({challengeToken:token});
 assert.equal(await f.c.prepare('challenge'),false);
 assert.equal(await f.c.retry(),true);
 const prepares=f.calls.filter(body=>body?.action==='prepare');
 assert.equal(prepares.length,2);
 assert.deepEqual(prepares[0],prepares[1]);
});
