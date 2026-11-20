import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const source=readFileSync(new URL('../public/sea/app.js',import.meta.url),'utf8');
test('saved boat appearance retains the public owner when it enters the 3D world',()=>{
  const added:unknown[]=[];
  const context=createContext({
    palette:{cream:{hex:'#ead8ae'}},publicBoats:new Map(),publicBoatEffect:()=>null,
    world:{addBoat:(boat:unknown)=>added.push(boat)},isMine:()=>false,updateCounts(){},
  });
  const start=source.indexOf('function upsertBoat('),end=source.indexOf('function reconcileBoats(',start);
  assert.ok(start>=0&&end>start);runInContext(source.slice(start,end),context);
  context.upsertBoat({id:'saved-boat',ownerId:'offline-owner',number:1,color:'cream',createdAt:10});
  assert.equal((added[0] as {ownerId:string}).ownerId,'offline-owner');
});

test('a solo completion opens the saved result and direct record-sharing entry',()=>{
  const opened:string[]=[],notices:string[]=[];
  const me={id:'self',nickname:'친구',gender:'male',color:'blue',badge:'moon'};
  const context=createContext({
    me,Number,sledLastResultAt:0,sledRace:{startedAt:100},players:new Map(),sledResult:null,
    document:{activeElement:null},sledHud:{contains:()=>false},
    clearSledExperience(){},world:{setPose(){},snapPlayer(){}},syncPlayers(){},
    $:()=>({focus(){}}),openPanel:(name:string)=>opened.push(name),tell:(text:string)=>notices.push(text),
    formatSledTime:()=> '7.000초',
  });
  const start=source.indexOf('function finishSledRace('),end=source.indexOf('function interact(',start);
  runInContext(source.slice(start,end),context);
  context.finishSledRace({startedAt:100,mode:'solo',results:[{playerId:me.id,player:me,timeMs:7000,isPersonalBest:true}]});
  assert.deepEqual(opened,['sled-result'],'the first solo best should lead directly to the result and saved-record action');
  assert.equal(context.sledResult.results[0].isPersonalBest,true);
  assert.deepEqual(notices,[]);
});
