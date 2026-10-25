import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {selectTheme} from './native-theme-driver.mjs';
import {launchBrowser,navigateDocument,assertDocumentResponse,waitForDocumentRequests} from './browser-engine.mjs';
import {assertLocalThemeFixture,protectThemeFixture} from './theme-qa-safety.mjs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:7594';assertLocalThemeFixture(base);
const engine=process.env.TEST_BROWSER_ENGINE||'chromium',baseline=process.env.TEST_BASELINE==='1';
const out=process.env.TEST_REPORT_DIR||`test-results/beginner-reading/${baseline?'baseline':engine}`;await fs.mkdir(out,{recursive:true});
const browser=await launchBrowser(),results=[],errors=[];let activeCase='setup';
async function fixture(width=390,scheme='light',js=true,init,initArg){const context=await browser.newContext({viewport:{width,height:900},colorScheme:scheme,reducedMotion:'reduce',javaScriptEnabled:js});await protectThemeFixture(context);if(init)await context.addInitScript(init,initArg);const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push({case:activeCase,url:page.url(),message:e.message}));return{context,page};}
async function go(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
async function close({context,page}){await waitForDocumentRequests(page);await context.close();}
async function check(name,fn){if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;activeCase=name;try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',message:e.message});process.exitCode=1;console.error('FAIL '+name+': '+e.message);}}
async function fits(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');}
async function capture(page,name){await fits(page);await page.screenshot({path:`${out}/${name}.png`});}
async function reload(page){await waitForDocumentRequests(page);await page.reload({waitUntil:'networkidle'});}
try{
 if(baseline){await check('natural overview resume retains its chosen sequence',async()=>{const f=await fixture();try{await go(f.page,'/academy/02?learning=overview#lesson-summary');await go(f.page,'/');const recent=f.page.locator('.home-recent-learning');await recent.waitFor();assert.equal(await recent.getAttribute('href'),'/academy/02?learning=overview#lesson-summary');}finally{await close(f);}});}
 else{
 const provenance=JSON.parse(await fs.readFile('assets/brand/osey-academy-guide-seal-v2-provenance.json','utf8'));
 const matrix=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',').map(locale=>({locale,width:390,scheme:'light'}));
 if(!process.env.TEST_LOCALES)matrix.push({locale:'ko',width:1440,scheme:'light'},{locale:'ko',width:1440,scheme:'dark'},{locale:'ko',width:390,scheme:'dark'},{locale:'es',width:320,scheme:'light'},{locale:'id',width:320,scheme:'light'});
 for(const{locale,width,scheme}of matrix)await check(`${locale}@${width}-${scheme}: plain content and topic-aware continuation`,async()=>{
  const f=await fixture(width,scheme),{page,context}=f,prefix=locale==='ko'?'':`/${locale}`,name=`${locale}-${width}-${scheme}`;
  try{
   await go(page,prefix+'/');assert.equal(await page.locator('html').getAttribute('lang'),locale);assert.equal(await page.locator('html').getAttribute('data-theme'),scheme);
   const card=page.locator('[data-home-academy] a.hero-feature');assert.equal(await card.getAttribute('href'),prefix+'/academy/01?learning=overview#lesson-summary');
   const portrait=page.locator('[data-home-academy] img');await portrait.evaluate(e=>e.decode());const src=await portrait.evaluate(e=>e.currentSrc),expected=provenance.outputs.find(x=>new URL(src).pathname===x.file.replace(/^public/,''));assert.ok(expected);assert.equal(createHash('sha256').update(await(await context.request.get(src)).body()).digest('hex'),expected.sha256);
   await go(page,prefix+'/academy');assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),prefix+'/academy/01?learning=overview#lesson-summary');
   await page.locator('.academy-resume a.button').click();await page.waitForURL('**'+prefix+'/academy/01?learning=overview#lesson-summary');
   for(const[id,step,next]of [['01','1','02'],['02','2','05'],['05','3',null]]){
    const heading=page.locator('header#lesson-summary[data-reading-heading]');await heading.waitFor();await page.waitForFunction(()=>document.activeElement?.id==='lesson-summary');
    const stage=heading.locator('[data-reading-stage="overview"]');await stage.waitFor();assert.equal(await stage.getAttribute('data-reading-step'),step);assert.equal(await stage.getAttribute('data-reading-total'),'3');
    const rect=await heading.boundingBox(),bottom=await page.locator('.site-header').evaluate(e=>e.getBoundingClientRect().bottom);assert.ok(rect.y>=bottom+6,'reading heading clears sticky header');assert.ok(rect.height<280,'focus target is a concise heading');
    assert.ok((await heading.locator('h2').innerText()).length>8);assert.equal(await page.locator(`[data-beginner-summary="${id}"]`).count(),1);assert.equal(await page.locator('[data-technical-details]').evaluate(e=>e.open),false);
    assert.equal(await page.locator('.lesson-pagination').count(),0);assert.equal(await page.locator('[data-video-navigation]').count(),0);
    await capture(page,name+'-reading-'+id);
    await page.locator('[data-technical-details] > summary').click();assert.equal(await page.locator('[data-technical-details]').evaluate(e=>e.open),true);assert.ok((await page.locator('[data-technical-details]').innerText()).length>80);await page.locator('[data-technical-details] > summary').click();
    if(id==='05'){const policy=page.locator('[data-node-policy-change]');assert.equal(await policy.locator('ul li').count(),2);assert.equal((await policy.innerText()).match(/25%\s*→\s*20%/g)?.length,2);assert.equal(await policy.locator('a[target="_blank"]').count(),1);assert.equal(await policy.evaluate(e=>Boolean(e.closest('details'))),false);}
    assert.equal(await page.evaluate(()=>localStorage.getItem('odyssey-osey-academy-resume-v1')),id);
    assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('odyssey-osey-academy-resume-context-v1'))).topic,'overview');
    const nav=page.locator('[data-learning-path="overview"]');if(next){assert.equal(await nav.locator('[data-learning-path-next]').getAttribute('href'),prefix+`/academy/${next}?learning=overview#lesson-summary`);await nav.locator('[data-learning-path-next]').click();await page.waitForURL('**'+prefix+`/academy/${next}?learning=overview#lesson-summary`);}else assert.equal(await nav.locator('[data-learning-path-finish]').getAttribute('href'),prefix+'/start#participation-checklist');
   }
   await go(page,prefix+'/');assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),prefix+'/academy/05?learning=overview#lesson-summary');await fits(page);
  }finally{await close(f);}
 });
 await check('KO: natural Home and Academy resume, reload, next05 and three-guide completion',async()=>{
  const f=await fixture();try{const{page}=f;
   await go(page,'/academy/02?learning=overview#lesson-summary');await page.locator('[data-reading-stage="overview"]').waitFor();await reload(page);
   await go(page,'/');await page.locator('.home-recent-learning[data-learning-resume="overview"]').waitFor();assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),'/academy/02?learning=overview#lesson-summary');
   await page.locator('.home-recent-learning').click();await page.waitForURL('**/academy/02?learning=overview#lesson-summary');await page.locator('[data-reading-stage="overview"]').waitFor();
   await go(page,'/academy');assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),'/academy/02?learning=overview#lesson-summary');await page.locator('.academy-resume a.button').click();
   await page.locator('.reading-progress button').click();await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');await go(page,'/');assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),'/academy/05?learning=overview#lesson-summary');
   await go(page,'/academy');assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),'/academy/05?learning=overview#lesson-summary');
   for(const id of ['01','05']){await go(page,`/academy/${id}?learning=overview#lesson-summary`);await page.locator('.reading-progress button').click();await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');}
   await go(page,'/academy');assert.match(await page.locator('.academy-resume').innerText(),/3편 읽음/);assert.doesNotMatch(await page.locator('.academy-resume').innerText(),/8편 읽음/);assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),'/start#participation-checklist');
   assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('odyssey-osey-reading-progress-v1'))),['01','02','05']);await go(page,'/');assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),'/start#participation-checklist');await capture(page,'ko-path-complete');
  }finally{await close(f);}
 });
 await check('KO: bare video clears older topic and specialist sequence remains',async()=>{
  const f=await fixture();try{const{page}=f;await go(page,'/academy/02?learning=overview#lesson-summary');await page.locator('[data-reading-stage="overview"]').waitFor();
   await go(page,'/academy/02#video-06');await page.locator('[data-video-navigation]').first().waitFor();await page.waitForFunction(()=>localStorage.getItem('odyssey-osey-academy-resume-context-v1')===null);assert.equal(await page.locator('[data-reading-stage]').count(),0);await go(page,'/');assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),'/academy/02#lesson-summary');
   await go(page,'/academy/05?learning=nodes#lesson-summary');await page.locator('[data-reading-stage="nodes"]').waitFor();await go(page,'/academy');assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),'/academy/05?learning=nodes#lesson-summary');await page.locator('.academy-resume a.button').click();await page.locator('.reading-progress button').click();await page.waitForFunction(()=>document.querySelector('.reading-progress button')?.getAttribute('aria-pressed')==='true');await go(page,'/academy');assert.equal(await page.locator('.academy-resume a.button').getAttribute('href'),'/guides/node-basics?learning=nodes');
  }finally{await close(f);}
 });
 await check('KO: legacy and rejected saved contexts fall back safely',async()=>{
  for(const saved of [null,'{bad','{"id":"01","topic":"overview"}','{"id":"02","topic":"overview","href":"https://bad.example"}']){const f=await fixture(390,'light',true,({resume,context})=>{localStorage.setItem('odyssey-osey-academy-resume-v1',resume);if(context)localStorage.setItem('odyssey-osey-academy-resume-context-v1',context);},{resume:'02',context:saved});try{await go(f.page,'/academy');assert.equal(await f.page.locator('.academy-resume a.button').getAttribute('href'),'/academy/02#lesson-summary');}finally{await close(f);}}
 });
 await check('KO: translated reading context, language sheet, menu and themes',async()=>{
  const f=await fixture();try{const{page}=f;await go(page,'/academy/02?learning=overview#lesson-summary');const before=await page.locator('.header-inner').boundingBox();await page.locator('header [data-language-switcher]>summary').click();await page.locator('#language-dialog[open]').waitFor();const after=await page.locator('.header-inner').boundingBox();assert.equal(after.x,before.x);assert.equal(after.width,before.width);
   await page.locator('#language-dialog a[hreflang="en"]').click();await page.waitForURL('**/en/academy/02?learning=overview#lesson-summary');await page.locator('[data-reading-stage="overview"][data-reading-step="2"]').waitFor();await go(page,'/en/');assert.equal(await page.locator('.home-recent-learning').getAttribute('href'),'/en/academy/02?learning=overview#lesson-summary');
   await selectTheme(page,'dark');await fits(page);await page.setViewportSize({width:1440,height:900});await selectTheme(page,'light');await fits(page);
  }finally{await close(f);}
 });
 await check('KO: search bookmarks and retained OneAI technical terms',async()=>{
  const f=await fixture();try{const{page}=f;await go(page,'/search?q=EP.06');assert.ok(await page.locator('main a[href*="video-06"]').count()>0);await go(page,'/guides?q=node');const bookmark=page.locator('.library-guide button').first();await bookmark.click();assert.equal(await bookmark.getAttribute('aria-pressed'),'true');
   await go(page,'/academy/02?learning=overview#lesson-summary');const technical=page.locator('[data-technical-details]');await technical.locator('summary').click();const text=await technical.innerText();for(const term of ['Free','Plus','Pro','20','200'])assert.ok(text.includes(term),`technical source retains ${term}`);await capture(page,'ko-technical-open');
  }finally{await close(f);}
 });
 await check('no-JS: actual topic SSR heading and native technical disclosure',async()=>{
  for(const locale of ['ko','es']){const f=await fixture(390,'light',false),prefix=locale==='ko'?'':`/${locale}`;try{await go(f.page,prefix+'/academy/02?learning=overview#lesson-summary');const heading=f.page.locator('header#lesson-summary');assert.ok((await heading.locator('h2').innerText()).includes('OneAI'));assert.equal(await f.page.locator('[data-beginner-summary="02"]').count(),1);const technical=f.page.locator('[data-technical-details]');assert.equal(await technical.evaluate(e=>e.open),false);await technical.locator('summary').click();assert.equal(await technical.evaluate(e=>e.open),true);await fits(f.page);}finally{await close(f);}}
 });
 }
 assert.ok(results.length>0,'No test case matched.');assert.deepEqual(errors,[]);
}finally{await browser.close();await fs.writeFile(`${out}/results.json`,JSON.stringify({base,engine,baseline,results,errors,limitations:['Loopback active fixtures only; telemetry, external media and writes blocked.','Viewport emulation; no actual first-time-human or physical-phone study.']},null,2));}
