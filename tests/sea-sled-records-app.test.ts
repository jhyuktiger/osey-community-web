import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createContext, runInContext } from 'node:vm';
import { SLED_COURSE } from '../public/sea/sled-course.js';
import { SLED_RACE, sampleSledRace, type SledInput } from '../public/sea/sled-race.js';
import { readSledRecord, readSledChallenge } from '../public/sea/sled-records.js';

const source=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
const expiryCopy='도전 링크가 만료됐어요. 새 링크를 받아 주세요.';
function functionSource(name:string){
 const pattern=new RegExp('(?:async )?function '+name+'\\('),match=pattern.exec(source);if(!match)return'';
 const rest=source.slice(match.index),next=/\n(?:async )?function /.exec(rest.slice(1));return next?rest.slice(0,next.index+1):rest;
}
const listener=source.slice(source.indexOf("  socket.addEventListener('message',"),source.indexOf("  socket.addEventListener('close',"));
function record(recordedAt:number,inputs:SledInput[]=[]){const race={startedAt:0,mode:'solo' as const,courseRevision:2 as const,riders:[{playerId:'sled-record-0',slot:0 as const,from:{...SLED_COURSE.approach,rotation:0},inputs}]};return{courseRevision:2 as const,recordedAt,timeMs:Math.round(sampleSledRace(race,SLED_RACE.maxMs)[0].finishMs!-SLED_RACE.goMs),riderSlot:0 as const,race};}
function context(extra:Record<string,unknown>={}){
 const socket=new EventTarget();const ctx=createContext({document:{activeElement:null},socket,epoch:1,socketEpoch:1,connectionWatchdog:{heard(){}},ready:true,photoOpen:()=>false,sledLocked:()=>false,skippingOpen:()=>false,exitOpen:()=>false,sledRecordsRevision:0,sledInbox:null,sledBest:null,sledRecordsError:'',destroyed:false,panel:'sled-records',openPanel(){},roomPath:()=>'/sled',readSledRecord,readSledChallenge,renderPanel(){},errorCopy:{sled_challenge_expired:expiryCopy},SLED_UPDATE_NOTICE:'Update the course',...extra});
 runInContext(functionSource('applySledBest')+functionSource('openSledRecords')+functionSource('startSledChallenge')+listener,ctx);
 return{ctx,deliver:(event:unknown)=>socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(event)}))};
}

test('a delayed records response cannot replace a faster validated WebSocket best from another tab',async()=>{
 let complete!:(value:unknown)=>void;const response=new Promise(resolve=>complete=resolve),slow=record(10000,[{at:2400,direction:1}]),fast=record(30000);
 assert.ok(fast.timeMs<slow.timeMs);
 const {ctx,deliver}=context({api:()=>response});runInContext('work = openSledRecords();',ctx);
 deliver({type:'sled-record',best:fast});assert.equal(ctx.sledBest.timeMs,fast.timeMs,'the private live result is available immediately');
 complete({best:slow});await ctx.work;assert.deepEqual(ctx.sledBest,fast,'a delayed HTTP response cannot downgrade the saved best');
});

test('empty HTTP responses and invalid, equal or slower live records preserve the known best',async()=>{
 const best=record(10000),{ctx,deliver}=context({sledBest:best,api:async()=>({best:null})});runInContext('work = openSledRecords();',ctx);await ctx.work;assert.deepEqual(ctx.sledBest,best,'a null response cannot erase an existing best in this room');
 for(const value of[null,{...best,timeMs:1},record(20000),record(30000,[{at:2400,direction:1}])]){deliver({type:'sled-record',best:value});assert.deepEqual(ctx.sledBest,best);}
});

test('an expired open challenge shows an inline explanation and never starts travel',()=>{
 let renders=0;const travel:unknown[]=[];const {ctx}=context({sledChallenge:{token:'a'.repeat(32),expiresAt:9999},sledRecordsBusy:false,connected:true,Date:{now:()=>10000},renderPanel:()=>renders++,go:(...value:unknown[])=>travel.push(value),closePanel(){throw new Error('the current sheet must remain open');},clearSledChallengeUrl(){throw new Error('the URL is retained for an explicit retry or dismissal');}});
 runInContext('startSledChallenge();',ctx);assert.equal(ctx.sledRecordsError,expiryCopy);assert.equal(ctx.sledChallenge,null);assert.equal(renders,1);assert.deepEqual(travel,[]);
});

test('server expiry feedback retains challenge and rematch context before clearing the pending request',()=>{
 for(const mode of['challenge','rematch']){const notices:string[]=[];let ctx:any;const fixture=context({sledRequest:mode,clearSledRequest:()=>{ctx.sledRequest=null;},tell:(value:string)=>notices.push(value)});ctx=fixture.ctx;
  fixture.deliver({type:'sled-blocked',reason:'expired'});assert.equal(ctx.sledRequest,null);assert.equal(notices.length,1);assert.equal(notices[0],mode==='challenge'?expiryCopy:'재대결 신청 시간이 끝났어요. 출발 지점에서 새 경주를 시작해 주세요.');
 }
});
