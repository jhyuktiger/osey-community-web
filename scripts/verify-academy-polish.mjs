import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { launchBrowser, assertDocumentResponse, pressKey } from './browser-engine.mjs';

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:3001';
const output = path.resolve(process.env.TEST_SCREENSHOT_DIR || 'test-results/academy-refine/polish');
const visitKey = 'odyssey-osey-academy-resume-v1';
const readKey = 'odyssey-osey-reading-progress-v1';
const ids = ['01','02','03','04','05','06','07','08'];
const browser = await launchBrowser();
const results = [], errors = [], measurements = [];
await fs.mkdir(output, { recursive: true });
async function check(name, run) {
  if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
  try { await run(); results.push({ name, status: 'PASS' }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: 'FAIL', message: error.message }); console.error(`FAIL ${name}: ${error.stack}`); process.exitCode = 1; }
}
async function fixture({width=390,theme='light',last=null,read=[],blocked=false,js=true}={}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce', javaScriptEnabled: js });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(({visitKey,readKey,last,read,theme,blocked}) => {
    if (!sessionStorage.getItem('test-academy-polish-seeded')) {
      sessionStorage.setItem('test-academy-polish-seeded','1');
      if (last !== null) localStorage.setItem(visitKey,last);
      localStorage.setItem(readKey,JSON.stringify(read));
      localStorage.setItem('odyssey-concept-theme',theme);
    }
    if (blocked) Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Test storage blocked','SecurityError');}});
  }, {visitKey,readKey,last,read,theme,blocked});
  await assertDocumentResponse(await page.goto(`${base}/academy`,{waitUntil:'networkidle'}),'/academy');
  await page.evaluate(() => document.fonts.ready);
  return {context,page};
}
async function marker(page,id) {
  await page.waitForFunction(id => {
    const rows=[...document.querySelectorAll('[data-resume-lesson]')];
    return id === null ? rows.length === 0 : rows.length === 1 && rows[0].getAttribute('data-resume-lesson') === id;
  },id);
}
async function assertRows(page, count=8) {
  assert.equal(await page.locator('.lesson-list article').count(),count);
  for(const row of await page.locator('.lesson-list article').all()) {
    const link=row.locator('a');
    assert.equal(await link.count(),1,'One keyboard link per row');
    const title=await row.locator('h3').innerText();
    assert.equal(await link.getAttribute('aria-labelledby'),await row.locator('h3').getAttribute('id'));
    assert.ok(await page.getByRole('link',{name:title,exact:true}).count() >= 1,'Badge does not replace the title accessible name');
    assert.ok((await link.boundingBox()).height >= 44);
  }
}
try {
  await check('new behavior: natural photo frame without tiny overlay captions',async()=>{
    for(const width of [320,390,760,1440]) for(const theme of ['light','dark']) {
      const {context,page}=await fixture({width,theme});
      try {
        const frame=page.locator('.academy-brand-visual'), image=frame.locator('img');
        await image.evaluate(element=>element.decode());
        const box=await frame.boundingBox();
        assert.ok(Math.abs(box.width/box.height-1586/992)<.005,`Natural frame ratio at${width}: ${box.width/box.height}`);
        assert.equal(await image.evaluate(element=>getComputedStyle(element).objectFit),'contain');
        assert.equal(await image.getAttribute('alt'),'한 손을 펼쳐 학습을 안내하는 오세이');
        assert.equal(await frame.locator('span').count(),0,'No tiny labels over portrait');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
        measurements.push({width,theme,frame:box});
        await page.locator('.academy-hero').screenshot({path:`${output}/academy-${width}-${theme}.png`});
      } finally {await context.close();}
    }
  });
  await check('new behavior: mobile first lesson arrives sooner with usable controls',async()=>{
    for(const [width,max] of [[390,1050],[320,1120]]) {
      const {context,page}=await fixture({width});
      try {
        const titleY=await page.locator('.lesson-list h3').first().evaluate(element=>element.getBoundingClientRect().top+scrollY);
        measurements.push({width,titleY,max});
        assert.ok(titleY<=max,`${width}px first title ${titleY} must be ≤${max}`);
        for(const selector of ['.academy-resume .button','nav[data-academy-browse] a[href="#curriculum-title"]','.academy-tools button','.academy-tools .search-field']) {
          for(const control of await page.locator(selector).all()) assert.ok((await control.boundingBox()).height>=44,`44px ${selector}`);
        }
        const jump=page.locator('nav[data-academy-browse] a[href="#curriculum-title"]');
        await jump.focus();await pressKey(page,'Enter');
        await page.waitForURL(url=>url.hash==='#curriculum-title');
        await page.waitForFunction(()=>document.activeElement?.id==='curriculum-title');
        const top=await page.locator('#curriculum-title').evaluate(element=>element.getBoundingClientRect().top);
        assert.ok(top>(await page.locator('.site-header').boundingBox()).height);
      } finally {await context.close();}
    }
  });
  await check('new behavior: unread visited lesson has one descriptive row marker',async()=>{
    const {context,page}=await fixture({last:'04',read:['01','02']});
    try {
      await marker(page,'04');await assertRows(page);
      assert.equal(await page.locator('[data-resume-lesson="04"]').getByText('읽던 편',{exact:true}).count(),1);
      const row=page.locator('[data-resume-lesson="04"]');
      const description=await row.locator('a').getAttribute('aria-describedby');
      assert.ok(description && await page.locator(`#${description}`).getByText('읽던 편',{exact:true}).count()===1);
      assert.equal(await page.locator('.lesson-list').getByText('영상 준비 중',{exact:true}).count(),0);
      assert.ok(await page.locator('.academy-note').getByText('학습 요약 8편 · 영상 5편 공개',{exact:true}).isVisible());
      assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuenow'),'2','Visits never become read marks');
      await row.screenshot({path:`${output}/reading-row-390.png`});
    } finally {await context.close();}
  });
  await check('no marker for absent invalid already-read or completed history',async()=>{
    for(const [last,read] of [[null,[]],['09',[]],[' 04',[]],['"04"',[]],['04',['01','04']],['08',ids]]) {
      const {context,page}=await fixture({last,read});
      try {await marker(page,null);await assertRows(page);} finally {await context.close();}
    }
  });
  await check('filters empty reset and query restoration keep the same resume policy',async()=>{
    const {context,page}=await fixture({last:'04',read:['01']});
    try {
      await marker(page,'04');
      await page.getByRole('button',{name:'사업 구상',exact:true}).click();await marker(page,null);
      assert.ok(await page.locator('.academy-resume').getByRole('link',{name:'이어서 읽기 · 04',exact:true}).isVisible());
      await page.getByRole('button',{name:'전체',exact:true}).click();await marker(page,'04');
      await page.locator('#academy-search').fill('zzzzzzzzzzzzzz');
      await page.getByRole('button',{name:'검색 초기화',exact:true}).waitFor();await marker(page,null);
      await page.getByRole('button',{name:'검색 초기화',exact:true}).click();await marker(page,'04');
      assert.equal(await page.locator('#academy-search').inputValue(),'');
      assert.equal(await page.evaluate(()=>document.activeElement?.id),'academy-search');
    } finally {await context.close();}
  });
  await check('manual read undo and actual list return update row orientation',async()=>{
    const {context,page}=await fixture({last:'04',read:['01']});
    try {
      await marker(page,'04');
      await page.locator('[data-lesson-id="04"] > a').click();await page.waitForURL(url=>url.pathname==='/academy/04'&&url.hash==='#lesson-summary');
      await page.getByRole('button',{name:'읽음으로 표시',exact:true}).click();
      await page.locator('.back-link').click();await page.waitForURL(url=>url.pathname==='/academy');
      await marker(page,null);assert.equal(await page.locator('.academy-reading-track').getAttribute('aria-valuenow'),'2');
      await page.locator('[data-lesson-id="04"] > a').click();await page.waitForURL(url=>url.pathname==='/academy/04'&&url.hash==='#lesson-summary');
      await page.getByRole('button',{name:'읽음 표시 취소',exact:true}).click();
      await page.locator('.back-link').click();await page.waitForURL(url=>url.pathname==='/academy');await marker(page,'04');
    } finally {await context.close();}
  });
  await check('cross-tab visits read changes and clear reconcile hero and row',async()=>{
    const {context,page}=await fixture({last:'04'});
    try {
      await marker(page,'04');const source=await context.newPage();await source.goto(`${base}/about`,{waitUntil:'networkidle'});
      await source.evaluate(key=>localStorage.setItem(key,'06'),visitKey);await marker(page,'06');
      await source.evaluate(key=>localStorage.setItem(key,JSON.stringify(['06'])),readKey);await marker(page,null);
      await source.evaluate(key=>localStorage.setItem(key,JSON.stringify([])),readKey);await marker(page,'06');
      await source.evaluate(()=>localStorage.clear());await marker(page,null);
      await page.waitForFunction(()=>document.querySelector('.academy-reading-track')?.getAttribute('aria-valuenow')==='0');
    } finally {await context.close();}
  });
  await check('blocked storage retains genuine current-tab unread visit',async()=>{
    const {context,page}=await fixture({blocked:true});
    try {
      await marker(page,null);await page.locator('[data-lesson-id="04"] > a').click();await page.waitForURL(url=>url.pathname==='/academy/04'&&url.hash==='#lesson-summary');
      await page.locator('.back-link').click();await page.waitForURL(url=>url.pathname==='/academy');await marker(page,'04');
      assert.ok(await page.getByText('이어 읽기 위치는 현재 탭에서만 유지됩니다.',{exact:true}).isVisible());
    } finally {await context.close();}
  });
  await check('no-JavaScript curriculum and direct entry stay usable',async()=>{
    const {context,page}=await fixture({width:320,js:false});
    try {await assertRows(page);assert.equal(await page.locator('[data-resume-lesson]').count(),0);assert.equal(await page.locator('.academy-resume .button').getAttribute('href'),'/academy/01#lesson-summary');} finally {await context.close();}
  });
  await check('no browser runtime errors',async()=>assert.deepEqual(errors,[]));
} finally {await fs.writeFile(`${output}/results.json`,JSON.stringify({base,engine:browser.browserType().name(),results,measurements,errors},null,2));await browser.close();}
