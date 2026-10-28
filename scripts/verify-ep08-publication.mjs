import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { lessons } from '../src/data/academy.ts';
import { getPublishedVideos } from '../src/lib/academy-videos.ts';
import { launchBrowser } from './browser-engine.mjs';

const passive=process.argv.includes('--passive');
if(process.argv.includes('--webkit'))process.env.TEST_BROWSER_ENGINE='webkit';
const locales=['ko','en','zh-CN','ja','es','id','vi'];
const lesson=lessons.find(value=>value.id==='08');
const videos=getPublishedVideos(lessons);
const dictionaries=Object.fromEntries(await Promise.all(locales.slice(1).map(async locale=>[locale,JSON.parse(await fs.readFile(`src/i18n/messages/${locale}.json`,'utf8'))])));
const text=(locale,key)=>locale==='ko'?key:dictionaries[locale][key];
const localized=(locale,route)=>`${locale==='ko'?'':`/${locale}`}${route}`;
const output=path.resolve(`test-results/ep08-publication/${passive?'public':process.env.TEST_BROWSER_ENGINE||'chromium'}`);
await fs.mkdir(output,{recursive:true});
assert.equal(videos.length,9);assert.equal(videos.at(-1).key,'08');
assert.equal(lesson.youtubeUrl,'https://www.youtube.com/shorts/XwOawZVuo9o');
assert.equal(lesson.videoDurationSeconds,168);
const results=[],errors=[],hydrationErrors=[];
if(passive){
  for(const host of ['https://osey.app','https://www.osey.app'])for(const locale of locales){
    for(const route of ['/','/academy','/academy/08']){
      const url=host+localized(locale,route);
      const response=await fetch(url,{headers:{DNT:'1','Sec-GPC':'1','Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});
      assert.equal(response.status,200,url);const html=await response.text();
      assert.ok(html.includes(`lang="${locale}"`),url);
      assert.ok(html.includes(text(locale,lesson.title)),url);
      if(route==='/academy/08'){
        assert.ok(html.includes('youtube-nocookie.com/embed/XwOawZVuo9o'),url);
        assert.ok(html.includes('id="video-08"')&&html.includes('data-video-duration-seconds="168"'),url);
        assert.ok(html.includes('PT168S')&&html.includes(text(locale,lesson.summary)),url);
        assert.ok(html.includes('data-video-terminal'),url);
      }else{
        assert.equal((html.match(/data-video-key="/g)||[]).length,9,url);
        assert.ok(html.includes('data-latest-video-shortcut')&&html.includes('/academy/08'),url);
      }
      results.push({url,status:response.status,sha256:createHash('sha256').update(html).digest('hex')});
    }
    console.log(`PASS public ${host} ${locale}: home, Academy and EP.08`);
  }
}else{
  const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3001';
  assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Active publication QA is loopback-only');
  const browser=await launchBrowser();
  async function fixture({locale='ko',width=390,theme='light',noJS=false}){
    const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,reducedMotion:'reduce',javaScriptEnabled:!noJS,serviceWorkers:'block',storageState:{cookies:[],origins:[{origin:new URL(base).origin,localStorage:[{name:'odyssey-concept-theme',value:theme},{name:'odyssey-osey-reading-progress-v1',value:'["01","07"]'}]}]}});
    // Seed only the loopback origin above. Blocked third-party frames have an
    // opaque origin and cannot access localStorage from an all-frame init script.
    await context.addInitScript(()=>{
      Object.defineProperty(navigator,'doNotTrack',{get:()=> '1'});
      Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true});
    });
    await context.route('**/*',route=>{
      const request=route.request(),url=new URL(request.url());
      if(request.method()!=='GET'||url.origin!==new URL(base).origin||url.pathname.startsWith('/api/')||/\.(pdf|mp4)$/i.test(url.pathname))return route.abort();
      return route.continue();
    });
    const page=await context.newPage();page.setDefaultTimeout(6500);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error'&&/hydrat|Minified React error/i.test(message.text()))hydrationErrors.push(message.text());});
    const go=async route=>{const response=await page.goto(base+localized(locale,route),{waitUntil:'networkidle'});assert.equal(response.status(),200);};
    return {context,page,go};
  }
  async function check(name,action){try{await action();results.push({name,status:'PASS'});console.log(`PASS ${name}`);}catch(error){results.push({name,status:'FAIL',error:error.stack});process.exitCode=1;console.error(`FAIL ${name}: ${error.message}`);}}
  try{
    for(const config of [...locales.map(locale=>({locale})),{locale:'ko',width:1440},{locale:'ko',width:320,theme:'dark'}]){
      const {locale}=config;
      await check(`${locale} ${config.width||390} ${config.theme||'light'} publication`,async()=>{
        const {context,page,go}=await fixture(config);
        try{
          await go('/');assert.equal(await page.locator('[data-published-videos] [data-video-key]').count(),9);
          assert.ok((await page.locator('[data-latest-video-shortcut] a').getAttribute('href')).includes('/academy/08'));
          await go('/academy');
          assert.equal(await page.locator('[data-latest-published]').count(),1);
          assert.equal(await page.locator('[data-video-key="08"] [data-latest-published]').count(),1);
          await page.locator('[data-video-key="08"] a').click();await page.waitForURL(url=>url.pathname.endsWith('/academy/08'));
          await page.locator('#video-08 iframe').waitFor({state:'attached'});
          assert.ok((await page.locator('#video-08 iframe').getAttribute('src')).includes('/embed/XwOawZVuo9o'));
          assert.equal(await page.locator('h1').innerText(),text(locale,lesson.title));
          assert.equal(await page.locator('#video-08 [data-video-duration-seconds="168"]').count(),1);
          assert.equal(await page.locator('[data-video-navigation="08"] [data-video-terminal]').count(),1);
          assert.ok((await page.locator('[data-video-navigation="08"] a').first().getAttribute('href')).includes('/academy/07'));
          const inquiry=new URL(await page.locator('#video-08 [data-video-inquiry]').getAttribute('href'),base);
          assert.equal(inquiry.searchParams.get('inquiry'),'video-08');
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
          await page.screenshot({path:path.join(output,`${locale}-${config.width||390}-${config.theme||'light'}.png`)});
          assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('odyssey-osey-reading-progress-v1'))),['01','07']);
          await go('/search?q=EP08');assert.equal(await page.locator('.search-page-result[href*="/academy/08"]').count(),1);
          await go('/academy/07#video-07');
          assert.ok((await page.locator('[data-video-navigation="07"] a').last().getAttribute('href')).includes('/academy/08'));
        }finally{await context.close();}
      });
    }
    await check('EP.08 native no-JavaScript player and reading',async()=>{
      const {context,page,go}=await fixture({noJS:true,width:320});
      try{await go('/academy/08#video-08');assert.equal(await page.locator('#video-08 iframe').count(),1);assert.ok((await page.locator('.lesson-body').innerText()).includes(lesson.summary));assert.equal(await page.locator('[data-video-terminal]').count(),2);}finally{await context.close();}
    });
    assert.deepEqual(errors,[]);assert.deepEqual(hydrationErrors,[]);
  }finally{await browser.close();}
}
await fs.writeFile(path.join(output,'results.json'),JSON.stringify({checkedAt:new Date().toISOString(),results,errors,hydrationErrors,privacy:passive?'GET-only public HTML; no browser, media, forms or telemetry.':'Disposable loopback browser; remote/media/API/non-GET requests blocked; no playback claimed.'},null,2)+'\n');
