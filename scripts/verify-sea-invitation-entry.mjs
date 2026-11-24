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
 assert.deepEqual(errors,[]);
 console.log('PASS7 invitation/default cases, private-token-safe metadata and light entrance without3Dimport');
}finally{await browser.close();}
