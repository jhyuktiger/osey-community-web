import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
const { chromium } = createRequire(path.resolve('package.json'))('playwright');
const origin = new URL(process.env.SEA_TEST_BASE_URL || 'http://127.0.0.1:3043');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname) && origin.pathname === '/' && !origin.search && !origin.hash && !origin.username && !origin.password, 'Active journey checks are loopback-only');
const dir = process.env.SEA_ENTRY_ARTIFACTS || '/private/tmp/osey-entry-journey';
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors = [];
const action = name => '[data-action="'+name+'"]';
async function newPage(width,height,url='/sea') {
  const context = await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,serviceWorkers:'block'});
  const page = await context.newPage(); page.setDefaultTimeout(30000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL(url,origin).href,{waitUntil:'domcontentloaded'});
  return page;
}
async function panel(page,name) { await page.locator('#sea-app[data-panel="'+name+'"]').waitFor({state:'attached'}); }
async function enter(page) {
  await page.locator('#sea-enter-button').click(); await panel(page,'profile');
}
async function unobstructed(locator) {
  await locator.scrollIntoViewIfNeeded();
  assert.ok(await locator.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===e;}),'button is44px and unobstructed');
}
try {
  for (const [width,height] of [[390,844],[844,390],[568,320],[1440,900]]) {
    const page = await newPage(width,height);
    await page.locator('.sea-entrance-preview img').evaluate(img=>img.decode());
    assert.ok(await page.locator('.sea-entrance-description').innerText().then(t=>t.includes('초대 링크')));
    await unobstructed(page.locator('#sea-enter-button'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:dir+'/entrance-'+width+'x'+height+'.png'});
    await enter(page);
    await page.locator(action('save-profile')).click();
    await page.locator('#sea-app[data-connection="connected"]:not([data-panel])').waitFor({state:'attached'});
    await page.locator('#sea-first-step').waitFor({state:'visible'});
    if (width < 1000) assert.ok(await page.evaluate(() => {
      const guide=document.querySelector('#sea-first-step').getBoundingClientRect(), stick=document.querySelector('#sea-joystick').getBoundingClientRect();
      return guide.bottom<=stick.top || guide.top>=stick.bottom || guide.right<=stick.left || guide.left>=stick.right;
    }), 'first guide and joystick do not overlap visually');
    await unobstructed(page.locator('#sea-first-step [data-go="dock"]'));
    await unobstructed(page.locator('#sea-jump-button'));
    await unobstructed(page.locator('#sea-mobile-menu'));
    await page.screenshot({path:dir+'/first-step-'+width+'x'+height+'.png'});
    let launches=0;
    page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname.endsWith('/boats')){const b=r.postDataJSON();if(b&&Object.hasOwn(b,'text'))launches++;}});
    await page.locator('#sea-first-step [data-go="dock"]').click();
    await panel(page,'compose');
    assert.equal(launches,0,'guidance opens composer without auto-saving a boat');
    assert.equal(await page.locator('#sea-letter-input').inputValue(),'');
    await unobstructed(page.locator('.sea-sheet-close'));
    await page.context().close();
  }
  const unsaved = await newPage(390,844); await enter(unsaved);
  await unsaved.locator('.sea-sheet-close').click();
  await unsaved.locator('#sea-first-step').waitFor({state:'visible'});
  await unsaved.locator(action('first-step-dismiss')).click();
  assert.equal(await unsaved.locator('#sea-first-step').isVisible(),false);
  assert.equal(await unsaved.locator('#sea-chrome').getAttribute('inert'),null);
  await unsaved.context().close();
  assert.deepEqual(errors,[]);
  console.log('PASS first minute at4viewport sizes; optional profile/dismissal; explicit dock composer; zero auto-launch or page errors');
  console.log(dir);
} catch(error) {
  for(const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries())await p.screenshot({path:dir+'/failure-'+i+'.png'}).catch(()=>{});
  throw error;
} finally { await browser.close(); }
