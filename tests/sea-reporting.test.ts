import test from 'node:test';import assert from 'node:assert/strict';
let createGuestReporter:any;try{// @ts-expect-error Browser module direct test.
 ({createGuestReporter}=await import('../public/sea/reporting.js'));}catch{}
const target='b'.repeat(64),id='77777777-7777-4777-8777-777777777777';
test('failed reports retry the exact frozen public payload and complete only after matching durable receipt',async()=>{
 assert.equal(typeof createGuestReporter,'function');const sent:any[]=[];let fail=true;const r=createGuestReporter({makeId:()=>id,request:async(body:any)=>{sent.push(body);if(fail)throw Error('temporary');return{reportId:id,status:'received'};}});r.begin(target);assert.equal(r.setReason('blocking'),true);assert.equal(await r.submit(),false);assert.equal(r.getState().status,'error');assert.equal(r.setReason('spam'),false);fail=false;assert.equal(await r.submit(),true);assert.deepEqual(sent,[{reportId:id,targetId:target,reason:'blocking'},{reportId:id,targetId:target,reason:'blocking'}]);assert.equal(await r.submit(),false);assert.equal(sent.length,2);
});
test('double presses and disposal cannot produce duplicate sends or stale success',async()=>{
 assert.equal(typeof createGuestReporter,'function');let release:any;let count=0;const r=createGuestReporter({makeId:()=>id,request:()=>{count++;return new Promise(resolve=>release=resolve);}});r.begin(target);r.setReason('other');const pending=r.submit();assert.equal(await r.submit(),false);assert.equal(r.begin('c'.repeat(64)),false);r.dispose();release({reportId:id,status:'received'});assert.equal(await pending,false);assert.equal(count,1);assert.equal(r.getState().status,'idle');
});
test('only valid target IDs and reason primitives are accepted and mismatched server receipts never claim success',async()=>{
 assert.equal(typeof createGuestReporter,'function');const r=createGuestReporter({makeId:()=>id,request:async()=>({reportId:'different',status:'received'})});assert.equal(r.begin('bad'),false);assert.equal(r.begin(target),true);assert.equal(r.setReason(['spam']),false);r.setReason('other');assert.equal(await r.submit(),false);assert.equal(r.getState().status,'error');
});

test('a report requires an explicit reason choice before any request is sent',async()=>{
 let calls=0;const r=createGuestReporter({makeId:()=>id,request:async()=>{calls++;return{reportId:id,status:'received'};}});r.begin(target);assert.equal(r.getState().reason,null);assert.equal(await r.submit(),false);assert.equal(calls,0);r.setReason('other');assert.equal(await r.submit(),true);assert.equal(calls,1);
});
