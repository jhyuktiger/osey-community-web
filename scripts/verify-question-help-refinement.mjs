import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, pressKey, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
import { assertLocalThemeFixture, protectThemeFixture } from './theme-qa-safety.mjs';
import { LOCALES, localePath } from '../src/i18n/locales.ts';

const base=(process.env.TEST_BASE_URL||'http://127.0.0.1:7608').replace(/\/$/,'');
assertLocalThemeFixture(base);
const origin=new URL(base).origin, engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const locales=(process.env.TEST_LOCALES||LOCALES.join(',')).split(',');
assert.ok(locales.every(value=>LOCALES.includes(value)));
const pattern=process.env.TEST_CASE_PATTERN?new RegExp(process.env.TEST_CASE_PATTERN):null;
const output=path.resolve(process.env.TEST_REPORT_DIR||`test-results/question-help-refinement/${engine}`);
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
async function inquiry(page,locale,width){
 await go(page,locale,'/support#inquiry');
 const topic=page.locator('#inquiry-topic');await page.locator('#inquiry-topic:enabled').waitFor();
 const scope=page.locator('[data-inquiry-scope]');
 assert.equal(await scope.count(),1,'Topic selection must have nearby scope guidance');
 assert.equal(await scope.getAttribute('id'),'inquiry-topic-scope');
 assert.equal(await topic.getAttribute('aria-describedby'),'inquiry-topic-scope');
 assert.equal(await scope.getAttribute('data-scope-kind'),'content');
 assert.equal(await scope.locator('a').count(),0);
 await topic.selectOption({label:label(locale,'노드')});
 assert.equal(await scope.getAttribute('data-scope-kind'),'official');
 const notice=await scope.innerText();assert.ok(notice.length>35);
 if(locale!=='ko')assert.ok(!/[가-힣]/u.test(notice),'Native translated scope');
 const handoff=scope.locator('a[href="#official-links"]');assert.equal(await handoff.count(),1);assert.ok((await handoff.boundingBox()).height>=44);
 const positions=await scope.evaluate(scope=>{const before=document.getElementById('inquiry-topic').getBoundingClientRect(),after=document.querySelector('#inquiry-subject-details').getBoundingClientRect(),box=scope.getBoundingClientRect();return{afterTopic:box.top>=before.bottom-1,beforeSubject:box.bottom<=after.top+1};});
 assert.ok(positions.afterTopic&&positions.beforeSubject,JSON.stringify(positions));
 await page.locator('#inquiry-template').fill('Local synthetic draft.');
 const subject=await page.locator('[data-inquiry-subject-preview]').innerText();
 await handoff.focus();await pressKey(page,'Enter');
 await page.waitForURL(url=>url.hash==='#official-links');
 assert.equal(await page.locator('#inquiry-template').inputValue(),'Local synthetic draft.');
 assert.equal(await page.locator('[data-inquiry-subject-preview]').innerText(),subject);
 assert.equal(await page.locator('dialog[open]').count(),0,'Same-document handoff keeps draft without discard dialog');
 await topic.selectOption({label:label(locale,'프로젝트')});
 assert.equal(await scope.getAttribute('data-scope-kind'),'content');
 assert.equal(await scope.locator('a').count(),0);
 assert.equal(await page.locator('#inquiry-template').inputValue(),'Local synthetic draft.');
 await topic.selectOption({label:label(locale,'계정·도움')});
 assert.equal(await scope.getAttribute('data-scope-kind'),'official');
 await topic.scrollIntoViewIfNeeded();await fit(page,'#inquiry');
 if(width===390||locale==='ko')await screenshot(page,'inquiry');
}
async function contextualInquiry(page,locale){
 await go(page,locale,'/support?inquiry=guide-node-basics#inquiry');
 await page.locator('#inquiry-topic:enabled').waitFor();
 const scope=page.locator('[data-inquiry-scope]');
 await page.locator('[data-inquiry-context]').waitFor();
 assert.equal(await scope.getAttribute('data-scope-kind'),'official','Context chooses matching topic and scope');
 await page.locator('#inquiry-template').fill('Local contextual draft.');
 const originalTitle=await page.locator('[data-inquiry-context] summary').innerText();
 await page.locator('#inquiry-topic').selectOption({label:label(locale,'프로젝트')});
 assert.equal(await scope.getAttribute('data-scope-kind'),'content');
 assert.equal(await page.locator('[data-inquiry-context] summary').innerText(),originalTitle);
 await page.locator('[data-inquiry-context-remove]').click();
 assert.equal(await page.locator('[data-inquiry-context]').count(),0);
 assert.equal(await page.locator('#inquiry-template').inputValue(),'Local contextual draft.');
 assert.equal(await page.locator('#inquiry-topic').evaluate(e=>e===document.activeElement),true);
 await fit(page,'#inquiry');
}
await fs.mkdir(output,{recursive:true});
try{
 browser=await launchBrowser();report.browser={engine:browser.browserType().name(),version:browser.version()};
 for(const locale of locales)for(const width of [390,1440])await check(`${locale}-${width}-inquiry`,{width},page=>inquiry(page,locale,width));
 for(const locale of locales.filter(x=>['ko','es','vi'].includes(x)))await check(`${locale}-390-context`,{width:390},page=>contextualInquiry(page,locale));
 if(locales.includes('ko'))await check('ko-320-dark-inquiry',{width:320,theme:'dark'},page=>inquiry(page,'ko',320));
 await Promise.all(diagnostics);assert.deepEqual(report.errors,[]);assert.deepEqual(report.transportErrors,[]);
 assert.deepEqual(report.blocked.filter(x=>['mutation','API-or-telemetry'].includes(x.reason)),[],'No collection or draft submission');
}catch(error){report.errors.push({case:activeCase,kind:'fatal',message:error.stack});process.exitCode=1;}
finally{if(browser)await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:report.results.length,passed:report.results.filter(x=>x.status==='PASS').length,errors:report.errors.length,transportErrors:report.transportErrors.length}));}
