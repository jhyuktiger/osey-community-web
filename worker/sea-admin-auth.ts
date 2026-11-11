import { SeaError, seaFailure, seaJson } from './sea-core.ts';

export type SeaAdminConfiguration = { SEA_ADMIN_ACCESS_TEAM?:string; SEA_ADMIN_ACCESS_AUD?:string; SEA_ADMIN_EMAILS?:string };
type Operator={id:string};
type Fetcher=(input:string,init?:RequestInit)=>Promise<Response>;
type KeySet={keys:JsonWebKey[];loadedAt:number;expiresAt:number};
const encoder=new TextEncoder();
const decoder=new TextDecoder('utf-8',{fatal:true});
const emailPattern=/^[^\s@\p{Cc}\p{Cf}]+@[^\s@\p{Cc}\p{Cf}]+\.[^\s@\p{Cc}\p{Cf}]+$/u;
function configuration(env:SeaAdminConfiguration) {
 const team=env.SEA_ADMIN_ACCESS_TEAM,aud=env.SEA_ADMIN_ACCESS_AUD,raw=env.SEA_ADMIN_EMAILS;
 if(typeof team!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(team)||typeof aud!=='string'||!/^[a-f0-9]{64}$/.test(aud)||typeof raw!=='string'||raw.length>8192)throw new SeaError(503,'admin_not_configured');
 const emails=raw.split(',').map(value=>value.trim().toLowerCase());
 if(!emails.length||emails.length>32||emails.some(value=>value.length>254||!emailPattern.test(value)))throw new SeaError(503,'admin_not_configured');
 return {issuer:`https://${team}.cloudflareaccess.com`,aud,emails:new Set(emails)};
}
function bytes(segment:string) {
 if(!/^[A-Za-z0-9_-]+$/.test(segment)||segment.length%4===1)throw new Error('invalid');
 const padded=segment.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(segment.length/4)*4,'=');
 return Uint8Array.from(atob(padded),value=>value.charCodeAt(0));
}
function object(segment:string):Record<string,unknown> {
 const value:unknown=JSON.parse(decoder.decode(bytes(segment)));
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('invalid');return value as Record<string,unknown>;
}
async function boundedJson(response:Response) {
 if(!response.ok||Number(response.headers.get('Content-Length')||0)>65536)throw new Error('unavailable');
 const reader=response.body?.getReader();if(!reader)throw new Error('unavailable');let size=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw new Error('unavailable');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const all=new Uint8Array(size);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(decoder.decode(all));
}
/** A fixed-origin Access verifier. No client-selected keys, local bypass or guest-cookie fallback. */
export function createSeaAdminVerifier({fetcher=(input:string,init?:RequestInit)=>fetch(input,init),now=()=>Date.now()}:{fetcher?:Fetcher;now?:()=>number}={}) {
 const cache=new Map<string,KeySet>(),pending=new Map<string,Promise<KeySet>>(),attempts=new Map<string,{at:number;failed:boolean}>();
 async function keys(issuer:string,force=false):Promise<KeySet> {
  const cached=cache.get(issuer);if(cached&&!force&&cached.expiresAt>now())return cached;
  const running=pending.get(issuer);if(running)return running;
  const prior=attempts.get(issuer);
  if(prior?.failed&&now()-prior.at<30000)throw new SeaError(503,'admin_auth_unavailable');
  attempts.delete(issuer);attempts.set(issuer,{at:now(),failed:false});if(attempts.size>4)attempts.delete(attempts.keys().next().value!);
  const work=(async()=>{
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
   try{
    const response=await fetcher(issuer+'/cdn-cgi/access/certs',{headers:{Accept:'application/json'},redirect:'error',signal:controller.signal,cache:'no-store'});
    const value=await boundedJson(response);
    if(!value||!Array.isArray(value.keys)||!value.keys.length||value.keys.length>16)throw new Error('unavailable');
    const valid=value.keys.filter((key:JsonWebKey&{kid?:unknown})=>key&&typeof key.kid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(key.kid)&&key.kty==='RSA'&&(!key.alg||key.alg==='RS256')&&(!key.use||key.use==='sig')&&typeof key.n==='string'&&/^[A-Za-z0-9_-]{342,1366}$/.test(key.n)&&key.e==='AQAB'&&!('d'in key));
    if(!valid.length||new Set(valid.map((key:JsonWebKey&{kid:string})=>key.kid)).size!==valid.length)throw new Error('unavailable');
    const entry={keys:valid,loadedAt:now(),expiresAt:now()+300000};cache.delete(issuer);cache.set(issuer,entry);if(cache.size>4)cache.delete(cache.keys().next().value!);return entry;
   }catch{const attempt=attempts.get(issuer);if(attempt)attempt.failed=true;throw new SeaError(503,'admin_auth_unavailable');}finally{clearTimeout(timeout);}
  })();pending.set(issuer,work);try{return await work;}finally{pending.delete(issuer);}
 }
 return async function verify(request:Request,env:SeaAdminConfiguration):Promise<Operator> {
  const config=configuration(env),jwt=request.headers.get('Cf-Access-Jwt-Assertion');
  if(!jwt)throw new SeaError(401,'admin_auth_required');
  let header:Record<string,unknown>,claims:Record<string,unknown>,parts:string[];
  try{
   if(jwt.length>16384)throw new Error('invalid');parts=jwt.split('.');if(parts.length!==3)throw new Error('invalid');
   header=object(parts[0]);claims=object(parts[1]);
   if(header.alg!=='RS256'||typeof header.kid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(header.kid)||header.crit!==undefined||header.jku!==undefined||header.x5u!==undefined)throw new Error('invalid');
   const at=now()/1000;
   if(claims.iss!==config.issuer||!(claims.aud===config.aud||Array.isArray(claims.aud)&&claims.aud.every(value=>typeof value==='string')&&claims.aud.includes(config.aud))||!Number.isInteger(claims.exp)||Number(claims.exp)<=at||!Number.isInteger(claims.iat)||Number(claims.iat)>at+30||Number(claims.exp)<=Number(claims.iat)||claims.nbf!==undefined&&(!Number.isInteger(claims.nbf)||Number(claims.nbf)>at+30||Number(claims.nbf)>Number(claims.exp))||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>256)throw new Error('invalid');
  }catch{throw new SeaError(401,'admin_auth_required');}
  let set=await keys(config.issuer);
  if(!set.keys.some(key=>(key as JsonWebKey&{kid?:string}).kid===header.kid)&&now()-set.loadedAt>=30000)set=await keys(config.issuer,true);
  const key=set.keys.find(key=>(key as JsonWebKey&{kid?:string}).kid===header.kid);
  if(!key)throw new SeaError(401,'admin_auth_required');
  try{const publicKey=await crypto.subtle.importKey('jwk',key,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,bytes(parts![2]),encoder.encode(parts![0]+'.'+parts![1])))throw new Error('invalid');}catch{throw new SeaError(401,'admin_auth_required');}
  if(Number(claims!.exp)<=now()/1000)throw new SeaError(401,'admin_auth_required');
  const email=typeof claims!.email==='string'?claims!.email.trim().toLowerCase():'';
  if(!email||!config.emails.has(email))throw new SeaError(403,'admin_forbidden');
  const digest=await crypto.subtle.digest('SHA-256',encoder.encode('osey-sea-operator:'+email));
  return{id:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('')};
 };
}
const verifySeaAdmin=createSeaAdminVerifier();
export interface SeaAdminEnv extends SeaAdminConfiguration {SEA_OPERATIONS?:{idFromName(name:string):unknown;get(id:unknown):{fetch(request:Request):Promise<Response>}};}
export async function handleSeaAdminRequest(request:Request,env:SeaAdminEnv,verify=verifySeaAdmin):Promise<Response> {
 try{
  const url=new URL(request.url),local=url.protocol==='http:'&&(url.hostname==='127.0.0.1'||url.hostname==='localhost');
  if(url.protocol!=='https:'&&!local)return seaFailure(403,'https_required');
  const origin=request.headers.get('Origin');if(request.headers.get('Sec-Fetch-Site')==='cross-site'||origin!==null&&origin!==url.origin)return seaFailure(403,'origin_rejected');
  if(!['GET','POST','PATCH'].includes(request.method))return seaFailure(405,'method_not_allowed');
  if(request.method!=='GET'&&origin!==url.origin)return seaFailure(403,'origin_rejected');
  const path=url.pathname.slice('/api/sea/admin'.length);
  if(!url.pathname.startsWith('/api/sea/admin/')||!/^\/(?:session|overview|reports(?:\/[a-f0-9-]{36})?|rooms(?:\/[a-f0-9-]{36})?|audit|actions)$/.test(path))return seaFailure(404,'not_found');
  const actor=await verify(request,env);
  if(path==='/session'){if(request.method!=='GET'||url.search)return seaFailure(405,'method_not_allowed');return seaJson({authenticated:true,operator:actor});}
  if(!env.SEA_OPERATIONS)return seaFailure(503,'temporarily_unavailable');
  const headers=new Headers({'x-sea-operator-id':actor.id});
  if(request.headers.has('Content-Type'))headers.set('Content-Type',request.headers.get('Content-Type')!);
  const forwarded=new Request('https://operations.internal'+path+url.search,{method:request.method,headers,...(request.method!=='GET'?{body:request.body,duplex:'half' as 'half'}:{})} as RequestInit);
  return await env.SEA_OPERATIONS.get(env.SEA_OPERATIONS.idFromName('osey-sea-operations-v1')).fetch(forwarded);
 }catch(error){return error instanceof SeaError?seaFailure(error.status,error.message):seaFailure(503,'temporarily_unavailable');}
}
