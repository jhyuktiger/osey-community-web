import assert from 'node:assert/strict';
import test from 'node:test';
import {SLED_COURSE} from '../public/sea/sled-course.js';
import {SLED_RACE,sampleSledRace} from '../public/sea/sled-race.js';
let inbox:any;try{inbox=await import('../public/sea/sled-inbox.js');}catch{}
const receipt=(version=1)=>({id:'a'.repeat(32),version,challengerNickname:'모래친구',targetTimeMs:6800,timeMs:6700,deltaMs:-100,completedAt:100000,expiresAt:100000+30*86400000,unread:true});
const state=(revision=1,entries=[receipt()])=>({revision,unreadCount:entries.filter(e=>e.unread).length,entries});
function challenge(){const race={startedAt:0,courseRevision:2 as const,mode:'solo' as const,riders:[{playerId:'sled-record-0',slot:0 as const,from:{...SLED_COURSE.approach,rotation:0},inputs:[]}]};return{token:'b'.repeat(32),expiresAt:2000000000000,record:{courseRevision:2,recordedAt:100000,timeMs:Math.round(sampleSledRace(race,SLED_RACE.maxMs)[0].finishMs!-SLED_RACE.goMs),riderSlot:0,race},isOwner:false};}
function deferred(){let resolve!:(v:any)=>void,reject!:(e:any)=>void;const promise=new Promise<any>((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};}

test('inbox parsing validates bounded private result summaries and exact comparisons',()=>{
 assert.ok(inbox,'the inbox module must exist');const raw=state();assert.deepEqual(inbox.readSledInbox(raw),raw);
 for(const value of[null,{},state(-1),{...raw,unreadCount:0},state(1,[receipt(),receipt()]),state(1,Array.from({length:33},(_,i)=>({...receipt(),id:i.toString(16).padStart(32,'0')}))),state(1,[{...receipt(),deltaMs:1}]),state(1,[{...receipt(),timeMs:Infinity}]),state(1,[{...receipt(),version:0}]),state(1,[{...receipt(),id:[receipt().id]} as any]),state(1,[{...receipt(),challengerNickname:' '.repeat(2)}]),state(1,[{...receipt(),completedAt:9e20}])])assert.equal(inbox.readSledInbox(value),null);
 raw.entries[0].timeMs=1;assert.equal(inbox.readSledInbox(state()).entries[0].timeMs,6700);
});

test('loading and rendering never acknowledge results without an explicit action',async()=>{
 assert.ok(inbox);const calls:any[]=[];const c=inbox.createSledInboxController({request:async(body:any)=>{calls.push(body);return{inbox:state()};}});await c.load();assert.deepEqual(calls,[undefined]);assert.equal(c.getState().inbox.unreadCount,1);const snapshot=c.getState();snapshot.inbox.entries[0].unread=false;assert.equal(c.getState().inbox.unreadCount,1,'public snapshots cannot mutate controller state');
});

test('late HTTP and acknowledgements cannot replace newer private live result versions',async()=>{
 assert.ok(inbox);const load=deferred(),ack=deferred(),calls:any[]=[];const c=inbox.createSledInboxController({request:(body:any)=>{calls.push(body);return body?ack.promise:load.promise;}});const loading=c.load();c.sync(state(2,[receipt(2)]));load.resolve({inbox:state()});await loading;assert.equal(c.getState().inbox.entries[0].version,2);
 const acknowledging=c.acknowledge();assert.deepEqual(calls[1],{action:'ack-results',receipts:[{id:receipt().id,version:2}]});c.sync(state(4,[receipt(3)]));ack.resolve({inbox:state(3,[{...receipt(2),unread:false}])});await acknowledging;assert.equal(c.getState().inbox.unreadCount,1);assert.equal(c.getState().inbox.entries[0].version,3);assert.equal(c.getState().busy,false);
});

test('live notices are once per new unread version and snapshots cannot resurrect confirmed read state',()=>{
 assert.ok(inbox);const notices:any[]=[];const c=inbox.createSledInboxController({request:async()=>({}),onNotice:(value:any)=>notices.push(value)});c.sync(state(),{announce:true});c.sync(state(),{announce:true});assert.equal(notices.length,1);c.sync(state(2,[{...receipt(),unread:false}]));c.sync(state(),{announce:true});assert.equal(c.getState().inbox.unreadCount,0);c.sync(state(3,[receipt(2)]),{announce:true});assert.equal(notices.length,2);
});

test('counter-challenges require current owned receipt versions, validate replays, and serialize mutations',async()=>{
 assert.ok(inbox);const pending=deferred(),calls:any[]=[];const c=inbox.createSledInboxController({request:(body:any)=>{calls.push(body);return pending.promise;}});c.sync(state());assert.equal(await c.counter(receipt().id,2),null);assert.equal(calls.length,0);const work=c.counter(receipt().id,1);assert.deepEqual(calls[0],{action:'counter-challenge',receiptId:receipt().id,version:1});assert.equal(c.getState().pendingId,receipt().id);assert.equal(await c.counter(receipt().id,1),null);assert.equal(await c.acknowledge(),false);pending.resolve({challenge:challenge(),inbox:state()});assert.deepEqual(await work,challenge());assert.equal(c.getState().busy,false);
});

test('a newer result arriving during counter preparation prevents travel with an obsolete result',async()=>{
 assert.ok(inbox);const pending=deferred();const c=inbox.createSledInboxController({request:()=>pending.promise});c.sync(state());const work=c.counter(receipt().id,1);c.sync(state(2,[receipt(2)]));pending.resolve({challenge:challenge(),inbox:state()});assert.equal(await work,null);assert.match(c.getState().error,/새 기록|최신 결과/);
});

test('recoverable API failures retain results and hide technical payloads; destroy prevents late updates',async()=>{
 assert.ok(inbox);const c=inbox.createSledInboxController({request:async()=>{throw Error('internal credential secret');}});c.sync(state());await c.load();assert.equal(c.getState().inbox.entries.length,1);assert.ok(c.getState().error);assert.ok(!c.getState().error.includes('secret'));
 const pending=deferred(),updates:any[]=[];const gone=inbox.createSledInboxController({request:()=>pending.promise,onChange:(s:any)=>updates.push(s)});const work=gone.load();gone.destroy();const count=updates.length;pending.resolve({inbox:state()});await work;assert.equal(updates.length,count);
});

class Element{
 tagName:string;children:Element[]=[];textContent='';className='';hidden=false;disabled=false;type='';id='';dataset:Record<string,string>={};attributes:Record<string,string>={};listeners:Record<string,()=>void>={};ownerDocument:any;
 constructor(tag='div',doc?:any){this.tagName=tag.toUpperCase();this.ownerDocument=doc??{createElement:(name:string)=>new Element(name,this.ownerDocument)};}
 append(...nodes:Element[]){this.children.push(...nodes);}setAttribute(k:string,v:string){this.attributes[k]=v;}addEventListener(k:string,v:()=>void){this.listeners[k]=v;}click(){if(!this.disabled)this.listeners.click?.();}get text():string{return this.textContent+' '+this.children.map(c=>c.text).join(' ');}all():Element[]{return[this,...this.children.flatMap(c=>c.all())];}
}
test('inbox cards show original comparison, accessible unread state and explicit confirmation with safe text',()=>{
 assert.ok(inbox);const body=new Element(),counter:any[]=[],seen:any[]=[];inbox.renderSledInbox({body,state:{inbox:state(),status:'ready',loading:false,busy:false,pendingId:null,error:''},canStart:true,onCounter:(...a:any[])=>counter.push(a),onAcknowledge:()=>seen.push(true)});assert.match(body.text,/모래친구/);assert.match(body.text,/6\.800초/);assert.match(body.text,/6\.700초/);assert.match(body.text,/0\.100초/);assert.match(body.text,/새 결과/);const actions=body.all().filter(n=>n.tagName==='BUTTON');const race=actions.find(n=>n.dataset.inboxAction==='counter')!;assert.ok(race);race.click();assert.deepEqual(counter,[[receipt().id,1]]);actions.find(n=>n.dataset.inboxAction==='ack')!.click();assert.equal(seen.length,1);
 const bad=new Element();inbox.renderSledInbox({body:bad,state:{inbox:state(1,[{...receipt(),challengerNickname:'<img src=x>'}]),status:'ready',loading:false,busy:false,pendingId:null,error:''},canStart:false});assert.ok(bad.text.includes('<img src=x>'));assert.equal(bad.all().filter(n=>n.tagName==='IMG').length,0);assert.ok(bad.all().filter(n=>n.dataset.inboxAction==='counter').every(n=>n.disabled));
});

test('return news distinguishes unknown, confirmed empty and failed inboxes without inferring from revision zero',async()=>{
 const c=inbox.createSledInboxController({request:async()=>({inbox:state(0,[])})});
 assert.equal(c.getState().status,'pending');assert.equal(c.sync({revision:0}),false);assert.equal(c.getState().status,'pending');
 await c.load();assert.equal(c.getState().status,'ready');assert.equal(c.getState().inbox.unreadCount,0);
 const failed=inbox.createSledInboxController({request:async()=>{throw Error('offline');}});await failed.load();assert.equal(failed.getState().status,'unavailable');
 failed.sync(state());assert.equal(failed.getState().status,'ready');await failed.load();assert.equal(failed.getState().status,'ready');assert.equal(failed.getState().inbox.unreadCount,1);
 const slow=deferred(),live=inbox.createSledInboxController({request:()=>slow.promise});const work=live.load();live.sync(state());slow.reject(Error('late offline'));await work;assert.equal(live.getState().status,'ready');
});
