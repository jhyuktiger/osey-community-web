import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {mkdir} from 'node:fs/promises';
const {chromium}=createRequire(path.resolve('package.json'))('playwright');
const base=new URL(process.env.SEA_TEST_BASE_URL||'http://127.0.0.1:3043');
assert.ok(['http:','https:'].includes(base.protocol)&&['127.0.0.1','localhost'].includes(base.hostname)&&base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'Active menu checks are loopback-only');
const dir='/private/tmp/osey-menu-journey';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome'}),errors=[];
async function bounds(page){
 for(const button of await page.locator('#sea-sheet-body button:visible,.sea-sheet-close').all()){
  await button.scrollIntoViewIfNeeded();assert.ok(await button.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e;}),'menu control remains44px, within viewport and unobstructed');
 }
}
async function panel(p,name){await p.locator('#sea-app[data-panel="'+name+'"]').waitFor({state:'attached'});}
try{
 for(const [width,height] of [[390,844],[568,320],[1440,900]]){
  const c=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('/sea',base).href,{waitUntil:'domcontentloaded'});await p.locator('#sea-enter-button:enabled').click();await panel(p,'profile');await p.locator('[data-action="save-profile"]').click();
  await p.locator('#sea-app[data-connection="connected"]:not([data-panel])').waitFor({state:'attached'});await p.locator('[data-action="first-step-dismiss"]').click();
  await p.locator('[data-action="explore"]:visible').first().click();await panel(p,'explore');
  assert.equal(await p.locator('[data-explore-category]').count(),3);
  await p.waitForFunction(()=>document.querySelector('#sea-sheet-body').contains(document.activeElement));
  for(const category of ['places','play','settings']){
   const control=p.locator('#sea-explore-category-'+category);await control.focus();await p.keyboard.press('Enter');await panel(p,'explore');
   assert.equal(await p.locator('#sea-explore-category-'+category).getAttribute('aria-pressed'),'true');
   assert.equal(await p.evaluate(()=>document.activeElement.id),'sea-explore-category-'+category);
   assert.equal(await p.locator('#sea-sheet-body [data-action="fleet"]').count(),1);assert.equal(await p.locator('#sea-sheet-body [data-action="sled-inbox"]').count(),1);
   await bounds(p);await p.screenshot({path:dir+'/'+category+'-'+width+'x'+height+'.png'});
  }
  await p.locator('#sea-explore-category-places').click();await p.locator('#sea-sheet-body [data-go="dock"]').click();await panel(p,'compose');
  await p.locator('.sea-sheet-close').click();await p.locator('[data-action="explore"]:visible').first().click();await panel(p,'explore');
  await p.locator('#sea-sheet-body [data-action="sled-inbox"]').click();await panel(p,'sled-inbox');await p.locator('.sea-sheet-close').click();
  await p.locator('[data-action="explore"]:visible').first().click();await panel(p,'explore');
  await p.evaluate(()=>{location.hash='reply='+'e'.repeat(64);});
  await p.locator('#sea-explore-category-settings').click();await panel(p,'explore');
  await p.locator('.sea-sheet-close').click();await panel(p,'boat-reply-invite');await p.locator('.sea-sheet-close').click();
  await p.locator('#sea-app:not([data-panel])').waitFor({state:'attached'});assert.equal(await p.locator('#sea-chrome').getAttribute('inert'),null);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS grouped menu3viewports,44px controls/category focus/direct inbox/dock travel/deferred invitation');console.log(dir);
}catch(error){for(const [i,p]of browser.contexts().flatMap(c=>c.pages()).entries())await p.screenshot({path:dir+'/failure-'+i+'.png'}).catch(()=>{});throw error;}finally{await browser.close();}
