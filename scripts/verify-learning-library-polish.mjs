import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';
const guideCount = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')).length;
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3001';
const output=process.env.TEST_REPORT_DIR||'test-results/learning-library-polish/local-chrome';
const baseline=process.env.TEST_BASELINE==='1';
const readKey='odyssey-osey-reading-progress-v1',ids=['01','02','03','04','05','06','07','08'];
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser(),results=[],errors=[],measurements=[];
async function goto(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
async function check(name,run){try{await run();results.push({name,status:'PASS'});console.log(`PASS ${name}`);}catch(error){results.push({name,status:'FAIL',message:error.stack});console.error(`FAIL ${name}: ${error.message}`);process.exitCode=1;}}
async function overflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);}
async function toolbar(page,width){
 const rects=await page.locator('.library-count,#guide-sort,.library-view').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return{selector:el.id||el.className,x:r.x,y:r.y,width:r.width,height:r.height};}));
 const [count,sort,view]=rects;measurements.push({width,rects});
 if(width<=600){assert.ok(sort.y>=count.y+count.height-1,'count occupies first row');assert.ok(Math.abs(sort.y-view.y)<2,'sort and view stay grouped on the second row');}
 assert.equal(await page.locator('#guide-filter-panel .library-recent').count(),1,'recent updates belongs to the filter panel');
 assert.equal(await page.locator('.library-recent').isVisible(),width>900,'recent filtering follows the existing disclosure');
 const boxes=await page.locator('#guide-sort,.library-view button').evaluateAll(els=>els.map(el=>({h:el.getBoundingClientRect().height,w:el.getBoundingClientRect().width})));assert.ok(boxes.every(b=>b.h>=44&&b.w>=44));
 await overflow(page);
}
try{
 if(baseline){const context=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'}),page=await context.newPage();await check('320: intentional two-row toolbar',async()=>{await goto(page,'/guides');await toolbar(page,320);});await context.close();}
 else{
  for(const width of [1440,390,320]){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   await context.addInitScript(({readKey,ids})=>{if(localStorage.getItem(readKey)===null)localStorage.setItem(readKey,JSON.stringify(ids));},{readKey,ids});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   await check(`${width}: completed learning leads to the checklist without rewriting progress`,async()=>{
    await goto(page,'/academy');
    const primary=page.locator('.academy-resume .button');await primary.waitFor();await page.waitForFunction(()=>document.querySelector('.academy-resume .button')?.getAttribute('href')==='/start#participation-checklist');
    assert.equal(await primary.innerText(),'참여 전 확인 목록 읽기');assert.equal(await page.locator('.academy-resume').getByText('8편 읽음',{exact:true}).count(),1);
    assert.equal(await page.getByRole('link',{name:'첫 이야기 다시 읽기',exact:true}).getAttribute('href'),'/academy/01#lesson-summary');
    assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),readKey),ids);
    await page.screenshot({path:`${output}/academy-complete-${width}.png`});
    await primary.focus();await pressKey(page,'Enter');await page.waitForURL(base+'/start#participation-checklist');await page.waitForFunction(()=>document.activeElement?.id==='participation-checklist');
    const heading=await page.locator('#participation-checklist').boundingBox(),header=await page.locator('.site-header').boundingBox();assert.ok(heading.y>=header.height-1&&heading.y<850);
    assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),readKey),ids);
    await page.goBack();await page.waitForURL(base+'/academy');assert.equal(await page.locator('.academy-resume .button').getAttribute('href'),'/start#participation-checklist');
    await goto(page,'/academy/08');await page.getByRole('button',{name:'읽음 표시 취소',exact:true}).click();await page.locator('.back-link').click();await page.waitForURL(base+'/academy');await page.waitForFunction(()=>document.querySelector('.academy-resume .button')?.getAttribute('href')==='/academy/08#lesson-summary');
    assert.ok(!(await page.locator('.academy-resume').innerText()).includes('8편 읽음'));assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).length,readKey),7);await overflow(page);
   });
   await check(`${width}: library controls, metadata and bookmark stay readable and usable`,async()=>{
    await goto(page,'/guides');await toolbar(page,width);assert.equal(await page.locator('.library-guide').count(),guideCount);
    const article=page.locator('.library-guide').first(),kind=article.locator('.library-guide-kind');
    if(width<=600){assert.equal(await kind.isVisible(),false);const meta=await article.locator('.library-guide-meta').evaluate(e=>parseFloat(getComputedStyle(e).fontSize));assert.ok(meta>=12.8,'date and reading time remain legible');
     const heights=await page.locator('.library-list .library-guide').evaluateAll(es=>es.slice(0,8).map(e=>e.getBoundingClientRect().height));const average=heights.reduce((a,b)=>a+b,0)/heights.length;measurements.push({width,rowHeights:heights,average});assert.ok(average<(width===390?245:280),'compact rows retain readable content');
    }else assert.ok(await kind.isVisible(),'desktop type/stage presentation retained');
    await page.screenshot({path:`${output}/guides-${width}-top.png`});await article.scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/guides-${width}-rows.png`});
    await page.locator('#guide-sort').focus();await pressKey(page,'Tab');assert.equal(await page.getByRole('button',{name:'목록으로 보기',exact:true}).evaluate(e=>e===document.activeElement),true);await pressKey(page,'Tab');assert.equal(await page.getByRole('button',{name:'카드로 보기',exact:true}).evaluate(e=>e===document.activeElement),true);
    await pressKey(page,'Enter');await page.waitForFunction(()=>document.querySelector('.library-results')?.classList.contains('library-grid'));await overflow(page);await page.getByRole('button',{name:'목록으로 보기',exact:true}).click();
    const mark=page.locator('.library-guide').first().locator('[data-guide-bookmark]');assert.ok((await mark.innerText()).includes('나중에 읽기'));assert.ok((await mark.boundingBox()).height>=44);await mark.click();assert.equal(await mark.getAttribute('aria-pressed'),'true');
    await page.locator('#guide-search').fill('node');await page.waitForFunction(()=>new URL(location.href).searchParams.get('q')==='node');const english=await page.locator('.library-guide').evaluateAll(es=>es.map(e=>e.dataset.guideId));assert.ok(english.length>0&&english.length<guideCount);await page.locator('#guide-search').fill('노드');await page.waitForFunction(()=>new URL(location.href).searchParams.get('q')==='노드');assert.deepEqual(await page.locator('.library-guide').evaluateAll(es=>es.map(e=>e.dataset.guideId)),english);await page.selectOption('#guide-sort','title');await page.waitForFunction(()=>new URL(location.href).searchParams.get('sort')==='title');assert.equal(new URL(page.url()).searchParams.get('q'),'노드');await overflow(page);
   });
   await context.close();
  }
  await check('dark mobile and enlarged text: layout remains usable without hiding controls',async()=>{
   const context=await browser.newContext({viewport:{width:320,height:900},reducedMotion:'reduce'});await context.addInitScript(({readKey,ids})=>{localStorage.setItem('odyssey-concept-theme','dark');localStorage.setItem(readKey,JSON.stringify(ids));},{readKey,ids});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
   for(const route of ['/academy','/guides']){await goto(page,route);await overflow(page);const axe=await new AxeBuilder({page}).include('main').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);await page.screenshot({path:`${output}/${route.slice(1)}-320-dark.png`});}
   await page.addStyleTag({content:'html{font-size:200% !important}'});await page.selectOption('#guide-sort','updated');await overflow(page);const sortText=await page.locator('#guide-sort').evaluate(e=>{const s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d');c.font=s.font;return{available:e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),needed:c.measureText(e.selectedOptions[0].text).width};});assert.ok(sortText.available>=sortText.needed,'enlarged selected sort label must remain readable');measurements.push({width:320,textScale:200,sortText});for(const control of await page.locator('#guide-sort,.library-view button').all())assert.ok(await control.isVisible());await page.locator('#guide-filter-toggle').click();const recent=page.locator('#guide-filter-panel .library-recent');assert.ok(await recent.isVisible());const recentBox=await recent.boundingBox();assert.ok(recentBox.width>=44&&recentBox.height>=44);await page.screenshot({path:`${output}/guides-320-text200.png`});await context.close();
  });
  await check('no JavaScript: guide list retains titles, dates and bookmark guidance',async()=>{
   const context=await browser.newContext({viewport:{width:320,height:900},javaScriptEnabled:false}),page=await context.newPage();await goto(page,'/guides');assert.equal(await page.locator('.library-guide h3').count(),guideCount);assert.equal(await page.locator('.library-guide time:visible').count(),guideCount);await toolbar(page,320);await context.close();
  });
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close();await fs.writeFile(`${output}/results.json`,JSON.stringify({base,results,errors,measurements},null,2));}
