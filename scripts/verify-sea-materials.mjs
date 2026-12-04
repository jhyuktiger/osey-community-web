import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { launchBrowser } from './browser-engine.mjs';

// Use the shipped cascade, not copies of material values. Dynamic markup mirrors
// the small waiting/photo components that app.js creates outside sea.html.
const html = await fs.readFile(new URL('../public/sea.html', import.meta.url), 'utf8');
const styles = await Promise.all([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)]
  .map(([, href]) => fs.readFile(new URL(`../public${href}`, import.meta.url), 'utf8')));
const fixture = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/<link\b[^>]*>/g, '').replace(/<img\b[^>]*>/g, '');
const browser = await launchBrowser();
const failures = [];
let cases = 0;
try {
  for (const [width, height, hasTouch] of [[1280,900,false],[375,812,true],[844,390,true]]) {
    const context = await browser.newContext({viewport:{width,height},hasTouch,reducedMotion:'reduce'});
    const page = await context.newPage();
    await page.setContent(fixture);
    for (const content of styles) await page.addStyleTag({content});
    await page.evaluate(() => {
      document.querySelector('#sea-entrance').hidden = true;
      document.querySelector('#sea-loading').hidden = true;
      document.querySelector('#sea-first-step').hidden = false;
      document.querySelector('#sea-skipping-entry').disabled = false;
      document.querySelector('.sea-star-button').disabled = false;
      document.querySelector('#sea-chrome').insertAdjacentHTML('beforeend',
        '<div class="sea-sled-waiting"><div class="sea-sled-waiting-actions"><button class="sea-sled-watch">Invite</button></div></div><button id="material-standalone" class="sea-sled-watch">Watch</button>');
      document.querySelector('#sea-app').insertAdjacentHTML('beforeend',
        '<section class="sea-photo-booth"><header class="sea-photo-heading sea-photo-glass">Photo</header></section>');
    });
    const session = browser.browserType().name() === 'chromium' ? await context.newCDPSession(page) : null;
    for (const mode of ['normal','reduce','contrast']) {
      await page.emulateMedia({contrast: mode === 'contrast' ? 'more' : 'no-preference'});
      // Playwright has no reduce-transparency option; CDP sets the actual query.
      if (session) {
        await session.send('Emulation.setEmulatedMedia',{features:[
          {name:'prefers-reduced-transparency',value:mode==='reduce'?'reduce':'no-preference'},
          {name:'prefers-contrast',value:mode==='contrast'?'more':'no-preference'},
          {name:'prefers-reduced-motion',value:'reduce'},
        ]});
      } else if (mode === 'reduce') continue; // engine cannot emulate this preference
      const results = await page.evaluate(({mode,hasTouch}) => {
        const problems = [];
        if(matchMedia('(prefers-contrast:more)').matches!==(mode==='contrast'))problems.push('contrast emulation mismatch');
        if(mode==='reduce'&&!matchMedia('(prefers-reduced-transparency:reduce)').matches)problems.push('transparency emulation mismatch');
        const css = selector => getComputedStyle(document.querySelector(selector));
        const rgb = value => (value.match(/[\d.]+/g)||[]).map(Number);
        const blend = (fg,bg) => fg.slice(0,3).map((v,i)=>v*(fg[3]??1)+bg[i]*(1-(fg[3]??1)));
        const lum = c => c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
        const ratio = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
        for(const selector of ['.sea-count','.sea-first-step > button:not(.sea-first-step-dismiss)','#sea-skipping-entry',...(!hasTouch?['.sea-star-button']:[])]) {
          const node = document.querySelector(selector), fg = rgb(getComputedStyle(node).color);
          for(const base of [0,255]) {
            let bg=[base,base,base]; const layers=[];
            for(let e=node;e&&e.id!=='sea-chrome';e=e.parentElement)layers.push(rgb(getComputedStyle(e).backgroundColor));
            for(const layer of layers.reverse())bg=blend(layer,bg);
            const contrast=ratio(blend(fg,bg),bg);
            if(contrast<4.5)problems.push(`${selector} contrast ${contrast.toFixed(3)} on ${base}`);
          }
        }
        if(mode!=='normal') {
          for(const selector of ['.sea-photo-glass','.sea-sky-exit','.sea-sky-footer button',...(hasTouch?['.sea-joystick','.sea-joystick-thumb']:[])]) {
            const s=css(selector);
            if((rgb(s.backgroundColor)[3]??1)!==1)problems.push(`${selector} is not opaque`);
            if(s.backdropFilter!=='none'&&s.webkitBackdropFilter!=='none')problems.push(`${selector} retains blur`);
          }
          if(hasTouch){document.querySelector('.sea-joystick').dataset.active='true';if((rgb(css('.sea-joystick').backgroundColor)[3]??1)!==1)problems.push('active joystick is not opaque');}
        }
        for(const selector of ['.sea-sled-waiting .sea-sled-watch',...(!hasTouch?['.sea-place-stack .sea-mining-card']:[])]){
          const s=css(selector); if(s.backdropFilter!=='none'&&s.webkitBackdropFilter!=='none')problems.push(`${selector} stacks blur`);
        }
        if(mode==='normal'&&css('#material-standalone').backdropFilter==='none'&&css('#material-standalone').webkitBackdropFilter==='none')problems.push('standalone sled control lost its frost');
        return problems;
      },{mode,hasTouch});
      const label=`${width}x${height} ${mode}`; cases++;
      if(results.length)failures.push({label,results});
      else console.log(`PASS ${label}`);
    }
    if(session) await session.detach();
    await context.close();
  }
} finally { await browser.close(); }
assert.deepEqual(failures,[],JSON.stringify(failures,null,2));
console.log(`PASS ${cases} material contrast/preference/nesting cases`);
