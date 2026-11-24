import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium }=createRequire(path.resolve('package.json'))('playwright');
const base=new URL(process.env.SEA_TEST_BASE_URL||'http://127.0.0.1:3043');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname)&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'Active invitation checks are loopback-only');
const room='88888888-8888-4888-8888-888888888888',token='b'.repeat(32),meet='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',reply='c'.repeat(64);
const cases=[
 ['&meet='+meet,'초대받은 자리'],['&sled='+token,'썰매'],['&skip='+token,'물수제비'],
 ['#reply='+reply,'종이배'],['&hello=rest','친구'],['&sled=invalid','쉬어가요'],
 ['&sled='+token+'&sled='+token,'쉬어가요'],
];
const browser=await chromium.launch({channel:'chrome'}),errors=[];
try{
 for(const [extra,purpose] of cases){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('/sea?room='+room+extra,base).href,{waitUntil:'domcontentloaded'});
  await p.locator('#sea-enter-button:enabled').waitFor();
  assert.ok((await p.locator('#sea-entrance').innerText()).includes(purpose),'invitation intent is visible before3Dentry: '+purpose);
  assert.equal(await p.locator('#sea-app').getAttribute('data-entered'),null);
  assert.ok(!(await p.locator('#sea-entrance').innerText()).includes(token));
  assert.ok(!(await p.locator('#sea-entrance').innerText()).includes(reply));
  assert.equal(await p.locator('meta[property="og:image"]').getAttribute('content'),'https://osey.app/sea/assets/brand/moonlight-beach-preview.jpg');
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/sea/app.js'))),false);
  await c.close();
 }
 const c=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 let attempts=0;p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.endsWith('/sled')&&r.postDataJSON()?.action==='open-challenge')attempts++;});
 await p.goto(new URL('/sea?room='+room+'&sled='+token,base).href,{waitUntil:'domcontentloaded'});
 await p.locator('#sea-enter-button:enabled').click();
 await p.locator('#sea-app[data-panel="profile"]').waitFor({state:'attached'});
 await p.locator('[data-action="save-profile"]').click();
 await p.locator('#sea-app[data-panel="sled-records"]').waitFor({state:'attached'});
 await p.locator('#sea-sheet-body [role="alert"]').waitFor({state:'visible'});
 assert.equal(await p.locator('#sea-first-step').isVisible(),false,'unavailable invitation keeps generic onboarding suppressed');
 await p.locator('.sea-sheet-close').click();
 await p.locator('#sea-app:not([data-panel])').waitFor({state:'attached'});
 assert.equal(attempts,1,'incoming challenge is opened once');
 assert.equal(await p.locator('#sea-first-step').isVisible(),false);
 assert.equal(await p.locator('#sea-app').getAttribute('data-sled-riding'),null);
 await c.close();
 console.log('PASS unavailable challenge after profile has a recoverable error and no generic guide/reopen');
 const compound=await browser.newContext({viewport:{width:568,height:320},isMobile:true,hasTouch:true});const cp=await compound.newPage();cp.on('pageerror',e=>errors.push(e.message));let secondary=0;
 cp.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.endsWith('/sled')&&r.postDataJSON()?.action==='open-challenge')secondary++;});
 await cp.goto(new URL('/sea?room='+room+'&sled='+token+'#reply='+reply,base).href,{waitUntil:'domcontentloaded'});await cp.locator('#sea-enter-button:enabled').click();await cp.locator('#sea-app[data-panel="profile"]').waitFor();await cp.locator('[data-action="save-profile"]').click();await cp.locator('#sea-app[data-panel="boat-reply-invite"]').waitFor();assert.equal(new URL(cp.url()).searchParams.has('sled'),false,'secondary initial purpose is removed from canonical URL');await cp.locator('.sea-sheet-close').click();await cp.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert.equal(await cp.locator('#sea-app').getAttribute('data-panel'),null);assert.equal(secondary,0,'closing primary reply never launches secondary sled');
 await cp.evaluate(()=>{location.hash='reply='+'d'.repeat(64);});await cp.locator('#sea-app[data-panel="boat-reply-invite"]').waitFor();await cp.locator('.sea-sheet-close').click();await compound.close();
 console.log('PASS one initial purpose and later independently received reply');
 const rejected=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const rp=await rejected.newPage();rp.on('pageerror',e=>errors.push(e.message));let replyRequests=0;rp.on('request',r=>{if(r.method()==='POST'&&r.postDataJSON()?.action==='reply-open')replyRequests++;});
 await rp.goto(new URL('/sea?room='+room+'&room='+room+'#utm=ok&%72eply='+reply,base).href,{waitUntil:'domcontentloaded'});await rp.locator('#sea-enter-button:enabled').click();await rp.locator('#sea-app[data-panel="profile"]').waitFor();await rp.locator('[data-action="save-profile"]').click();await rp.locator('#sea-app[data-ready="true"]:not([data-panel])').waitFor();assert.ok(!rp.url().includes(reply));assert.equal(new URLSearchParams(new URL(rp.url()).hash.slice(1)).get('utm'),'ok');await rp.reload({waitUntil:'domcontentloaded'});await rp.locator('#sea-enter-button:enabled').click();await rp.locator('#sea-app[data-ready="true"]').waitFor();assert.equal(replyRequests,0,'rejected secret cannot become an accepted invitation after reload');assert.notEqual(await rp.locator('#sea-app').getAttribute('data-panel'),'boat-reply-invite');await rejected.close();
 console.log('PASS duplicate-room encoded unordered reply is removed before canonical reload');
 assert.deepEqual(errors,[]);
 console.log('PASS7 invitation/default cases, private-token-safe metadata and light entrance without3Dimport');
}finally{await browser.close();}
