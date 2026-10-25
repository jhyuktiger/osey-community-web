import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {selectTheme} from './native-theme-driver.mjs';
import {launchBrowser,navigateDocument,assertDocumentResponse,waitForDocumentRequests} from './browser-engine.mjs';
import {assertLocalThemeFixture,protectThemeFixture} from './theme-qa-safety.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:7593';
assertLocalThemeFixture(base);
const engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const baseline=process.env.TEST_BASELINE==='1';
const out=process.env.TEST_REPORT_DIR||`test-results/beginner-flow/${baseline?'baseline':engine}`;
await fs.mkdir(out,{recursive:true});
const browser=await launchBrowser(),results=[],errors=[],images=[];
let activeCase='setup';
const provenance=JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json','utf8'));
async function fixture(width=390,scheme='light',js=true){
 const context=await browser.newContext({viewport:{width,height:900},colorScheme:scheme,reducedMotion:'reduce',javaScriptEnabled:js});
 await protectThemeFixture(context);const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push({case:activeCase,url:page.url(),message:e.message}));return{context,page};
}
async function go(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
async function check(name,fn){if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;try{activeCase=name;await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});process.exitCode=1;console.error('FAIL '+name+': '+e.message);}}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');}
async function screenshot(page,name){await fits(page);await page.screenshot({path:`${out}/${name}.png`});}
try{
 if(baseline){await check('new first explanation is available before topic choice',async()=>{const{context,page}=await fixture();try{await go(page,'/start');assert.equal(await page.locator('[data-beginner-intro]').count(),1);assert.equal(await page.locator('[data-topic-disclosure]').getAttribute('open'),null);}finally{await waitForDocumentRequests(page);await context.close();}});}
 else{
 const matrix=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',').map(locale=>({locale,width:390,scheme:'light'}));
 if(!process.env.TEST_LOCALES)matrix.push({locale:'ko',width:1440,scheme:'light'},{locale:'ko',width:1440,scheme:'dark'},{locale:'ko',width:390,scheme:'dark'},{locale:'es',width:320,scheme:'light'},{locale:'id',width:320,scheme:'light'});
 for(const{locale,width,scheme}of matrix)await check(`${locale}@${width}-${scheme}: orientation and three-step continuation`,async()=>{
  const{context,page}=await fixture(width,scheme),prefix=locale==='ko'?'':`/${locale}`,name=`${locale}-${width}-${scheme}`;
  try{
   await go(page,prefix+'/');assert.equal(await page.locator('html').getAttribute('lang'),locale);assert.equal(await page.locator('html').getAttribute('data-theme'),scheme);
   const lead=await page.locator('.hero-lead').innerText();assert.ok(lead.includes('ODYSSEY')&&lead.includes('OSEY'));
   const portrait=page.locator('[data-home-academy] img');await portrait.evaluate(e=>e.decode());const src=await portrait.evaluate(e=>e.currentSrc);const expected=provenance.outputs.find(x=>new URL(src).pathname===x.file.replace(/^public/,''));assert.ok(expected);const bytes=await(await context.request.get(src)).body();const hash=createHash('sha256').update(bytes).digest('hex');assert.equal(hash,expected.sha256);images.push({name,hash});
   await screenshot(page,name+'-home');await page.locator('.hero-actions a').first().click();await page.waitForURL('**'+prefix+'/start');await page.locator('[data-beginner-start]').waitFor();
   assert.equal(await page.locator('[data-beginner-intro] li').count(),3);assert.equal(await page.locator('[data-beginner-intro] a').count(),1);assert.equal(await page.locator('[data-beginner-start]').getAttribute('href'),prefix+'/academy/01?learning=overview#lesson-summary');
   assert.equal(await page.locator('[data-topic-disclosure]').evaluate(e=>e.open),false);
   const first=(await page.locator('[data-beginner-intro] h3').first().boundingBox());assert.ok(first.y<600,'concrete explanation appears early');await screenshot(page,name+'-start');
   await page.locator('[data-beginner-start]').click();await page.waitForURL('**'+prefix+'/academy/01?learning=overview#lesson-summary');
   for(const[id,next]of [['01','02'],['02','05'],['05',null]]){
    const nav=page.locator('[data-learning-path="overview"]');await nav.waitFor();await page.waitForFunction(()=>document.querySelectorAll('[data-video-navigation]').length===0);
    assert.equal(await page.locator('[data-video-navigation]').count(),0);assert.equal(await page.locator('.lesson-pagination').count(),0);
    const details=page.locator('[data-lesson-details]');assert.equal(await details.evaluate(e=>e.open),false);await details.locator('summary').click();assert.ok(await details.locator('a').count()>0);await details.locator('summary').click();
    if(id==='01'){
     const read=page.locator('.reading-progress button');await read.click();await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');
     assert.ok(JSON.parse(await page.evaluate(()=>localStorage.getItem('odyssey-osey-reading-progress-v1'))).includes('01'));assert.equal(await page.locator('.lesson-next-step').count(),0);
    }
    await nav.scrollIntoViewIfNeeded();await screenshot(page,name+'-next-'+id);
    if(next){assert.equal(await nav.locator('[data-learning-path-next]').count(),1);assert.equal(await nav.locator('[data-learning-path-next]').getAttribute('href'),`${prefix}/academy/${next}?learning=overview#lesson-summary`);await nav.locator('[data-learning-path-next]').click();await page.waitForURL('**'+prefix+`/academy/${next}?learning=overview#lesson-summary`);}
    else{assert.equal(await nav.locator('[data-learning-path-next]').count(),0);assert.equal(await nav.locator('[data-learning-path-finish]').getAttribute('href'),prefix+'/start#participation-checklist');await nav.locator('[data-learning-path-finish]').click();await page.waitForFunction(()=>document.activeElement?.id==='participation-checklist');}
   }
   assert.ok(JSON.parse(await page.evaluate(()=>localStorage.getItem('odyssey-osey-reading-progress-v1'))).includes('01'));await fits(page);
  }finally{await waitForDocumentRequests(page);await context.close();}
 });
 await check('KO: explicit topic restoration, native keyboard disclosure and history',async()=>{
  const{context,page}=await fixture();try{
   await go(page,'/start');const details=page.locator('[data-topic-disclosure]'),summary=details.locator('summary');await summary.focus();await page.keyboard.press('Enter');assert.equal(await details.evaluate(e=>e.open),true);
   await page.locator('[data-learning-topic="nodes"]').click();await page.waitForURL('**/start?topic=nodes#learning-interests');assert.equal(await details.evaluate(e=>e.open),true);
   await page.locator('[data-learning-topic="ods"]').click();await page.waitForURL('**/start?topic=ods#learning-interests');await summary.click();assert.equal(await details.evaluate(e=>e.open),false);
   await page.goBack();await page.waitForFunction(()=>document.querySelector('[data-topic-disclosure]')?.open===true&&document.querySelector('[data-learning-topic="nodes"]')?.getAttribute('aria-pressed')==='true');
   await page.goForward();await page.waitForFunction(()=>document.querySelector('[data-learning-topic="ods"]')?.getAttribute('aria-pressed')==='true');
   for(const topic of ['overview','nodes','ods','staking','rewards','oneai']){await go(page,`/start?topic=${topic}#learning-interests`);assert.equal(await details.evaluate(e=>e.open),true);assert.equal(await page.locator(`[data-learning-topic="${topic}"]`).getAttribute('aria-pressed'),'true');}
   for(const query of ['topic=bad','topic=nodes&topic=ods']){await go(page,'/start?'+query);assert.equal(await details.evaluate(e=>e.open),false);}
  }finally{await waitForDocumentRequests(page);await context.close();}
 });
 await check('KO: direct video and specialist flow retain original navigation',async()=>{
  const{context,page}=await fixture();try{
   for(const route of ['/academy/01#video-01','/academy/01?learning=overview&learning=overview','/academy/05?learning=nodes#lesson-summary']){
    await go(page,route);await page.locator('[data-video-navigation]').first().waitFor();assert.ok(await page.locator('[data-video-navigation]').count()>0);await fits(page);
   }
   await go(page,'/academy/01#video-01');const next=page.locator('[data-video-navigation] a').last();assert.equal(await next.getAttribute('href'),'/academy/05#video-02');
   await go(page,'/academy/02?learning=overview#lesson-summary');await page.locator('[data-learning-path="overview"]').waitFor();await page.locator('[data-learning-path-return]').click();await page.waitForFunction(()=>document.querySelector('[data-topic-disclosure]')?.open===true);
  }finally{await waitForDocumentRequests(page);await context.close();}
 });
 await check('KO: search, bookmarks and local reading IDs still work',async()=>{
  const{context,page}=await fixture();try{
   await go(page,'/search?q=EP.06');assert.ok(await page.locator('main a[href*="video-06"]').count()>0);
   await go(page,'/guides?q=node');await page.locator('.library-guide').first().waitFor();const before=await page.locator('.library-guide').count();assert.ok(before>0);const bookmark=page.locator('.library-guide button').first();await bookmark.click();assert.equal(await bookmark.getAttribute('aria-pressed'),'true');
   await go(page,'/academy/01?learning=overview#lesson-summary');const read=page.locator('.reading-progress button');await read.click();await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');await waitForDocumentRequests(page);await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');
  }finally{await waitForDocumentRequests(page);await context.close();}
 });
 await check('KO: menu, language sheet geometry and theme preserve guided context',async()=>{
  const{context,page}=await fixture();try{
   await go(page,'/');await page.locator('#menu-toggle').click();await page.locator('#mobile-navigation').waitFor();await page.locator('#mobile-navigation a[href="/"]').click();await page.locator('#mobile-navigation').waitFor({state:'detached'});
   await go(page,'/academy/02?learning=overview#lesson-summary');await page.locator('[data-learning-path="overview"]').waitFor();
   const before=await page.locator('.header-inner').evaluate(e=>({x:e.getBoundingClientRect().x,width:e.getBoundingClientRect().width}));
   await page.locator('header [data-language-switcher] > summary').click();await page.locator('#language-dialog[open]').waitFor();
   const after=await page.locator('.header-inner').evaluate(e=>({x:e.getBoundingClientRect().x,width:e.getBoundingClientRect().width}));assert.deepEqual(after,before);
   await page.locator('#language-dialog a[hreflang="en"]').click();await page.waitForURL('**/en/academy/02?learning=overview#lesson-summary');assert.equal(await page.locator('html').getAttribute('lang'),'en');await page.locator('[data-learning-path="overview"]').waitFor();
   await page.locator('#menu-toggle').click();await selectTheme(page,'dark');await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');await page.keyboard.press('Escape');await page.locator('#mobile-navigation').waitFor({state:'detached'});
   await waitForDocumentRequests(page);await page.setViewportSize({width:1440,height:900});await selectTheme(page,'light');await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');assert.equal(new URL(page.url()).searchParams.get('learning'),'overview');await fits(page);
  }finally{await waitForDocumentRequests(page);await context.close();}
 });
 await check('KO: no-JS initial explanation and native disclosures',async()=>{
  const{context,page}=await fixture(390,'light',false);try{await go(page,'/start');assert.equal(await page.locator('[data-beginner-intro] li').count(),3);await page.locator('[data-topic-disclosure] summary').click();assert.equal(await page.locator('[data-topic-disclosure]').evaluate(e=>e.open),true);await page.locator('[data-beginner-start]').click();assert.equal(new URL(page.url()).pathname,'/academy/01');assert.equal(new URL(page.url()).hash,'#lesson-summary');}finally{await waitForDocumentRequests(page);await context.close();}
 });
 assert.deepEqual(errors,[]);
 }
 assert.ok(results.length>0,'No test case matched; refusing empty success.');
}finally{await browser.close();await fs.writeFile(`${out}/results.json`,JSON.stringify({base,engine,baseline,results,errors,images,limitations:['Active tests run only on loopback with telemetry/media blocked.','Viewport emulation; no physical-device or first-time human comprehension study.']},null,2));}
