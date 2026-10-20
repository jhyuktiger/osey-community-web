import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse,pressKey} from './browser-engine.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3003';
const output=path.resolve(process.env.TEST_REPORT_DIR||'test-results/mobile-context-copy/first-paint');
const locales=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',');
const widths=(process.env.TEST_WIDTHS||'320,390,1440').split(',').map(Number);
const browser=await launchBrowser(),results=[],errors=[];await fs.mkdir(output,{recursive:true});
async function check(name,run){if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;try{const detail=await run();results.push({name,status:'PASS',detail});console.log('PASS '+name);}catch(error){results.push({name,status:'FAIL',message:error.stack});console.error('FAIL '+name+': '+error.message);process.exitCode=1;}}
async function probe(locale,width,{noJS=false,delay=0}={}){
 const context=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:!noJS,reducedMotion:'reduce'});
 const page=await context.newPage();page.setDefaultTimeout(7000);page.on('pageerror',e=>errors.push(`${locale}@${width}: ${e.message}`));
 const prefix=locale==='ko'?'':`/${locale}`;
 if(!noJS)await context.addInitScript(()=>{
  window.firstPaintFixture={samples:[],shifts:[]};
  try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.firstPaintFixture.shifts.push(e.value);}).observe({type:'layout-shift',buffered:true});}catch{}
  const timer=setInterval(()=>{
   const panel=document.querySelector('#guide-filter-panel'),results=document.querySelector('.library-results-area'),toggle=document.querySelector('#guide-filter-toggle');
   if(!panel||!results||!toggle)return;
   const visible=panel.checkVisibility?panel.checkVisibility({visibilityProperty:true}):Boolean(panel.getClientRects().length&&!panel.closest('details:not([open])'));
   window.firstPaintFixture.samples.push({time:performance.now(),panelVisible:visible,resultsY:results.getBoundingClientRect().top,toggleTag:toggle.tagName,enhanced:document.querySelector('.library-filters')?.dataset.enhanced});
  },30);setTimeout(()=>clearInterval(timer),8000);
 });
 if(delay)await page.route('**/*',async route=>{if(route.request().resourceType()==='script'&&new URL(route.request().url()).origin===new URL(base).origin)await new Promise(resolve=>setTimeout(resolve,delay));await route.continue();});
 try{
  await assertDocumentResponse(await navigateDocument(page,base+prefix+'/guides',{waitUntil:'domcontentloaded'}));
  if(!noJS){await page.locator('.library-filters[data-enhanced="true"]').waitFor();await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>window.firstPaintFixture.samples.length>=3);}
  const toggle=page.locator('#guide-filter-toggle'),panel=page.locator('#guide-filter-panel');
  if(width<=900){
   assert.equal(await toggle.evaluate(e=>e.tagName),'SUMMARY','Mobile filter is a native disclosure before JavaScript');
   assert.equal(await toggle.isVisible(),true);assert.equal(await panel.isVisible(),false);
   if(!noJS){const samples=await page.evaluate(()=>window.firstPaintFixture.samples);assert.ok(samples.every(x=>!x.panelVisible),'filter body never flashes expanded during initial enhancement');}
   await toggle.focus();await pressKey(page,'Enter');await panel.waitFor({state:'visible'});
   for(const id of ['guide-stage','guide-topic']){
    const select=page.locator('#'+id);assert.equal(await select.isVisible(),true,'Native fieldsets and selects are rendered inside the opened panel');
    const labelId=await select.getAttribute('aria-labelledby'),name=await page.locator('#'+labelId).innerText();
    assert.equal(await panel.getByRole('combobox',{name,exact:true}).count(),1,'Visible select retains its accessible label');
   }
   assert.equal(await page.locator('.library-guide').count(),19,'no initial guide content is lost');
   await toggle.click();await panel.waitFor({state:'hidden'});
  }else{
   // DCL does not await stylesheets when JavaScript is disabled. Await the
   // actual sidebar rendering, without bypassing its visibility requirement.
   await panel.waitFor({state:'visible'});
   assert.equal(await panel.isVisible(),true,'Desktop filters remain visible, including no-JavaScript');
   assert.equal(await panel.locator('.library-options button:visible').count(),17,'Full desktop choices stay rendered');
  }
  const detail=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,firstGuideY:document.querySelector('.library-guide')?.getBoundingClientRect().top,heading:document.querySelector('main h1')?.textContent,headingHeight:document.querySelector('main h1')?.getBoundingClientRect().height,leadHeight:document.querySelector('.page-intro .lead')?.getBoundingClientRect().height,...(window.firstPaintFixture||{})}));
  assert.equal(detail.scrollWidth,width,'no horizontal overflow');
  if(!noJS&&width<=900){const initial=detail.samples.filter(x=>x.enhanced!=='true'),settled=detail.samples.filter(x=>x.enhanced==='true');if(delay)assert.ok(initial.length&&settled.length,'Delayed scripts must record both pre-enhancement and enhanced geometry');if(initial.length&&settled.length)assert.ok(Math.abs(initial.at(-1).resultsY-settled[0].resultsY)<3,'Enhancement does not reposition results');}
  await page.screenshot({path:path.join(output,`${locale}-${width}${noJS?'-nojs':''}${delay?'-delayed':''}.png`),fullPage:false});
  return detail;
 }finally{await context.close();}
}
async function openBeforeHydration(locale,width){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
 let release;const scriptsReady=new Promise(resolve=>{release=resolve;});
 await page.route('**/*',async route=>{if(route.request().resourceType()==='script'&&new URL(route.request().url()).origin===new URL(base).origin)await scriptsReady;await route.continue();});
 const prefix=locale==='ko'?'':`/${locale}`;
 try{
  await assertDocumentResponse(await page.goto(base+prefix+'/guides',{waitUntil:'commit'}));
  const toggle=page.locator('#guide-filter-toggle'),panel=page.locator('#guide-filter-panel');await toggle.waitFor({state:'visible'});
  // FontFaceSet.ready can await document completion in WebKit, while this
  // case intentionally holds its module scripts. Check the used font instead.
  await page.waitForFunction(()=>{const e=document.querySelector('main h1');if(!e)return false;const s=getComputedStyle(e);return document.fonts.check(`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`);},null,{timeout:5000});
  assert.equal(await toggle.evaluate(e=>e.tagName),'SUMMARY');assert.equal(await panel.isVisible(),false);
  const before=await page.locator('.library-results-area').evaluate(e=>e.getBoundingClientRect().top);
  await toggle.focus();await pressKey(page,'Enter');await panel.waitFor({state:'visible'});
  assert.equal(await page.locator('#guide-stage').isVisible(),true,'Native filtering choices are visible before hydration');
  assert.equal(await page.locator('.library-filters').getAttribute('data-enhanced'),'false','reader opens the native summary while every first-party script is blocked');
  release();await page.locator('.library-filters[data-enhanced="true"]').waitFor();
  assert.equal(await panel.isVisible(),true,'hydration preserves an already-open native disclosure');
  assert.equal(await page.locator('#guide-stage').isVisible(),true,'Native filtering choices remain visible after hydration');
  await toggle.click();await panel.waitFor({state:'hidden'});
  const after=await page.locator('.library-results-area').evaluate(e=>e.getBoundingClientRect().top);
  assert.ok(Math.abs(before-after)<3,'closed SSR and hydrated result geometry match');
  return{before,after,delta:after-before};
 }finally{release();await context.close();}
}
try{
 for(const locale of locales)for(const width of widths)await check(`cold ${locale}@${width}`,()=>probe(locale,width));
 for(const locale of ['ko','en'])if(locales.includes(locale))await check(`delayed ${locale}@390`,()=>probe(locale,390,{delay:2200}));
 for(const [locale,width]of [['ko',390],['en',320]])if(locales.includes(locale))await check(`prehydration native open ${locale}@${width}`,()=>openBeforeHydration(locale,width));
 for(const [locale,width]of [['ko',390],['en',320],['es',1440]])if(locales.includes(locale))await check(`noJS ${locale}@${width}`,()=>probe(locale,width,{noJS:true}));
 assert.deepEqual(errors,[],'no page runtime errors');
}finally{await browser.close();await fs.writeFile(path.join(output,'report.json'),JSON.stringify({base,engine:process.env.TEST_BROWSER_ENGINE||'chromium',results,errors},null,2));}
