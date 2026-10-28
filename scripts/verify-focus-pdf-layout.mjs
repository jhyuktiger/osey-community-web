import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
const base=(process.env.TEST_BASE_URL||'http://127.0.0.1:7580').replace(/\/$/u,'');
assert.ok(['http:','https:'].includes(new URL(base).protocol),'HTTP(S) fixture only');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'Active fixtures require loopback');
const engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const output=path.resolve(process.env.TEST_REPORT_DIR||`test-results/focus-pdf-prefetch/browser/${engine}-aggregate${process.env.TEST_CASE ? '-text200' : ''}`);
await fs.mkdir(output,{recursive:true});
const metadata=JSON.parse(await fs.readFile(new URL('../src/data/resource-previews.json',import.meta.url)));
const results=[],errors=[],blocked=[];
const browser=await launchBrowser();
const route=(locale,p)=>base+(locale==='ko'?'':'/'+locale)+p;
async function check(name,run){if(process.env.TEST_CASE&&!process.env.TEST_CASE.split('|').some(x=>name.includes(x)))return;try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',error:e.stack});process.exitCode=1;console.error('FAIL '+name+': '+e.message);}}
async function fixture(width=320,theme='light',js=true){
 const context=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce',serviceWorkers:'block',extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}});
 context.setDefaultTimeout(7000);
 await context.addInitScript(theme=>{Object.defineProperty(navigator,'doNotTrack',{get:()=> '1',configurable:true});Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true,configurable:true});try{localStorage.setItem('odyssey-concept-theme',theme);}catch{}},theme);
 await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(!['GET','HEAD'].includes(q.method())||/google-analytics|googletagmanager|cloudflareinsights|youtube/u.test(u.hostname)||/\/(?:api\/(?:usage|presence)|cdn-cgi\/rum)(?:\/|$)/u.test(u.pathname)||/\.pdf$/u.test(u.pathname)){blocked.push({url:q.url(),method:q.method()});return r.abort();}return r.continue();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return{context,page};
}
async function go(page,locale,p){await assertDocumentResponse(await navigateDocument(page,route(locale,p),{waitUntil:'load'}));await waitForDocumentRequests(page);await page.evaluate(()=>document.fonts.ready);}
async function overflow(page){const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).slice(0,12).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.slice(0,70),right:e.getBoundingClientRect().right}))}));assert.ok(g.scroll<=g.width+1,'No horizontal overflow '+JSON.stringify(g));}
async function target(locator){const b=await locator.boundingBox();assert.ok(b&&b.height>=43.5&&b.width>=43.5,'44px target');}
function size(locale,bytes){return new Intl.NumberFormat(locale,{minimumFractionDigits:1,maximumFractionDigits:1}).format(bytes/1e6);}
async function cue(page,locale){const a=page.locator('#guide-source a[href*="odyssey-v5.pdf"]');assert.equal(await a.count(),1);const t=await a.innerText();assert.ok(t.includes('PDF')&&t.includes(size(locale,metadata[0].source.bytes))&&t.includes('MB'),t);assert.ok(t.includes('39'),t);assert.equal(await a.getAttribute('href'),'/sources/odyssey-v5.pdf#page=39');assert.equal(await a.getAttribute('target'),'_blank');assert.ok((await a.locator('.sr-only').textContent()).trim().length>0,'New-tab accessible announcement retained');assert.equal(await a.locator('[data-media-language]').count(),1);await target(a);await overflow(page);}

async function doubleText(page){
 const samples=await page.evaluate(()=>{
  const nodes=[...document.querySelectorAll('.source-preview *, #resource-lightbox[open] *')].filter(e=>!e.dataset.qaTextDoubled&&e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()));
  const snapshot=nodes.map(e=>{const c=getComputedStyle(e);return{e,size:parseFloat(c.fontSize),line:parseFloat(c.lineHeight)};});
  for(const {e,size,line} of snapshot){e.style.fontSize=`${size*2}px`;if(Number.isFinite(line))e.style.lineHeight=`${line*2}px`;e.dataset.qaTextDoubled=String(size);}
  return snapshot.length;
 });
 assert.ok(samples>0,'Visible text snapshot doubled');
 const key=page.locator('#resource-lightbox[open] footer a span, .source-preview-enlarge').filter({visible:true}).first();
 const values=await key.evaluate(e=>({before:Number(e.dataset.qaTextDoubled),after:parseFloat(getComputedStyle(e).fontSize)}));
 assert.ok(values.before>0&&Math.abs(values.after-values.before*2)<0.1,'Key visible PDF action font actually doubles');
}

try{
 for(const locale of ['ko','en','zh-CN','ja','es','id'])await check(locale+' PDF cue and all Support resources',async()=>{const{context,page}=await fixture();try{await go(page,locale,'/guides/node-basics');await cue(page,locale);await go(page,locale,'/support');assert.equal(await page.locator('.source-preview').count(),metadata.length);for(const m of metadata){const card=page.locator(`[data-resource-id="${m.id}"]`);const t=await card.innerText();assert.ok(t.includes('PDF')&&t.includes(size(locale,m.source.bytes))&&t.includes('MB'),t);await target(card.locator('.source-preview-action'));await target(card.locator('.source-preview-enlarge'));assert.equal(await card.locator('.source-preview-action').getAttribute('target'),'_blank');}await overflow(page);}finally{await context.close();}});
 for(const [locale,width,theme,zoom] of [['ko',320,'light',false],['es',320,'dark',false],['id',320,'light',false],['ko',1440,'light',false],['es',1440,'dark',false],['es',320,'dark',true],['id',1440,'light',true]])await check(`${locale} ${width} ${theme} ${zoom?'200%':'100%'} native dialog`,async()=>{const{context,page}=await fixture(width,theme);try{await go(page,locale,'/support');if(zoom)await doubleText(page);await overflow(page);for(let i=0;i<metadata.length;i++){const opener=page.locator('.source-preview-enlarge').nth(i);await opener.click();const dialog=page.locator('#resource-lightbox');await page.waitForFunction(()=>document.querySelector('#resource-lightbox')?.open);assert.equal(await dialog.evaluate(e=>e instanceof HTMLDialogElement&&e.matches(':modal')),true);await target(dialog.locator('button'));await target(dialog.locator('footer a'));assert.ok((await dialog.innerText()).includes('PDF'));if(zoom)await doubleText(page);await overflow(page);await page.screenshot({path:path.join(output,`${locale}-${width}-${theme}-${zoom?200:100}-${i}.png`)});await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('#resource-lightbox')?.open);assert.equal(await opener.evaluate(e=>e===document.activeElement),true,'Escape returns focus');}}finally{await context.close();}});
 for(const locale of ['ko','es','id'])await check(locale+' no-JavaScript source/Support fallback',async()=>{const{context,page}=await fixture(320,'light',false);try{await go(page,locale,'/guides/node-basics');await cue(page,locale);await go(page,locale,'/support');assert.equal(await page.locator('.source-preview-action').count(),metadata.length);assert.equal(await page.locator('.source-preview-enlarge:visible').count(),0);await overflow(page);}finally{await context.close();}});
 await check('mobile menu navigation closes',async()=>{const{context,page}=await fixture(390);try{await go(page,'ko','/');await page.locator('#menu-toggle').click();assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'),'true');await page.locator('#mobile-navigation a[href="/guides"]').click();await page.waitForURL('**/guides');assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'),'false');await overflow(page);}finally{await context.close();}});
 await check('no browser errors or PDF network requests',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(blocked,[],'No measurement, mutation, embed or PDF transport attempted');});
}finally{await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify({base,engine,results,errors,blocked,privacy:'Disposable loopback contexts; DNT/GPC; mutations/measurement/embeds/PDF transport blocked'},null,2)+'\n');}
