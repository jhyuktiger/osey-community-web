import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {mkdir,writeFile} from 'node:fs/promises';
const {chromium}=createRequire(path.resolve('package.json'))('playwright');
const base=new URL(process.env.SEA_TEST_BASE_URL||'http://127.0.0.1:3043');
assert.ok(['http:','https:'].includes(base.protocol)&&['127.0.0.1','localhost'].includes(base.hostname)&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'Active park checks are loopback-only');
const dir=process.env.SEA_PARK_ARTIFACTS||'/private/tmp/osey-park-framing';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'}),errors=[],report=[];
async function settle(page){await page.waitForTimeout(1100);} // Existing camera easing has no DOM settled signal.
try{
 for(const [width,height]of[[390,844],[844,390],[568,320],[1440,900]]){
  const c=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(40000);p.on('pageerror',e=>errors.push(e.message));const poses=[];
  p.on('websocket',s=>s.on('framesent',f=>{try{const v=JSON.parse(f.payload);if(Number.isFinite(v.x)&&Number.isFinite(v.z))poses.push(v);}catch{}}));
  await p.goto(new URL('/sea',base).href,{waitUntil:'domcontentloaded'});await p.locator('#sea-enter-button:enabled').click();await p.locator('#sea-app[data-panel="profile"]').waitFor();await p.locator('[data-action="save-profile"]').click();await p.locator('[data-action="first-step-dismiss"]').click();
  await p.locator('#sea-app[data-connection="connected"]:not([data-panel])').waitFor();
  await p.locator('#sea-map-button').click();await p.locator('.sea-map-pin').filter({hasText:'달빛바다'}).click();await p.locator('#sea-app[data-zone="shore"]:not([data-travelling])').waitFor();
  await p.locator('#sea-mobile-menu').click();await p.locator('#sea-explore-category-settings').click();await p.locator('#sea-sheet-body [data-action="mining-overview"]').click();await p.locator('#sea-app[data-mining-overview="true"]').waitFor();await settle(p);
  assert.equal(await p.locator('#sea-mine-overview').isVisible(),true,'overview entered from shore retains its return control');
  await p.locator('#sea-mine-overview').click();await p.locator('#sea-app[data-mining-overview="false"][data-zone="shore"]').waitFor();assert.equal(await p.locator('#sea-mine-overview').isVisible(),false,'ordinary shore restores its uncluttered controls');
  await p.locator('#sea-map-button').click();await p.locator('.sea-map-pin').filter({hasText:'달빛파크'}).click();await p.locator('#sea-app[data-zone="mine"]:not([data-travelling])').waitFor();
  await p.waitForFunction(()=>document.querySelector('#sea-mine-overview')?.hidden===false);await settle(p);const initial=poses.at(-1);assert.ok(initial);
  await p.locator('#sea-mine-overview').click();await p.locator('#sea-app[data-mining-overview="true"]').waitFor();await settle(p);
  for(const control of [p.locator('#sea-mine-overview'),p.locator('#sea-map-button'),p.locator('#sea-mobile-menu'),...await p.locator('#sea-park-flow button:visible').all()]){assert.ok(await control.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e;}));}
  if(width>height&&width<1000){assert.ok(await p.locator('#sea-park-flow').evaluate(e=>e.getBoundingClientRect().bottom<=110),'overview flow shares the location row in short landscape');assert.equal(await p.locator('#sea-joystick').isVisible(),false,'short landscape overview reserves its canvas for viewing, with a visible return control');}
  await p.screenshot({path:dir+'/overview-'+width+'x'+height+'.png'});
  const before=poses.at(-1);assert.equal(before.x,initial.x);assert.equal(before.z,initial.z);
  await p.mouse.move(width/2,height/2);await p.mouse.wheel(0,-240);await settle(p);await p.mouse.down({button:'right'});await p.mouse.move(width/2+40,height/2-15,{steps:8});await p.mouse.up({button:'right'});await settle(p);
  await p.setViewportSize({width:height,height:width});await settle(p);await p.screenshot({path:dir+'/rotated-'+width+'x'+height+'.png'});await p.setViewportSize({width,height});await settle(p);
  await p.locator('#sea-mine-overview').click();await p.locator('#sea-app[data-mining-overview="false"]').waitFor();await settle(p);await p.screenshot({path:dir+'/restored-'+width+'x'+height+'.png'});
  assert.equal(poses.at(-1).x,initial.x);assert.equal(poses.at(-1).z,initial.z);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  report.push({width,height,stationary:true,controlsReachable:true});await c.close();
 }
 assert.deepEqual(errors,[]);await writeFile(dir+'/results.json',JSON.stringify({report,errors},null,2));console.log('PASS park overview/zoom/orbit/resize/reset4viewports, stationary guest, reachable44px controls and no page errors');console.log(dir);
}catch(error){for(const[i,p]of browser.contexts().flatMap(c=>c.pages()).entries())await p.screenshot({path:dir+'/failure-'+i+'.png'}).catch(()=>{});throw error;}finally{await browser.close();}
