import {launchBrowser} from '../scripts/browser-engine.mjs';
import fs from 'node:fs/promises';
const browser = await launchBrowser();
const base='https://designer-crown-experimental-which.trycloudflare.com';
const all=[];
for(const viewport of [{width:390,height:844},{width:1440,height:900}]) for(const theme of ['light','dark']) {
const context=await browser.newContext({viewport,colorScheme:theme});
await context.addInitScript(t=>localStorage.setItem('odyssey-concept-theme',t),theme);
const page=await context.newPage();
for (const route of ['/share/osey','/academy','/guides/node-basics']){
await page.goto(base+route,{waitUntil:'networkidle'});
await page.evaluate(()=>document.fonts.ready);
const name=`${route.split('/').filter(Boolean).join('-')}-${viewport.width}-${theme}`;
await page.screenshot({path:`DESIGN-IS-2026-10-16/screenshots/${name}.png`,fullPage:false});
const metrics=await page.evaluate(()=>{
const visible=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
const els=[...document.querySelectorAll('body *')].filter(visible);
const uniq=x=>[...new Set(x)].sort((a,b)=>Number.parseFloat(a)-Number.parseFloat(b));
const styles=els.map(e=>getComputedStyle(e));
const spacing=uniq(styles.flatMap(s=>['gap','rowGap','columnGap','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft'].map(k=>s[k])).filter(v=>v.endsWith('px')&&parseFloat(v)>0));
const directText=els.filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
const type=uniq(directText.map(e=>getComputedStyle(e).fontSize));
const colors=uniq(styles.flatMap(s=>[s.color,s.backgroundColor,s.borderTopColor,s.borderRightColor,s.borderBottomColor,s.borderLeftColor]).filter(v=>v!=='rgba(0, 0, 0, 0)'));
function rgba(v){const x=v.match(/[\d.]+/g)?.map(Number);return x?.length>=3?[...x.slice(0,3),x[3]??1]:null}
function over(a,b){return a.slice(0,3).map((x,i)=>x*a[3]+b[i]*(1-a[3])).concat(1)}
function bg(el){let out=[255,255,255,1];const chain=[];for(let e=el;e;e=e.parentElement)chain.push(e);for(const e of chain.reverse()){const c=rgba(getComputedStyle(e).backgroundColor);if(c)out=over(c,out)}return out}
const luminance=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const contrasts=directText.filter(e=>!e.closest('button:disabled')&&!e.closest('svg')).map(e=>{const s=getComputedStyle(e),b=bg(e),c=rgba(s.color);if(!c)return null;const f=over(c,b),l=[luminance(f),luminance(b)].sort((a,b)=>a-b);return {ratio:Number(((l[1]+.05)/(l[0]+.05)).toFixed(2)),text:e.textContent.trim().slice(0,100),element:e.tagName.toLowerCase()+'.'+e.className,font:s.fontSize,color:s.color,bg:b.slice(0,3).map(Math.round).join(','),rect:{y:Math.round(e.getBoundingClientRect().y),height:Math.round(e.getBoundingClientRect().height)}}}).filter(Boolean).sort((a,b)=>a.ratio-b.ratio);
const box=selector=>[...document.querySelectorAll(selector)].filter(visible).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{selector,text:e.textContent.trim().slice(0,70),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),font:s.fontSize,line:s.lineHeight,position:s.position,gap:s.gap,padding:s.padding,margin:s.margin}});
return{title:document.title,theme:document.documentElement.dataset.theme,spacing,type,colorCount:colors.length,colors,lowestContrast:contrasts.slice(0,7),elements:box('h1,.hero-lead,.hero-actions,.home-search,.hero-feature,.academy-hero,.academy-brand-visual,.academy-curriculum,.academy-tools,.lesson-list,.guide-heading,.guide-contents,.guide-section,.guide-section p,.guide-meta,.site-header,.proofbar'),disabled:els.filter(e=>e.matches(':disabled')).map(e=>({text:e.textContent.trim(),opacity:getComputedStyle(e).opacity})),overflow:document.documentElement.scrollWidth-innerWidth};
});
all.push({route,viewport,theme,name,...metrics});
console.log(name,JSON.stringify({type:metrics.type,spacing:metrics.spacing,colorCount:metrics.colorCount,lowestContrast:metrics.lowestContrast.slice(0,2),elements:metrics.elements,disabled:metrics.disabled,overflow:metrics.overflow}));
}
await context.close();
}
await browser.close();await fs.writeFile('DESIGN-IS-2026-10-16/visual-metrics.json',JSON.stringify(all,null,2));
