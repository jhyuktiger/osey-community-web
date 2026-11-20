import assert from 'node:assert/strict';
import test from 'node:test';
import { SLED_COURSE } from '../public/sea/sled-course.js';
import { SLED_RACE, sampleSledRace } from '../public/sea/sled-race.js';
let ui:any;try{ui=await import('../public/sea/sled-records-ui.js');}catch{}

class Element{
 children:Element[]=[];textContent='';className='';hidden=true;disabled=false;type='';dataset:Record<string,string>={};attributes:Record<string,string>={};listeners:Record<string,()=>void>={};
 ownerDocument={createElement:(_tag:string)=>new Element()};
 append(...children:Element[]){this.children.push(...children);}setAttribute(key:string,value:string){this.attributes[key]=value;}addEventListener(type:string,fn:()=>void){this.listeners[type]=fn;}
 click(){if(!this.disabled)this.listeners.click?.();}
 get text():string{return this.textContent+this.children.map(child=>child.text).join(' ');}
 all():Element[]{return[this,...this.children.flatMap(child=>child.all())];}
}
function record(){const race={startedAt:0,courseRevision:2 as const,mode:'solo' as const,riders:[{playerId:'sled-record-0',slot:0 as const,from:{...SLED_COURSE.approach,rotation:0},inputs:[]}]};return{courseRevision:2 as const,recordedAt:10000,timeMs:Math.round(sampleSledRace(race,SLED_RACE.maxMs)[0].finishMs!-SLED_RACE.goMs),riderSlot:0 as const,race};}

test('the shared sheet offers best sharing only after a validated complete record and never submits a score',()=>{
 assert.ok(ui,'the records sheet renderer exists');const body=new Element(),footer=new Element();let shares=0;
 ui.renderSledRecords({body,footer,best:null,onShare:()=>shares++});assert.match(body.text,/아직 완주 기록이 없어요/);assert.equal(body.all().some(el=>el.dataset.action==='sled-record-share'),false);
 const ready=new Element();ui.renderSledRecords({body:ready,footer,best:record(),onShare:()=>shares++});const share=ready.all().find(el=>el.dataset.action==='sled-record-share')!;assert.ok(share);share.click();assert.equal(shares,1);assert.match(ready.text,/내 최고 기록/);
 const forged=new Element();ui.renderSledRecords({body:forged,footer,best:{...record(),timeMs:1},onShare:()=>shares++});assert.equal(forged.all().some(el=>el.dataset.action==='sled-record-share'),false);
});

test('a friend challenge clearly names the saved ride and starts only on an explicit click',()=>{
 assert.ok(ui);const body=new Element(),footer=new Element();let starts=0;const challenge={token:'a'.repeat(32),expiresAt:999999999,record:record(),isOwner:false};
 ui.renderSledRecords({body,footer,challenge,onStart:()=>starts++});assert.match(body.text,/친구 기록/);assert.match(body.text,/저장된 주행/);assert.equal(starts,0);const start=footer.all().find(el=>el.dataset.action==='sled-record-start')!;assert.ok(start);start.click();assert.equal(starts,1);
 const waiting=new Element();ui.renderSledRecords({body:new Element(),footer:waiting,challenge,onStart:()=>starts++,busy:true});waiting.all().find(el=>el.dataset.action==='sled-record-start')!.click();assert.equal(starts,1);
});

test('record results distinguish a personal best, faster and slower ghost rides without trusting nonfinite scores',()=>{
 assert.ok(ui);const best=record();
 for(const [delta,expected] of[[-120,'0.120초 빨랐어요'],[120,'0.120초 늦었어요'],[0,'같은 기록']]){const body=new Element();ui.renderSledRecords({body,footer:new Element(),best,playerId:'me',result:{results:[{playerId:'me',timeMs:best.timeMs,isPersonalBest:true}],ghost:{timeMs:best.timeMs,deltaMs:delta}}});assert.match(body.text,/내 최고 기록을 새로 세웠어요/);assert.ok(body.text.includes(String(expected)));}
 assert.equal(ui.formatSledRecordTime(Infinity),'미완주');assert.equal(ui.formatSledRecordTime(6420),'6.420초');
});
