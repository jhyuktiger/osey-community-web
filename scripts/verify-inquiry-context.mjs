import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse,pressKey} from './browser-engine.mjs';
import {revealInquirySubject} from './inquiry-fixture.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3003';
const output=path.resolve(process.env.TEST_REPORT_DIR||'test-results/mobile-context-copy/context');
const locales=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',');
const widths=(process.env.TEST_WIDTHS||'320,390,1440').split(',').map(Number);
const browser=await launchBrowser(),results=[],errors=[];await fs.mkdir(output,{recursive:true});
async function check(name,run){if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;try{const detail=await run();results.push({name,status:'PASS',detail});console.log('PASS '+name);}catch(error){results.push({name,status:'FAIL',message:error.stack});console.error('FAIL '+name+': '+error.message);process.exitCode=1;}}
async function fixture(locale,width,theme='light'){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
 await context.addInitScript(theme=>{
  localStorage.setItem('odyssey-concept-theme',theme);
  window.contextFixture={writes:[],emails:[]};
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{contextFixture.writes.push(value);}}});
  window.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="mailto:"]');if(link){if(!event.defaultPrevented)contextFixture.emails.push(link.href);event.preventDefault();}});
 },theme);
 const page=await context.newPage();page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(`${locale}@${width}: ${e.message}`));
 page.on('dialog',dialog=>dialog.accept());
 const requests=[];page.on('request',r=>requests.push({url:r.url(),method:r.method(),body:r.postData()}));
 const prefix=locale==='ko'?'':`/${locale}`;
 const visit=async route=>{await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));if(route.includes('/support'))await page.locator('#inquiry-topic:not(:disabled)').waitFor();};
 return{context,page,prefix,visit,requests};
}
function emailBody(href){return new URL(href).searchParams.get('body').replaceAll('\r\n','\n');}
async function referenceTitle(page){return page.locator('[data-inquiry-context] a').innerText();}
async function assertPrivate(page,requests){
 assert.doesNotMatch(await page.evaluate(()=>JSON.stringify([{...localStorage},{...sessionStorage}])),/context-private-fixture/);
 assert.ok(requests.every(r=>!r.url.includes('context-private-fixture')&&!r.body?.includes('context-private-fixture')),'authored draft never sent in network requests');
 assert.ok(requests.every(r=>['GET','HEAD'].includes(r.method)||(r.method==='POST'&&new URL(r.url).pathname==='/cdn-cgi/rum')),'no application submission; public performance beacon may remain');
}
try{
 for(const locale of locales)for(const width of widths)await check(`guide source email copy remove ${locale}@${width}`,async()=>{
  const {context,page,prefix,visit,requests}=await fixture(locale,width);
  try{
   await visit(prefix+'/guides/node-basics');
   const title=await page.locator('main h1').innerText();
   await page.locator(`a[href="${prefix}/support?inquiry=guide-node-basics#inquiry"]`).click();
   await page.waitForURL(url=>url.searchParams.get('inquiry')==='guide-node-basics');
   const reference=page.locator('[data-inquiry-context]');await reference.waitFor();
   assert.equal(await referenceTitle(page),title);
   assert.equal(await reference.locator('a').getAttribute('href'),prefix+'/guides/node-basics');
   assert.equal(await page.locator('#inquiry-template').inputValue(),'','source never fills the authored question');
   assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'),null);
   const remove=page.locator('[data-inquiry-context-remove]');const box=await remove.boundingBox();assert.ok(box.width>=44&&box.height>=44,'source removal touch target44px');
   const send=page.locator('#inquiry a[href^="mailto:"]').first();
   await send.click();assert.equal((await page.evaluate(()=>contextFixture.emails)).length,0,'reference alone does not make an empty question sendable');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'inquiry-template');
   const draft='context-private-fixture user question 📨 & ?';await page.locator('#inquiry-template').fill(draft);
   const subject=await page.locator('#inquiry-subject').inputValue();
   const message=emailBody(await send.getAttribute('href'));
   assert.ok(message.includes(draft)&&message.includes(title)&&message.includes('https://osey.app'+prefix+'/guides/node-basics'));
   assert.doesNotMatch(message,/inquiry=|\?from=|\?q=/,'prepared source contains no browsing queries');
   await send.click();assert.equal((await page.evaluate(()=>contextFixture.emails)).length,1);
   await page.locator('#inquiry .copy-feedback-button').click();
   await page.waitForFunction(()=>contextFixture.writes.length===1);
   const copied=await page.evaluate(()=>contextFixture.writes[0]);assert.ok(copied.includes(subject)&&copied.includes(message));
   if(locale!=='ko')assert.doesNotMatch(await reference.innerText(),/[가-힣]/,'reference labels and title are localized');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   await page.locator('.inquiry-template').screenshot({path:path.join(output,`reference-${locale}-${width}.png`),style:'.site-header{visibility:hidden!important}'});
   await remove.click();await reference.waitFor({state:'hidden'});
   assert.equal(await page.locator('#inquiry-template').inputValue(),draft);
   assert.equal(await page.locator('#inquiry-subject').inputValue(),subject);
   assert.equal(emailBody(await send.getAttribute('href')),draft);
   await assertPrivate(page,requests);
   return{title,subject,source:'https://osey.app'+prefix+'/guides/node-basics'};
  }finally{await context.close();}
 });
 for(const width of [390,1440])await check(`FAQ dirty cancel confirm and clean history ${width}`,async()=>{
  const {context,page,visit}=await fixture('ko',width);
  try{
   await visit('/support?inquiry=guide-node-basics#inquiry');await page.locator('[data-inquiry-context]').waitFor();
   await revealInquirySubject(page);await page.locator('#inquiry-subject').fill('context-private-fixture custom subject');await page.locator('#inquiry-template').fill('context-private-fixture keep this draft');
   const before={url:page.url(),reference:await referenceTitle(page)};
   const faq=page.locator('#faq-20');if(await faq.getAttribute('open')===null)await faq.locator('summary').click();
   const entry=faq.locator('a[href*="inquiry=faq-20"]');await entry.click();
   await page.locator('#inquiry-leave-dialog[open]').waitFor();await page.locator('#inquiry-keep-writing').click();
   assert.equal(page.url(),before.url);assert.equal(await referenceTitle(page),before.reference);
   assert.equal(await page.locator('#inquiry-template').inputValue(),'context-private-fixture keep this draft');
   assert.equal(await page.locator('#inquiry-subject').inputValue(),'context-private-fixture custom subject');
   await entry.click();await page.locator('#inquiry-leave-dialog[open]').waitFor();await page.locator('#inquiry-leave-page').click();
   await page.waitForURL(url=>url.searchParams.get('inquiry')==='faq-20');
   await page.waitForFunction(()=>document.querySelector('#inquiry-topic').value==='계정·도움');
   assert.equal(await page.locator('#inquiry-template').inputValue(),'');assert.equal(await referenceTitle(page),'문제가 생기면 어디에 문의하나요?');
   assert.equal(await page.locator('[data-inquiry-context] a').getAttribute('href'),'/support#faq-20');
   await page.goBack();await page.waitForURL(url=>url.searchParams.get('inquiry')==='guide-node-basics');
   await page.waitForFunction(()=>document.querySelector('#inquiry-topic').value==='노드');
   assert.equal(await page.locator('#inquiry-template').inputValue(),'');
   await page.goForward();await page.waitForURL(url=>url.searchParams.get('inquiry')==='faq-20');
   await page.waitForFunction(()=>document.querySelector('#inquiry-topic').value==='계정·도움');
   assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(),false);
   return{history:'clean source follows Back/Forward; dirty context cancel retained draft; confirm discarded once'};
  }finally{await context.close();}
 });
 await check('language change resolves the same source in the chosen locale',async()=>{
  const {context,page,visit}=await fixture('en',390);
  try{
   await visit('/en/support?inquiry=guide-update-check#inquiry');await page.locator('[data-inquiry-context]').waitFor();const english=await referenceTitle(page);
   await page.locator('[data-language-switcher] summary').click();await page.locator('#language-dialog[open] a[hreflang="es"]').click();
   await page.waitForURL(url=>url.pathname==='/es/support');await page.locator('[data-inquiry-context]').waitFor();
   assert.equal(new URL(page.url()).searchParams.get('inquiry'),'guide-update-check');
   assert.notEqual(await referenceTitle(page),english);assert.equal(await page.locator('[data-inquiry-context] a').getAttribute('href'),'/es/guides/update-check');
   assert.equal(await page.locator('#inquiry-template').inputValue(),'');assert.equal(await page.locator('#inquiry-leave-dialog').isVisible(),false);
  }finally{await context.close();}
 });
 await check('FAQ handoff Back restores question filter and origin focus',async()=>{
  const {context,page,visit}=await fixture('ko',390);
  try{
   await visit('/support#faq');await page.locator('#faq-search').fill('문의');
   await page.getByRole('group',{name:'FAQ 카테고리'}).getByRole('button',{name:'계정·도움',exact:true}).click();
   const faq=page.locator('#faq-20');await faq.locator('summary').click();
   await faq.locator('a[href*="inquiry=faq-20"]').click();await page.waitForURL(url=>url.searchParams.get('inquiry')==='faq-20');
   await page.locator('[data-inquiry-context]').waitFor();await page.goBack();await page.waitForURL(url=>url.search==='');
   await page.waitForFunction(()=>document.querySelector('#faq-search')?.value==='문의');
   assert.equal(await page.getByRole('group',{name:'FAQ 카테고리'}).getByRole('button',{name:'계정·도움',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await faq.evaluate(e=>e.open),true);
   await page.waitForFunction(()=>document.activeElement===document.querySelector('#faq-20 summary'));
  }finally{await context.close();}
 });
 await check('removing reference preserves custom history and unrelated query without restoring itself',async()=>{
  const {context,page,visit}=await fixture('ko',390);
  try{
   await visit('/support?inquiry=guide-update-check&foreign=1#inquiry');await page.locator('[data-inquiry-context]').waitFor();
   await page.evaluate(()=>history.replaceState({...history.state,customContextFixture:{value:'retained'}},''));
   const length=await page.evaluate(()=>history.length);
   await page.locator('#inquiry-template').fill('context-private-fixture keep question');
   await page.locator('[data-inquiry-context-remove]').click();await page.waitForFunction(()=>!new URL(location.href).searchParams.has('inquiry'));
   assert.equal(new URL(page.url()).searchParams.get('foreign'),'1');assert.equal(await page.evaluate(()=>history.length),length);
   assert.deepEqual(await page.evaluate(()=>history.state.customContextFixture),{value:'retained'});
   assert.equal(await page.locator('[data-inquiry-context]').count(),0);assert.equal(await page.locator('#inquiry-template').inputValue(),'context-private-fixture keep question');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'inquiry-topic');
   await page.locator('#faq-search').fill('자료');
   assert.equal(await page.locator('[data-inquiry-context]').count(),0,'unrelated rerender does not restore removed source');
  }finally{await context.close();}
 });
 await check('invalid source identifiers and unrelated query content are ignored',async()=>{
  for(const id of ['https://example.com/unknown','guide-does-not-exist','faq-9999','%3Cscript%3E','x'.repeat(300)]){
   const {context,page,visit}=await fixture('ko',390);
   try{await visit('/support?inquiry='+encodeURIComponent(id)+'&q=DO_NOT_FORWARD#inquiry');assert.equal(await page.locator('[data-inquiry-context]').count(),0);assert.equal(await page.locator('#inquiry-template').inputValue(),'');assert.equal(await page.locator('#inquiry-topic').inputValue(),'프로젝트');const href=await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href');assert.doesNotMatch(href,/example\.com|DO_NOT_FORWARD|script/);}finally{await context.close();}
  }
 });
 await check('reference supports dark theme and enlarged text at320',async()=>{
  const {context,page,visit}=await fixture('es',320,'dark');
  try{
   await visit('/es/support?inquiry=guide-update-check#inquiry');await page.locator('[data-inquiry-context]').waitFor();
   await page.addStyleTag({content:'html{font-size:200%!important}'});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
   await page.locator('[data-inquiry-context]').screenshot({path:path.join(output,'reference-es-320-dark-200.png')});
   await page.locator('[data-inquiry-context-remove]').focus();await pressKey(page,'Enter');assert.equal(await page.locator('[data-inquiry-context]').count(),0);
  }finally{await context.close();}
 });
 assert.deepEqual(errors,[],'no runtime errors');
}finally{await browser.close();await fs.writeFile(path.join(output,'report.json'),JSON.stringify({base,engine:process.env.TEST_BROWSER_ENGINE||'chromium',results,errors},null,2));}
