import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Standalone browser module.
import { createAdminClient, createLatestRequest, AdminError, isActiveExpiry, mergeReportUpdate } from '../public/sea/admin-client.js';
// @ts-expect-error Standalone browser module.
import { createDemoAdminClient } from '../public/sea/admin-demo.js';

test('admin requests stay same origin, bypass cache, encode paging and preserve mutation identity on retry', async () => {
  const received: {url:string, init:RequestInit}[]=[];
  let attempts=0;
  const client=createAdminClient(async (url:string, init:RequestInit)=>{
    received.push({url,init});
    if(init.method==='POST' && attempts++===0) throw Error('network');
    return new Response(JSON.stringify({reports:[],nextCursor:null,action:{result:'ok'}}),{status:200});
  });
  await client.reports({status:'pending',cursor:'cursor+/='});
  assert.equal(received[0].url,'/api/sea/admin/reports?status=pending&cursor=cursor%2B%2F%3D');
  assert.equal(received[0].init.credentials,'same-origin');
  assert.equal(received[0].init.cache,'no-store');
  const body={actionId:'00000000-0000-4000-8000-000000000001',roomId:'00000000-0000-4000-8000-000000000002',kind:'lock',durationMinutes:15,reason:'safety'};
  await assert.rejects(client.action(body),AdminError);
  await client.action(body);
  assert.equal(received[1].init.body,received[2].init.body);
  assert.equal(JSON.parse(String(received[2].init.body)).actionId,body.actionId);
});

test('backend errors never expose raw body and distinguish auth, forbidden and retryable failures',async()=>{
  for(const [status,code] of [[401,'admin_auth_required'],[403,'admin_forbidden'],[503,'admin_not_configured'],[503,'temporarily_unavailable']] as const){
    const client=createAdminClient(async()=>new Response(JSON.stringify({error:code,private:'do not display this'}),{status}));
    await assert.rejects(client.session(),(error:Error & {code?:string})=>error instanceof AdminError && error.code===code && !error.message.includes('do not display'));
  }
  const client=createAdminClient(async()=>new Response('<script>private detail</script>',{status:500}));
  await assert.rejects(client.overview(),(error:Error)=>!error.message.includes('private detail'));
});

test('a late previous room response cannot replace the selected room even if transport ignores abort',async()=>{
  const latest=createLatestRequest();const shown:string[]=[];let resolveOld:(value:string)=>void=()=>{};
  const old=latest.run(()=>new Promise<string>(resolve=>{resolveOld=resolve;}),(value:string)=>shown.push(value));
  await latest.run(async()=> 'new room',(value:string)=>shown.push(value));
  resolveOld('old room');await old;assert.deepEqual(shown,['new room']);
});

test('preview restrictions expire and release without changing report status or making network requests',async()=>{
  let now=Date.parse('2026-01-01T00:00:00Z');const client=createDemoAdminClient({now:()=>now});
  const {reports}=await client.reports({status:'pending'});const report=reports[0];
  const body={actionId:'00000000-0000-4000-8000-000000000001',roomId:report.roomId,targetId:report.targetId,kind:'restrict',durationMinutes:15,reason:'spam',reportId:report.id};
  await client.action(body);await client.action(body);
  let room=await client.room(report.roomId);assert.equal(room.restrictions.length,1);
  assert.equal((await client.reports({status:'pending'})).reports[0].status,'pending');
  assert.equal((await client.audit()).entries.length,1,'idempotent retries add no duplicate audit');
  await client.action({...body,actionId:'00000000-0000-4000-8000-000000000002',kind:'release'});
  assert.equal((await client.room(report.roomId)).restrictions.length,0);
  await client.action({...body,actionId:'00000000-0000-4000-8000-000000000003'});
  now+=16*60_000;assert.equal((await client.room(report.roomId)).restrictions.length,0);
  const clean=createDemoAdminClient({now:()=>now});assert.equal((await clean.audit()).entries.length,0,'preview state is memory only');
});

test('preview report decisions are explicit and terminal decisions cannot reopen',async()=>{
  const client=createDemoAdminClient();const {reports}=await client.reports({status:'pending'});const report=reports[0];
  await client.updateReport(report.id,{actionId:crypto.randomUUID(),status:'reviewing'});
  assert.equal((await client.reports({status:'reviewing'})).reports.some((r:{id:string})=>r.id===report.id),true);
  await client.updateReport(report.id,{actionId:crypto.randomUUID(),status:'resolved'});
  await assert.rejects(client.updateReport(report.id,{actionId:crypto.randomUUID(),status:'reviewing'}));
});

test('active room locks and restrictions recognize epoch milliseconds and ISO values',()=>{
  const now=Date.parse('2026-01-01T00:00:00Z');
  assert.equal(isActiveExpiry(1767226500000,now),true);
  assert.equal(isActiveExpiry('2026-01-01T00:15:00Z',now),true);
  assert.equal(isActiveExpiry(1767225600000,now),false);
  assert.equal(isActiveExpiry(null,now),false);
  assert.equal(isActiveExpiry('invalid',now),false);
});

test('a narrow report update keeps the selected target and room visible after the status changes',()=>{
  const original={id:'00000000-0000-4000-8000-000000000201',roomId:'00000000-0000-4000-8000-000000000101',targetId:'a'.repeat(64),targetNickname:'여행자 A',reason:'spam',status:'pending',createdAt:100,updatedAt:100};
  const updated=mergeReportUpdate(original,{reportId:original.id,status:'reviewing',updatedAt:200});
  assert.equal(updated.targetNickname,'여행자 A');assert.equal(updated.roomId,'00000000-0000-4000-8000-000000000101');
  assert.equal(updated.status,'reviewing');assert.equal(updated.updatedAt,200);assert.equal(updated.createdAt,100);
  assert.equal(original.status,'pending','the selected snapshot is not mutated');
});
