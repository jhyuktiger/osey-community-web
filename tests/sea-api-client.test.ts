import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Standalone browser module has no build step.
import { createSeaApi } from '../public/sea/api-client.js';

const DISCONNECTED='연결이 끊겼어요. 입력한 내용은 그대로 두었으니 다시 시도해주세요.';
const errorFactory=(code:string|undefined,status:number)=>Object.assign(new Error('safe HTTP error'),{code,status});

test('the request deadline still aborts a body stalled after successful response headers',async()=>{
  let signal:AbortSignal|undefined;
  const api=createSeaApi({timeoutMs:15,createApiError:errorFactory,fetcher:async(_path:string,init:RequestInit)=>{
    signal=init.signal as AbortSignal;
    return {ok:true,status:200,json:()=>new Promise((_resolve,reject)=>{
      signal!.addEventListener('abort',()=>reject(new DOMException('private aborted body','AbortError')),{once:true});
    })};
  }});
  let watchdog:ReturnType<typeof setTimeout>|undefined;
  try {
    await assert.rejects(Promise.race([api('/api/sea/rooms/example/reports'),new Promise((_resolve,reject)=>{watchdog=setTimeout(()=>reject(new Error('body deadline was cleared early')),100);})]),(error:Error)=>error.message===DISCONNECTED);
    assert.equal(signal?.aborted,true);
  } finally { clearTimeout(watchdog); }
});

test('late JSON parse failures are sanitized inside the awaited request boundary',async()=>{
  const api=createSeaApi({createApiError:errorFactory,fetcher:async()=>({ok:true,status:200,async json(){await Promise.resolve();throw Error('<html>private response and recovery secret</html>');}})});
  await assert.rejects(api('/api/sea/session'),(error:Error)=>error.message===DISCONNECTED);
});

test('204 responses finish without attempting a JSON body and cancel their deadline',async()=>{
  let parsed=false,signal:AbortSignal|undefined;
  const api=createSeaApi({timeoutMs:5,createApiError:errorFactory,fetcher:async(_path:string,init:RequestInit)=>{
    signal=init.signal as AbortSignal;
    return {ok:true,status:204,json:()=>{parsed=true;throw Error('unexpected body');}};
  }});
  assert.equal(await api('/api/sea/rooms/example/boats/example',{method:'DELETE'}),null);
  await new Promise(resolve=>setTimeout(resolve,12));
  assert.equal(parsed,false);assert.equal(signal?.aborted,false);
});

test('HTTP failures preserve the caller-created API error and pass only a primitive error code',async()=>{
  const expected=Object.assign(new Error('safe translated message'),{code:'temporarily_restricted',status:403});
  let received:unknown[]=[];
  const api=createSeaApi({createApiError:(code:unknown,status:unknown)=>{received=[code,status];return expected;},fetcher:async()=>new Response(JSON.stringify({error:'temporarily_restricted',cookie:'SYNTHETIC PRIVATE COOKIE',recovery:'SYNTHETIC PRIVATE RECOVERY'}),{status:403})});
  await assert.rejects(api('/api/sea/session'),(error:Error)=>error===expected);
  assert.deepEqual(received,['temporarily_restricted',403]);
  const malformed=createSeaApi({createApiError:(code:unknown,status:number)=>{assert.equal(code,undefined);return errorFactory(undefined,status);},fetcher:async()=>new Response(JSON.stringify({error:{message:'private HTML text'}}),{status:500})});
  await assert.rejects(malformed('/api/sea/session'),(error:Error)=>error.message==='safe HTTP error');
});

test('failed HTTP response JSON parsing and fetch rejection share sanitized connection feedback',async()=>{
  for(const fetcher of [async()=>new Response('<html>private server detail</html>',{status:503}),async()=>{throw Error('private network detail');}]){
    const api=createSeaApi({createApiError:errorFactory,fetcher});
    await assert.rejects(api('/api/sea/session'),(error:Error)=>error.message===DISCONNECTED);
  }
});

test('requests use same-origin credentials, no-store, JSON headers only for defined bodies and no caller extras',async()=>{
  const received:{path:string,options:RequestInit}[]=[];
  const api=createSeaApi({createApiError:errorFactory,fetcher:async(path:string,options:RequestInit)=>{received.push({path,options});return new Response(JSON.stringify({ok:true}));}});
  await api('/api/sea/session');
  await api('/api/sea/rooms/example/reports',{method:'POST',body:null,keepalive:true,headers:{Authorization:'PRIVATE'},credentials:'include'});
  assert.equal(received[0].path,'/api/sea/session');
  assert.equal(received[0].options.credentials,'same-origin');assert.equal(received[0].options.cache,'no-store');
  assert.deepEqual(received[0].options.headers,{Accept:'application/json'});
  assert.equal(Object.hasOwn(received[0].options,'body'),false);
  assert.equal(received[1].options.body,'null');assert.equal(received[1].options.keepalive,true);
  assert.equal(received[1].options.credentials,'same-origin');
  assert.deepEqual(received[1].options.headers,{Accept:'application/json','Content-Type':'application/json'});
  assert.equal(JSON.stringify(received).includes('PRIVATE'),false);
});
