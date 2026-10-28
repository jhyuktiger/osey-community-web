import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { LOCALES, localePath } from '../src/i18n/locales.ts';
import { faqs } from '../src/data/faq-catalog.ts';
import { beginnerLearningSummaries } from '../src/data/beginner-learning-summary.ts';
import { lessons } from '../src/data/academy.ts';

const base=(process.env.TEST_BASE_URL||'http://127.0.0.1:7603').replace(/\/$/,'');
assertLocalThemeFixture(base);
const origin=new URL(base).origin, engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const locales=(process.env.TEST_LOCALES||LOCALES.join(',')).split(',');
assert.ok(locales.every(value=>LOCALES.includes(value)));
const pattern=process.env.TEST_CASE_PATTERN?new RegExp(process.env.TEST_CASE_PATTERN):null;
const output=path.resolve(process.env.TEST_REPORT_DIR||`test-results/support-learning-refinement/${engine}`);
const dictionaries=Object.fromEntries(await Promise.all(locales.filter(x=>x!=='ko').map(async locale=>[locale,JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`,'utf8'))])));
const label=(locale,text)=>locale==='ko'?text:dictionaries[locale][text]||text;
const report={base,engine,locales,results:[],measurements:[],screenshots:[],errors:[],blocked:[],requestFailures:[],transportErrors:[],limits:['Loopback viewport emulation; no physical device, real media playback or public service mutation.','Local privacy/theme fixtures and source-defined native controls only.']};
let browser, activeCase='setup';
const diagnostics=[];
function policy(url,method,resource){
 if(!['GET','HEAD'].includes(method))return'mutation';
 if(/\/api(?:\/|$)/i.test(url.pathname)||/cloudflareinsights|google-analytics|googletagmanager/i.test(url.hostname+url.pathname)||/^\/cdn-cgi\/rum(?:\/|$)/i.test(url.pathname))return'API-or-telemetry';
 if(url.origin!==origin||resource==='media'||/\.pdf$/i.test(url.pathname))return'external-or-media';
 return null;
}
for(const suffix of ['/api','/api?x=1','/api/usage','/vi/api'])assert.equal(policy(new URL(suffix,base),'GET','fetch'),'API-or-telemetry');
assert.equal(policy(new URL('/search?q=/api',base),'GET','document'),null);
assert.equal(policy(new URL('/',base),'POST','fetch'),'mutation');
assert.equal(policy(new URL('https://example.com'), 'GET','document'),'external-or-media');
async function screenshot(page,name,selector){
 if(process.env.TEST_SCREENSHOTS==='0')return;
 const file=path.join(output,`${activeCase}-${name}.png`);
 if(selector)await page.locator(selector).first().screenshot({path:file,animations:'disabled'});
 else await page.screenshot({path:file,animations:'disabled'});
 report.screenshots.push(file);
}
async function fit(page,selector='main'){
 const value=await page.locator(selector).evaluateAll(elements=>{
  const violations=[];
  function visible(e){for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p),r=p.getBoundingClientRect();if(s.display==='none'||s.visibility==='hidden'||p.matches('.sr-only')||(r.width<=2&&r.height<=2&&/hidden|clip/.test(s.overflow)))return false;}return Boolean(e.getClientRects().length);}
  for(const root of elements){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while((node=walker.nextNode())){if(!node.textContent.trim()||!visible(node.parentElement))continue;const range=document.createRange();range.selectNodeContents(node);const scroll=node.parentElement.closest('.node-comparison-scroll,.guide-table-scroll,.filter-pills,.library-categories');if(!scroll&&[...range.getClientRects()].some(r=>r.width>0&&(r.left< -2||r.right>innerWidth+2)))violations.push(node.textContent.trim().slice(0,100));}}
  return{roots:elements.length,viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,violations};
 });
 report.measurements.push({case:activeCase,kind:'visible-text-fit',value});
 assert.ok(value.roots>0&&value.documentWidth<=value.viewport+1&&value.violations.length===0,JSON.stringify(value));
}
async function go(page,locale,route){
 const response=await navigateDocument(page,base+localePath(route,locale),{waitUntil:'domcontentloaded'});
 await assertDocumentResponse(response,route);
 assert.equal(await page.locator('html').getAttribute('lang'),locale);
 await page.waitForFunction(()=>document.fonts.status==='loaded',null,{timeout:5000});
}
async function check(name,options,fn){
 if(pattern&&!pattern.test(name))return;
 activeCase=name;
 const context=await browser.newContext({viewport:{width:options.width||390,height:900},colorScheme:options.theme||'light',reducedMotion:'reduce',javaScriptEnabled:options.javaScriptEnabled!==false,serviceWorkers:'block',acceptDownloads:false});
 const blockedRequests=new WeakSet();let page,primary;
 try{
  await protectThemeFixture(context);
  if(options.theme)await context.addInitScript(theme=>{try{localStorage.setItem('odyssey-concept-theme',theme);}catch{}},options.theme);
  await context.route('**/*',route=>{
   const request=route.request(),url=new URL(request.url()),method=request.method(),reason=policy(url,method,request.resourceType());
   if(!reason)return route.continue();
   const inert=method==='GET'&&request.isNavigationRequest()&&url.origin==='https://www.youtube-nocookie.com'&&/^\/embed\/[A-Za-z0-9_-]+$/.test(url.pathname);
   report.blocked.push({case:activeCase,url:url.href,method,reason,inert});
   if(!inert)blockedRequests.add(request);
   return inert?route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local inert video transport</title>'}):route.abort('blockedbyclient');
  });
  page=await context.newPage();page.setDefaultTimeout(5000);
  page.on('pageerror',error=>report.errors.push({case:name,kind:'pageerror',message:error.stack}));
  page.on('response',response=>{if(new URL(response.url()).origin===origin&&response.status()>=400)report.errors.push({case:name,kind:'HTTP',url:response.url(),status:response.status()});});
  page.on('requestfailed',request=>{
   const row={case:name,url:request.url(),method:request.method(),resource:request.resourceType(),failure:request.failure()?.errorText,policyBlocked:blockedRequests.has(request),javaScriptDisabled:options.javaScriptEnabled===false,rsc:request.headers().rsc==='1',prefetch:request.headers()['next-router-prefetch']==='1'};report.requestFailures.push(row);
   diagnostics.push(request.response().then(response=>{row.status=response?.status()||null;row.successfulHeadProbe=row.method==='HEAD'&&row.status===200&&row.failure==='net::ERR_ABORTED';row.cancelledPrefetch=row.method==='GET'&&row.resource==='fetch'&&row.rsc&&row.prefetch&&/\/__next\.[^/]+\.txt$/.test(new URL(row.url).pathname)&&row.status===200&&row.failure==='net::ERR_ABORTED';row.disabledScript=row.javaScriptDisabled&&row.method==='GET'&&row.resource==='script'&&row.status===null&&row.failure==='csp'&&new URL(row.url).origin===origin&&/^\/_next\/static\/chunks\/[^/]+\.js$/.test(new URL(row.url).pathname);if(!row.policyBlocked&&!row.successfulHeadProbe&&!row.cancelledPrefetch&&!row.disabledScript)report.transportErrors.push(row);}).catch(error=>report.errors.push({case:name,kind:'diagnostic',message:error.stack})));
  });
  await fn(page);
 }catch(error){primary=error;if(page&&!page.isClosed())try{await screenshot(page,'FAIL');}catch(capture){report.errors.push({case:name,kind:'failure-capture',message:capture.stack});}}
 finally{
  try{if(page&&!page.isClosed())await waitForDocumentRequests(page);}catch(error){report.errors.push({case:name,kind:'drain',message:error.stack});primary||=error;}
  try{await context.close();}catch(error){report.errors.push({case:name,kind:'context-close',message:error.stack});primary||=error;}
  report.results.push({name,status:primary?'FAIL':'PASS',...(primary?{message:primary.stack}: {})});
  if(primary)process.exitCode=1;
  console.log(`${primary?'FAIL':'PASS'} ${name}${primary?': '+primary.message:''}`);
 }
}
async function support(page,locale,width){
 await go(page,locale,'/support');await page.locator('#faq-search:enabled').waitFor();
 const tools=page.locator('details:has(.faq-categories)');assert.equal(await tools.count(),1,'One source-defined native topic disclosure');
 assert.equal(await tools.evaluate(e=>e.open),false,'Topic controls are secondary on initial HTML');
 assert.equal(await page.locator('.faq-item').count(),8);
 const top=await page.locator('.faq-item summary').first().evaluate(e=>e.getBoundingClientRect().top+scrollY);
 report.measurements.push({case:activeCase,kind:'first-question',top});
 if(locale==='ko'&&width===390)assert.ok(top<=800,`First question top ${top} exceeds800`);
 assert.ok((await tools.locator('summary').boundingBox()).height>=44);
 await fit(page);
 if(width===390||locale==='ko'&&width===1440)await screenshot(page,'entry');
 if(width!==390)return;
 if(locale==='ko'){
  await page.locator('#faq-search').fill('출금');
  const ids=await page.locator('.faq-item').evaluateAll(es=>es.map(e=>e.id));
  assert.deepEqual(ids.slice(0,2),['qa-reward-withdrawal','qa-staking-principal-release']);
  report.measurements.push({case:activeCase,kind:'withdrawal-order',ids});
  await page.locator('#faq-search').fill('');
 }
 await tools.locator('summary').focus();await pressKey(page,'Enter');assert.equal(await tools.evaluate(e=>e.open),true);
 await page.getByRole('group',{name:label(locale,'FAQ 카테고리'),exact:true}).getByRole('button',{name:label(locale,'노드'),exact:true}).click();
 assert.equal(await page.locator('.faq-item').count(),faqs.filter(f=>f.group==='노드').length);
 assert.ok((await tools.locator('summary').innerText()).includes(label(locale,'노드')),'Selected topic remains discoverable');
 await fit(page,'#faq');
 await tools.locator('summary').click();assert.equal(await tools.evaluate(e=>e.open),false);
 assert.ok((await tools.locator('summary').innerText()).includes(label(locale,'노드')));
 assert.equal(await page.locator('a[href="#inquiry"]').count(),1);
 assert.equal(await page.locator('#inquiry-template').isEnabled(),true);
}
async function lesson(page,locale,id,width){
 await go(page,locale,`/academy/${id}`);
 await page.locator('[data-academy-lesson-footer][data-continuation-mode="video"]').waitFor();
 const summary=page.locator(`[data-beginner-summary="${id}"]`);
 assert.equal(await summary.count(),1,'Plain answer/example/scope scaffold exists');
 const expected=beginnerLearningSummaries[id];assert.ok(expected);
 assert.ok((await summary.innerText()).includes(label(locale,expected.answer)));
 assert.ok((await summary.innerText()).includes(label(locale,expected.scope)));
 assert.equal(await summary.locator('h3').innerText(),label(locale,'예를 들어'));
 const details=page.locator('[data-technical-details]');assert.equal(await details.evaluate(e=>e.open),false);
 await details.locator('summary').click();
 assert.ok((await details.innerText()).includes(label(locale,lessons.find(x=>x.id===id).summary)),'Original detailed paragraph remains available');
 await fit(page,'.lesson-body');await details.locator('summary').click();
 if(width===390)await screenshot(page,'plain-summary',`[data-beginner-summary="${id}"]`);
 if(id==='08'){
  const terminals=page.locator('[data-video-terminal]');assert.equal(await terminals.count(),2);
  for(const terminal of await terminals.all()){
   const action=terminal.locator(`a[href="${localePath('/start#participation-checklist',locale)}"]`);
   assert.equal(await action.count(),1);assert.equal(await action.isVisible(),true);
   assert.ok((await action.boundingBox()).height>=44);assert.ok((await terminal.innerText()).includes(label(locale,'전체 영상 보기')));
   const bounds=await action.evaluate(link=>{const span=link.querySelector('span'),box=link.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(span);return{width:box.width,height:box.height,inside:[...range.getClientRects()].every(r=>r.left>=box.left-1&&r.right<=box.right+1)};});
   report.measurements.push({case:activeCase,kind:'terminal-label-bounds',bounds});assert.ok(bounds.inside,'Long terminal label stays inside its action');
  }
  await fit(page,'[data-video-terminal]');
  if(width===390)await screenshot(page,'terminal','[data-video-terminal]');
 }else assert.equal(await page.locator('[data-video-terminal]').count(),0,'Earlier video retains normal continuation');
}
await fs.mkdir(output,{recursive:true});
try{
 browser=await launchBrowser();report.browser={engine:browser.browserType().name(),version:browser.version()};
 for(const locale of locales){
  for(const width of [320,390,1440])await check(`${locale}-${width}-support`,{width},page=>support(page,locale,width));
  if(['ko','es','vi'].includes(locale))await check(`${locale}-768-support`,{width:768},page=>support(page,locale,768));
  for(const id of ['07','08'])await check(`${locale}-390-lesson${id}`,{width:390},page=>lesson(page,locale,id,390));
  await check(`${locale}-320-lesson08`,{width:320},page=>lesson(page,locale,'08',320));
  if(locale!=='ko')await check(`${locale}-1440-lesson08`,{width:1440},page=>lesson(page,locale,'08',1440));
  if(['es','vi'].includes(locale))await check(`${locale}-768-lesson08`,{width:768},page=>lesson(page,locale,'08',768));
 }
 if(locales.includes('ko')){
  for(const id of ['07','08'])await check(`ko-1440-lesson${id}`,{width:1440},page=>lesson(page,'ko',id,1440));
  await check('ko-390-dark-support',{theme:'dark'},async page=>{await support(page,'ko',390);assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');});
  await check('ko-390-dark-lesson08',{theme:'dark'},page=>lesson(page,'ko','08',390));
  await check('ko-390-nojs-support',{javaScriptEnabled:false},async page=>{await go(page,'ko','/support');const fallback=page.locator('[data-faq-fallback]');await fallback.locator(':scope > summary').click();assert.equal(await page.locator('.faq-item:visible').count(),faqs.length);await fit(page,'#faq');});
  await check('ko-390-nojs-lesson08',{javaScriptEnabled:false},async page=>{await go(page,'ko','/academy/08');assert.equal(await page.locator('[data-beginner-summary="08"]').count(),1);const terminal=page.locator('[data-video-terminal]').first();assert.equal(await terminal.locator('a[href="/start#participation-checklist"]').isVisible(),true);await fit(page,'.lesson-body');});
 }
 await Promise.all(diagnostics);
 assert.deepEqual(report.errors,[],'No runtime/HTTP/cleanup errors');assert.deepEqual(report.transportErrors,[],'No unclassified forwarded request failures');
 assert.deepEqual(report.blocked.filter(x=>['mutation','API-or-telemetry'].includes(x.reason)),[],'No API or mutation attempts from protected local fixtures');
}catch(error){report.errors.push({case:activeCase,kind:'fatal',message:error.stack});process.exitCode=1;}
finally{if(browser)try{await browser.close();}catch(error){report.errors.push({case:activeCase,kind:'browser-close',message:error.stack});process.exitCode=1;}await fs.writeFile(path.join(output,'results.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:report.results.length,passed:report.results.filter(x=>x.status==='PASS').length,failed:report.results.filter(x=>x.status==='FAIL').length,errors:report.errors.length,transportErrors:report.transportErrors.length}));}
