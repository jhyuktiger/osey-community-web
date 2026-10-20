import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {launchBrowser,navigateDocument,assertDocumentResponse,waitForDocumentRequests} from './browser-engine.mjs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:3003';
const output=path.resolve(process.env.TEST_REPORT_DIR||'test-results/source-card-layout');
const locales=(process.env.TEST_LOCALES||'ko,en,zh-CN,ja,es,id').split(',');
const widths=(process.env.TEST_WIDTHS||'320,360,361,390,768,1440').split(',').map(Number);
const browser=await launchBrowser(),results=[],measurements=[],errors=[];await fs.mkdir(output,{recursive:true});
try{for(const locale of locales)for(const width of widths){const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),page=await context.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));const name=`${locale} ${width}: source cards keep readable metadata and full media actions`;try{
await assertDocumentResponse(await navigateDocument(page,base+(locale==='ko'?'':'/'+locale)+'/support#resources-title',{waitUntil:'networkidle'}));
assert.equal(await page.locator('.source-preview').count(),2);
for(const card of await page.locator('.source-preview').all()){
 await card.scrollIntoViewIfNeeded();const img=card.locator('img');await img.evaluate(e=>e.decode());
 const data=await card.evaluate(e=>{const rect=n=>{const b=n.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}};const cover=e.querySelector('.source-preview-cover-link'),image=e.querySelector('img'),frame=e.querySelector('.source-preview-frame'),meta=e.querySelector('.source-preview-meta'),source=e.querySelector('.source-preview-source'),actions=e.querySelector('.source-preview-actions');return {id:e.dataset.resourceId,card:rect(e),cover:rect(cover),meta:rect(meta),source:rect(source),actions:rect(actions),controls:[...actions.querySelectorAll('a,button')].map(rect),language:e.querySelector('[data-media-language]').dataset.mediaLanguage,languageFont:parseFloat(getComputedStyle(e.querySelector('[data-media-language]')).fontSize),metaFont:parseFloat(getComputedStyle(meta).fontSize),sourceFont:parseFloat(getComputedStyle(source).fontSize),imageFit:getComputedStyle(image).objectFit,imageRatio:image.naturalWidth/image.naturalHeight,frameRatio:frame.clientWidth/frame.clientHeight,href:cover.getAttribute('href')}});
 measurements.push({locale,width,...data});assert.ok(data.cover.w>=44&&data.cover.h>=44,'Cover PDF link keeps a44px touch target');assert.ok(data.controls.every(c=>c.h>=44&&c.w>=44),'Original and enlarge actions keep44px touch targets');assert.ok(data.languageFont>=13,'Original-language text keeps13px in every layout');assert.ok(data.metaFont>=(width<=760?13:12)&&data.sourceFont>=(width<=760?13:12),'Metadata keeps the existing desktop12px/mobile13px baseline');assert.equal(data.imageFit,'contain');assert.ok(Math.abs(data.imageRatio-data.frameRatio)<0.06,'Both original page orientations retain their canvas');assert.equal(data.language,data.id==='odyssey-v5'?'ko-en':'ko');assert.equal(data.href,`/sources/${data.id}.pdf`);
 if(width<=360){assert.ok(Math.abs(data.controls[0].y-data.controls[1].y)<=1,'The original and enlarge actions share one row at narrow widths');for(const item of [data.meta,data.source,data.actions])assert.ok(Math.abs(item.w-data.card.w)<=1,'Metadata/source/actions use the full card width');if(['en','es'].includes(locale)&&width===320)assert.ok(data.card.h<(data.id==='odyssey-v5'?326.8:304.7)-15,'The narrow translated card is more compact than the audited baseline');}
}
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No document overflow');
if(['ko','es','id'].includes(locale)&&[320,390,1440].includes(width)){const scope=page.locator('.source-preview-list');await scope.screenshot({path:path.join(output,`${locale}-${width}.png`)});}
results.push({name,status:'PASS'});console.log('PASS '+name);
}catch(e){results.push({name,status:'FAIL',message:e.stack});console.error('FAIL '+name+': '+e.message);process.exitCode=1;}finally{await waitForDocumentRequests(page);await context.close();}}
assert.deepEqual(errors,[],'No runtime errors');}finally{await browser.close();await fs.writeFile(path.join(output,'results.json'),JSON.stringify({base,results,measurements,errors},null,2));}
