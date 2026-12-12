// Local-only end-to-end check. Two separate guest stores and real room messages.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const base = new URL(process.env.SEA_TEST_BASE_URL || 'http://127.0.0.1:3043');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname) && base.pathname==='/' &&
  ['http:','https:'].includes(base.protocol) && !base.search && !base.hash && !base.username && !base.password);
const dir=process.env.SEA_COAST_ARTIFACTS || '/tmp/osey-coast-live';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const errors=[],clients=[];
async function guest(nickname,url,phone) {
  assert.equal(new URL(url).origin,base.origin);
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1260,height:760},isMobile:phone,hasTouch:phone,serviceWorkers:'block'});
  const p=await context.newPage(),received=[];
  clients.push(p);
  p.setDefaultTimeout(25000);
  p.on('pageerror',error=>errors.push(error.message));
  p.on('console',m=>{if(m.type()==='error'&&/Shader|WebGL|GL_INVALID/i.test(m.text()))errors.push(m.text());});
  p.on('websocket',ws=>ws.on('framereceived',f=>{
    try{const message=JSON.parse(f.payload);if(message.type==='pose' && message.player.nickname!==nickname)received.push(message.player);}catch{}
  }));
  await p.goto(url,{waitUntil:'domcontentloaded'});
  await p.locator('#sea-enter-button:enabled').click();
  await p.locator('#sea-name-input').fill(nickname);
  await p.locator('.sea-choice').filter({hasText:phone?'여자 캐릭터':'남자 캐릭터'}).click();
  await p.locator('[data-action="save-profile"]').click();
  await p.locator('#sea-app[data-connection="connected"]:not([data-panel])').waitFor();
  if(await p.locator('[data-action="first-step-dismiss"]').isVisible())await p.locator('[data-action="first-step-dismiss"]').click();
  return {p,received};
}
async function pose({received,p},test,description){
  for(let i=0;i<160;i++){
    if(received.some(test)){console.log('PASS',description);received.length=0;return;}
    await p.waitForTimeout(75);
  }
  throw new Error(description+' missing. Recent peer actions '+JSON.stringify(received.slice(-3).map(p=>[p.moving,p.action,p.emote])));
}
async function screenshot(p,name){await p.screenshot({path:dir+'/'+name+'.png'});}
async function center(p,selector,id){
  const box=await p.locator(selector).boundingBox();
  assert.ok(box && box.width>=44 && box.height>=44,selector);
  return {x:box.x+box.width/2,y:box.y+box.height/2,id};
}
try{
  const owner=await guest('여울',new URL('/sea',base).href,false),desk=owner.p;
  await desk.locator('[data-action="invite"]:visible').first().click();
  const invite=await desk.locator('#sea-invite-link').inputValue();
  assert.ok(new URL(invite).searchParams.get('room'));
  await desk.locator('.sea-sheet-close').click();
  const peer=await guest('바다',invite,true),phone=peer.p;
  for(const p of clients)await p.locator('#sea-app[data-player-count="2"]').waitFor();
  console.log('PASS two independent guests on one beach');
  await phone.waitForTimeout(1600);
  await screenshot(phone,'portrait');
  const cdp=await phone.context().newCDPSession(phone);
  const fingers=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const stick=await center(phone,'#sea-joystick',1),camera={x:260,y:335,id:2},jump=await center(phone,'#sea-jump-button',3);
  const pressing={...stick,x:stick.x-26,y:stick.y+15};
  await fingers('touchStart',stick);
  await fingers('touchMove',pressing);
  await fingers('touchStart',pressing,camera);
  await fingers('touchMove',pressing,{...camera,x:316});
  await pose(owner,t=>t.moving,'portrait joystick while orbiting');
  await fingers('touchStart',pressing,{...camera,x:316},jump);
  await phone.waitForTimeout(110);
  await fingers('touchEnd',pressing,{...camera,x:316});
  await pose(owner,t=>t.action==='jump','concurrent touch jump delivered');
  await fingers('touchEnd');
  await pose(owner,t=>!t.moving && !t.action,'touch release and landing');
  await phone.setViewportSize({width:844,height:390});
  await phone.waitForTimeout(500);
  await screenshot(phone,'landscape');
  await desk.locator('#sea-world').focus();
  await desk.keyboard.down('d');
  await pose(peer,t=>t.moving,'desktop walk on phone');
  await desk.keyboard.up('d');
  await pose(peer,t=>!t.moving,'desktop stop on phone');
  await desk.locator('#sea-emote-button').click();
  await desk.locator('[data-emote="wave"]:visible').first().click();
  await pose(peer,t=>t.emote==='wave','wave received by friend');
  await phone.waitForTimeout(370);
  await screenshot(phone,'wave');
  await desk.locator('[data-go="bench"]:visible').first().click();
  await pose(peer,t=>t.action==='sit','bench pose received by friend');
  await desk.locator('#sea-context-button').filter({hasText:'일어나기'}).waitFor();
  await screenshot(desk,'bench');
  await phone.locator('#sea-map-button').click();
  await phone.locator('.sea-map-choice').filter({hasText:'벤치'}).first().click();
  await pose(owner,t=>t.action==='sit','second seated guest received');
  await phone.locator('#sea-context-button').filter({hasText:'일어나기'}).waitFor();
  await phone.waitForTimeout(600);
  await screenshot(phone,'two-seats');
  await screenshot(desk,'two-seats-desk');
  assert.deepEqual(errors,[]);
  console.log('PASS no uncaught exceptions or shader errors');
}catch(e){
  for(const [i,p] of clients.entries())await screenshot(p,'failure-'+i).catch(()=>{});
  console.log(errors.slice(0,2));throw e;
}finally{await browser.close();}
