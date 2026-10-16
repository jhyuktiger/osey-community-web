import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const { launchBrowser } = await import(pathToFileURL(path.join(root, 'scripts/browser-engine.mjs')));
const browser = await launchBrowser();
const base = 'https://designer-crown-experimental-which.trycloudflare.com';
const results = [];
try {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    for (const route of ['/share/osey', '/academy', '/guides/node-basics']) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion, colorScheme: 'light' });
      const page = await context.newPage();
      const requests = [];
      const failures = [];
      page.on('request', req => requests.push({ url: req.url(), resourceType: req.resourceType(), started: Date.now(), request: req }));
      page.on('requestfailed', req => failures.push({ url: req.url(), error: req.failure()?.errorText }));
      const started = Date.now();
      const response = await page.goto(base + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(1500);
      const sampled = Date.now();
      const sample = await page.evaluate(() => {
        const visible = e => { const r=e.getBoundingClientRect(); const s=getComputedStyle(e);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'; };
        const infos = s => [...document.querySelectorAll(s)].filter(visible).map(e => ({ tag:e.tagName, class:e.className, role:e.getAttribute('role'), text:e.textContent.trim().slice(0,180) }));
        const resources = performance.getEntriesByType('resource').map(e=>({ name:e.name, initiatorType:e.initiatorType, duration:e.duration, startTime:e.startTime, responseEnd:e.responseEnd, encodedBodySize:e.encodedBodySize, decodedBodySize:e.decodedBodySize, transferSize:e.transferSize, deliveryType:e.deliveryType }));
        const js=resources.filter(e=>e.initiatorType==='script'||/\.js(?:\?|$)/.test(e.name));
        const nav=performance.getEntriesByType('navigation')[0];
        return { title:document.title, navigation:{ domContentLoadedEventEnd:nav.domContentLoadedEventEnd, loadEventEnd:nav.loadEventEnd, responseEnd:nav.responseEnd, transferSize:nav.transferSize, encodedBodySize:nav.encodedBodySize }, sampleTime:performance.now(), resources, jsCount:js.length, jsEncodedBodyBytes:js.reduce((n,e)=>n+e.encodedBodySize,0), jsTransferBytes:js.reduce((n,e)=>n+e.transferSize,0), jsDecodedBodyBytes:js.reduce((n,e)=>n+e.decodedBodySize,0), activeAnimations:document.getAnimations().filter(a=>a.playState==='running'||a.playState==='pending').map(a=>({name:a.animationName||a.id,playState:a.playState,target:a.effect?.target?.tagName,class:a.effect?.target?.className})), dialogs:infos('dialog[open],[role="dialog"][aria-modal="true"]'), alerts:infos('[role="alert"]'), statusText:infos('[role="status"]').filter(e=>e.text), badges:infos('.demo-small,.demo-badge,.demo-label,.lesson-read-badge,[class*="badge"]'), visibleInitialViewportBadges:[...document.querySelectorAll('.demo-small,.demo-badge,.demo-label,.lesson-read-badge,[class*="badge"]')].filter(e=>visible(e)&&e.getBoundingClientRect().top<innerHeight&&e.getBoundingClientRect().bottom>0).map(e=>e.textContent.trim()), prefetchResourceEntries:resources.filter(e=>/\_rsc=/.test(e.name)||e.initiatorType==='link') };
      });
      const reqs = requests.filter(r=>r.started<=sampled);
      const prefetch = [];
      for (const r of reqs) {
        const headers = await r.request.allHeaders();
        if(headers['next-router-prefetch']||headers.purpose==='prefetch'||headers['sec-purpose']?.includes('prefetch')) prefetch.push({url:r.url,type:r.resourceType,purpose:headers.purpose,secPurpose:headers['sec-purpose'],nextRouterPrefetch:headers['next-router-prefetch']});
      }
      let interaction = null;
      if(reducedMotion==='no-preference') {
        const button=page.getByRole('button',{name:'다크 모드로 전환',exact:true});
        await button.click({timeout:4000});
        await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark',{timeout:4000});
        interaction={control:'Header dark-mode toggle',success:true,navigationToSuccessfulToggleMs:Date.now()-started,method:'Conservative readiness upper bound: deliberate DCL+1500 ms sample first, then Playwright click and wait for documentElement.dataset.theme=dark. Not Lighthouse TTI.'};
        await page.getByRole('button',{name:'라이트 모드로 전환',exact:true}).click();
        const screenshot='/tmp/design-weight-'+route.replaceAll('/','_')+'.png';
        await page.screenshot({path:screenshot});
        sample.screenshot=screenshot;
      }
      const result={route,reducedMotion,status:response.status(),sampleBoundary:'DOMContentLoaded then 1500 ms, no scrolling or navigation',navigationToSampleWallMs:sampled-started,requestCount:reqs.length,requests:reqs.map(({request,...r})=>r),failures,prefetchRequests:prefetch,interaction,...sample};
      results.push(result);
      await fs.writeFile('/tmp/design-weight-metrics.json',JSON.stringify({ measuredAt:new Date().toISOString(),base,viewport:{width:1440,height:1000},browser:browser.version(),results },null,2));
      console.log(JSON.stringify({route,reducedMotion,status:result.status,jsEncodedBodyBytes:result.jsEncodedBodyBytes,jsTransferBytes:result.jsTransferBytes,jsCount:result.jsCount,requests:result.requestCount,prefetch:prefetch.length,activeAnimations:result.activeAnimations.length,dialogs:result.dialogs.length,alerts:result.alerts.length,badges:result.badges,viewportBadges:result.visibleInitialViewportBadges,statusText:result.statusText,interaction,failures}));
      await context.close();
    }
  }
} finally { await browser.close(); }
