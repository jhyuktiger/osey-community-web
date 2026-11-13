import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse,waitForDocumentRequests} from './browser-engine.mjs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3001';
const locales=(process.env.TEST_LOCALES||'en,zh-CN,ja,es,id,vi').split(',');
const output=process.env.TEST_REPORT_DIR||'test-results/localization/browser';await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser();const results=[],errors=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(error){results.push({name,status:'FAIL',message:error.stack});console.error('FAIL '+name+': '+error.message);process.exitCode=1;}}
async function fixture(width){const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});await context.route('https://www.youtube-nocookie.com/embed/*',r=>r.fulfill({contentType:'text/html',body:'<html lang="en"><title>Player transport fixture</title><body>Player</body></html>'}));const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));return {page,context};}
async function go(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
async function fit(page){assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal page overflow');}
try{
 for(const locale of locales){
  const dict=JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`,'utf8'));const prefix='/'+locale;
  await check(`${locale}: full localized HTML, layout, metadata and original assets at390/1440`,async()=>{
   for(const width of [390,1440]){const {page,context}=await fixture(width);try{
    for(const route of ['', '/academy','/academy/01','/nodes','/staking','/guides','/support']){
     await go(page,prefix+route);assert.equal(await page.locator('html').getAttribute('lang'),locale);
     await fit(page);const body=await page.locator('main').innerText();assert.doesNotMatch(body,/[가-힣]/,'No unlocalized Korean main text');
     assert.ok(await page.locator('main h1').count()>0);assert.ok((await page.locator('main h1').innerText()).trim());
     if(!route){assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),`https://osey.app${prefix}`);assert.equal(await page.locator('link[rel=alternate][hreflang]').count(),8);assert.equal(await page.locator('img[src*="osey-home-academy-v3"]').count(),1);}
     if(route==='/academy')assert.equal(await page.locator('.academy-brand-visual img[src*="osey-academy-guide-seal-v2"]').count(),1);
    }
    await go(page,prefix);await page.screenshot({path:path.join(output,`${locale}-home-${width}.png`)});
    await go(page,prefix+'/academy');await page.screenshot({path:path.join(output,`${locale}-academy-${width}.png`)});
   }finally{await waitForDocumentRequests(page);await context.close();}}
  });
  await check(`${locale}: own-language search and English aliases keep translated result routes`,async()=>{
   const {page,context}=await fixture(390);try{
    for(const query of [dict['노드'],'node']){
     await go(page,`${prefix}/search?q=${encodeURIComponent(query)}`);
     await page.waitForFunction(()=>document.querySelectorAll('a.search-page-result').length>0);
     const hrefs=await page.locator('a.search-page-result').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
     assert.ok(hrefs.length>0);assert.ok(hrefs.every(href=>href.startsWith(prefix+'/')),JSON.stringify(hrefs));
    }
    await go(page,prefix+'/guides');await page.locator('#guide-search').fill(dict['노드']);
    assert.ok(await page.locator('.library-guide').count()>0);await fit(page);
   }finally{await waitForDocumentRequests(page);await context.close();}
  });
  await check(`${locale}: manual learning and bookmarks survive language switch; latest same-path query retained`,async()=>{
   const {page,context}=await fixture(1440);try{
    await go(page,prefix+'/academy/03');const read=page.getByRole('button',{name:dict['읽음으로 표시'],exact:true});await read.click();assert.equal(await page.getByRole('button',{name:dict['읽음 표시 취소'],exact:true}).getAttribute('aria-pressed'),'true');
    assert.ok((await page.evaluate(()=>JSON.parse(localStorage.getItem('odyssey-osey-reading-progress-v1')||'[]'))).includes('03'));
    await go(page,prefix+'/guides/node-basics');const save=page.locator('button[aria-pressed]').filter({has:page.locator('svg')}).first();
    // Use the dedicated bookmark class so unrelated reading controls are excluded.
    const bookmark=page.locator('[data-guide-bookmark="node-basics"]').first();await bookmark.click();
    assert.ok((await page.evaluate(()=>JSON.parse(localStorage.getItem('odyssey-osey-saved-guides-v1')||'[]'))).includes('node-basics'));
    await go(page,prefix+'/staking');await page.locator('label').filter({has:page.locator('input[name="staking-period"][value="540"]')}).click();await page.waitForURL(url=>url.searchParams.get('period')==='540');
    await page.locator('header details summary').click();
    const korean=page.locator('nav a[lang="ko"]').filter({visible:true});
    await korean.click();await page.waitForURL(url=>url.pathname==='/staking'&&url.searchParams.get('period')==='540');
    await go(page,'/academy/03');assert.equal(await page.getByRole('button',{name:'읽음 표시 취소',exact:true}).getAttribute('aria-pressed'),'true');
    await go(page,'/guides/node-basics');assert.ok((await page.evaluate(()=>JSON.parse(localStorage.getItem('odyssey-osey-saved-guides-v1')||'[]'))).includes('node-basics'));
   }finally{await waitForDocumentRequests(page);await context.close();}
  });
  await check(`${locale}: inquiry prefilled mailto stays manual and safe; mobile language links are reachable`,async()=>{
   const {page,context}=await fixture(320);try{
    await go(page,prefix+'/support#inquiry');await page.waitForFunction(()=>document.activeElement?.id==='inquiry-title');await fit(page);
    const mail=page.locator('.inquiry-template a[href^="mailto:"]').first();assert.equal(await mail.count(),1);
    const url=new URL(await mail.getAttribute('href'));assert.equal(url.pathname,'0sey7ya@gmail.com');assert.ok(url.searchParams.get('subject'));assert.ok(url.searchParams.get('body'));assert.doesNotMatch(url.searchParams.get('subject')+url.searchParams.get('body'),/[가-힣]/);
    await page.locator('header [data-language-switcher] > summary').click();const sheet=page.locator('dialog[data-language-dialog]');await sheet.waitFor({state:'visible'});const languages=sheet.locator('a[hreflang]');assert.equal(await languages.count(),7);assert.ok(await languages.last().isVisible());await fit(page);
    await page.screenshot({path:path.join(output,`${locale}-menu-320.png`)});
   }finally{await waitForDocumentRequests(page);await context.close();}
  });
 }
 await check('no browser runtime errors',async()=>assert.deepEqual(errors,[]));
}finally{await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify({base,results,errors},null,2));}
