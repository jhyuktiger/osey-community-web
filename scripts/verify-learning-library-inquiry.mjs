import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {launchBrowser,navigateDocument,assertDocumentResponse} from './browser-engine.mjs';
import {assertLocalThemeFixture,protectThemeFixture} from './theme-qa-safety.mjs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:7591';
assertLocalThemeFixture(base);
const baseline=process.env.TEST_BASELINE==='1',engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const output=process.env.TEST_REPORT_DIR||`test-results/learning-library-inquiry/${baseline?'baseline':engine}`;
await fs.mkdir(output,{recursive:true});
const results=[],measurements=[],errors=[];

const browser=await launchBrowser();
async function check(name,run){if(process.env.TEST_SCOPE&&!name.includes(process.env.TEST_SCOPE))return;if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});console.error('FAIL '+name+': '+e.message);process.exitCode=1;}}
async function fixture(width=390,js=true){const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',javaScriptEnabled:js});await protectThemeFixture(context);await context.addInitScript(()=>{window.inquiryQA={copies:[],emails:[]};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.inquiryQA.copies.push(value)}});window.addEventListener('click',event=>{const a=event.target.closest?.('a[href^="mailto:"]');if(a){if(!event.defaultPrevented)window.inquiryQA.emails.push(a.href);event.preventDefault();}});});const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));return{context,page};}
async function goto(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
try{
 if(baseline){const{context,page}=await fixture();
 await goto(page,'/guides');measurements.push({locale:'ko',width:390,articleY:(await page.locator('.library-guide').first().boundingBox()).y});await page.screenshot({path:`${output}/guides-390.png`});
 await check('baseline: guide return contract',async()=>assert.equal(await page.locator('[data-guide-tools-return]').count(),3));
 await goto(page,'/academy');await check('baseline: Academy two native browse anchors',async()=>assert.equal(await page.locator('nav[data-academy-browse] a').count(),2));
 await goto(page,'/support');await check('baseline: inquiry required body',async()=>assert.equal(await page.locator('#inquiry-template').getAttribute('aria-required'),'true'));
 await context.close();
 } else if(process.env.TEST_FINAL_CAPTURE==='1') {
 for(const {locale,width} of [{locale:'ko',width:390},{locale:'es',width:320}]){const{context,page}=await fixture(width),prefix=locale==='ko'?'':`/${locale}`;try{
 await goto(page,prefix+'/academy');await page.screenshot({path:`${output}/clean-academy-hero-${locale}-${width}.png`});await page.locator('nav[data-academy-browse]').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/clean-academy-browse-${locale}-${width}.png`});
 await goto(page,prefix+'/guides');measurements.push({locale,width,articleY:(await page.locator('.library-guide').first().boundingBox()).y});await page.screenshot({path:`${output}/clean-guides-first-${locale}-${width}.png`});await page.locator('[data-guide-tools-return]').first().scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/clean-guides-inline-return-${locale}-${width}.png`});
 await goto(page,prefix+'/support#inquiry');await page.locator('#inquiry-topic:not(:disabled)').waitFor();await page.locator('[data-inquiry-auto-subject]').scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/clean-inquiry-default-${locale}-${width}.png`});
 }finally{await context.close();}}
 await check('KO: nondefault query native guide jump retains all parameters',async()=>{const{context,page}=await fixture();try{await goto(page,'/guides?sort=title&view=grid');await page.waitForFunction(()=>document.querySelector('#guide-sort')?.value==='title');assert.ok(await page.locator('.library-guide').count()>6);const before=[...new URL(page.url()).searchParams];await page.locator('[data-guide-tools-return]').last().click();await page.waitForFunction(()=>location.hash==='#guide-search'&&document.activeElement?.id==='guide-search');const after=[...new URL(page.url()).searchParams];assert.deepEqual(after,before);measurements.push({nativeJumpQuery:{before,after,focus:await page.evaluate(()=>document.activeElement.id)}});}finally{await context.close();}});
 } else {
 const matrix=(process.env.TEST_LOCALES||'ko,en,es,id').split(',').flatMap(locale=>[1440,390,320].map(width=>({locale,width}))).concat(process.env.TEST_LOCALES?[]:[{locale:'zh-CN',width:390},{locale:'ja',width:390}]);
 for(const {locale,width} of matrix){const{context,page}=await fixture(width),prefix=locale==='ko'?'':`/${locale}`;
 await check(`${locale}@${width}: Academy native browse`,async()=>{
  await goto(page,prefix+'/academy?q=node');if(locale==='ko'&&width===390)await page.screenshot({path:`${output}/clean-final-academy-ko-390-hero.png`});const nav=page.locator('nav[data-academy-browse]');assert.equal(await nav.locator('a').count(),2);
  for(const id of ['academy-published-videos-title','curriculum-title']){const link=nav.locator(`a[href="#${id}"]`);assert.equal(await link.count(),1);await link.click();await page.waitForFunction(id=>location.hash==='#'+id&&document.activeElement?.id===id,id);assert.equal(new URL(page.url()).searchParams.get('q'),'node');const box=await page.locator('#'+id).boundingBox(),header=await page.locator('.site-header').boundingBox();assert.ok(box.y>=header.height-2&&box.y<900);}
  assert.ok(await page.locator('.academy-resume .button').isVisible());await page.screenshot({path:`${output}/academy-${locale}-${width}.png`});
 });
 await check(`${locale}@${width}: library compact tools and native return`,async()=>{
  await goto(page,prefix+'/guides');assert.equal(await page.locator('.library-guide').count(),19);assert.equal(await page.locator('[data-guide-tools-return]').count(),3);
  const y=(await page.locator('.library-guide').first().boundingBox()).y;measurements.push({locale,width,articleY:y});if(locale==='ko'&&width===390)assert.ok(y<=517.3125,`first article ${y} must improve >=20px`);
  for(const control of await page.locator('#guide-search,#guide-sort,.library-view button,#guide-filter-toggle').all()){if(!await control.isVisible())continue;const box=await control.boundingBox();assert.ok(box.height>=43.9&&box.width>=43.9,'44px controls');}
  const back=page.locator('[data-guide-tools-return]').last();assert.equal(await back.isVisible(),width<=900);
  if(width<=900){assert.equal(await back.getAttribute('href'),'#guide-search');await back.click();await page.waitForFunction(()=>document.activeElement?.id==='guide-search'&&location.hash==='#guide-search');}
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:`${output}/guides-${locale}-${width}.png`});
  await page.locator('#guide-search').fill('impossible-empty-fixture');await page.waitForFunction(()=>document.querySelectorAll('.library-guide').length===0);assert.equal(await page.locator('[data-guide-tools-return]').count(),0);
 });
 await check(`${locale}@${width}: inquiry required optional truthful title`,async()=>{
  await goto(page,prefix+'/support');await page.locator('#inquiry-topic:not(:disabled)').waitFor();
  for(const id of ['inquiry-subject','inquiry-template']){assert.equal(await page.locator('#'+id).getAttribute('aria-required'),'true');assert.equal(await page.locator('#'+id).getAttribute('required'),'');}
  assert.equal(await page.locator('#inquiry-situation').getAttribute('required'),null);assert.equal(await page.locator('[data-inquiry-auto-subject]').count(),1);
  const topic=page.locator('#inquiry-topic'),options=await topic.locator('option').evaluateAll(es=>es.map(e=>e.value));const initial=await page.locator('#inquiry-subject').inputValue();await topic.selectOption(options[1]);assert.notEqual(await page.locator('#inquiry-subject').inputValue(),initial);assert.equal(await page.locator('[data-inquiry-auto-subject]').count(),1);
  await page.locator('#inquiry-subject-details > summary').click();await page.locator('#inquiry-subject').fill('fixture custom title');assert.equal(await page.locator('[data-inquiry-auto-subject]').count(),0);assert.equal(await page.locator('[data-inquiry-subject-preview]').innerText(),'fixture custom title');await topic.selectOption(options[2]);assert.equal(await page.locator('#inquiry-subject').inputValue(),'fixture custom title');
  await page.locator('#inquiry-subject').fill('');await page.locator('#inquiry .copy-feedback-button').click();assert.equal(await page.locator('#inquiry-subject').getAttribute('aria-invalid'),'true');assert.equal(await page.locator('#inquiry-template').getAttribute('aria-invalid'),'true');
  await page.locator('#inquiry-subject').fill('fixture subject & ?');await page.locator('#inquiry-template').fill('fixture body & question?');const mail=new URL(await page.locator('#inquiry a[href^="mailto:"]').first().getAttribute('href'));assert.equal(mail.protocol,'mailto:');assert.equal(mail.searchParams.get('subject'),'fixture subject & ?');assert.ok(mail.searchParams.get('body').includes('fixture body & question?'));await page.locator('#inquiry .copy-feedback-button').click();await page.waitForFunction(()=>window.inquiryQA.copies.length===1);const copied=await page.evaluate(()=>window.inquiryQA.copies[0]);assert.ok(copied.includes('fixture subject & ?')&&copied.includes('fixture body & question?'));assert.equal(await page.evaluate(()=>window.inquiryQA.emails.length),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.locator('.inquiry-template').screenshot({path:`${output}/inquiry-${locale}-${width}.png`});
 });await context.close();
 }
 await check('KO: all library conditions/bookmarks/detail return',async()=>{const{context,page}=await fixture();try{
 await goto(page,'/guides');await page.evaluate(()=>localStorage.setItem('odyssey-osey-saved-guides-v1',JSON.stringify(['node-basics','node-purchase','node-conditions'])));
 const target='/guides?q=node&stage=nodes&topic=nodes&sort=updated&recent=1&saved=1&view=grid';await goto(page,target);await page.waitForFunction(()=>document.querySelector('#guide-search')?.value==='node');const ids=await page.locator('.library-guide').evaluateAll(es=>es.map(e=>e.dataset.guideId));assert.ok(ids.length>0);assert.equal(await page.locator('[data-guide-tools-return]').count(),0);const row=page.locator('.library-guide').first();await row.locator('h3 a').click();await page.locator('.guide-detail h1').waitFor();await page.waitForFunction(target=>document.querySelector('.guide-breadcrumb a')?.getAttribute('href')===target,target);await page.locator('.guide-breadcrumb a').click();await page.waitForFunction(()=>document.querySelector('#guide-search')?.value==='node');assert.equal(new URL(page.url()).pathname+new URL(page.url()).search,target);assert.deepEqual(await page.locator('.library-guide').evaluateAll(es=>es.map(e=>e.dataset.guideId)),ids);assert.equal(await page.locator('#guide-search').evaluate(e=>e===document.activeElement),false);
 }finally{await context.close();}});
 await check('KO: completed Academy action and no-JS native shortcuts',async()=>{const{context,page}=await fixture();try{await context.addInitScript(()=>localStorage.setItem('odyssey-osey-reading-progress-v1',JSON.stringify(['01','02','03','04','05','06','07','08'])));await goto(page,'/academy');await page.waitForFunction(()=>document.querySelector('.academy-resume .button')?.getAttribute('href')==='/start#participation-checklist');assert.equal(await page.locator('nav[data-academy-browse] a').count(),2);}finally{await context.close();}const f=await fixture(390,false);try{await goto(f.page,'/academy');await f.page.locator('nav[data-academy-browse] a[href="#curriculum-title"]').click();assert.equal(new URL(f.page.url()).hash,'#curriculum-title');}finally{await f.context.close();}});
 await check('KO: manual/system dark palette and approved image smoke',async()=>{for(const theme of ['dark','light','system']){const{context,page}=await fixture(390);try{await context.addInitScript(theme=>localStorage.setItem('odyssey-concept-theme',theme),theme);await page.emulateMedia({colorScheme:'dark'});await goto(page,'/academy');const colors=await page.evaluate(()=>({theme:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,images:[...document.querySelectorAll('main img')].map(e=>({src:e.getAttribute('src'),width:e.naturalWidth}))}));assert.ok(colors.images.every(e=>e.width>0));measurements.push({theme,colors});await page.screenshot({path:`${output}/academy-theme-${theme}.png`});}finally{await context.close();}}});
 assert.deepEqual(errors,[]);
 }
}finally{await browser.close();await fs.writeFile(`${output}/results.json`,JSON.stringify({base,engine,baseline,results,measurements,errors},null,2));}
