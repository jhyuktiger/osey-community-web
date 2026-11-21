import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync}from'node:fs';
import {createContext,runInContext}from'node:vm';
import {createSledInboxController} from '../public/sea/sled-inbox.js';
const source=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
function functionSource(name:string){const match=new RegExp('(?:async )?function '+name+'\\(').exec(source);assert.ok(match,`app function ${name} must exist`);const rest=source.slice(match.index),next=/\n(?:async )?function /.exec(rest.slice(1));return next?rest.slice(0,next.index+1):rest;}
function deferred(){let resolve!:(value:any)=>void;const promise=new Promise<any>(yes=>resolve=yes);return{promise,resolve};}
function fixture(){const response=deferred(),trips:any[]=[],notices:string[]=[],calls:any[]=[];let active=true,clears=0;const ctx=createContext({ready:true,connected:true,destroyed:false,panel:'sled-inbox',snapshotEpoch:4,socketEpoch:4,document:{hidden:false},Date,photoOpen:()=>false,exitOpen:()=>false,sledLocked:()=>false,skippingOpen:()=>false,panelScope:{capture:()=>()=>active},sledInbox:{counter:(id:string,version:number)=>{calls.push([id,version]);return response.promise;}},clearSledChallengeUrl:()=>clears++,closePanel:()=>{ctx.panel=null;},go:(...args:any[])=>trips.push(args),tell:(text:string)=>notices.push(text),showInlineError:(text:string)=>notices.push(text)});runInContext(functionSource('counterSledResult'),ctx);return{ctx,response,trips,notices,calls,clearCount:()=>clears,close:()=>{active=false;ctx.panel=null;}};}
const challenge=()=>({token:'a'.repeat(32),expiresAt:Date.now()+100000});
test('a current result starts one authoritative counter-challenge with no extra confirmation sheet',async()=>{const f=fixture(),work=f.ctx.counterSledResult('b'.repeat(32),1);assert.deepEqual(f.calls,[['b'.repeat(32),1]]);f.response.resolve(challenge());await work;assert.deepEqual(structuredClone(f.trips),[['sled',{sledChallengeToken:'a'.repeat(32)}]]);assert.equal(f.clearCount(),1);});
for(const state of['closed','background','disconnected','new-snapshot','destroyed','no-result'])test(`counter preparation cannot auto-travel after ${state}`,async()=>{const f=fixture(),work=f.ctx.counterSledResult('b'.repeat(32),1);if(state==='closed')f.close();if(state==='background')f.ctx.document.hidden=true;if(state==='disconnected')f.ctx.connected=false;if(state==='new-snapshot')f.ctx.socketEpoch=5;if(state==='destroyed')f.ctx.destroyed=true;f.response.resolve(state==='no-result'?null:challenge());await work;assert.deepEqual(f.trips,[]);assert.equal(f.clearCount(),0);});
test('a disconnected or unaccepted scene keeps the inbox open and does not mint a counter',async()=>{for(const flag of['connection','snapshot']){const f=fixture();if(flag==='connection')f.ctx.connected=false;else f.ctx.snapshotEpoch=-1;await f.ctx.counterSledResult('b'.repeat(32),1);assert.deepEqual(f.calls,[]);assert.equal(f.ctx.panel,'sled-inbox');assert.equal(f.notices.length,1);}});

test('the menu exposes unread results while retaining mining status and clears only the unread badge',()=>{const nodes:any={badge:{hidden:true,textContent:''},menu:{setAttribute:(key:string,value:string)=>{nodes.menu[key]=value;}}};let unreadCount=2;const ctx=createContext({root:{dataset:{miningGlow:'true'},querySelectorAll:()=>[]},sledInbox:{getState:()=>({inbox:{unreadCount}})},$:(selector:string)=>selector==='#sea-sled-inbox-badge'?nodes.badge:nodes.menu,sledInboxLabel:()=> '도전 결과함'});runInContext(functionSource('refreshSledInboxBadge'),ctx);ctx.refreshSledInboxBadge();assert.equal(nodes.badge.hidden,false);assert.equal(nodes.badge.textContent,'2');assert.match(nodes.menu['aria-label'],/채굴의 빛/);assert.match(nodes.menu['aria-label'],/새 도전 결과 2개/);unreadCount=0;ctx.refreshSledInboxBadge();assert.equal(nodes.badge.hidden,true);assert.match(nodes.menu['aria-label'],/채굴의 빛/);assert.doesNotMatch(nodes.menu['aria-label'],/새 도전/);});

test('a self ghost race never claims that the result was delivered to another guest',()=>{
 class Node{textContent:string;children:Node[]=[];dataset:any={};hidden=false;constructor(text=''){this.textContent=text;}append(...nodes:Node[]){this.children.push(...nodes);}get text():string{return this.textContent+' '+this.children.map(n=>n.text).join(' ');}}
 const body=new Node(),footer=new Node(),me={id:'self'};
 const ctx=createContext({sledResult:{results:[{playerId:me.id,player:me,timeMs:6579,isPersonalBest:true}],ghost:{timeMs:6579,deltaMs:0}},me,sledChallenge:{isOwner:true},sheetBody:body,sheetFooter:footer,el:(_tag:string,_style:string,text:string)=>new Node(text),paragraph:(text:string)=>new Node(text),button:(_action:string,text:string)=>new Node(text),formatSledTime:()=> '6.579초',formatSledRecordTime:()=> '6.579초',sledInboxLabel:()=> '도전 결과함'});
 runInContext(functionSource('renderSledResult'),ctx);ctx.renderSledResult();
 assert.match(body.text,/도전 결과함/);assert.doesNotMatch(body.text,/이 도전 결과는.*친구의 결과함에 저장/);
});


test('an unrelated public sled finish never reloads or disables the private result inbox',()=>{
 const socket=new EventTarget();let requests=0,finishes=0;const inbox=createSledInboxController({request:async()=>{requests++;return{inbox:{revision:0,unreadCount:0,entries:[]}};}});
 const entry={id:'a'.repeat(32),version:1,challengerNickname:'친구',targetTimeMs:6800,timeMs:6700,deltaMs:-100,completedAt:100000,expiresAt:2000000000000,unread:true};inbox.sync({revision:1,unreadCount:1,entries:[entry]});
 const ctx=createContext({socket,epoch:1,socketEpoch:1,connectionWatchdog:{heard(){}},sledInbox:inbox,finishSledRace:()=>finishes++});
 const start=source.indexOf("  socket.addEventListener('message',"),end=source.indexOf("  socket.addEventListener('close',",start);assert.ok(start>=0&&end>start);runInContext(source.slice(start,end),ctx);
 socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'sled-result',mode:'solo',startedAt:200,results:[{playerId:'someone-else',timeMs:6579}]})}));
 assert.equal(finishes,1);assert.equal(requests,0,'only owner-private updates or explicit lifecycle refreshes may reload this inbox');assert.equal(inbox.getState().loading,false);assert.equal(inbox.getState().busy,false);assert.equal(inbox.getState().inbox.entries[0].version,1);
 socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({type:'sled-inbox',inbox:{revision:2,unreadCount:1,entries:[{...entry,version:2}]}})}));assert.equal(inbox.getState().inbox.entries[0].version,2,'the actual private notification still updates the open inbox without a GET');
});
