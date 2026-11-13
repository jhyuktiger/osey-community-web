import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';
import { READING_PROGRESS_KEY } from '../src/lib/reading-progress.ts';

// Use TEST_CASE=IME for the read-only 1440px and 390px search checks.
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const origin = new URL(base).origin;
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const browser = await launchBrowser();
const results = [], errors = [];
const key = 'odysseySearchReturnV1';
async function fixture(init, viewport) {
 const mobile = Boolean(viewport && viewport.width < 500);
 const context = await browser.newContext(viewport
  ? {viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}}
  : {viewport:{width:390,height:900}});
 if (viewport) await context.route('**/*', route => {
  const request = route.request(), url = new URL(request.url());
  return url.origin === origin && ['GET', 'HEAD'].includes(request.method()) && !/^\/(?:api|cdn-cgi)(?:\/|$)/.test(url.pathname) && request.resourceType() !== 'media'
   ? route.continue() : route.abort();
 });
 if (init) await context.addInitScript(init);
 const page = await context.newPage(); page.setDefaultTimeout(5000);
 page.on('pageerror', error => errors.push(error.message));
 await assertDocumentResponse(await navigateDocument(page,base+'/',{waitUntil:'networkidle'}),'/');
 return {page,context};
}
async function opened(page, query='노드') {
 await page.waitForFunction(() => document.querySelector('#global-search-dialog')?.open && document.activeElement?.id === 'global-search-input');
 assert.equal(await page.locator('#global-search-input').inputValue(),query);
}
async function departure(page, keyboard=false) {
 await page.getByRole('button',{name:'통합 검색 열기',exact:true}).click();
 const input=page.locator('#global-search-input'); await input.fill('노드');
 const target=page.locator('#global-search-results a[href="/guides/node-basics"]');
 const id=await target.getAttribute('id');
 if(keyboard) {
  const ids=await page.locator('#global-search-results a').evaluateAll(nodes=>nodes.map(node=>node.id));
  for(let i=0;i<ids.indexOf(id);i++) await input.press('ArrowDown');
  assert.equal(await input.getAttribute('aria-activedescendant'),id);
  await input.press('Enter');
 } else await target.click();
 await page.waitForURL('**/guides/node-basics');
 return id;
}
async function check(name, run, init, viewport) {
 if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
 const {page,context}=await fixture(init,viewport);
 try { await run(page); results.push({name,status:'PASS'}); console.log('PASS',name); }
 catch(error) { results.push({name,status:'FAIL',message:error.stack}); console.error('FAIL',name,error.message); process.exitCode=1; }
 finally {await context.close();}
}
try {
 for (const width of [1440,390]) for (const key of ['Enter','Escape']) await check(`IME ${key} keeps search open at ${width}px`,async page=>{
  const toggle=page.getByRole('button',{name:'통합 검색 열기',exact:true});
  await toggle.click();
  const input=page.locator('#global-search-input');
  await input.fill('노드');
  await page.waitForFunction(() => Boolean(document.querySelector('#global-search-input')?.getAttribute('aria-activedescendant')));
  const selected=await input.getAttribute('aria-activedescendant');
  const destination=await page.locator(`#${selected}`).getAttribute('href');
  const url=page.url();
  const previousProgress=JSON.stringify(['01','05']);
  await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:READING_PROGRESS_KEY,value:previousProgress});
  for (const signal of ['isComposing','keyCode 229','compositionstart']) {
   const observed=await input.evaluate((element,{key,signal})=>{
    const dialog=element.closest('dialog');
    const result=document.getElementById(element.getAttribute('aria-activedescendant'));
    let activated=false;
    const intercept=event=>{ activated=true; event.preventDefault(); event.stopImmediatePropagation(); };
    // Capture even an attempted navigation without racing a document replacement.
    result.addEventListener('click',intercept,true);
    if (signal==='compositionstart') element.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    const event=new KeyboardEvent('keydown',{key,code:key,isComposing:signal==='isComposing',bubbles:true,cancelable:true});
    if (signal==='keyCode 229') Object.defineProperty(event,'keyCode',{value:229});
    element.dispatchEvent(event);
    if (signal==='compositionstart') element.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
    let cancelPrevented=null;
    if (key==='Escape') {
     // A synthetic keydown does not perform the browser's native cancel action.
     const cancel=new Event('cancel',{cancelable:true});
     dialog.dispatchEvent(cancel);
     cancelPrevented=cancel.defaultPrevented;
    }
    result.removeEventListener('click',intercept,true);
    return {activated,open:dialog.open,keyPrevented:event.defaultPrevented,cancelPrevented};
   },{key,signal});
   assert.deepEqual(observed,{activated:false,open:true,keyPrevented:false,cancelPrevented:key==='Escape'?true:null},signal);
   assert.equal(page.url(),url);
   await opened(page);
   assert.equal(await input.getAttribute('aria-activedescendant'),selected);
  }
  if(key==='Escape') {
   // This time let a real browser key event attempt the default dialog action.
   await input.evaluate(element=>element.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
   await input.press('Escape');
   await opened(page);
   await input.evaluate(element=>element.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
  }
  await input.press(key);
  if(key==='Escape') {
   await page.waitForFunction(() => !document.querySelector('#global-search-dialog')?.open);
   assert.equal(await toggle.evaluate(element=>document.activeElement===element),true,'Normal Escape returns focus to the opener');
  } else {
   await page.waitForURL(new URL(destination,url).href);
   await page.goBack();
   await opened(page);
   assert.equal(await input.getAttribute('aria-activedescendant'),selected,'Back restores the selected result after ordinary Enter');
  }
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),READING_PROGRESS_KEY),previousProgress,'Search interaction preserves Academy reading progress');
 },undefined,{width,height:900});
 await check('keyboard Enter navigation restores selected result and input focus on Back',async page=>{
  const id=await departure(page,true); await page.goBack(); await opened(page);
  assert.equal(await page.locator('#global-search-input').getAttribute('aria-activedescendant'),id);
 });
 await check('rapid Back Forward Back restores final origin only',async page=>{
  await departure(page);
  await page.evaluate(()=>new Promise(resolve=>{
   let step=0;
   const listener=()=>{ step++; if(step===1)setTimeout(()=>history.forward(),0); else if(step===2)setTimeout(()=>history.back(),0); else {window.removeEventListener('popstate',listener);resolve();} };
   window.addEventListener('popstate',listener);history.back();
  }));
  await page.waitForURL(base+'/'); await opened(page);
 });
 for(const escape of [false,true]) await check(escape?'Escape during pending restoration stays closed':'explicit new query during pending restoration wins',async page=>{
  await departure(page);
  await page.evaluate(escape=>{
   window.addEventListener('popstate',()=>setTimeout(()=>{
    window.dispatchEvent(new CustomEvent('odyssey:open-search',{cancelable:true,detail:{query:'가입'}}));
    if(escape)document.querySelector('#global-search-dialog').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   },0),{once:true});history.back();
  },escape);
  await page.waitForURL(base+'/');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#global-search-dialog').evaluate(node=>node.open),!escape);
  if(!escape)await opened(page,'가입');
 });
 await check('missing native showModal follows real search-page fallback',async page=>{
  await page.locator('#home-search').fill('노드'); await page.locator('#home-search').press('Enter');
  await page.waitForURL(url=>url.pathname==='/search'&&url.searchParams.get('q')==='노드');
  assert.equal(await page.locator('#global-search-dialog').evaluate(node=>node.open),false);
  const target=page.locator('#search-page-result-guide-node-basics');
  await target.waitFor();
  const url=new URL(await target.getAttribute('href'),base);
  assert.equal(url.pathname,'/guides/node-basics');
  assert.equal(url.searchParams.get('from'),'/search?q='+encodeURIComponent('노드'));
 },()=>Object.defineProperty(HTMLDialogElement.prototype,'showModal',{value:undefined,configurable:true}));
 await check('denied snapshot replaceState preserves selected-result navigation',async page=>{
  await page.getByRole('button',{name:'통합 검색 열기',exact:true}).click();
  await page.locator('#global-search-input').fill('노드');
  await page.evaluate(key=>{
   const replace=history.replaceState.bind(history);history.replaceState=function(data,...args){if(data?.[key])throw new DOMException('Denied','SecurityError');return replace(data,...args);};
  },key);
  await page.locator('#global-search-results a[href="/guides/node-basics"]').click();
  await page.waitForURL('**/guides/node-basics');
  assert.equal(await page.locator('#global-search-dialog').evaluate(node=>node.open),false);
 });
 await check('denied local and session storage does not affect history restoration',async page=>{
  await departure(page);await page.goBack();await opened(page);
 },()=>{for(const storage of ['localStorage','sessionStorage'])Object.defineProperty(window,storage,{configurable:true,get(){throw new DOMException('Denied','SecurityError');}});});
 await check('valid snapshot from a different exact origin stays closed',async page=>{
  await departure(page);await page.goBack();await opened(page);
  await page.evaluate(key=>{
   const snapshot=history.state[key];document.querySelector('#global-search-dialog').close();
   setTimeout(()=>{history.replaceState({...history.state,[key]:{...snapshot,url:'/?other=entry'}},'');history.pushState(null,'','#other');history.back();},0);
  },key);
  await page.waitForURL(base+'/');await page.waitForTimeout(400);
  assert.equal(await page.locator('#global-search-dialog').evaluate(node=>node.open),false);
 });
 assert.deepEqual(errors,[],'edge cases must not produce page errors');
} finally {
 await fs.mkdir('test-results/search-saved-portrait',{recursive:true});
 await fs.writeFile(`test-results/search-saved-portrait/search-edges-${engine}.json`,JSON.stringify({results,errors},null,2));
 await browser.close();
}
