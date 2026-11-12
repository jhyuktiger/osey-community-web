import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { sourcePublicationCopy } from '../src/i18n/source-publication.ts';
import { LOCALES } from '../src/i18n/locales.ts';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';
const base=(process.env.TEST_BASE_URL||'http://127.0.0.1:7580').replace(/\/$/u,'');
assert.ok(['http:','https:'].includes(new URL(base).protocol),'HTTP(S) fixture only');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname),'Active fixtures require loopback');
const engine=process.env.TEST_BROWSER_ENGINE||'chromium';
const output=path.resolve(process.env.TEST_REPORT_DIR||`test-results/focus-pdf-prefetch/browser/${engine}-aggregate${process.env.TEST_CASE ? '-text200' : ''}`);
await fs.mkdir(output,{recursive:true});
const results=[],errors=[],blocked=[];
const browser=await launchBrowser();
const route=(locale,p)=>base+(locale==='ko'?'':'/'+locale)+p;
async function check(name,run){if(process.env.TEST_CASE&&!process.env.TEST_CASE.split('|').some(x=>name.includes(x)))return;try{await run();results.push({name,status:'PASS'});console.log('PASS '+name);}catch(e){results.push({name,status:'FAIL',error:e.stack});process.exitCode=1;console.error('FAIL '+name+': '+e.message);}}
async function fixture(width=320,theme='light',js=true){
 const context=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce',serviceWorkers:'block',extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}});
 context.setDefaultTimeout(7000);
 await context.addInitScript(theme=>{Object.defineProperty(navigator,'doNotTrack',{get:()=> '1',configurable:true});Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true,configurable:true});try{localStorage.setItem('odyssey-concept-theme',theme);}catch{}},theme);
 await context.route('**/*',r=>{const q=r.request(),u=new URL(q.url());if(!['GET','HEAD'].includes(q.method())||/google-analytics|googletagmanager|cloudflareinsights|youtube/u.test(u.hostname)||/\/(?:api\/(?:usage|presence)|cdn-cgi\/rum)(?:\/|$)/u.test(u.pathname)||/\.pdf$/u.test(u.pathname)){blocked.push({url:q.url(),method:q.method()});return r.abort();}return r.continue();});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));return{context,page};
}
async function go(page,locale,p){await assertDocumentResponse(await navigateDocument(page,route(locale,p),{waitUntil:'load'}));await waitForDocumentRequests(page);await page.evaluate(()=>document.fonts.ready);}
async function overflow(page){const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).slice(0,12).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent.slice(0,70),right:e.getBoundingClientRect().right}))}));assert.ok(g.scroll<=g.width+1,'No horizontal overflow '+JSON.stringify(g));}
async function target(locator){const b=await locator.boundingBox();assert.ok(b&&b.height>=43.5&&b.width>=43.5,'44px target');}
const withdrawnLinks = 'a[href*="odyssey-v5.pdf"], a[href*="account-guide.pdf"], a[href*="odyssey-headquarters-qa-2026-10.pdf"]';
async function sourceStatus(page, locale, selector) {
 const region = page.locator(selector);
 const status = region.locator('[data-private-pdf]');
 assert.equal(await status.isVisible(), true, 'Private PDF status is visible');
 assert.equal(await status.innerText(), sourcePublicationCopy(locale).pdfUnavailable);
 assert.equal(await page.locator(withdrawnLinks).count(), 0, 'Withdrawn PDF links are absent');
 assert.equal(await page.locator('#resource-lightbox, .source-preview').count(), 0, 'Withdrawn previews are absent');
 await overflow(page);
 return status;
}

async function doubleText(status) {
 const sizes = await status.evaluate(element => {
  const before = parseFloat(getComputedStyle(element).fontSize);
  element.style.fontSize = `${before * 2}px`;
  return { before, after: parseFloat(getComputedStyle(element).fontSize) };
 });
 assert.ok(sizes.before > 0 && Math.abs(sizes.after - sizes.before * 2) < 0.1, 'Publication status text doubles');
}

try {
 for (const locale of LOCALES) await check(locale + ' private PDF status and public resources', async () => {
  const { context, page } = await fixture();
  try {
   await go(page, locale, '/guides/node-basics');
   await sourceStatus(page, locale, '#guide-source');
   await target(page.locator('#guide-source a[href$="odyssey-node-benefits-postponement-notice.jpg"]'));
   await go(page, locale, '/support');
   await sourceStatus(page, locale, '.support-resources');
   await target(page.locator('#official-links + a'));
  } finally { await context.close(); }
 });
 for (const [locale, width, theme] of [['es', 320, 'dark'], ['id', 1440, 'light']]) {
  await check(`${locale} ${width} ${theme} 200% private PDF status`, async () => {
   const { context, page } = await fixture(width, theme);
   try {
    await go(page, locale, '/support');
    const status = await sourceStatus(page, locale, '.support-resources');
    await doubleText(status);
    await overflow(page);
    await page.locator('.support-resources').screenshot({ path: path.join(output, `${locale}-${width}-${theme}-200.png`) });
   } finally { await context.close(); }
  });
 }
 for (const locale of ['ko', 'es', 'id']) await check(locale + ' no-JavaScript source/Support fallback', async () => {
  const { context, page } = await fixture(320, 'light', false);
  try {
   await go(page, locale, '/guides/node-basics');
   await sourceStatus(page, locale, '#guide-source');
   await go(page, locale, '/support');
   await sourceStatus(page, locale, '.support-resources');
  } finally { await context.close(); }
 });
 await check('mobile menu navigation closes',async()=>{const{context,page}=await fixture(390);try{await go(page,'ko','/');await page.locator('#menu-toggle').click();assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'),'true');await page.locator('#mobile-navigation a[href="/guides"]').click();await page.waitForURL('**/guides');assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'),'false');await overflow(page);}finally{await context.close();}});
 await check('no browser errors or PDF network requests',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(blocked,[],'No measurement, mutation, embed or PDF transport attempted');});
}finally{await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify({base,engine,results,errors,blocked,privacy:'Disposable loopback contexts; DNT/GPC; mutations/measurement/embeds/PDF transport blocked'},null,2)+'\n');}
