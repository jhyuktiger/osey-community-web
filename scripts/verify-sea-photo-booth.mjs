import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base=process.env.SEA_PREVIEW_URL||'http://127.0.0.1:3043';
const output=process.env.SEA_PHOTO_ARTIFACTS||'/tmp/osey-sea-photo-check';
await mkdir(output,{recursive:true});
async function assertPreviewClear(page,label){
  const boxes=await page.locator('.sea-photo-booth').evaluate(root=>{
    const rect=selector=>{const r=root.querySelector(selector).getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height};};
    return {header:rect('.sea-photo-heading'),panel:rect('.sea-photo-panel'),preview:rect('.sea-photo-result'),image:rect('.sea-photo-result img')};
  });
  assert.ok(boxes.preview.top>=boxes.header.bottom+4,label+': preview clears the actual heading');
  assert.ok(boxes.preview.bottom<=boxes.panel.top-4,label+': preview clears the actual controls');
  assert.ok(boxes.image.bottom<=boxes.panel.top-4,label+': the whole PNG, including branding, stays visible');
  assert.ok(boxes.image.height>75,label+': preview retains useful height');
}
const browser=await chromium.launch({headless:true});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'/sea/');
  // Isolated UI fixture still uses the production world, real GLTF avatars,
  // actual companion models, local brand SVG and actual WebGL capture.
  await page.evaluate(async()=>{
    const [{createOseyWorld},THREE,{loadOseyAvatarLibrary},{createPhotoBooth}]=await Promise.all([
      import('/sea/world.js'),import('/sea/vendor/three.module.js'),import('/sea/avatar-library.js'),import('/sea/photo-booth.js')]);
    const link=document.createElement('link');link.rel='stylesheet';link.href='/sea/photo-booth.css';document.head.append(link);
    const mount=document.createElement('main');mount.id='sea-app';mount.style.cssText='position:fixed;inset:0;overflow:hidden;width:100%;height:100%;';document.body.replaceChildren(mount);
    const chrome=document.createElement('header');chrome.id='sea-chrome';chrome.textContent='Background harbor controls';mount.append(chrome);
    const worldMount=document.createElement('div');worldMount.style.cssText='position:absolute;inset:0;';mount.append(worldMount);
    const library=await loadOseyAvatarLibrary();
    const world=createOseyWorld(THREE,worldMount,{createAvatar:identity=>library.create(identity)});
    world.setLocalAvatar({id:'self',gender:'female',nickname:'내 이름'});
    world.setPose({x:2.1,z:3.3,rotation:0});
    world.syncPlayers([{id:'friend',nickname:'친구 이름',gender:'male',x:3.6,z:3.5,rotation:0}]);
    let opens=0,closes=0;
    const booth=createPhotoBooth({mount,world,getInviteUrl:()=>location.origin+'/sea/?room=test&meet=public-placeholder',getInviteLabel:()=> '같은 장소 초대 링크',onOpen(){opens++;mount.dataset.photo='true';world.setControlsLocked(true,{preserveEmote:true});},onClose(){closes++;delete mount.dataset.photo;world.setControlsLocked(false);}});
    window.__photoCheck={world,booth,getCounts:()=>({opens,closes})};
  });
  await page.waitForTimeout(1500);
  for(const [name,width,height] of [['portrait',390,844],['small-phone',360,650],['landscape',844,390],['tablet',1024,1366],['desktop',1440,900]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>window.__photoCheck.booth.open()),true);
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#sea-chrome').evaluate(node=>getComputedStyle(node).visibility),'hidden','photo mode hides the inactive background HUD');
    const geometry=await page.locator('.sea-photo-booth').evaluate(root=>[...root.querySelectorAll('button')].filter(node=>node.getClientRects().length).map(node=>{const rect=node.getBoundingClientRect();return {text:node.textContent.trim(),x:rect.x,y:rect.y,w:rect.width,h:rect.height};}));
    for(const button of geometry){assert.ok(button.h>=44,`${name}: ${button.text} is a 44px target`);assert.ok(button.x>=0&&button.x+button.w<=width+1,`${name}: horizontal button bounds`);assert.ok(button.y>=0&&button.y+button.h<=height+1,`${name}: vertical button bounds`);}
    await page.screenshot({path:`${output}/${name}.png`});
    await page.locator('[data-photo="close"]').click();
    assert.equal(await page.locator('#sea-chrome').evaluate(node=>getComputedStyle(node).visibility),'visible','closing restores the harbor HUD');
  }
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(100);
  await page.evaluate(()=>window.__photoCheck.booth.open());
  await page.locator('[data-pose="heart"]').click();
  assert.equal(await page.evaluate(()=>window.__photoCheck.world.getPose().emote),'heart');
  await page.locator('[data-photo="capture"]').click();
  assert.equal(await page.locator('.sea-photo-countdown').textContent(),'3');
  await page.waitForTimeout(600);await page.locator('[data-photo="close"]').click();
  await page.waitForTimeout(2600);
  assert.equal(await page.locator('.sea-photo-result img').getAttribute('src'),null,'closing countdown never creates a late photo');
  await page.evaluate(()=>window.__photoCheck.booth.open());
  const shutterAt=Date.now();await page.locator('[data-photo="capture"]').click();
  await page.waitForTimeout(2400);assert.equal(await page.locator('.sea-photo-result').isVisible(),false,'shutter waits for the full 3 seconds');
  await page.locator('.sea-photo-result img').waitFor({state:'visible',timeout:10000});
  assert.ok(Date.now()-shutterAt>=3000);
  const image=await page.locator('.sea-photo-result img').evaluate(node=>({w:node.naturalWidth,h:node.naturalHeight}));
  assert.equal(image.w,390);assert.equal(image.h,844);
  await assertPreviewClear(page,'390x844 result');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new DOMException('Fixture clipboard denied','NotAllowedError');}}}));
  for(const [width,height] of [[390,844],[360,650]]){
    await page.setViewportSize({width,height});
    await page.locator('[data-photo="invite"]').click();
    await page.locator('.sea-photo-invite-url').waitFor({state:'visible'});
    await assertPreviewClear(page,width+'x'+height+' result with fallback/status');
    const buttons=await page.locator('.sea-photo-booth button:visible').evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {height:r.height,right:r.right,bottom:r.bottom};}));
    for(const button of buttons)assert.ok(button.height>=44&&button.right<=width+1&&button.bottom<=height+1,'portrait result actions fit and stay touch sized');
  }
  await page.setViewportSize({width:390,height:844});

  await page.screenshot({path:output+'/result.png'});
  const pendingDownload=page.waitForEvent('download');await page.locator('[data-photo="save"]').click();const download=await pendingDownload;const filename=output+'/capture.png';await download.saveAs(filename);
  const metadata=await sharp(filename).metadata();assert.equal(metadata.format,'png');assert.equal(metadata.width,390);assert.equal(metadata.height,844);
  const stats=await sharp(filename).stats();assert.ok(stats.channels.slice(0,3).some(channel=>channel.stdev>15),'captured WebGL scene is not blank');
  await page.locator('[data-photo="retake"]').click();await page.locator('[data-photo="capture"]').click();
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(3500);
  assert.equal(await page.locator('.sea-photo-result').isVisible(),false,'rotation cancels a stale shutter');
  assert.match(await page.locator('.sea-photo-status').innerText(),/다시 찍어/);
  await page.evaluate(()=>window.__photoCheck.booth.destroy());
  assert.equal(await page.locator('.sea-photo-booth').count(),0);
  assert.equal(await page.evaluate(()=>window.__photoCheck.world.isPhotoActive()),false);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({passed:true,viewports:5,png:{width:metadata.width,height:metadata.height},artifacts:output,checks:['real GLTF and WebGL','3-second shutter','cancel','orientation cancellation','download','bounded touch targets','destroy']},null,2));
}finally{await browser.close();}
