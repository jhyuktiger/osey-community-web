import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey, scrollHorizontally } from './browser-engine.mjs';

const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3001';
const output=process.env.TEST_REPORT_DIR||'test-results/discovery-access/local-chrome';
const baseline=process.env.TEST_BASELINE==='1';
await fs.mkdir(output,{recursive:true});
const browser=await launchBrowser(),results=[],errors=[];
async function visit(page,route){await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));}
async function check(name,run){try{await run();results.push({name,status:'PASS'});console.log(`PASS ${name}`);}catch(error){results.push({name,status:'FAIL',message:error.stack});console.error(`FAIL ${name}: ${error.message}`);process.exitCode=1;}}
async function noOverflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);}
async function focusedVisible(page,id){
 if(id==='inquiry')id='inquiry-title';
 await page.waitForFunction(id=>document.activeElement?.id===id,id,{timeout:5000});
 await page.waitForFunction(id=>{const r=document.getElementById(id).getBoundingClientRect(),h=document.querySelector('.site-header').getBoundingClientRect();return r.y>=h.bottom-2&&r.y<innerHeight-30;},id,{timeout:5000});
}
async function activate(page,link,id,keyboard=false){
 if(keyboard){await link.focus();await pressKey(page,'Enter');}else await link.click();
 await page.waitForURL(url=>url.hash===`#${id}`);await focusedVisible(page,id);
}
try {
 if(baseline){
  const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'}),page=await context.newPage();
  for(const [route,selector,count] of [['/nodes','nav[aria-label="노드 안내 바로가기"] a',2],['/guides/node-basics','[data-guide-table-hint]:visible',1],['/support','nav[aria-label="도움말 바로가기"] a',3]])await check(`baseline ${route}`,async()=>{await visit(page,route);assert.equal(await page.locator(selector).count(),count);});
  await context.close();
 }else{
  for(const width of [1440,390,320]){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   await check(`${width}: node top jumps and compact sourced policy`,async()=>{
    await visit(page,'/nodes');
    const nav=page.getByRole('navigation',{name:'노드 안내 바로가기',exact:true});assert.equal(await nav.getByRole('link').count(),2);
    const links=await nav.locator('a').evaluateAll(as=>as.map(a=>({href:a.getAttribute('href'),height:a.getBoundingClientRect().height})));assert.deepEqual(links.map(a=>a.href),['#node-selection-title','#node-comparison-title']);assert.ok(links.every(a=>a.height>=44));
    assert.ok((await nav.boundingBox()).y+(await nav.boundingBox()).height<900,'task links arrive before scrolling');
    assert.equal(await page.locator('#node-reference-details').evaluate(el=>el.open),false,'supporting notices start folded after comparison');
    await page.locator('#node-reference-summary').click();
    const policy=page.locator('#node-policy'),details=policy.locator('details');assert.equal(await details.evaluate(el=>el.open),false);
    const visible=await policy.innerText();for(const value of ['2026.11.08','2026.11.01','연기','신규','25%','20%','ODYSSEY','BOT','현금'])assert.ok(visible.includes(value),value+' remains visible');
    assert.match(visible,/기존 조정 공고.*기타.*혜택.*유지/su);
    await page.screenshot({path:`${output}/nodes-${width}-top.png`});
    await details.locator('summary').focus();await pressKey(page,'Space');assert.equal(await policy.locator('tbody tr:visible').count(),2);
    assert.equal(await policy.locator('[data-policy-source]').getAttribute('href'),'/sources/odyssey-node-benefits-postponement-notice.jpg');
    assert.equal(await details.locator('a[href="/sources/odyssey-node-benefits-notice-2026-10-16.png"]').count(),1);
    await details.locator('summary').click();
    await activate(page,nav.getByRole('link',{name:'노드 선택',exact:true}),'node-selection-title',true);
    assert.equal(await page.getByRole('checkbox',{checked:true}).count(),2);
    await activate(page,nav.getByRole('link',{name:'선택한 노드 비교',exact:true}),'node-comparison-title');
    await page.screenshot({path:`${output}/nodes-${width}-comparison.png`});
    await activate(page,nav.getByRole('link',{name:'선택한 노드 비교',exact:true}),'node-comparison-title',true);
    await page.goBack();await focusedVisible(page,'node-selection-title');
    await page.goForward();await focusedVisible(page,'node-comparison-title');
    await visit(page,'/nodes?nodes=#node-comparison-title');await focusedVisible(page,'node-comparison-title');assert.ok(await page.getByText('비교할 노드를 선택해 주세요.',{exact:true}).isVisible());
    await noOverflow(page);
   });
   await check(`${width}: guide table exposes off-screen columns and responds to resize`,async()=>{
    await visit(page,'/guides/node-basics');const region=page.locator('.guide-table-scroll').first(),hint=page.locator('[data-guide-table-hint]').first();
    assert.equal(await region.locator('thead th').count(),4);
    const overflow=await region.evaluate(el=>el.scrollWidth>el.clientWidth+1);
    if(width<500){assert.ok(overflow);await hint.waitFor({state:'visible'});assert.match(await hint.innerText(),/오른쪽/u);
     await region.scrollIntoViewIfNeeded();await scrollHorizontally(page,region);await page.waitForFunction(()=>document.querySelector('.guide-table-scroll').scrollLeft>0);
     await region.evaluate(el=>el.scrollLeft=el.scrollWidth-el.clientWidth);await page.waitForFunction(()=>document.querySelector('[data-guide-table-hint]')?.textContent.includes('왼쪽'));
     assert.match(await hint.innerText(),/왼쪽/u);
     const last=await region.locator('thead th').last().boundingBox(),box=await region.boundingBox();assert.ok(last.x+last.width<=box.x+box.width+2);assert.match(await region.locator('thead th').last().innerText(),/OneAI/u);
     await region.evaluate(el=>el.scrollLeft=0);await page.waitForFunction(()=>document.querySelector('[data-guide-table-hint]')?.textContent.includes('오른쪽'));
    }else{assert.equal(overflow,false);assert.equal(await hint.isVisible(),false);}
    await region.scrollIntoViewIfNeeded();await page.screenshot({path:`${output}/guide-table-${width}.png`});await noOverflow(page);
    await page.setViewportSize({width:1440,height:900});await page.waitForFunction(()=>{const e=document.querySelector('.guide-table-scroll');return e.scrollWidth<=e.clientWidth+1;});await hint.waitFor({state:'hidden'});
    await page.setViewportSize({width:320,height:900});await hint.waitFor({state:'visible'});await noOverflow(page);
   });
   await check(`${width}: support task jumps retain draft and native destinations`,async()=>{
    await page.setViewportSize({width,height:900});await visit(page,'/support');
    const nav=page.getByRole('navigation',{name:'도움말 바로가기',exact:true});assert.equal(await nav.locator('a').count(),3);
    assert.deepEqual(await nav.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href'))),['#faq','#inquiry','#resources-title']);
    for(const a of await nav.locator('a').all())assert.ok((await a.boundingBox()).height>=44);
    assert.ok((await nav.boundingBox()).y+(await nav.boundingBox()).height<900);
    await page.screenshot({path:`${output}/support-${width}-top.png`});
    await activate(page,nav.getByRole('link',{name:'질문 검색',exact:true}),'faq',true);
    assert.notEqual(await page.locator('#faq-search').evaluate(e=>document.activeElement===e),true,'jump must not open mobile input keyboard');
    await activate(page,nav.getByRole('link',{name:'이메일 문의',exact:true}),'inquiry');
    const subject=page.getByRole('textbox',{name:'이메일 제목',exact:true}),body=page.getByRole('textbox',{name:'문의 본문',exact:true});
    await subject.fill('안내 페이지 질문');await body.fill('작성 중인 내용 유지 확인');
    await activate(page,nav.getByRole('link',{name:'공식 자료·링크 확인',exact:true}),'resources-title');
    await page.goBack();await focusedVisible(page,'inquiry');assert.equal(await subject.inputValue(),'안내 페이지 질문');assert.equal(await body.inputValue(),'작성 중인 내용 유지 확인');
    await activate(page,nav.getByRole('link',{name:'이메일 문의',exact:true}),'inquiry',true);
    for(const id of ['faq','resources-title','official-links','inquiry']){await page.goto('about:blank');await visit(page,`/support#${id}`);await focusedVisible(page,id);}
    await noOverflow(page);
   });
   await context.close();
  }
  await check('dark theme: new controls retain contrast, focus and compact layout',async()=>{
   const context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});await context.addInitScript(()=>localStorage.setItem('odyssey-concept-theme','dark'));const page=await context.newPage();
   for(const route of ['/nodes','/guides/node-basics','/support']){await visit(page,route);assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await noOverflow(page);
    if(route==='/nodes'){await page.locator('#node-reference-summary').click();await page.locator('#node-policy details summary').click();}
    if(route==='/guides/node-basics')await page.locator('.guide-table-scroll').scrollIntoViewIfNeeded();
    const axe=await new AxeBuilder({page}).include('main').withRules(['color-contrast','link-name','region','aria-valid-attr-value']).analyze();assert.deepEqual(axe.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)})),[]);
    await page.screenshot({path:`${output}/${route.split('/').filter(Boolean).join('-')}-dark.png`});
   }await context.close();
  });
  await check('without JavaScript: native task links, policy disclosure and all table columns remain available',async()=>{
   const context=await browser.newContext({viewport:{width:320,height:900},javaScriptEnabled:false}),page=await context.newPage();
   await visit(page,'/nodes');await page.getByRole('navigation',{name:'노드 안내 바로가기'}).getByRole('link',{name:'노드 선택',exact:true}).click();assert.equal(new URL(page.url()).hash,'#node-selection-title');
   await page.locator('#node-reference-summary').click();
   await page.locator('#node-policy details summary').click();assert.equal(await page.locator('#node-policy tbody tr:visible').count(),2);
   await visit(page,'/guides/node-basics');const table=page.locator('.guide-table-scroll');assert.equal(await table.locator('thead th').count(),4);await table.evaluate(el=>el.scrollLeft=el.scrollWidth);assert.ok(await table.evaluate(el=>el.scrollLeft>0));
   await visit(page,'/support');await page.getByRole('navigation',{name:'도움말 바로가기'}).getByRole('link',{name:'공식 자료·링크 확인',exact:true}).click();assert.equal(new URL(page.url()).hash,'#resources-title');await noOverflow(page);await context.close();
  });
  assert.deepEqual(errors,[]);
 }
} finally {await browser.close();await fs.writeFile(`${output}/results.json`,JSON.stringify({base,results,errors},null,2));}
