import { selectTheme } from './native-theme-driver.mjs';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser } from './browser-engine.mjs';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const screenshotDir = process.env.TEST_SCREENSHOT_DIR;
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
const key = 'odyssey-osey-guide-position-v1';
const browser = await launchBrowser();
const pause = page => page.waitForTimeout(300);
async function readAt(page, id = 'section-2', ratio = 0.25) {
 await page.evaluate(({id,ratio}) => {
  const target = document.getElementById(id);
  const header = document.querySelector('.site-header').getBoundingClientRect().height;
  window.scrollTo({top:window.scrollY+target.getBoundingClientRect().top+target.getBoundingClientRect().height*ratio-header-66,behavior:'instant'});
 }, {id,ratio});
 await pause(page);
}
async function sectionClear(page, id) {
 const result = await page.evaluate(id => ({top:document.getElementById(id).getBoundingClientRect().top,bottom:document.querySelector('.guide-reading-nav').getBoundingClientRect().bottom}),id);
 assert.ok(result.top >= result.bottom-2, `${id} must clear header and toolbar: ${JSON.stringify(result)}`);
}
try {
 for (const reducedMotion of ['no-preference', 'reduce']) {
 const continuityContext = await browser.newContext({viewport:{width:390,height:844}, reducedMotion});
 const continuity = await continuityContext.newPage();
 // A client-side card navigation may mount before Next clears the list scroll.
 await continuity.goto(`${base}/guides/project-overview?from=%2Fguides`); await pause(continuity);
 await readAt(continuity, 'section-2', 0.24);
 const beforeListReturn = await continuity.evaluate(() => scrollY);
 await continuity.locator('.guide-bottom a').click();
 await continuity.waitForURL('**/guides'); await pause(continuity);
 await continuity.locator('a[href^="/guides/project-overview"]').first().click();
 await continuity.waitForURL('**/guides/project-overview*'); await pause(continuity);
 assert.ok(Math.abs(await continuity.evaluate(() => scrollY) - beforeListReturn) < 8,
  `normal-storage client list return restores the saved position (${beforeListReturn}), got ${await continuity.evaluate(() => scrollY)}`);
 console.log(`Client list re-entry (${reducedMotion}): saved and restored ${beforeListReturn}px`);
 await continuityContext.close();
 }
 const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page = await context.newPage();
 const errors = [];
 page.on('pageerror',error => errors.push(error.message));
 await page.goto(`${base}/guides/project-overview`);
 await pause(page);
 const nav = page.getByRole('navigation',{name:'읽기 위치'});
 assert.equal(await nav.isVisible(),false,'compact navigation stays absent above article');
 await readAt(page);
 await nav.waitFor({state:'visible',timeout:5000});
 await nav.getByRole('button').click();
 assert.equal(await nav.locator('a[aria-current="location"]').getAttribute('href'),'#section-2','manual scrolling updates current section');
 await page.keyboard.press('Escape');
 assert.equal(await nav.getByRole('button').getAttribute('aria-expanded'),'false');
 assert.equal(await nav.getByRole('button').evaluate(el => document.activeElement===el),true,'Escape restores toggle focus');
 await nav.getByRole('button').click();
 await nav.locator('a[href="#section-3"]').focus();
 await page.keyboard.press('Enter');
 await pause(page);
 assert.equal(new URL(page.url()).hash,'#section-3');
 assert.equal(await page.evaluate(() => document.activeElement.id),'section-3');
 assert.equal(await nav.getByRole('button').getAttribute('aria-expanded'),'false');
 await sectionClear(page,'section-3');
 // Remove the explicit hash by a fresh document navigation before saving a location.
 await page.goto(`${base}/guides/project-overview`);
 await pause(page);
 await readAt(page);
 const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)),key);
 const position = saved.find(item=>item.guideId==='project-overview');
 assert.equal(position.section,'section-2');
 assert.ok(Math.abs(position.ratio-0.25)<0.04,`stored ratio ${position.ratio}`);
 const y = await page.evaluate(()=>scrollY);
 const reopened = await context.newPage();
 await reopened.goto(`${base}/guides/project-overview`);
 await pause(reopened);
 assert.ok(Math.abs(await reopened.evaluate(()=>scrollY)-y)<8,'fresh reopen restores within-section location');
 assert.equal(await reopened.evaluate(()=>document.activeElement.tagName),'BODY','automatic restore does not steal focus');
 await reopened.reload(); await pause(reopened);
 assert.ok(Math.abs(await reopened.evaluate(()=>scrollY)-y)<8,'reload preserves location');
 await reopened.goto(`${base}/guides/project-overview#section-1`); await pause(reopened);
 await sectionClear(reopened,'section-1');
 assert.ok(await reopened.locator('#section-1').evaluate(el=>el.getBoundingClientRect().top)<230,'incoming hash wins over saved section2');
 // Full-document traversal retains browser scroll, not latest saved position.
 await page.goto(`${base}/guides/project-overview`); await pause(page);
 await readAt(page,'section-1',0.4);
 const beforeBack = await page.evaluate(()=>scrollY);
 await page.goto(`${base}/guides`);
 await page.goBack(); await pause(page);
 assert.ok(Math.abs(await page.evaluate(()=>scrollY)-beforeBack)<8,'back navigation keeps browser position');
 // Original list-return URL and SSR anchors continue to work.
 await page.goto(`${base}/guides/project-overview?from=topic%3Dstart`); await pause(page);
 assert.ok((await page.locator('.guide-bottom a').getAttribute('href')).startsWith('/guides'));
 await selectTheme(page, 'dark');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
 for (const viewport of [{width:320,height:568},{width:760,height:390},{width:1440,height:900}]) {
  await page.setViewportSize(viewport);
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await readAt(page);
  await nav.getByRole('button').click();
  const bounds = await nav.boundingBox();
  assert.ok(bounds.x>=0 && bounds.x+bounds.width<=viewport.width+1,'toolbar fits viewport');
  assert.ok(bounds.height<viewport.height*0.65,'expanded TOC leaves article room');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'no page overflow');
  if (screenshotDir) await page.screenshot({path:path.join(screenshotDir, `guide-reading-${viewport.width}.png`)});
  await page.keyboard.press('Escape');
  await page.goto(`${base}/guides/project-overview#section-2`); await pause(page);
  await sectionClear(page,'section-2');
 }
 await context.close();
 const corrupt = await browser.newContext({viewport:{width:390,height:844}});
 await corrupt.addInitScript(({key})=>{ localStorage.setItem(key,'{broken'); localStorage.setItem('reading-unrelated','keep'); },{key});
 const corrupted = await corrupt.newPage(); await corrupted.goto(`${base}/guides/project-overview`); await pause(corrupted);
 assert.equal(await corrupted.evaluate(()=>scrollY),0,'corrupt storage does not jump');
 await readAt(corrupted);
 assert.equal(await corrupted.evaluate(()=>localStorage.getItem('reading-unrelated')),'keep');
 await corrupt.close();
 const denied = await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await denied.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Denied','SecurityError')}}));
 const blocked = await denied.newPage(); await blocked.goto(`${base}/guides/project-overview`); await pause(blocked); await readAt(blocked);
 assert.equal(await blocked.getByRole('status').filter({hasText:'현재 탭'}).isVisible(),true,'storage failure is explained');
 const blockedY = await blocked.evaluate(()=>scrollY);
 await blocked.locator('.guide-bottom a').click();
 await blocked.waitForURL('**/guides');
 await blocked.locator('a[href^="/guides/project-overview"]').first().click();
 await blocked.waitForURL('**/guides/project-overview*'); await pause(blocked);
 assert.ok(Math.abs(await blocked.evaluate(()=>scrollY)-blockedY)<8,'blocked storage falls back to same-tab memory');
 await denied.close();
 const noJS = await browser.newContext({javaScriptEnabled:false,viewport:{width:320,height:568}});
 const plain = await noJS.newPage(); await plain.goto(`${base}/guides/project-overview`);
 await plain.locator('.guide-contents a[href="#section-2"]').click();
 assert.equal(new URL(plain.url()).hash,'#section-2');
 assert.equal(await plain.locator('.guide-contents a').count(),6,'all original SSR links remain');
 await noJS.close();
 assert.deepEqual(errors,[]);
 console.log('Guide reading navigation passed: current section, keyboard/focus, persistence/reload, hash, history, list-return, corruption/denial, 320/landscape/desktop/dark/reduced-motion, JS off');
} finally { await browser.close(); }
