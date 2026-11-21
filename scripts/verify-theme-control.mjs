import AxeBuilder from '@axe-core/playwright';
import { protectThemeFixture } from './theme-qa-safety.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, navigateDocument, assertDocumentResponse, pressKey } from './browser-engine.mjs';
import { selectTheme } from './native-theme-driver.mjs';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:7590';
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(base).hostname), 'Active theme fixtures require a loopback origin before browser launch');
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/theme-control');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser(), results = [], errors = [], blockedRequests = [], privacyAttempts = [];
const key = 'odyssey-concept-theme';
async function fixture(width = 1440, locale = 'ko', blocked = false) {
 const context = await browser.newContext({ viewport: {width, height: 900}, colorScheme: 'dark', reducedMotion:'reduce', extraHTTPHeaders:{DNT:'1','Sec-GPC':'1'}, serviceWorkers:'block' });
 context.setDefaultTimeout(4000);
 await context.addInitScript(({key, blocked}) => {
  Object.defineProperty(navigator,'doNotTrack',{get:()=> '1'}); Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});
  if (blocked) Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Fixture storage denied','SecurityError');}});
 }, {key,blocked});
 await context.route('**/*', route => { const r=route.request(), u=new URL(r.url()); const blocked = !['GET','HEAD'].includes(r.method()) || /\/api\/(usage|presence)|cloudflareinsights|\/cdn-cgi\/rum|youtube.*\/embed|google-analytics/.test(u.href) ; if(blocked){blockedRequests.push({method:r.method(),url:r.url()});if(/\/api\/(usage|presence)/.test(u.href))privacyAttempts.push(u.href);return route.abort();} return route.continue(); });
 const page=await context.newPage(); page.on('pageerror',e=>errors.push(e.message));
 await assertDocumentResponse(await navigateDocument(page,base+(locale==='ko'?'/':`/${locale}`),{waitUntil:'networkidle'}));
 return {context,page};
}
async function openMobileTools(page) {
 if (!(await page.locator('#mobile-navigation').isVisible())) await page.locator('#menu-toggle').click();
 const utilities = page.locator('[data-mobile-utilities]');
 if (!(await utilities.evaluate(element => element.open))) await utilities.locator(':scope > summary').click();
}
async function check(name,run){if(process.env.TEST_CASE&&!name.includes(process.env.TEST_CASE))return;try {await run();results.push({name,status:'PASS'});console.log(`PASS ${name}`);}catch(e){results.push({name,status:'FAIL',error:e.stack});console.error(`FAIL ${name}: ${e.message}`);}}
try {
 await check('desktop actual DOM menu replaces native popup',async()=>{const {context,page}=await fixture();try {
 const toggle=page.locator('button[data-theme-toggle="header"]'); assert.equal(await toggle.count(),1,'Desktop appearance must be a real button, not a native select');
 assert.equal(await page.locator('select[data-theme-toggle]').count(),0);
 await toggle.click(); const menu=page.locator('[data-theme-picker="header"] [role="menu"]'); await menu.waitFor();
 assert.deepEqual(await menu.locator('[role="menuitemradio"]').evaluateAll(es=>es.map(e=>e.dataset.themeValue)),['system','light','dark']);
 assert.equal(await menu.locator('[aria-checked="true"]').getAttribute('data-theme-value'),'system');
 for(const option of await menu.locator('[role="menuitemradio"]').all()){const box=await option.boundingBox();assert.ok(box.width>=44&&box.height>=44);assert.equal(await option.evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'Menu option does not clip');}
 await page.screenshot({path:path.join(output,'desktop-menu-dark.png')});
 await pressKey(page,'Escape');await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');await toggle.click();await menu.waitFor();await page.screenshot({path:path.join(output,'desktop-menu-light.png')});
 }finally{await context.close();}});
 if(process.env.TEST_BASELINE!=='1') {
 for(const locale of (process.env.TEST_LOCALES||'ko,en,es,id').split(',')) for(const width of (process.env.TEST_WIDTHS||'1440,390,320').split(',').map(Number)) await check(`${locale} ${width}: mode, system, reload, geometry`,async()=>{const{context,page}=await fixture(width,locale);try{
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await page.emulateMedia({colorScheme:'light'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
 await selectTheme(page,'dark');await page.emulateMedia({colorScheme:'light'});assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'dark');await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await selectTheme(page,'system');await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
 if(width<761){await openMobileTools(page);const group=page.locator('fieldset[data-theme-picker="menu"]');await group.waitFor();assert.equal(await group.locator('input[type="radio"]').count(),3);for(const label of await group.locator('label').all()){const b=await label.boundingBox();assert.ok(b.width>=44&&b.height>=44);assert.equal(await label.locator(':scope > span > span:last-child').evaluate(e=>e.scrollWidth>e.clientWidth+1),false,'Mobile label does not clip');}await page.screenshot({path:path.join(output,`${locale}-${width}-mobile-choices-light.png`)});await selectTheme(page,'dark');await page.screenshot({path:path.join(output,`${locale}-${width}-mobile-choices-dark.png`)});await pressKey(page,'Escape');}
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=1);assert.equal(await page.locator('.site-header .brand img:visible').count(),1);
 await page.screenshot({path:path.join(output,`${locale}-${width}.png`)});
 }finally{await context.close();}});
 await check('desktop keyboard, dismissal and resize focus',async()=>{const{context,page}=await fixture();try{
 const toggle=page.locator('button[data-theme-toggle="header"]'),menu=page.locator('[data-theme-picker="header"] [role="menu"]');
 await toggle.focus();await pressKey(page,'Enter');await menu.waitFor();await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio');await pressKey(page,'End');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-theme-value')),'dark');await pressKey(page,'Home');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-theme-value')),'system');await pressKey(page,'ArrowDown');await pressKey(page,'ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-theme-value')),'system');await pressKey(page,'ArrowDown');await pressKey(page,'Space');await menu.waitFor({state:'hidden'});assert.equal(await toggle.getAttribute('data-theme-mode'),'light');
 await toggle.click();await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio');await pressKey(page,'Escape');await menu.waitFor({state:'hidden'});assert.equal(await toggle.evaluate(e=>e===document.activeElement),true);
 await toggle.focus();await pressKey(page,'Tab');const next=await page.evaluate(()=>document.activeElement?.outerHTML);await toggle.click();await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio');await pressKey(page,'Tab');await menu.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>document.activeElement?.outerHTML),next,'Forward Tab from open menu reaches the same next page tabstop as the closed trigger');
 await toggle.click();await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='menuitemradio');await pressKey(page,'Shift+Tab');await menu.waitFor({state:'hidden'});assert.equal(await toggle.evaluate(e=>e===document.activeElement),true,'Shift Tab closes the popup and returns to trigger');
 const x=await page.locator('.header-inner').evaluate(e=>e.getBoundingClientRect().x);await toggle.click();assert.equal(await page.locator('.header-inner').evaluate(e=>e.getBoundingClientRect().x),x);await page.locator('main h1').first().click();await menu.waitFor({state:'hidden'});
 await toggle.click();await page.locator('header [data-language-switcher] > summary').click();await menu.waitFor({state:'hidden'});await pressKey(page,'Escape');
 await toggle.click();await page.locator('.global-search-toggle').click();await menu.waitFor({state:'hidden'});await page.locator('#global-search-input').fill('wallet');assert.ok(await page.locator('#global-search-results [role="option"]').count()>0);await pressKey(page,'Escape');
 await toggle.focus();await page.setViewportSize({width:390,height:900});await page.waitForFunction(()=>document.activeElement?.id==='menu-toggle');await openMobileTools(page);await page.locator('input[data-theme-value="dark"]').focus();await page.setViewportSize({width:1440,height:900});await page.waitForFunction(()=>document.activeElement?.getAttribute('data-theme-toggle')==='header');
 }finally{await context.close();}});
 await check('component accessibility and truthful disabled no-JS control',async()=>{
 for(const width of [1440,390]){const{context,page}=await fixture(width);try{if(width===1440)await page.locator('button[data-theme-toggle="header"]').click();else await openMobileTools(page);const selector=`[data-theme-picker="${width===1440?'header':'menu'}"]`;const axe=await new AxeBuilder({page}).include(selector).analyze();assert.deepEqual(axe.violations,[]);}finally{await context.close();}}
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width:1440,height:900}});try{await protectThemeFixture(context);const page=await context.newPage();await assertDocumentResponse(await navigateDocument(page,base,{waitUntil:'networkidle'}));assert.equal(await page.locator('button[data-theme-toggle="header"]').isDisabled(),true);assert.equal(await page.locator('[data-theme-picker="header"] [role="menu"]').count(),0);}finally{await context.close();}
 });
 await check('home image and guide reading smoke',async()=>{const{context,page}=await fixture();try{
 const image=page.locator('.hero-feature img').first();assert.ok(await image.evaluate(async e=>{await e.decode();return e.naturalWidth>0;}));
 await assertDocumentResponse(await navigateDocument(page,base+'/guides/wallet-check',{waitUntil:'networkidle'}));assert.ok(await page.locator('main h1').first().isVisible());await selectTheme(page,'dark');assert.ok(await page.locator('article').count()>0);
 }finally{await context.close();}});
 await check('storage denied preserves manual override',async()=>{const{context,page}=await fixture(1440,'ko',true);try{await selectTheme(page,'light');await page.emulateMedia({colorScheme:'light'});await page.emulateMedia({colorScheme:'dark'});assert.equal(await page.locator('html').getAttribute('data-theme'),'light');}finally{await context.close();}});
 await check('no runtime errors',async()=>assert.deepEqual(errors,[]));
 await check('DNT GPC suppress usage and presence',async()=>assert.deepEqual(privacyAttempts,[]));
 }
}finally{await browser.close();await fs.writeFile(path.join(output,`results-${process.env.TEST_BASELINE==='1'?'baseline':process.env.TEST_BROWSER_ENGINE||'chromium'}.json`),JSON.stringify({base,results,errors,blockedRequests,privacyAttempts},null,2));}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
