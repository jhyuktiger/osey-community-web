import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {launchBrowser} from './browser-engine.mjs';
import {getSeaEntryCopy} from '../public/sea/entry-copy.js';

// Retain actual decoded images: an image-free HUD fixture cannot detect a
// photograph overflowing the legacy illustration's fixed-height container.
const root=fileURLToPath(new URL('../',import.meta.url));
let html=await fs.readFile(path.join(root,'public/sea.html'),'utf8');
const css=await Promise.all([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map(([,href])=>fs.readFile(path.join(root,'public',href),'utf8')));
const sources=[...new Set([...html.matchAll(/<img\b[^>]*src="([^"]+)"/g)].map(([,src])=>src))];
for(const src of sources){
  const mime=src.endsWith('.svg')?'image/svg+xml':src.endsWith('.jpg')?'image/jpeg':'image/png';
  const bytes=await fs.readFile(path.join(root,'public',src));
  html=html.replaceAll('src="'+src+'"','src="data:'+mime+';base64,'+bytes.toString('base64')+'"');
}
html=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'').replace(/<link\b[^>]*>/g,'');
const artifact=process.env.SEA_ENTRANCE_ARTIFACTS||'/private/tmp/osey-entrance-layout';
await fs.mkdir(artifact,{recursive:true});
const failures=[],browser=await launchBrowser();
let checks=0;
try{
  for(const [width,height,touch] of [[320,568,true],[360,640,true],[375,600,true],[390,600,true],[390,650,true],[390,651,true],[390,844,true],[430,932,true],[568,320,true],[667,375,true],[844,390,true],[1024,768,true],[1280,720,false],[1440,900,false]]){
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'});
    const page=await context.newPage();
    await page.setContent(html);
    for(const content of css)await page.addStyleTag({content});
    await page.locator('.sea-entrance-preview img').evaluate(img=>img.decode());
    await page.evaluate(()=>{document.querySelector('#sea-enter-button').disabled=false;});
    for(const invitationKind of [null,'meet','reply','sled','skip','hello']){
    await page.evaluate(copy=>{
      const root=document.querySelector('#sea-entrance');root.scrollTop=0;
      root.querySelector('.sea-entrance-eyebrow').textContent=copy.eyebrow;
      root.querySelectorAll('.sea-entrance-title span').forEach((e,i)=>e.textContent=copy.title[i]);
      root.querySelectorAll('.sea-entrance-description span').forEach((e,i)=>e.textContent=copy.description[i]);
      root.querySelector('#sea-enter-button span').textContent=copy.enterLabel;
      root.querySelector('.sea-entrance-note').textContent=copy.note;
    },getSeaEntryCopy({invitationKind}));
    const result=await page.evaluate(()=>{
      const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
      const entrance=document.querySelector('#sea-entrance'),button=document.querySelector('#sea-enter-button');
      const image=rect('.sea-entrance-preview img'),caption=rect('.sea-entrance-preview figcaption'),figure=rect('.sea-entrance-preview'),copy=rect('.sea-entrance-copy'),enter=rect('#sea-enter-button');
      const messages=[];
      if(figure.bottom+.5<caption.bottom)messages.push('figure clips its image/caption');
      if(image.bottom>caption.y+.5)messages.push('image overlaps caption');
      const stacked=Math.min(figure.right,copy.right)>Math.max(figure.x,copy.x)+1;
      if(stacked&&caption.bottom>copy.y+.5)messages.push('photo/caption overlaps introduction');
      if(entrance.scrollWidth>entrance.clientWidth+1)messages.push('horizontal overflow');
      for(const selector of ['.sea-entrance-brand','.sea-entrance-parent','#sea-enter-button']){
        const r=rect(selector);if(r.x<-.5||r.right>innerWidth+.5)messages.push(selector+' crosses screen edge');
      }
      if(enter.width<44||enter.height<44)messages.push('entry target smaller than44px');
      if(enter.y<0||enter.bottom>innerHeight+.5)messages.push('entry button outside initial viewport');
      else if(!button.contains(document.elementFromPoint(enter.x+enter.width/2,enter.y+enter.height/2)))messages.push('entry button covered');
      return{messages,image,caption,figure,copy,enter};
    });
    const label=`${width}x${height}-${invitationKind||'default'}`;checks++;
    if(result.messages.length){failures.push({label,...result});await page.screenshot({path:path.join(artifact,label+'.png')});}
    else console.log('PASS '+label);
    }
    await context.close();
  }
}finally{await browser.close();}
assert.deepEqual(failures,[],JSON.stringify(failures,null,2));
console.log(`PASS ${checks} decoded-image entry layouts; artifacts ${artifact}`);
