import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext,runInContext } from 'node:vm';
// @ts-expect-error Exercise the browser's actual Three.js projections.
import * as THREE from '../public/sea/vendor/three.module.js';
const source=readFileSync(new URL('../public/sea/world.js',import.meta.url),'utf8');
function body(name:string){const start=source.indexOf('  function '+name+'(');assert.ok(start>=0);const end=source.indexOf('\n  function ',start+10);return source.slice(start,end);}

test('a coincident ghost fades only its body and board without shifting its authoritative sample or tag',()=>{
 const bodyPaint=new THREE.MeshBasicMaterial(),boardPaint=new THREE.MeshBasicMaterial(),model=new THREE.Group(),deck=new THREE.Group();
 model.add(new THREE.Mesh(new THREE.BoxGeometry(),bodyPaint));deck.add(new THREE.Mesh(new THREE.BoxGeometry(),boardPaint));
 const ghost={model:{root:model},group:new THREE.Group(),tag:{visible:true}},live={group:new THREE.Group()};live.group.position.set(-10,0,55);
 const sample={x:-10,z:55,boardX:-10,boardZ:55,rotation:Math.PI,pitch:.1,lean:0,phase:'slide',finishMs:null};const original=structuredClone(sample);
 const board={group:new THREE.Group(),deck},ctx=createContext({THREE,sledGhost:ghost,ghostBoard:board,ghostMaterials:new WeakSet(),sledRace:{race:{riders:[{playerId:'live'}],ghost:{}}},localIdentity:{id:'live'},localAvatar:live,remotePlayers:new Map(),sampleSledGhost:()=>sample,showSledAvatar:(person:any,value:any)=>person.group.position.set(value.x,0,value.z),groundHeight:()=>0});
 runInContext(body('updateSledGhost')+'\nupdateSledGhost(5000,.016);',ctx);
 assert.equal(bodyPaint.opacity,0,'an exact overlap does not paint over the real rider');assert.equal(boardPaint.opacity,0);assert.equal(ghost.tag.visible,true);assert.equal(ghost.group.position.x,sample.x);assert.equal(board.group.position.x,sample.boardX);assert.deepEqual(sample,original);
 live.group.position.x-=.7;runInContext('updateSledGhost(5000,.016);',ctx);assert.ok(bodyPaint.opacity>0&&bodyPaint.opacity<.36,'separation reveals the ghost smoothly');assert.ok(boardPaint.opacity>0&&boardPaint.opacity<.32);
 live.group.position.x-=1;runInContext('updateSledGhost(5000,.016);',ctx);assert.equal(bodyPaint.opacity,.36);assert.equal(boardPaint.opacity,.32);assert.equal(ghost.tag.visible,true);assert.deepEqual(sample,original);
 bodyPaint.dispose();boardPaint.dispose();model.children[0].geometry.dispose();deck.children[0].geometry.dispose();
});

for(const [width,height] of[[390,844],[844,390]])test(`coincident live and recorded labels stay separate and bounded at ${width} by ${height}`,()=>{
 const camera=new THREE.PerspectiveCamera(58,width/height,.1,100);camera.position.set(0,3,9);camera.lookAt(0,1,0);camera.updateMatrixWorld(true);
 const person=(id:string)=>{const group=new THREE.Group(),tag=new THREE.Sprite();group.add(tag);tag.position.set(0,2.02,0);return{group,tag,identity:{id}};};
 const live=person('live'),ghost=person('sled-record-ghost');
 const ctx=createContext({THREE,camera,localAvatar:live,sledGhost:ghost,remotePlayers:new Map(),mount:{clientWidth:width,clientHeight:height},elapsed:0,focusedMine:false,cameraRig:{getState:()=>({stargazing:false})},skippingMode:false,sledRace:{race:{mode:'solo'}},reduced:true,isSledRider:()=>false});
 runInContext(body('updateIdentityLabels')+'\nupdateIdentityLabels(.016);',ctx);
 const project=(person:any)=>{const point=person.tag.getWorldPosition(new THREE.Vector3()).project(camera);return{x:(point.x+1)*width/2,y:(1-point.y)*height/2};};
 const own=project(live),prior=project(ghost),labelWidth=Math.min(180,width*.44),labelHeight=labelWidth*32/180;
 assert.equal(ghost.tag.visible,true);assert.ok(Math.abs(prior.y-own.y)>=labelHeight+5,'the comparison label clears the real name even on the same path');
 for(const point of[own,prior]){assert.ok(point.x-labelWidth/2>=7&&point.x+labelWidth/2<=width-7);assert.ok(point.y-labelHeight/2>=0&&point.y+labelHeight/2<=height);}
});

test('the visible ghost remains outside live-player collision obstacles',()=>{
 const ctx=createContext({sledGhost:{group:{position:{x:0,z:0}}},remotePlayers:new Map(),beachLife:null,miningSite:null});runInContext(body('peopleObstacles')+'\nobstacles=peopleObstacles();',ctx);assert.equal(ctx.obstacles.length,0);
});
