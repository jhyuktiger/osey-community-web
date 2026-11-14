import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse,pressKey} from './browser-engine.mjs';
import {revealInquirySubject} from './inquiry-fixture.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3003';
const origin=new URL(base).origin;
const output=path.resolve(process.env.TEST_REPORT_DIR||'test-results/inquiry-navigation-guard');
const locales=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',');
const results=[],errors=[];
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser();
async function check(name,run){
 if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;
 try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}
 catch(error){results.push({name,status:'FAIL',message:error.stack});console.error('FAIL '+name+': '+error.message);process.exitCode=1;}
}
try{
 for(const locale of locales){
  for(const width of (process.env.TEST_WIDTHS||'390,1440').split(',').map(Number)){
   const mobile=width<=760;
   const context=await browser.newContext({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',serviceWorkers:'block',extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}});
   await context.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());
    return url.origin===origin&&['GET','HEAD'].includes(request.method())&&!/^\/(?:api|cdn-cgi)(?:\/|$)/.test(url.pathname)&&request.resourceType()!=='media'
     ?route.continue():route.abort();
   });
   const page=await context.newPage();page.setDefaultTimeout(5000);
   page.on('pageerror',e=>errors.push(`${locale}@${width}: ${e.message}`));
   const prefix=locale==='ko'?'':`/${locale}`;
   const route=`${prefix}/support#inquiry`;
   const response=await navigateDocument(page,base+route,{waitUntil:'networkidle'});
   await assertDocumentResponse(response,route);
   await page.locator('#inquiry-topic:not(:disabled)').waitFor();
   const initialSubject=await page.locator('#inquiry-subject').inputValue();
   const openLanguage=async()=>{
    await page.locator('[data-language-switcher] summary').click();
    return page.locator(width<=760?'[data-language-dialog]':'[data-language-switcher]');
   };
   const modal=page.locator('#inquiry-leave-dialog');
   await check(`Stacked Escape preserves the underlying language picker and search ${locale}@${width}`,async()=>{
    const draft='Unsent private inquiry fixture';
    const message=page.locator('#inquiry-template');
    const progressKey='odyssey-osey-reading-progress-v1';
    const progress=JSON.stringify(['01','05']);
    await page.evaluate(({progressKey,progress})=>localStorage.setItem(progressKey,progress),{progressKey,progress});
    await message.fill(draft);

    const language=await openLanguage();
    const languageTrigger=page.locator('[data-language-switcher] summary');
    const languageLink=language.locator(`a[hreflang="${locale==='en'?'ko':'en'}"]`);
    const search=page.locator('#global-search-dialog');
    await languageLink.focus();
    await pressKey(page,'Enter');
    await modal.waitFor({state:'visible'});
    await pressKey(page,'Control+k');
    assert.equal(await search.isVisible(),false,'The search shortcut cannot cover the confirmation');
    await pressKey(page,'Escape');
    await modal.waitFor({state:'hidden'});
    assert.equal(await languageLink.isVisible(),true);
    assert.equal(await languageLink.evaluate(link=>link===document.activeElement),true);
    await pressKey(page,'Escape');
    await languageLink.waitFor({state:'hidden'});
    assert.equal(await languageTrigger.evaluate(trigger=>trigger===document.activeElement),true);

    const searchTrigger=page.locator('.global-search-toggle');
    const input=page.locator('#global-search-input');
    await searchTrigger.click();
    await input.fill('OneAI');
    const selected=await input.getAttribute('aria-activedescendant');
    assert.ok(selected);
    await pressKey(page,'Enter');
    await modal.waitFor({state:'visible'});
    await pressKey(page,'Control+k');
    assert.equal(await search.isVisible(),true,'The search shortcut cannot close the underlying search');
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'inquiry-keep-writing');
    await pressKey(page,'Escape');
    await modal.waitFor({state:'hidden'});
    assert.equal(await input.evaluate(element=>element===document.activeElement),true);
    assert.equal(await input.inputValue(),'OneAI');
    assert.equal(await input.getAttribute('aria-activedescendant'),selected);
    await pressKey(page,'Escape');
    await search.waitFor({state:'hidden'});
    assert.equal(await searchTrigger.evaluate(trigger=>trigger===document.activeElement),true);
    assert.equal(await message.inputValue(),draft);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),progressKey),progress);
    assert.equal(page.url(),base+route);
   });
   await check(`dirty language cancel preserves draft and preference ${locale}@${width}`,async()=>{
    await revealInquirySubject(page);
    await page.locator('#inquiry-subject').fill('Draft subject fixture');
    await page.locator('#inquiry-template').fill('Unsent private inquiry fixture');
    const before=await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage},historyLength:history.length}));
    const language=await openLanguage();
    const next=locale==='en'?'ko':'en';
    const anchor=language.locator(`a[hreflang="${next}"]`);
    await anchor.click();
    await modal.waitFor({state:'visible'});
    assert.equal(new URL(page.url()).pathname,prefix+'/support');
    assert.equal(await modal.getAttribute('aria-modal'),'true');
    await page.locator('#inquiry-keep-writing').click();
    assert.equal(await modal.isVisible(),false);
    assert.equal(await anchor.evaluate(el=>el===document.activeElement),true,'cancel returns to the still-open language picker');
    assert.equal(await page.locator('#inquiry-subject').inputValue(),'Draft subject fixture');
    assert.notEqual(await page.locator('#inquiry-subject-details').getAttribute('open'),null,'cancel preserves the open subject editor');
    assert.equal(await page.locator('#inquiry-template').inputValue(),'Unsent private inquiry fixture');
    assert.deepEqual(await page.evaluate(()=>({local:{...localStorage},session:{...sessionStorage},historyLength:history.length})),before,'cancel neither persists the draft nor changes language/history');
    await anchor.click();await modal.waitFor({state:'visible'});
    const bounds=await modal.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);
    for(const button of await modal.locator('button').all()){const rect=await button.boundingBox();assert.ok(rect.height>=44);}
    if(locale!=='ko')assert.doesNotMatch(await modal.innerText(),/[가-힣]/);
    await modal.screenshot({path:`${output}/guard-${locale}-${width}.png`});
    await pressKey(page,'Escape');
    assert.equal(await modal.isVisible(),false);
    assert.equal(await anchor.evaluate(el=>el===document.activeElement),true);
    // Close only the picker; leave the draft intact for the internal-link check.
    if(width<=760)await page.locator('[data-language-dialog] .icon-button, [data-language-dialog] button').first().click();
    else await page.locator('[data-language-switcher] summary').click();
   });
   await check(`same document and search Enter respect draft ${locale}@${width}`,async()=>{
    await page.locator('#inquiry-template').fill('Unsent private inquiry fixture');
    const faq=page.locator(`a[href="${prefix}/support#faq"],a[href="#faq"]`).first();
    await faq.click();assert.equal(await modal.isVisible(),false);
    await page.locator('.global-search-toggle').click();
    await page.locator('#global-search-input').fill('OneAI');
    await page.locator('#global-search-input').press('Enter');
    await modal.waitFor({state:'visible'});
    await page.locator('#inquiry-keep-writing').click();
    assert.equal(await page.locator('#global-search-dialog').isVisible(),true,'cancel retains the search overlay');
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'global-search-input','keyboard navigation resumes in the combobox');
    const selectedBefore=await page.locator('#global-search-input').getAttribute('aria-activedescendant');
    await page.keyboard.press('ArrowDown');
    assert.notEqual(await page.locator('#global-search-input').getAttribute('aria-activedescendant'),selectedBefore);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#inquiry-template').inputValue(),'Unsent private inquiry fixture');
   });
   if(width<=760)await check(`stacked picker resize releases scrolling ${locale}@${width}`,async()=>{
    const language=await openLanguage();
    await language.locator(`a[hreflang="${locale==='en'?'ko':'en'}"]`).click();
    await modal.waitFor({state:'visible'});
    await page.setViewportSize({width:1440,height:900});
    await page.waitForFunction(()=>!document.querySelector('[data-language-dialog]')?.open);
    await page.locator('#inquiry-keep-writing').click();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflow),'visible');
    assert.notEqual(await page.evaluate(()=>document.body.style.overflow),'hidden');
    assert.equal(await page.locator('[data-language-switcher] summary').evaluate(el=>el===document.activeElement),true);
    await page.setViewportSize({width,height:900});
   });
   await check(`browser refresh and confirmed language leave ${locale}@${width}`,async()=>{
    await page.locator('#inquiry-template').fill('Unsent private inquiry fixture');
    const prompt=page.waitForEvent('dialog');
    const reload=page.reload({waitUntil:'domcontentloaded'}).catch(()=>null);
    const native=await prompt;assert.equal(native.type(),'beforeunload');await native.dismiss();await reload;
    assert.equal(await page.locator('#inquiry-template').inputValue(),'Unsent private inquiry fixture');
    const language=await openLanguage();
    const next=locale==='en'?'ko':'en';
    await language.locator(`a[hreflang="${next}"]`).click();await modal.waitFor({state:'visible'});
    let extraPrompts=0;const dismiss=async dialog=>{extraPrompts++;await dialog.dismiss();};page.on('dialog',dismiss);
    await page.locator('#inquiry-leave-page').click();
    await page.waitForURL(url=>url.pathname===(next==='ko'?'':`/${next}`)+'/support');
    await page.locator('#inquiry-topic:not(:disabled)').waitFor();
    page.off('dialog',dismiss);assert.equal(extraPrompts,0,'leave confirms once, without a second unload prompt');
    assert.equal(await page.locator('#inquiry-template').inputValue(),'');
    assert.equal(await page.locator('#inquiry-subject-details').getAttribute('open'),null,'discarded draft returns to the compact auto subject');
    assert.equal(await page.evaluate(()=>localStorage.getItem('odyssey-osey-language-v1')),next);
    const stored=await page.evaluate(()=>JSON.stringify([{...localStorage},{...sessionStorage}]));
    assert.doesNotMatch(stored,/Unsent private inquiry fixture|Draft subject fixture/);
   });
   await check(`untouched composer does not block ${locale}@${width}`,async()=>{
    await revealInquirySubject(page);
    await page.locator('#inquiry-subject').fill(await page.locator('#inquiry-subject').inputValue());
    const before=page.url();const language=await openLanguage();
    const current=await page.locator('html').getAttribute('lang');
    await language.locator(`a[hreflang="${current==='en'?'ko':'en'}"]`).click();
    await page.waitForURL(url=>url.href!==before);
    assert.equal(await modal.isVisible(),false);
   });
   await context.close();
  }
 }
 assert.deepEqual(errors,[],'no browser runtime errors');
}finally{await browser.close();await fs.writeFile(`${output}/report.json`,JSON.stringify({base,results,errors},null,2));}
