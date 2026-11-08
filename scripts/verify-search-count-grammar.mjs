import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse} from './browser-engine.mjs';
import {guideCountSummary,viewResultsLabel,selectedFilterCountLabel,resultCountLabel,faqCountLabel} from '../src/i18n/search-count-labels.ts';
const guideCount = JSON.parse(await fs.readFile(new URL('../src/data/guides.json', import.meta.url), 'utf8')).length;
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3003';
const output=path.resolve(process.env.TEST_REPORT_DIR||'test-results/inquiry-guard-filter-counts/counts');
const results=[],errors=[];
await fs.mkdir(output,{recursive:true});const browser=await launchBrowser();
try{
 for(const locale of (process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',')){
  const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});
  await context.addInitScript(()=>localStorage.setItem('odyssey-osey-saved-guides-v1','["node-basics"]'));
  const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
  const prefix=locale==='ko'?'':`/${locale}`;
  try{
   for(const [query,count] of [['?saved=1',1],['?saved=1&q=unmatched-zzzzz',0],['',guideCount]]){
    await assertDocumentResponse(await navigateDocument(page,base+prefix+'/guides'+query,{waitUntil:'networkidle'}));
    await page.waitForFunction(count=>document.querySelectorAll('.library-guide').length===count,count);
    assert.equal(await page.locator('#guide-results-count').innerText(),guideCountSummary(locale,count,guideCount));
    const toggle=page.locator('#guide-filter-toggle');await toggle.click();
    assert.equal(await toggle.getAttribute('aria-label'),selectedFilterCountLabel(locale,query?1:0));
    assert.equal(await page.locator('#guide-filter-panel > button').last().innerText(),viewResultsLabel(locale,count));
   }
   await page.locator('#guide-filter-panel > button').last().click();
   await page.locator('.global-search-toggle').click();
   for(const q of ['unmatched-zzzzz','OneAI']){
    await page.locator('#global-search-input').fill(q);
    const count=await page.locator('#global-search-results > a').count();
    assert.equal(await page.locator('.global-search-count').innerText(),resultCountLabel(locale,count,count===24));
   }
   await page.keyboard.press('Escape');
   await assertDocumentResponse(await navigateDocument(page,base+prefix+'/support#faq',{waitUntil:'networkidle'}));
   for(const q of ['unmatched-zzzzz','']){
    await page.locator('#faq-search').fill(q);
    const label=await page.locator('.faq-count').innerText();
    const count=Number(label.match(/\d+/)?.[0]);
    assert.equal(label,faqCountLabel(locale,count));
    if(q)assert.equal(count,0);else assert.ok(count>1);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   results.push({locale,status:'PASS'});console.log('PASS localized count integration '+locale);
  }catch(error){results.push({locale,status:'FAIL',message:error.stack});console.error('FAIL '+locale+': '+error.message);process.exitCode=1;}
  finally{await context.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();await fs.writeFile(`${output}/report.json`,JSON.stringify({base,results,errors},null,2));}
