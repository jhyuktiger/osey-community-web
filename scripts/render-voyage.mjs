// Manual art export. The production build uses the checked-in transparent posters.
// Run node scripts/render-voyage.mjs [--preview] with Playwright Chromium installed.
import { build } from 'esbuild';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
const dir = 'test-results/book';
await mkdir(dir,{recursive:true});
const js = await build({entryPoints:['src/i18n/voyage/book.ts'], format:'iife', bundle:true, write:false, globalName:'voyage'});
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage();
  page.on('console', msg => { if (msg.type() === 'error') throw new Error(msg.text()); });
  await page.addScriptTag({content:js.outputFiles[0].text});
  for (const overhead of [false,true]) {
    await page.evaluate(top => {
      window.canvas = document.createElement('canvas');
      window.book = voyage.createBook(canvas,top);
      if (!book) throw new Error('WebGL 2 is required for the art export.');
    },overhead);
    async function frame(width, seconds, progress) {
      const url = await page.evaluate(([w,t,f]) => {
        book.draw(w,t,f);
        return canvas.toDataURL();
      },[width,seconds,progress]);
      return Buffer.from(url.split(',')[1],'base64');
    }
    const file = overhead ? 'atlas' : 'book';
    for (let stage = 1; stage <= 3; stage++) {
      const png = await frame(1800,0,(stage-1)*.34);
      await sharp(png).resize(720).webp({quality:92,alphaQuality:96}).toFile('public/voyage/'+file+'-'+stage+'.webp');
      if (stage === 1) await sharp(png).resize(640).flatten({background:'#ecdcca'}).png().toFile(dir+'/'+file+'.png');
    }
    if (!overhead && process.argv.includes('--preview')) {
      for(let i=0; i<120; i++) {
        const png = await frame(1080,i/24,.5-.5*Math.cos(2*Math.PI*i/120));
        await writeFile(dir+'/frame-'+String(i).padStart(3,'0')+'.png', png);
      }
    }
    await page.evaluate(()=>book.dispose());
  }
} finally { await browser.close(); }
