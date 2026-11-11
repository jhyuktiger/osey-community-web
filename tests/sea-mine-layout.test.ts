import test from 'node:test';
import assert from 'node:assert/strict';
import { MINING_SITE,MINING_INSTALLATION,MINING_INSTALLATION_OBSTACLES } from '../public/sea/mining-rules.js';
import { groundHeightAt,isStandable,findHarborPath,projectToHarbor,benchApproach,segmentIsClear } from '../public/sea/harbor-layout.js';
import { HARBOR_BENCHES,HARBOR_SEATS } from '../public/sea/harbor-actions.js';
test('park structures have shared physical clearance and projections never land in their solids',()=>{
 for(const shape of MINING_INSTALLATION_OBSTACLES){assert.equal(isStandable(shape.x,shape.z),false,shape.id||'mine structure');const p=projectToHarbor(shape.x,shape.z);assert.ok(isStandable(p.x,p.z));}
});
test('the rear park leaves the former mine and teaching objects clear on the front beach',()=>{
 for(const [x,z]of [[-12,7.4],[-12,4.3],[-24,7.4],[-22.25,4.25],[-22.25,10.55],[-20.9,10.45]])assert.ok(isStandable(x,z),'former solid at '+x+','+z);
 assert.ok(MINING_SITE.z-MINING_SITE.radius>26,'the ore has moved behind the beach');
 assert.ok(MINING_INSTALLATION_OBSTACLES.every(point=>point.z-point.radius>=26),'no installation clearance remains on the front beach');
});
test('all usable work anchors, the park entrance and the old and new bench approaches remain connected',()=>{
 const entry=MINING_INSTALLATION.park.entry;
 const assertRoute=(start:{x:number;z:number},end:{x:number;z:number},label:string)=>{
  const path=findHarborPath(start,end);assert.ok(path.length,label);let from=start;
  for(const point of path){assert.ok(segmentIsClear(from,point),label+' clear segment');from=point;}
  assert.deepEqual(from,end);
 };
 assertRoute({x:0,z:-5.9},entry,'dock to park entrance');
 let usable=0;
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,p={x:MINING_SITE.x+Math.sin(a)*MINING_SITE.approachRadius,z:MINING_SITE.z+Math.cos(a)*MINING_SITE.approachRadius};
  assert.ok(isStandable(p.x,p.z),'work anchor '+i);assertRoute(entry,p,'work anchor '+i);usable++;
 }
 assert.equal(usable,16,'Every angular approach remains connected');
 for(const seat of HARBOR_SEATS){const p=benchApproach(seat);assert.ok(isStandable(p.x,p.z),seat.id);}
 for(const id of ['west-garden','park-west','park-east']){
  assert.ok(HARBOR_BENCHES.some(bench=>bench.id===id),id+' is a usable bench');
  for(const seat of HARBOR_SEATS.filter(seat=>seat.benchId===id))assertRoute(entry,benchApproach(seat),seat.id);
 }
});
test('every ore work anchor shares a level floor that blends continuously into the rear dunes',()=>{
 const y=groundHeightAt(MINING_SITE.x,MINING_SITE.z);
 assert.ok(y>.15&&y<.5,'the work terrace retains its natural hillside elevation');
 for(let i=0;i<16;i++){
  const angle=i*Math.PI/8,point=(radius:number)=>({x:MINING_SITE.x+Math.sin(angle)*radius,z:MINING_SITE.z+Math.cos(angle)*radius});
  for(const radius of [MINING_SITE.approachRadius,2.1]){const p=point(radius);assert.ok(Math.abs(groundHeightAt(p.x,p.z)-y)<1e-10,'level work floor '+i);}
  for(const radius of [2.2,3.2]){const a=point(radius-.0001),b=point(radius+.0001);assert.ok(Math.abs(groundHeightAt(a.x,a.z)-groundHeightAt(b.x,b.z))<.0001,'continuous terrace edge '+i);}
 }
 assert.ok(groundHeightAt(0,39)>.6,'the distant dunes retain their natural height');
 assert.ok(Math.abs(groundHeightAt(MINING_SITE.x,MINING_SITE.z+4)-y)>.04,'the terrace does not flatten the whole park');
});

test('park seating terraces support every bench foot at the ordinary sitting height',()=>{
 for(const bench of HARBOR_BENCHES.filter(item=>item.id.startsWith('park-'))){
  const base=groundHeightAt(bench.x,bench.z);assert.ok(Math.abs(base+.03)<.001,'ordinary seat clearance');
  for(const x of [-1.2,1.2])for(const z of [-.15,.33]){const wx=bench.x+x*Math.cos(bench.rotation)+z*Math.sin(bench.rotation),wz=bench.z-x*Math.sin(bench.rotation)+z*Math.cos(bench.rotation);assert.ok(Math.abs(groundHeightAt(wx,wz)-base)<.001,'all feet meet a level patio');}
 }
});
test('the pavilion welcome plinth has a real footprint',()=>{
 const p=MINING_INSTALLATION.pavilion.plinth;assert.equal(isStandable(p.x,p.z),false);assert.equal(segmentIsClear({x:p.x-1.1,z:p.z},{x:p.x+1.1,z:p.z}),false);
});

test('surveyed beds clear bench bodies, feet, seat approaches, ore anchors and other park solids',()=>{
 for(const bed of MINING_INSTALLATION.planters){
  for(const bench of HARBOR_BENCHES){
   const dx=bed.x-bench.x,dz=bed.z-bench.z,c=Math.cos(bench.rotation),s=Math.sin(bench.rotation),x=dx*c-dz*s,z=dx*s+dz*c;
   // Body and feet fit within these bounds; the radius encloses the full bed.
   const gapX=Math.max(Math.abs(x)-bench.width/2,0),gapZ=Math.max(-.25-z,z-.365,0);
   assert.ok(Math.hypot(gapX,gapZ)>=bed.radius,bed.id+' clears '+bench.id);
  }
  for(const seat of HARBOR_SEATS){const p=benchApproach(seat);assert.ok(Math.hypot(p.x-bed.x,p.z-bed.z)>=bed.radius+.5,bed.id+' clears '+seat.id+' approach');}
  for(let i=0;i<16;i++){const a=i*Math.PI/8,x=MINING_SITE.x+Math.sin(a)*MINING_SITE.approachRadius,z=MINING_SITE.z+Math.cos(a)*MINING_SITE.approachRadius;assert.ok(Math.hypot(x-bed.x,z-bed.z)>=bed.radius+.5,bed.id+' clears work '+i);}
  for(const other of MINING_INSTALLATION_OBSTACLES.filter(p=>!p.id.startsWith('park-planter-')))assert.ok(Math.hypot(other.x-bed.x,other.z-bed.z)>=other.radius+bed.radius,bed.id+' clears '+other.id);
 }
});
