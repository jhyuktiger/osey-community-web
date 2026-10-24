import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { launchBrowser, navigateDocument, waitForDocumentRequests, pressKey } from './browser-engine.mjs';
const engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:7580');
assert.ok(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname) && base.username === '' && base.password === '', 'Focus fixtures require a local loopback HTTP preview');
const browser=await launchBrowser();
const context=await browser.newContext({viewport:{width:1440,height:950},reducedMotion:'reduce',extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}});
await context.addInitScript(()=>{Object.defineProperty(navigator,'doNotTrack',{get:()=> '1'});Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});});
await context.route('**/*',r=>{const q=r.request();return !['GET','HEAD'].includes(q.method())||/google-analytics|googletagmanager|cloudflareinsights|\/api\/(usage|presence)|\/cdn-cgi\/rum|youtube.*\/embed\//u.test(q.url())?r.abort():r.continue();});
const page=await context.newPage();page.setDefaultTimeout(10000);
const target='/guides?q=node&topic=nodes&sort=title&view=grid';
const out=[];
await fs.mkdir('test-results/guide-focus',{recursive:true});
async function ready(){await waitForDocumentRequests(page);await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
async function snapshot(label){out.push(await page.evaluate(label=>{const e=document.activeElement;const row=document.querySelector('[data-guide-id="node-purchase"]');return{label,url:location.href,scrollY,focused:{tag:e?.tagName,id:e?.id,href:e?.getAttribute('href'),text:e?.textContent?.trim().slice(0,110),top:e?.getBoundingClientRect().top},rowTop:row?.getBoundingClientRect().top};},label));}
try{
 await navigateDocument(page,new URL(target, base).href);await ready();
 const result=page.locator('[data-guide-id="node-purchase"] h3 a');await result.waitFor();await result.scrollIntoViewIfNeeded();await page.evaluate(()=>scrollBy(0,document.querySelector('[data-guide-id="node-purchase"]').getBoundingClientRect().top-210));await ready();
 await result.focus();await snapshot('original focused result');await pressKey(page,'Enter');await page.locator('.guide-detail h1').waitFor();await ready();
 await page.locator('#guide-related a').focus();await pressKey(page,'Enter');await page.waitForURL('**/guides/node-basics?**');await ready();
 await page.locator('.guide-bottom a').focus();await pressKey(page,'Enter');await page.waitForURL('**/guides?**');await page.locator('[data-guide-id="node-purchase"]').waitFor();await ready();
 await snapshot('returned before next Tab');
 assert.equal(await result.evaluate(e=>document.activeElement===e),true,'Explicit multi-hop return focuses original title');
 assert.ok(Math.abs(await page.locator('[data-guide-id="node-purchase"]').evaluate(e=>e.getBoundingClientRect().top)-210)<3,'Original row offset restored');await page.screenshot({path:`test-results/guide-focus/${engine}-return-before-tab.png`});
 await pressKey(page,'Tab');await snapshot('returned after next Tab');
 assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-guide-id]')?.getAttribute('data-guide-id')),'node-purchase','Next Tab stays within original result');await page.screenshot({path:`test-results/guide-focus/${engine}-return-after-tab.png`});
 // At the second distinct library animation frame with mounted results, take input
 // focus before the pending two-frame restore can complete. Record the
 // boundary so a missed interception cannot accidentally pass this test.
 await result.focus();await pressKey(page,'Enter');await page.locator('.guide-detail h1').waitFor();await ready();
 await page.evaluate(()=>{
   const requestFrame = window.requestAnimationFrame.bind(window);
   window.__guideFocusInterception = null;
   let firstLibraryFrame = null;
   window.requestAnimationFrame = callback => requestFrame(time => {
     const input = document.querySelector('#guide-search');
     const row = document.querySelector('[data-guide-id="node-purchase"]');
     if (location.pathname === '/guides' && input && row && firstLibraryFrame === null) firstLibraryFrame = time;
     if (!window.__guideFocusInterception && location.pathname === '/guides' && input && row && time !== firstLibraryFrame) {
       window.requestAnimationFrame = requestFrame;
       const before = { focused: document.activeElement?.tagName, rowTop: row.getBoundingClientRect().top };
       input.focus({preventScroll:true});
       window.scrollTo({top:0,behavior:'instant'});
       window.__guideFocusInterception = { before, inputFocused: document.activeElement === input, scrollY };
     }
     callback(time);
   });
 });
 await page.locator('.guide-bottom a').focus();await pressKey(page,'Enter');await page.waitForURL('**/guides?**');await ready();
 await snapshot('reader cancels pending return');
 const interception = await page.evaluate(()=>window.__guideFocusInterception);
 out.push({label:'cancellation interception boundary',interception});
 assert.ok(interception,'Cancellation interceptor fired before a library animation frame');
 assert.equal(interception.inputFocused,true,'Interceptor actually took reader input focus');
 assert.equal(interception.scrollY,0,'Interceptor established reader scroll boundary');
 assert.notEqual(interception.before.focused,'A','Interceptor runs before restored result title receives focus');
 assert.ok(Math.abs(interception.before.rowTop-210)>3,'Interceptor runs before original row scroll restoration');
 assert.equal(await page.evaluate(()=>document.activeElement?.matches('input[type="search"]')),true,'Reader input focus survives pending restore');
 assert.equal(await page.evaluate(()=>scrollY),0,'Cancelled restoration does not move reader scroll');
 // Reload and direct list visits have no explicit return authorization.
 await page.reload();await ready();
 assert.equal(await result.evaluate(e=>document.activeElement===e),false,'Reload does not autofocus result');
 await navigateDocument(page,new URL(target, base).href);await ready();
 assert.equal(await result.evaluate(e=>document.activeElement===e),false,'Direct list entry does not autofocus result');

}finally{await fs.writeFile(`test-results/guide-focus/${engine}-focus-return.json`,JSON.stringify(out,null,2));console.log(JSON.stringify(out));await context.close();await browser.close();}
