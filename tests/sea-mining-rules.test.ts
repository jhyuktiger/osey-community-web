import test from 'node:test';
import assert from 'node:assert/strict';
import { MINING_SITE,MINING_DURATION_MS,MINING_STRIKES,miningProgress,miningPhase,isNearMiningSite } from '../public/sea/mining-rules.js';
import { isStandable } from '../public/sea/harbor-layout.js';
test('mining rules use server epoch time, bound progress and expose semantic phases',()=>{
 assert.equal(MINING_DURATION_MS,8000);assert.deepEqual(MINING_STRIKES,[.20,.44,.68]);
 const active={actionId:'fixture',startedAt:100000,endsAt:108000};
 assert.equal(miningProgress(active,99000),0);assert.equal(miningProgress(active,104000),.5);assert.equal(miningProgress(active,109000),1);
 assert.equal(miningProgress({...active,endsAt:100000}),0);
 assert.deepEqual([0,.74,.86,1].map(miningPhase),['work','found','validate','complete']);
});
test('the single mining site has usable standing approaches outside its physical rock',()=>{
 assert.equal(isStandable(MINING_SITE.x,MINING_SITE.z),false,'shared layout blocks the physical rock without client-only obstacles');
 const obstacles=[{x:MINING_SITE.x,z:MINING_SITE.z,radius:MINING_SITE.radius}];
 assert.equal(isStandable(MINING_SITE.x,MINING_SITE.z,obstacles),false);
 let usable=0;for(let i=0;i<16;i++){const a=i*Math.PI/8,p={x:MINING_SITE.x+Math.sin(a)*MINING_SITE.approachRadius,z:MINING_SITE.z+Math.cos(a)*MINING_SITE.approachRadius};if(isStandable(p.x,p.z,obstacles))usable++;assert.ok(isNearMiningSite(p));}
 assert.equal(usable,16,'The closer working ring clears the rock and pavilion in every direction');
 assert.equal(isNearMiningSite({x:0,z:0}),false);assert.equal(isNearMiningSite(null),false);
});
