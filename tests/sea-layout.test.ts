import test from 'node:test';
import assert from 'node:assert/strict';
import { BEACH_BOUNDS, PLAYER_CLEARANCE, groundHeightAt, isOnHarborSurface, isStandable, projectToHarbor, findHarborPath, segmentIsClear, benchApproach } from '../public/sea/harbor-layout.js';
import { HARBOR_BENCHES, HARBOR_SEATS } from '../public/sea/harbor-actions.js';
import { MINING_INSTALLATION, MINING_INSTALLATION_OBSTACLES } from '../public/sea/mining-rules.js';
import * as layout from '../public/sea/harbor-layout.js';

test('instant arrivals use named destinations and find free landing space without walking a route',()=>{
  const arrive=(layout as any).findHarborArrival;
  assert.equal(typeof arrive,'function');
  for(const zone of ['dock','bench','shore','mining']) {
    const first=arrive(zone,[],{x:1.8,z:3.2});assert.ok(first,zone);
    assert.equal(isStandable(first.x,first.z),true);
    const second=arrive(zone,[first],{x:1.8,z:3.2});assert.ok(second,zone);
    assert.ok(Math.hypot(second.x-first.x,second.z-first.z)>=PLAYER_CLEARANCE-.0001,zone+' separates guests');
  }
  for(const zone of ['constructor','__proto__','ocean',null,{}])assert.equal(arrive(zone),null);
  const full=Array.from({length:100},(_,i)=>({x:-3+(i%10)*.65,z:-7+Math.floor(i/10)*.65}));
  assert.equal(arrive('dock',full),null,'a full dock must not put a guest inside another person');
});

test('the museum blocks its actual wall while keeping a continuous entrance and reading strip',()=>{
  const wall=MINING_INSTALLATION_OBSTACLES.filter(point=>point.id?.startsWith('museum-wall-'));
  assert.ok(wall.length>=8,'Shared narrow footprints cover the wall instead of one enclosing invisible circle');
  for(let x=-23.5;x<=-20.5;x+=.1)assert.equal(isStandable(x,36.55),false,'The physical wall cannot be crossed');
  const entry=MINING_INSTALLATION.park.entry;
  for(const x of [-23.03,-22,-20.97]){
    const reading={x,z:35.45};assert.equal(isStandable(reading.x,reading.z),true,'The plinth leaves room to read every panel');
    const path=findHarborPath(entry,reading);assert.ok(path.length,'Each museum face remains reachable');
    let previous=entry;for(const point of path){assert.equal(segmentIsClear(previous,point),true);previous=point;}
  }
  assert.equal(segmentIsClear({x:-23.03,z:35.45},{x:-20.97,z:35.45}),true,'The guest can walk sideways across all three exhibits');
  for(const shape of wall){assert.equal(isStandable(shape.x,shape.z),false);const projected=projectToHarbor(shape.x,shape.z);assert.equal(isStandable(projected.x,projected.z),true);}
});

test('the visible beach is accessible on both wings and beyond the former small center box',()=>{
  for(const [x,z] of [[-33,3],[33,4],[-32,39],[32,39],[0,39],[-20,22],[20,22]]) {
    assert.equal(isOnHarborSurface(x,z),true);
    assert.equal(isStandable(x,z),true);
    assert.deepEqual(projectToHarbor(x,z),{x,z});
    assert.ok(Number.isFinite(groundHeightAt(x,z)));
  }
  assert.equal(isOnHarborSurface(35,10),false); assert.equal(isOnHarborSurface(3,-4),false);
  assert.ok(BEACH_BOUNDS.maxX>30&&BEACH_BOUNDS.maxZ>39);
});

test('paths pass around actual bench footprints instead of walking through them',()=>{
  // The west starting lane now contains a physical network beacon.
  const bench=HARBOR_BENCHES[1];
  const start={x:bench.x-3,z:bench.z},end={x:bench.x+3,z:bench.z};
  assert.ok(isStandable(start.x,start.z)&&isStandable(end.x,end.z),'choose actual free bench approaches');
  assert.equal(segmentIsClear(start,end),false);
  const path=findHarborPath(start,end);
  assert.ok(path.length>=2,'detour has an actual bend');
  let previous=start;
  for(const point of path){assert.equal(segmentIsClear(previous,point),true,JSON.stringify({previous,point}));previous=point;}
  assert.ok(Math.hypot(previous.x-end.x,previous.z-end.z)<.01);
});

test('a smoothed dock-to-park segment cannot skip a rotated bench corner between samples',()=>{
  const start={x:-1.18,z:1.15},end={x:-14,z:23.95};
  assert.ok(isStandable(start.x,start.z)&&isStandable(end.x,end.z));
  // This segment clips the west bench for less than the old12cm sample interval.
  assert.equal(segmentIsClear(start,end),false);
});

test('park paths from dock and either side of the garden bench retain continuous bench clearance',()=>{
  const end={x:-19.425974851452366,z:30.61418070123307};
  for(const start of [{x:0,z:-5.9},{x:-12,z:20},{x:-12,z:24.7},{x:-14,z:23.95}]){
    const path=findHarborPath(start,end);assert.ok(path.length,'a usable park route remains');
    let previous=start;
    for(const point of path){
      // Independently check every centimetre of the route, much finer than the
      // controller's actual run step, so smoothing cannot hide a corner cut.
      const count=Math.max(1,Math.ceil(Math.hypot(point.x-previous.x,point.z-previous.z)/.01));
      for(let i=0;i<=count;i++){const t=i/count;assert.ok(isStandable(previous.x+(point.x-previous.x)*t,previous.z+(point.z-previous.z)*t),'continuous free route');}
      previous=point;
    }
  }
});

test('dock paths use the dock entrance and standing approaches stay outside seat geometry',()=>{
  const start={x:0,z:-5.9},end={x:-30,z:30};
  const path=findHarborPath(start,end);
  assert.ok(path.length>1);
  let previous=start;
  for(const point of path){assert.equal(segmentIsClear(previous,point),true);previous=point;}
  for(const seat of HARBOR_SEATS){const approach=benchApproach(seat);assert.equal(isStandable(approach.x,approach.z),true,seat.id);}
});

test('a moving real guest is avoided and invalid water destinations do not create a route',()=>{
  const start={x:0,z:6},end={x:4,z:6},people=[{x:2,z:6,radius:.55}];
  const path=findHarborPath(start,end,people);
  assert.ok(path.length>=2);
  let previous=start;
  for(const point of path){assert.equal(segmentIsClear(previous,point,people),true);previous=point;}
  assert.deepEqual(findHarborPath(start,{x:10,z:-5}),[]);
});

test('shoreline rock projection always returns standable land',()=>{
  for(const [x,z]of [[8.7,1.1],[-8.8,1.1],[9.4,1.1],[8.7,-20],[-8.8,-20]]){
    const point=projectToHarbor(x,z);
    assert.equal(isStandable(point.x,point.z),true,JSON.stringify({x,z,point}));
  }
});

test('dock routes wait for a centered guest and pass once enough of the pier is open',()=>{
  const people=[{x:0,z:.5,radius:.52}],dock={x:0,z:-5.9},beach={x:5,z:5};
  for(const [start,end,obstacles]of [[dock,beach,people],[beach,dock,people],[dock,{x:0,z:1},[{x:0,z:-2,radius:.52}]]] as const){
    // The center-to-edge root distance is only 1.23m. A 1.28m guest
    // clearance cannot pass a centered person without crossing the body.
    assert.deepEqual(findHarborPath(start,end,[...obstacles]),[],'a centered guest genuinely blocks this narrow pier');
    const edgeLane=-1.18,offset=PLAYER_CLEARANCE-Math.abs(edgeLane)+.10;
    const aside=obstacles.map(person=>({...person,x:offset}));
    assert.ok(Math.abs(edgeLane-offset)>PLAYER_CLEARANCE,'the opposite lane has actual room for both animated bodies');
    assert.equal(isOnHarborSurface(offset,obstacles[0].z),true,'the friend steps aside on the actual pier');
    const path=findHarborPath(start,end,aside);assert.ok(path.length>1,'a clear side route exists after the friend makes room');
    let previous=start;
    for(const point of path){assert.equal(segmentIsClear(previous,point,aside),true);previous=point;}
    assert.deepEqual(previous,end);
  }
});

test('a route first leaves reconciliation contact without approaching any overlapping guest',()=>{
  const start={x:1.8,z:3.2},end={x:0,z:-5.9},people=[{x:1.8,z:2.7,radius:.52},{x:1.4,z:3.1,radius:.52}];
  const path=findHarborPath(start,end,people);assert.ok(path.length>1);
  const first=path[0];
  for(const peer of people){
    let last=Math.hypot(start.x-peer.x,start.z-peer.z);
    for(let i=1;i<=40;i++){
      const point={x:start.x+(first.x-start.x)*i/40,z:start.z+(first.z-start.z)*i/40};
      const next=Math.hypot(point.x-peer.x,point.z-peer.z);
      assert.ok(next>=last-1e-8,'contact escape must increase every peer distance');last=next;
      assert.equal(isStandable(point.x,point.z),true);
    }
  }
  let previous=first;assert.equal(isStandable(first.x,first.z,people),true);
  for(const point of path.slice(1)){assert.equal(segmentIsClear(previous,point,people),true);previous=point;}
  assert.deepEqual(previous,end);
});
