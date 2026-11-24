import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
// @ts-expect-error game verifier deliberately has no build step
import { verifyGameMedia } from '../scripts/verify-game-media.mjs';

const player = readFileSync(new URL('../public/game/player.html', import.meta.url), 'utf8');
test('the player document excludes base64 media and every extracted byte has reviewed original provenance', async () => {
  const result = await verifyGameMedia();
  assert.ok(result.playerBytes < 180000, 'Initial HTML must shrink materially from the measured 4,606,731 byte player');
});

test('regenerated reference counts cannot bless an unrelated removed media reference', async t => {
  const manifest = JSON.parse(readFileSync(new URL('../assets/games/osey-voyage.json', import.meta.url), 'utf8'));
  const removed = manifest.extractedMedia.files.find((item: { sha256: string }) => item.sha256 === '9036a5725635b67c505f41e93f547516c477194d586b8787b9d01fd68cfc21ac');
  const replacement = manifest.extractedMedia.files.find((item: { sha256: string }) => item.sha256 === '9a3c44914f97e1dd15a395e61b9cc35a617914ff9dfb60c2dfdf271626e2bad3');
  assert.ok(removed && replacement);
  removed.distributedReferences = removed.sourceReferences - 1;
  manifest.extractedMedia.distributedReferences--;
  let tampered = player.replace(removed.path.slice('public'.length), '/game/unreviewed.webp');
  assert.notEqual(tampered, player);
  const readFile = fs.readFile.bind(fs);
  t.mock.method(fs, 'readFile', async (...args: Parameters<typeof fs.readFile>) => {
    if (args[0] === 'assets/games/osey-voyage.json') return JSON.stringify(manifest);
    if (args[0] === 'public/game/player.html') return tampered;
    return readFile(...args);
  });
  await assert.rejects(verifyGameMedia(), { code: 'ERR_ASSERTION' }, 'A matching regenerated total cannot approve the unrelated loss');

  // Restoring the total with another duplicated URL must not hide the loss either.
  tampered = tampered.replace('/game/unreviewed.webp', replacement.path.slice('public'.length));
  replacement.distributedReferences = replacement.sourceReferences + 1;
  manifest.extractedMedia.distributedReferences++;
  await assert.rejects(verifyGameMedia(), { code: 'ERR_ASSERTION' }, 'A compensated total still rejects changes outside the reviewed title exception');
});

test('failed critical image decode never cuts an empty sprite sheet or announces a playable game', async () => {
  const events: string[] = [], failed = { decode: () => Promise.reject(Error('media unavailable')) }, ok = { decode: () => Promise.resolve() };
  const context = vm.createContext({ stageIdx: 0, loadStageBackground: () => Promise.resolve(ok), SHEET: failed, SHEET2: ok, OSEY: ok, sprites: [], document: { querySelectorAll: () => [] },
    cutSheet: () => events.push('cut'), fit() {}, reset() {}, draw() {}, loop() {}, requestAnimationFrame() {}, notifyHost: (type: string) => events.push(type) });
  const a = player.lastIndexOf('Promise.all(['), b = player.indexOf('window.__game=', a); assert.ok(a > 0 && b > a);
  await vm.runInContext(player.slice(a, b), context);
  assert.deepEqual(events, ['osey-game-error']);
});

test('trusted critical-media error reaches the wrapper retry channel while spoofed errors are ignored', async () => {
  // @ts-expect-error static runtime deliberately has no build step
  const { readPlayerMessage } = await import('../public/game/runtime.js');
  const frame = {}, event = { source: frame, origin: 'https://osey.app', data: { type: 'osey-game-error', language: 'en' } };
  assert.deepEqual(readPlayerMessage(event, frame, event.origin), { type: 'osey-game-error', language: 'en' });
  assert.equal(readPlayerMessage({ ...event, source: {} }, frame, event.origin), null);
  assert.equal(readPlayerMessage({ ...event, origin: 'https://other.example' }, frame, event.origin), null);
});

test('an unavailable later city never blocks the current port from becoming playable', async () => {
  const events:string[]=[],ok={decode:()=>Promise.resolve()},failed={decode:()=>Promise.reject(Error('Tokyo background unavailable'))};
  const backgrounds=[ok,failed], requested:number[]=[];
  const context=vm.createContext({stageIdx:0,loadStageBackground:(index:number)=>{requested.push(index);return backgrounds[index].decode().then(()=>backgrounds[index]);},SHEET:ok,SHEET2:ok,OSEY:ok,sprites:[],document:{querySelectorAll:()=>[]},cutSheet:()=>events.push('cut'),fit(){},reset(){},draw(){},loop(){},requestAnimationFrame(){},notifyHost:(type:string)=>events.push(type)});
  const a=player.lastIndexOf('Promise.all(['),b=player.indexOf('window.__game=',a);
  await vm.runInContext(player.slice(a,b),context);
  assert.deepEqual(requested,[0]);
  assert.deepEqual(events,['cut','osey-game-ready']);
});

test('city image requests share a pending load and a failed city retries independently of already loaded ports', async () => {
  const requests:string[]=[],failed=new Set(['tokyo']);
  class CityImage {
    onload:(()=>void)|null=null;
    onerror:(()=>void)|null=null;
    set src(value:string){
      requests.push(value);
      queueMicrotask(()=>{if(failed.has(value))this.onerror?.();else this.onload?.();});
    }
  }
  const context=vm.createContext({STAGES:[{bg:'seoul'},{bg:'tokyo'},{bg:'rio'}],Image:CityImage,setTimeout,clearTimeout});
  const a=player.indexOf('const BGS='),b=player.indexOf('let stageMediaAttempt=',a);
  vm.runInContext(player.slice(a,b),context);
  const load=(index:number)=>vm.runInContext(`loadStageBackground(${index})`,context) as Promise<unknown>;
  const initial=load(0);
  assert.equal(load(0),initial,'repeated clicks share the same pending image');
  const seoul=await initial;
  assert.equal(await load(0),seoul);
  await assert.rejects(load(1),/City background unavailable/u);
  assert.deepEqual(requests,['seoul','tokyo']);
  failed.delete('tokyo');
  await load(1);
  assert.deepEqual(requests,['seoul','tokyo','tokyo'],'retry fetches only the failed city');
  assert.equal(await load(0),seoul,'the approved first image remains available');
});

test('a city that loads while hidden starts only after returning to the visible game', async () => {
  let finishLoading!:()=>void;
  const loading=new Promise<void>(resolve=>{finishLoading=resolve;});
  const listeners:(()=>void)[]=[];
  const nodes:Record<string,{textContent:string;hidden:boolean;classList:{contains:()=>boolean};focus:()=>void}>={};
  let active=true,starts=0,hidden=true,focused='';
  const document={
    get hidden(){return hidden;},
    getElementById(id:string){return nodes[id]??={textContent:'',hidden:true,classList:{contains:()=>active},focus:()=>{focused=id;}};},
    addEventListener(type:string,listener:()=>void){assert.equal(type,'visibilitychange');listeners.push(listener);},
  };
  const context=vm.createContext({stageIdx:1,stageMediaAttempt:0,STAGE:{city:'Tokyo'},running:false,bgm:{pause(){}},document,
    show(){active=true;},t:(key:string)=>key,loadStageBackground:()=>loading,
    start(){starts++;active=false;},cv:{tabIndex:0,focus(){focused='canvas';}},
  });
  const a=player.indexOf('async function prepareStage()'),b=player.indexOf('const $=id',a);
  vm.runInContext(player.slice(a,b),context);
  const prepare=vm.runInContext('prepareStage()',context);
  finishLoading();await prepare;
  assert.equal(starts,0,'a hidden page cannot silently start its next round');
  assert.equal(focused,'stageMediaTitle');
  hidden=false;listeners.splice(0).forEach(listener=>listener());
  assert.equal(starts,1);
  assert.equal(focused,'canvas');
});
