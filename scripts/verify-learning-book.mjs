import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.TEST_BASE_URL || 'http://127.0.0.1:3001');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname));
const engine = process.env.TEST_BROWSER_ENGINE || 'chromium';
const output = 'test-results/book/' + engine;
await mkdir(output,{recursive:true});
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({args:['--enable-unsafe-swiftshader']});
const errors = [], results = [];
async function fixture(width, theme, test, mode = 'static') {
  const context = await browser.newContext({
    viewport: { width, height: width < 760 ? 844 : 1040 }, colorScheme:theme,
    isMobile:width<760, hasTouch:width<760, reducedMotion: mode === 'static' ? 'reduce' : 'no-preference',
    extraHTTPHeaders:{ DNT:'1', 'Sec-GPC':'1' },
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== base.origin || url.pathname.startsWith('/api/') || request.method() !== 'GET') return route.abort();
    if (url.pathname.startsWith('/sea/') || url.pathname.startsWith('/game/')) errors.push('Unrelated media: '+url.pathname);
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({theme,mode}) => {
    localStorage.setItem('odyssey-concept-theme',theme);
    if (mode === 'save') Object.defineProperty(navigator, 'connection', {
      value: Object.assign(new EventTarget(), { saveData: true }),
    });
    const original = HTMLCanvasElement.prototype.getContext;
    window.bookContexts = 0;
    HTMLCanvasElement.prototype.getContext = function(type,...options) {
      if (type === 'webgl2' && this.closest('[data-learning-book]')) {
        window.bookContexts++;
        if (mode === 'no-gl') return null;
      }
      return original.call(this,type,...options);
    };
  }, {theme,mode});
  try { await test(page); } finally { await context.close(); }
}
async function visit(page, path) {
  const res = await page.goto(new URL(path,base).href,{waitUntil:'load'});
  assert.equal(res.status(),200,path);
  await page.locator('.global-search-toggle:not(:disabled)').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth+1),false,path);
}
async function still(page) {
  const poster = page.locator('[data-learning-book]');
  await poster.evaluate(async el => {
    const image = new Image();
    image.src = getComputedStyle(el).backgroundImage.split('"')[1];
    await image.decode();
    if (!image.naturalWidth) throw new Error(image.src);
  });
  assert.equal(await poster.locator('canvas[data-live]').count(),0);
}
try {
  for (const width of [320,390,768,1440]) {
    const theme = width === 320 || width === 768 ? 'dark' : 'light';
    await fixture(width,theme,async page => {
      for (const locale of ['ko','en','zh-CN','ja','es','id','vi']) {
        const root = locale === 'ko' ? '' : '/' + locale;
        await visit(page,root || '/');
        await still(page);
        const portrait = await page.locator('.feature-image').boundingBox();
        const book = await page.locator('[data-learning-book]').boundingBox();
        const title = await page.locator('#home-academy-title').boundingBox();
        assert.ok(book.y + book.height <= title.y+1, 'The illustration clears the caption');
        assert.ok(portrait.y < page.viewportSize().height,locale+' '+width);
        assert.equal(await page.locator('.hero-feature').getAttribute('href'),await page.locator('[data-home-primary-learning]').getAttribute('href'));
        if (locale === 'ko') await page.screenshot({path:output+'/home-'+width+'.png'});
        await visit(page,root+'/academy');
        await still(page);
        const steps = page.locator('[data-intro-route] a');
        assert.deepEqual(await steps.evaluateAll(list=>list.map(a=>a.getAttribute('href'))),['01','02','05'].map(id=>root+'/academy/'+id+'?learning=overview#lesson-summary'));
        assert.ok(await steps.evaluateAll(list=>list.every(a=>a.offsetWidth >= 44 && a.offsetHeight >=44)));
        assert.equal(await page.evaluate(()=>window.bookContexts),0);
        if (locale === 'ko') {
          await page.screenshot({path:output+'/academy-'+width+'.png'});
          await page.locator('[data-osey-game-entry=card]').screenshot({path:output+'/cruise-'+width+'.png'});
        }
        await visit(page,root+'/academy/bitcoin/transactions-and-fees');
        const flow = page.locator('[data-bitcoin-confirmation-flow]');
        assert.equal(await flow.locator('li > svg').count(),3);
        if (locale==='ko') await flow.screenshot({path:output+'/confirm-'+width+'.png'});
        results.push({width,locale,theme,portrait:portrait.y});
      }
    });
  }
  await fixture(390, 'light', async page => {
    const records = {
      'osey-unlocked': '3',
      'osey-rate-seoul': '2',
      'odyssey-osey-reading-progress-v1': '["01","02"]',
      'odyssey-osey-academy-resume-v1': '05',
      'odyssey-osey-academy-resume-context-v1': '{"id":"05","topic":"overview"}',
    };
    await visit(page, '/');
    await page.evaluate(values => {
      for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
    }, records);
    await visit(page, '/academy');
    await page.locator('[data-learning-book][data-stop="3"]').waitFor();
    assert.equal(await page.locator('[data-intro-route] [data-read=true]').count(), 2);
    const last = page.locator('[data-route-stop="3"][aria-current=step]');
    await last.tap();
    await page.waitForURL('**/academy/05?learning=overview#lesson-summary');
    await page.locator('#lesson-summary').waitFor();
    await page.goBack();
    await page.locator('[data-route-stop="3"][aria-current=step]').waitFor();
    assert.deepEqual(await page.evaluate(keys =>
      Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), Object.keys(records)), records);
    results.push({mode:'mobile-resume',engine});
  });
  for (const mode of ['save','mobile','no-gl','live']) {
    await fixture(mode === 'mobile' ? 390 : 1440,'light',async page => {
      await visit(page,'/');
      await still(page);
      assert.equal(await page.evaluate(()=>window.bookContexts),0,'No eager WebGL');
      const target = page.locator('[data-home-primary-learning]');
      await target.focus();
      if (mode === 'live' && engine === 'chromium') {
        await page.locator('canvas[data-live]').waitFor();
        assert.ok(await page.locator('canvas[data-live]').evaluate(el => Math.abs(el.height / el.width - .58) < .01));
        await page.locator('[data-home-portrait-toggle]').click();
        await page.locator('canvas[data-live]').waitFor({state:'detached'});
        await page.locator('[data-home-portrait-toggle]').click();
        await target.hover();
        await page.locator('canvas[data-live]').waitFor();
        await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
        await page.locator('canvas[data-live]').waitFor({state:'detached'});
        await still(page);
      } else if (mode !== 'live') {
        if (mode === 'no-gl') await page.waitForFunction(()=>window.bookContexts>0);
        else assert.equal(await page.evaluate(()=>window.bookContexts),0);
        await still(page);
      }
      await target.click();
      await page.waitForURL('**/academy/01?learning=overview#lesson-summary');
      if (mode === 'live' && engine === 'chromium') {
        await visit(page, '/academy');
        await page.locator('[data-route-stop="2"]').focus();
        const active = page.locator('[data-learning-book=atlas] canvas[data-live]');
        await active.waitFor();
        assert.ok(await active.evaluate(el => Math.abs(el.height / el.width - .74) < .01));
        await page.screenshot({path:output+'/atlas-live.png'});
        await page.emulateMedia({reducedMotion:'reduce'});
        await active.waitFor({state:'detached'});
        await still(page);
      }
      results.push({mode,engine});
    },mode);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,results.length,'learning illustration cases');
} finally {
  await writeFile(output+'/summary.json',JSON.stringify({results,errors},null,2));
  await browser.close();
}
