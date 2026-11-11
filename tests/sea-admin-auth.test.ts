import test from 'node:test';
import assert from 'node:assert/strict';
let createSeaAdminVerifier:any;
try { ({createSeaAdminVerifier}=await import('../worker/sea-admin-auth.ts')); } catch {}
const env={SEA_ADMIN_ACCESS_TEAM:'harbor-test',SEA_ADMIN_ACCESS_AUD:'a'.repeat(64),SEA_ADMIN_EMAILS:'operator@example.invalid'};
const issuer='https://harbor-test.cloudflareaccess.com';
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'fixture-key',alg:'RS256',use:'sig'};
const b64=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function token(claims:Record<string,unknown>={},header:Record<string,unknown>={}) {
 const input=b64({alg:'RS256',kid:jwk.kid,typ:'JWT',...header})+'.'+b64({iss:issuer,aud:[env.SEA_ADMIN_ACCESS_AUD],exp:1100,iat:900,sub:'fixture-subject',email:'operator@example.invalid',...claims});
 return input+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(input))).toString('base64url');
}
function fixture(result:any={keys:[jwk]}) {
 assert.equal(typeof createSeaAdminVerifier,'function');let calls=0,time=1000000;const urls:string[]=[];
 const verify=createSeaAdminVerifier({now:()=>time,fetcher:async(url:string,options:any)=>{calls++;urls.push(String(url));assert.equal(options.redirect,'error');return Response.json(result);}});
 return{verify,calls:()=>calls,urls,advance:(ms:number)=>time+=ms};
}
const request=(jwt?:string,extra:Record<string,string>={})=>new Request('https://osey.app/api/sea/admin/session',{headers:{...(jwt?{'Cf-Access-Jwt-Assertion':jwt}:{}),...extra}});
test('valid configured Access signature returns only pseudonymous operator identity and reuses bounded keys',async()=>{
 const f=fixture(),jwt=await token({email:'Operator@Example.Invalid'});const a=await f.verify(request(jwt),env);assert.match(a.id,/^[a-f0-9]{64}$/);assert.deepEqual(Object.keys(a),['id']);assert.equal(JSON.stringify(a).includes('@'),false);
 assert.deepEqual(await f.verify(request(jwt),env),a);assert.equal(f.calls(),1);assert.deepEqual(f.urls,[issuer+'/cdn-cgi/access/certs']);
});
test('unconfigured or unsafe team config fails before a network request',async()=>{
 const f=fixture();for(const bad of [{},{...env,SEA_ADMIN_EMAILS:''},{...env,SEA_ADMIN_ACCESS_TEAM:'https://outside.invalid'},{...env,SEA_ADMIN_ACCESS_AUD:'short'}])await assert.rejects(()=>f.verify(request(),bad),{message:'admin_not_configured'});assert.equal(f.calls(),0);
});
test('guest cookies and forged identity headers do not authenticate an operator',async()=>{
 const f=fixture();await assert.rejects(()=>f.verify(request(undefined,{Cookie:'osey_sea_guest='+'b'.repeat(64),'x-sea-operator-id':'c'.repeat(64)}),env),{message:'admin_auth_required'});assert.equal(f.calls(),0);
});
test('wrong issuer, audience, expired/future claims, missing email and non-allowlisted user are rejected',async()=>{
 const f=fixture();for(const claims of [{iss:'https://outside.invalid'},{aud:'b'.repeat(64)},{exp:999},{iat:1040},{nbf:1040},{email:''},{email:'stranger@example.invalid'},{sub:''},{exp:'1100'}])await assert.rejects(async()=>f.verify(request(await token(claims)),env));
});
test('algorithm confusion, remote key headers, signature tampering and malformed encodings fail closed',async()=>{
 const f=fixture();for(const header of [{alg:'none'},{alg:'HS256'},{jku:'https://outside.invalid/key'},{crit:['unknown']}])await assert.rejects(async()=>f.verify(request(await token({},header)),env));
 const jwt=await token();await assert.rejects(()=>f.verify(request(jwt.slice(0,-8)+'AAAAAAAA'),env));await assert.rejects(()=>f.verify(request('x.y.z'),env));assert.equal(f.urls.every(u=>u===issuer+'/cdn-cgi/access/certs'),true);
});
test('unknown signing key requests are bounded while cache expiry refreshes keys',async()=>{
 const f=fixture();await f.verify(request(await token()),env);for(let i=0;i<4;i++)await assert.rejects(async()=>f.verify(request(await token({},{kid:'missing'})),env));assert.equal(f.calls(),1);
 f.advance(31000);await assert.rejects(async()=>f.verify(request(await token({},{kid:'missing'})),env));assert.equal(f.calls(),2);
 f.advance(300000);await assert.rejects(async()=>f.verify(request(await token()),env),'token expired while certificate cache was renewed');
});
test('an unavailable or oversized certificate response cannot grant access or disclose the token',async()=>{
 const f=fixture({keys:Array(17).fill(jwk)});const jwt=await token();try{await f.verify(request(jwt),env);assert.fail('must reject');}catch(error:any){assert.ok(['admin_auth_unavailable','admin_auth_required'].includes(error.message));assert.equal(error.message.includes(jwt),false);}
});

test('an Access assertion that expires while its certificate loads cannot grant late access',async()=>{
 let time=1000000;assert.equal(typeof createSeaAdminVerifier,'function');const verify=createSeaAdminVerifier({now:()=>time,fetcher:async()=>{time=1101000;return Response.json({keys:[jwk]});}});
 await assert.rejects(async()=>verify(request(await token()),env),{message:'admin_auth_required'});
});

test('certificate outages throttle sequential refreshes and cold starts without blocking valid cached keys',async()=>{
 let time=1000000,calls=0,fail=false;const verify=createSeaAdminVerifier({now:()=>time,fetcher:async()=>{calls++;if(fail)throw Error('unavailable');return Response.json({keys:[jwk]});}});const valid=await token();await verify(request(valid),env);time+=31000;fail=true;const missing=await token({},{kid:'missing'});
 for(let i=0;i<4;i++)await assert.rejects(()=>verify(request(missing),env),{message:'admin_auth_unavailable'});assert.equal(calls,2);assert.match((await verify(request(valid),env)).id,/^[a-f0-9]{64}$/);
 let coldCalls=0;const cold=createSeaAdminVerifier({now:()=>time,fetcher:async()=>{coldCalls++;throw Error('unavailable');}});for(let i=0;i<4;i++)await assert.rejects(()=>cold(request(valid),env),{message:'admin_auth_unavailable'});assert.equal(coldCalls,1);
});
