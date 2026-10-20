import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { launchBrowser, navigateDocument, assertDocumentResponse, waitForDocumentRequests } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/discovery-ep01/focused');
await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
const results = [], errors = [];
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({name,status:'PASS'}); console.log(`PASS ${name}`); }
  catch (error) { results.push({name,status:'FAIL',message:error.message}); console.error(`FAIL ${name}: ${error.message}`); process.exitCode=1; }
}
async function fixture(width, route, theme='light', javaScriptEnabled=true, height=900) {
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',javaScriptEnabled});
  await context.addInitScript(theme=>localStorage.setItem('odyssey-concept-theme',theme),theme);
  // Test our local embed/reading behavior without depending on YouTube's live transport.
  await context.route('https://www.youtube-nocookie.com/embed/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><title>YouTube transport fixture</title><body>Video player</body></html>'}));
  const page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
  await assertDocumentResponse(await navigateDocument(page,base+route,{waitUntil:'networkidle'}));
  return {context,page};
}
try {
  await check('guide search padding icon input and clear preserve full-field focus at all widths',async()=>{
    for(const width of [320,390,1440]) {
      const {context,page}=await fixture(width,'/guides');
      try {
        const field=page.locator('.library-search-field'),input=page.locator('#guide-search');
        await field.scrollIntoViewIfNeeded();
        const box=await field.boundingBox(),actual=await input.boundingBox();assert.ok(actual.height>=44);
        await page.mouse.click(box.x+box.width/2,box.y+3);
        assert.equal(await input.evaluate(e=>e===document.activeElement),true,`${width}px top padding`);
        await input.evaluate(e=>e.blur());await field.locator('svg').first().click();
        assert.equal(await input.evaluate(e=>e===document.activeElement),true,`${width}px icon`);
        await input.fill('노드');assert.ok(await page.locator('.library-guide').count()>0);
        const clear=page.getByRole('button',{name:'검색어 지우기',exact:true});assert.ok((await clear.boundingBox()).height>=44);
        await clear.click();assert.equal(await input.inputValue(),'');assert.equal(await input.evaluate(e=>e===document.activeElement),true);
        assert.equal(await page.locator('.library-guide').count(),19);
        await field.screenshot({path:path.join(output,`search-${width}.png`)});
      } finally {await waitForDocumentRequests(page);await context.close();}
    }
  });
  await check('EP01 publication is visible in Home Academy and title searches while later lessons remain pending',async()=>{
    const {context,page}=await fixture(390,'/');
    try {
      assert.ok(await page.locator('.feature-status').getByText('EP.01 영상 공개',{exact:true}).isVisible());
      await assertDocumentResponse(await navigateDocument(page,base+'/academy',{waitUntil:'networkidle'}));
      assert.equal((await page.locator('.academy-note').innerText()).trim(),'학습 요약 8편 · 영상 2편 공개');
      const row=page.locator('[data-lesson-id="01"]');assert.ok(await row.getByText('학습 가이드 읽기',{exact:true}).isVisible());
      assert.ok(await row.getByText('오디세이, 어떤 프로젝트인가요? | EP.01',{exact:true}).isVisible());
      await page.locator('#academy-search').fill('어떤 프로젝트인가요');assert.equal(await page.locator('.lesson-list article').count(),1);
      await assertDocumentResponse(await navigateDocument(page,base+'/search?q=EP.01',{waitUntil:'networkidle'}));
      assert.ok(await page.locator('main a[href="/academy/01"]').count()>0);
      await assertDocumentResponse(await navigateDocument(page,base+'/academy/02',{waitUntil:'networkidle'}));
      assert.ok(await page.getByText('영상 공개 준비 중',{exact:true}).isVisible());assert.equal(await page.locator('iframe').count(),0);
    } finally {await waitForDocumentRequests(page);await context.close();}
  });
  await check('EP01 immediately displays a validated nocookie player without autoplay or marking learning complete',async()=>{
    const {context,page}=await fixture(390,'/academy/01');
    try {
      assert.equal(await page.locator('iframe').count(),1);
      assert.equal(await page.getByRole('button',{name:'영상 불러오기',exact:true}).count(),0);
      const video=page.getByRole('region',{name:'설명 영상',exact:true});
      assert.ok(await video.getByText('오디세이, 어떤 프로젝트인가요? | EP.01',{exact:true}).isVisible());
      const external=video.getByRole('link',{name:/YouTube에서 보기/});
      assert.equal(await external.getAttribute('href'),'https://www.youtube.com/watch?v=lgdE_U85d4I');
      assert.equal(await external.getAttribute('target'),'_blank');assert.match(await external.getAttribute('rel'),/noopener/);
      const iframe=page.locator('iframe');await iframe.waitFor();
      assert.equal(await iframe.getAttribute('src'),'https://www.youtube-nocookie.com/embed/lgdE_U85d4I');
      assert.equal(await iframe.getAttribute('title'),'오디세이, 어떤 프로젝트인가요? | EP.01');
      assert.equal(new URL(await iframe.getAttribute('src')).searchParams.has('autoplay'),false);
      assert.equal((await iframe.getAttribute('allow')).split(';').some(value=>value.trim()==='autoplay'),false);
      assert.equal(await iframe.evaluate(element=>element===document.activeElement),false,'The player never takes initial keyboard focus');
      assert.equal(await page.getByRole('button',{name:'읽음으로 표시',exact:true}).getAttribute('aria-pressed'),'false');
      assert.equal(await page.evaluate(()=>localStorage.getItem('odyssey-osey-reading-progress-v1')),null);
      await page.locator('.lesson-pagination a').last().click();await page.waitForURL(url=>url.pathname==='/academy/02');
      assert.ok(await page.getByText('영상 공개 준비 중',{exact:true}).isVisible());
      await page.goBack();await page.waitForURL(url=>url.pathname==='/academy/01');
      assert.equal(await page.locator('iframe').count(),1,'Returning displays the player immediately');
    } finally {await waitForDocumentRequests(page);await context.close();}
  });
  await check('EP01 direct YouTube fallback and learning summary remain available without JavaScript',async()=>{
    const {context,page}=await fixture(320,'/academy/01','light',false);
    try {
      assert.equal(await page.locator('iframe').count(),1);
      assert.equal(await page.getByRole('link',{name:/YouTube에서 보기/}).getAttribute('href'),'https://www.youtube.com/watch?v=lgdE_U85d4I');
      assert.ok(await page.getByRole('heading',{name:'이번 이야기의 핵심',exact:true}).isVisible());
    } finally {await waitForDocumentRequests(page);await context.close();}
  });
  await check('portrait video preserves its ratio in short landscape viewports',async()=>{
    for(const [width,height] of [[844,390],[1440,500]]) {
      const {context,page}=await fixture(width,'/academy/01','light',true,height);
      try {
        const frame=page.locator('.youtube-player'),box=await frame.boundingBox();
        assert.ok(Math.abs(box.width/box.height-9/16)<.01);
        assert.ok(box.height<=560 && box.width>=200);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        assert.ok((await page.getByRole('link',{name:/YouTube에서 보기/}).boundingBox()).height>=44);
        await page.getByRole('region',{name:'설명 영상',exact:true}).screenshot({path:path.join(output,`ep01-landscape-${width}x${height}.png`)});
      } finally {await waitForDocumentRequests(page);await context.close();}
    }
  });
  await check('EP01 PC and mobile light dark layouts keep portrait and accessible local controls',async()=>{
    for(const width of [320,390,1440]) for(const theme of ['light','dark']) {
      const {context,page}=await fixture(width,'/academy/01',theme);
      try {
        const frame=page.locator('.youtube-player');const bounds=await frame.boundingBox();
        assert.ok(bounds.height>0 && Math.abs(bounds.width/bounds.height-9/16)<.03);
        assert.ok(bounds.height <= (width<=760 ? 480 : 560)+1,'Portrait frame height remains bounded');
        assert.ok(bounds.width>=200,'YouTube player stays wide enough for its controls');
        const auditBox=await page.getByRole('region',{name:'설명 영상',exact:true}).boundingBox();
        assert.ok(Math.abs(auditBox.x+auditBox.width/2-width/2)<2,'Portrait player is centered');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
        assert.deepEqual(audit.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})),[]);
        await page.screenshot({path:path.join(output,`ep01-${width}-${theme}.png`),fullPage:true});
        await page.getByRole('region',{name:'설명 영상',exact:true}).screenshot({path:path.join(output,`ep01-player-${width}-${theme}.png`)});
      } finally {await waitForDocumentRequests(page);await context.close();}
    }
    assert.deepEqual(errors,[]);
  });
} finally {
  await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify({base,results,errors},null,2));
}
