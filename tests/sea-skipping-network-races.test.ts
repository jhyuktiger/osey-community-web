import test from 'node:test';
import assert from 'node:assert/strict';
import {createSkippingController} from '../public/sea/skipping-ui.js';

const base={coins:2,dailyRemaining:3,bestDistance:0,leaders:[],myRank:null,title:null,weekKey:'2026-11-09'};
const first={id:'11111111-1111-4111-8111-111111111111',mode:'coin',createdAt:1000000,expiresAt:1030000,seed:1,spot:{id:'east-1',x:12,z:2.4,rotation:Math.PI}};
const result={...first,playerId:'guest',at:1000,aim:0,power:.76,distance:42.6,bounces:5,duration:5,ranked:true};
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(yes=>{resolve=yes;});return{promise,resolve};}
function fixture(request:(body?:any)=>Promise<any>){
 let time=1000,next=0;const timers=new Map<number,()=>void>();
 const controller=createSkippingController({request,getSelfId:()=> 'guest',now:()=>time,wallNow:()=>1000000,newId:()=>crypto.randomUUID(),schedule:(callback:()=>void)=>{timers.set(++next,callback);return next;},cancel:(id:number)=>timers.delete(id)});
 return{controller,setTime:(value:number)=>{time=value;}};
}

test('an old commit HTTP wallet cannot overwrite a newer private balance update after its result push',async()=>{
 const response=deferred<any>();
 const f=fixture(async body=>!body?{skipping:base}:body.action==='prepare'?{attempt:first,skipping:{...base,coins:1,active:first}}:body.action==='commit'?response.promise:{skipping:base});
 const c=f.controller;
 try {
  await c.enter({mode:'coin'});c.beginHold();f.setTime(2100);await c.releaseHold();const finishing=c.tapSpin();
  c.sync({...base,coins:1,lastResult:result});
  c.sync({...base,coins:2,lastResult:result});
  assert.equal(c.getState().skipping.coins,2,'a later private update may include a newly mined coin');
  response.resolve({skipping:{...base,coins:1,lastResult:result},result});await finishing;
  assert.equal(c.getState().skipping.coins,2,'the older HTTP snapshot must not hide that coin');
  assert.equal(c.getState().result.id,result.id,'the confirmed result still settles normally');
 }finally{c.destroy();}
});

test('an external inventory GET captured before a private push is ignored by the revision guard',()=>{
 const f=fixture(async()=>({skipping:base})),c=f.controller;
 try {
  assert.equal(typeof c.getRevision,'function');
  c.sync(base);const revision=c.getRevision();
  c.sync({...base,coins:1,dailyRemaining:2});
  c.sync({...base,coins:2,dailyRemaining:3},revision);
  assert.equal(c.getState().skipping.coins,1);
  assert.equal(c.getState().skipping.dailyRemaining,2);
  c.sync({...base,coins:3},c.getRevision());assert.equal(c.getState().skipping.coins,3,'an uncontested GET remains authoritative');
 }finally{c.destroy();}
});

test('a mode change whose cancellation was not delivered retains the known reservation for an idempotent retry',async()=>{
 const second={...first,id:'22222222-2222-4222-8222-222222222222',mode:'practice'};
 let serverActive:any=null,cancels=0;const calls:string[]=[];
 const f=fixture(async body=>{
  calls.push(body?.action||'GET');
  if(!body)return{skipping:{...base,coins:1}};
  if(body.action==='cancel'){
   if(body.attemptId===second.id){serverActive=null;return{skipping:{...base,coins:1,active:null}};}
   cancels++;assert.equal(body.attemptId,first.id);
   if(cancels===1)throw Error('request was never delivered');
   serverActive=null;return{skipping:{...base,coins:1,active:null}};
  }
  if(body.action==='prepare'){
   if(serverActive)throw Error('skipping_busy');
   serverActive=body.mode==='coin'?first:second;
   return{attempt:serverActive,skipping:{...base,coins:serverActive.mode==='coin'?0:1,active:serverActive}};
  }
  throw Error('unexpected request');
 });
 const c=f.controller;
 try {
  await c.enter({mode:'coin'});assert.equal(c.getState().status,'ready');
  assert.equal(await c.setMode('practice'),false);assert.equal(c.getState().status,'error');
  assert.equal(await c.retry(),true,'retry cancels the known reservation instead of waiting for its thirty-second expiry');
  assert.equal(cancels,2);assert.deepEqual(calls.slice(0,5),['GET','prepare','cancel','cancel','prepare']);
  assert.equal(c.getState().mode,'practice');assert.equal(c.getState().status,'ready');assert.equal(c.getState().skipping.coins,1);
 }finally{c.destroy();}
});
