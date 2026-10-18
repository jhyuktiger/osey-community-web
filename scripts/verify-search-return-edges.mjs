import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser, navigateDocument, assertDocumentResponse } from './browser-engine.mjs';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const browser = await launchBrowser();
const results = [], errors = [];
const key = 'odysseySearchReturnV1';
async function fixture(init) {
 const context = await browser.newContext({viewport:{width:390,height:900}});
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
async function check(name, run, init) {
 const {page,context}=await fixture(init);
 try { await run(page); results.push({name,status:'PASS'}); console.log('PASS',name); }
 catch(error) { results.push({name,status:'FAIL',message:error.stack}); console.error('FAIL',name,error.message); process.exitCode=1; }
 finally {await context.close();}
}
try {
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
  assert.ok(await page.locator('a[href="/guides/node-basics"]').count()>0);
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
