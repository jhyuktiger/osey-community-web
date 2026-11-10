import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'node:http';
import { chromium, webkit } from 'playwright';

const output = path.resolve(process.env.TEST_REPORT_DIR || 'test-results/ux-launch-2026-11-10/game/native');
await fs.mkdir(output, { recursive: true });
const report = { at: new Date().toISOString(), cases: [], serverRequests: [], scope: 'Native browsers, original static game bytes; initial contexts have no routes/cache disabling. Local HTTP fixture applies repository cache headers; deployment/header/router validation belongs to full preview.' };
let server, blockedPath = null;
let base = process.env.TEST_BASE_URL;
if (!base) {
  const headers = await fs.readFile('public/_headers', 'utf8');
  const mediaCache = headers.match(/\/game\/media\/\*\s+! Cache-Control\s+Cache-Control:\s*([^\n]+)/)?.[1] || 'public, max-age=0, must-revalidate, no-transform';
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
  server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://local').pathname;
    let file = path.resolve('public', pathname === '/game' || pathname === '/game/' ? 'game/index.html' : '.' + pathname);
    try {
      assert.ok(file.startsWith(path.resolve('public') + path.sep));
      if (pathname === blockedPath) throw Error('controlled unavailable media');
      if (pathname === '/game/player.html' && process.env.GAME_BASELINE_PLAYER) file = process.env.GAME_BASELINE_PLAYER;
      const bytes = await fs.readFile(file);
      const cache = pathname.startsWith('/game/media/') ? mediaCache : 'public, max-age=0, must-revalidate, no-transform';
      let body=bytes,status=200;const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/),extra={};
      if(range&&path.extname(file)==='.mp4'){const begin=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.length-1):bytes.length-1;body=bytes.subarray(begin,end+1);status=206;extra['Content-Range']=`bytes ${begin}-${end}/${bytes.length}`}
      res.writeHead(status, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': cache, 'Accept-Ranges':'bytes', 'X-Content-Type-Options': 'nosniff',...extra });
      report.serverRequests.push({ pathname, bytes: body.length, status, range: req.headers.range || null }); res.end(body);
    } catch { res.writeHead(503, { 'Cache-Control': 'no-store' }); report.serverRequests.push({ pathname, status: 503, bytes: 0 }); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`;
}
report.base = base;
const snapshot = async frame => frame.evaluate(() => ({
  overlay: document.querySelector('.ov.on')?.id || null, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  videos: [...document.querySelectorAll('video')].map(v => ({ id: v.id, paused: v.paused, time: v.currentTime, readyState: v.readyState, src: v.getAttribute('src'), deferred: v.dataset.src || null })),
  resources: performance.getEntriesByType('resource').map(e => ({ name: e.name, transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize })),
}));
async function open(context) {
  const page = await context.newPage(); await page.goto(base + '/game?lang=en', { waitUntil: 'domcontentloaded' });
  await page.locator('#loadScreen').waitFor({ state: 'hidden', timeout: 35000 });
  const frame = page.frames().find(f => f.parentFrame() === page.mainFrame()); await frame.locator('#next').waitFor({ state: 'visible' });
  return { page, frame };
}
try {
  for (const engine of (process.env.TEST_ENGINES || 'chromium,webkit').split(',')) {
    const browser = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? { headless: true } : { channel: 'chrome', headless: true, args: ['--mute-audio'] });
    try {
      for (const width of [1440, 390]) {
        const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
        const c = { engine, width, errors: [], failures: [], snapshots: {} }; report.cases.push(c);
        context.on('page', page => page.on('pageerror', e => c.errors.push(e.message)));
        const start = report.serverRequests.length;
        const { page, frame } = await open(context); await page.waitForTimeout(700);
        c.snapshots.title = await snapshot(frame);
        c.playerDocument = await page.evaluate(() => { const e = performance.getEntriesByType('resource').find(e => e.name.endsWith('/game/player.html')); return e && { transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize }; });
        c.initialResponses = report.serverRequests.slice(start); c.initialBodyBytes = c.initialResponses.reduce((sum, r) => sum + r.bytes, 0);
        await page.screenshot({ path: path.join(output, `${engine}-${width}-title.png`) });
        assert.ok(c.playerDocument.decodedBodySize < 180000, 'Network player document shrinks below 180KB');
        if (server) assert.ok(c.initialBodyBytes < 1800000, 'All actual initial response bodies shrink below 1.8MB');
        const title = c.snapshots.title.videos.find(v => v.id === 'oseyVid'); assert.equal(title.paused, false);
        assert.equal(c.snapshots.title.videos.find(v => v.id === 'thanksVid').src, null, 'Finale video is not fetched on title');
        await frame.locator('#next').click(); const before = await snapshot(frame); await page.waitForTimeout(750); const after = await snapshot(frame); c.snapshots.howto = { before, after };
        assert.equal(after.videos[0].paused, true); assert.ok(Math.abs(after.videos[0].time - before.videos[0].time) < .05, 'Hidden title time stays fixed');
        await frame.locator('#howtoBack').click(); await page.waitForTimeout(250); c.snapshots.returned = await snapshot(frame); assert.equal(c.snapshots.returned.videos[0].paused, false);
        await frame.locator('#next').click(); await frame.locator('#go').click(); await page.waitForTimeout(200); c.snapshots.play = await snapshot(frame); assert.equal(c.snapshots.play.videos[0].paused, true);
        await page.keyboard.press('Escape'); await frame.locator('#pause [data-home]').click();await frame.locator('#start').waitFor({state:'visible'});await page.waitForFunction(()=>!history.state?.oseyGameExitV1);
        const revisitStart = report.serverRequests.length; await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('#loadScreen').waitFor({ state: 'hidden' }); await page.waitForTimeout(400);
        c.revisitResponses = report.serverRequests.slice(revisitStart); c.revisitMediaRequests = c.revisitResponses.filter(r => r.pathname.startsWith('/game/media/'));
        if (server) { assert.equal(c.revisitMediaRequests.filter(r=>!r.pathname.endsWith('.mp4')).length, 0, 'Immutable images reuse browser cache on revisit'); assert.ok(c.revisitMediaRequests.reduce((sum,r)=>sum+r.bytes,0)<=39929, 'Any WebKit video range recheck is bounded by the original 39,927 byte video plus a 2 byte probe'); }
        const again=page.frames().find(f=>f.parentFrame()===page.mainFrame());await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(1000);c.snapshots.reducedAfterPlay=await snapshot(again);assert.equal(c.snapshots.reducedAfterPlay.videos[0].paused,true);await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForTimeout(200);assert.equal((await snapshot(again)).videos[0].paused,false);
        assert.deepEqual(c.errors, []); await context.close();
      }
      const reduced = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
      const r = await open(reduced); await r.page.waitForTimeout(300); const still = await snapshot(r.frame);
      assert.ok(still.videos.every(v => v.paused && v.src === null), 'Reduced motion keeps both videos unloaded and stopped'); report.cases.push({ engine, reducedMotion: still }); await reduced.close();
      const complete=await browser.newContext({viewport:{width:390,height:844}});await complete.addInitScript(()=>{localStorage.setItem('osey-unlocked','8');localStorage.setItem('osey-howto-seen','1')});
      const f=await open(complete);await f.frame.locator('#openLog').click();await f.frame.locator('#openFinale').click();await f.frame.waitForFunction(()=>document.getElementById('thanksVid').readyState>=2);await f.page.waitForTimeout(250);const finale=await snapshot(f.frame);assert.equal(finale.videos[0].paused,true);assert.equal(finale.videos[1].paused,false);await f.frame.locator('#finale .hero img').evaluate(i=>i.decode());await f.page.screenshot({path:path.join(output,`${engine}-finale.png`)});await f.frame.locator('#fAlbum').click();const album=await snapshot(f.frame);assert.ok(album.videos.every(v=>v.paused));report.cases.push({engine,finale,album});await complete.close();
      if(server){
        const source=await fs.readFile('public/game/player.html','utf8');blockedPath=source.match(/<video id="oseyVid" data-src="([^"]+)"/)[1];
        const fallback=await browser.newContext({viewport:{width:390,height:844}});const v=await open(fallback);await v.page.waitForTimeout(400);const poster=await snapshot(v.frame);assert.equal(poster.videos[0].paused,true);await v.page.screenshot({path:path.join(output,`${engine}-video-fallback.png`)});report.cases.push({engine,videoFailurePoster:poster});await fallback.close();blockedPath=null;
      }
      if(server){
        const source=await fs.readFile('public/game/player.html','utf8');
        for(const [failure,pattern] of [['spriteSheet',/const SHEET=img\('([^']+)'/],['laterBackground',/tokyo:\{bg:'([^']+)'/]]){
          blockedPath=source.match(pattern)[1];
          const failed=await browser.newContext();const p=await failed.newPage();const failures=[];p.on('pageerror',e=>failures.push(e.message));await p.goto(base+'/game?lang=en',{waitUntil:'domcontentloaded'});await p.locator('#gameRetry').waitFor({state:'visible',timeout:8000});assert.equal(await p.locator('#loadScreen').isVisible(),true);const errorText=await p.locator('#gameStatus').textContent();blockedPath=null;await p.locator('#gameRetry').click();await p.locator('#loadScreen').waitFor({state:'hidden',timeout:8000});assert.deepEqual(failures,[]);report.cases.push({engine,criticalFailure:{failure,errorText,retryReady:true,errors:failures}});await failed.close();
        }
      }
    } finally { await browser.close(); }
  }
} catch (error) { report.error = error.stack; process.exitCode = 1; }
finally { await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(report, null, 2)); if (server) await new Promise(resolve => server.close(resolve)); }
console.log(JSON.stringify({ base, cases: report.cases.length, error: report.error || null, output }));
