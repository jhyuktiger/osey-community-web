import * as actions from './harbor-actions.js';
import { MINING_SITE,MINING_INSTALLATION,MINING_INSTALLATION_OBSTACLES } from './mining-rules.js';
import { coastalShoreZ, coastalApronY } from './shoreline.js';
import { SLED_COURSE, SLED_DECK_BACK_Z, SLED_SLOPE, duneTerrainHeight, isNearSledStart } from './sled-course.js';

export const BEACH_BOUNDS = { minX: -34.4, maxX: 34.4, minZ: 1.1, maxZ: 40.2 };
export const BEACH_SURFACE = { width: 70, depth: 40, centerZ: 20.8 };
// Actual animated head/hand radius peaks at .630m; retain space for two guests.
export const PLAYER_CLEARANCE = 1.28;
// An uphill footpath links the start deck and the broad dismount area.
const dunePaths = [
  {minX:SLED_SLOPE.minX-1,maxX:-1.5,minZ:BEACH_BOUNDS.maxZ,maxZ:SLED_SLOPE.finishZ+.35},
  {minX:SLED_SLOPE.minX-1,maxX:-1.5,minZ:SLED_COURSE.start.z,maxZ:SLED_DECK_BACK_Z},
  {minX:SLED_SLOPE.maxX+PLAYER_CLEARANCE+.12,maxX:-1.5,minZ:SLED_SLOPE.finishZ+.35,maxZ:SLED_DECK_BACK_Z},
];
export const HARBOR_TREES = [
  {x:-7.9,z:7.6,height:3.4,lean:-.1}, {x:8.8,z:3.6,height:3.6,lean:.07},
  {x:-9.2,z:1.9,height:2.75,lean:-.08}, {x:4.6,z:11,height:3.8,lean:.05},
];
export const HARBOR_ROCKS = [[-8.8,1.5,.52],[-7.9,1.45,.33],[8,1.4,.45],[8.7,1.25,.61],[9.4,1.6,.39],[-8.6,8.7,.25]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const geometry=()=>actions.BENCH_GEOMETRY || {width:2.65,seatDepth:.50,seatCenterZ:0,backZ:.33,backDepth:.07,approachDistance:.72};
let staticBoxes=null,staticCircles=null;
const local=(point,bench)=>{const dx=point.x-bench.x,dz=point.z-bench.z,c=Math.cos(bench.rotation),s=Math.sin(bench.rotation);return {x:dx*c-dz*s,z:dx*s+dz*c};};
const world=(point,bench)=>{const c=Math.cos(bench.rotation),s=Math.sin(bench.rotation);return {x:bench.x+point.x*c+point.z*s,z:bench.z-point.x*s+point.z*c};};
function naturalGroundHeightAt(x,z) {
  if(Math.abs(x)<1.42&&z<1.97)return .17;
  // The rendered beach and dune meshes use this same elevation field.
  const hills=[[-25,36,.52,9,6],[0,39,.68,12,5],[25,35,.44,9,7]];
  let y=-.03;
  if(z>26)for(const [cx,cz,h,rx,rz]of hills)y+=h*Math.exp(-(((x-cx)/rx)**2)-((z-cz)/rz)**2)*Math.min(1,(z-26)/4);
  return y;
}
const workFloorHeight=naturalGroundHeightAt(MINING_SITE.x,MINING_SITE.z);
export function groundHeightAt(x,z) {
  if(Math.abs(x)>=1.85&&z<.83)return coastalApronY(x,z);
  const natural=naturalGroundHeightAt(x,z),radius=Math.hypot(x-MINING_SITE.x,z-MINING_SITE.z);
  // Shared by terrain, avatars and props so every work anchor meets the ore.
  let value=natural;
  if(radius<=2.2)value=workFloorHeight;
  else if(radius<3.2){const t=radius-2.2,blend=t*t*(3-2*t);value=workFloorHeight+(natural-workFloorHeight)*blend;}
  // Small level seating patios retain the original bench and seated-rig height.
  for(const bench of actions.HARBOR_BENCHES){
    if(!bench.id.startsWith('park-'))continue;
    const distance=Math.hypot(x-bench.x,z-bench.z);
    if(distance<2.4){const t=clamp((distance-1.6)/.8,0,1),blend=t*t*(3-2*t);value=-.03+(value+.03)*blend;}
  }
  return value+duneTerrainHeight(x,z);
}
export function isOnHarborSurface(x,z) {
  return Number.isFinite(x)&&Number.isFinite(z)&&((x>=BEACH_BOUNDS.minX&&x<=BEACH_BOUNDS.maxX&&z>=BEACH_BOUNDS.minZ&&z<=BEACH_BOUNDS.maxZ)||dunePaths.some(path=>x>=path.minX&&x<=path.maxX&&z>=path.minZ&&z<=path.maxZ)||isInShallows(x,z)||(Math.abs(x)<=1.23&&z>=-6.65&&z<=2));
}
export function isInShallows(x,z) {
  return Number.isFinite(x)&&Number.isFinite(z)&&x>=BEACH_BOUNDS.minX&&x<=BEACH_BOUNDS.maxX&&Math.abs(x)>=1.85&&z>=coastalShoreZ(x)-2.6&&z<BEACH_BOUNDS.minZ;
}
export function wadingDepthAt(x,z) {
  return isInShallows(x,z)?Math.max(0,Math.min(.72,-.27-groundHeightAt(x,z))):0;
}
function colliders() {
  if(staticBoxes)return staticBoxes;
  const g=geometry();
  return staticBoxes=actions.HARBOR_BENCHES.map(bench=>({bench,minX:-g.width/2-.26,maxX:g.width/2+.26,minZ:g.seatCenterZ-g.seatDepth/2-.26,maxZ:Math.max(g.seatCenterZ+g.seatDepth/2,g.backZ+g.backDepth/2)+.26}));
}
function circles(people=[]) {
  if(!staticCircles)staticCircles=[{x:MINING_SITE.x,z:MINING_SITE.z,radius:MINING_SITE.radius+.50},...MINING_INSTALLATION_OBSTACLES.map(p=>({x:p.x,z:p.z,radius:p.radius+.50})),...HARBOR_TREES.map(p=>({x:p.x,z:p.z,radius:.43})),...HARBOR_ROCKS.map(p=>({x:p[0],z:p[1],radius:p[2]*1.15+.24}))];
  return people.length?[...staticCircles,...people.map(p=>({x:p.x,z:p.z,radius:p.physical?(p.radius||0)+.50:Math.max(PLAYER_CLEARANCE,(p.radius||.52)+.50)}))]:staticCircles;
}
export function isStandable(x,z,people=[]) {
  if(!isOnHarborSurface(x,z))return false;
  const point={x,z};
  for(const box of colliders()){const p=local(point,box.bench);if(p.x>box.minX&&p.x<box.maxX&&p.z>box.minZ&&p.z<box.maxZ)return false;}
  return !circles(people).some(p=>Math.hypot(p.x-x,p.z-z)<p.radius-.0001);
}
export function benchApproach(seat) {
  const amount=geometry().approachDistance;
  return {x:seat.x+Math.sin(seat.rotation)*amount,z:seat.z+Math.cos(seat.rotation)*amount};
}
/** Server-selected arrivals use named places, never arbitrary client coordinates. */
export function findHarborArrival(zone,people=[],origin={x:1.8,z:3.2}) {
  let anchors=[];
  if(zone==='dock')anchors=[{x:0,z:-5.9},{x:0,z:-4.55},{x:0,z:-3.1}];
  else if(zone==='shore')anchors=[{x:2.1,z:3.3}];
  else if(zone==='mining')anchors=[{x:MINING_SITE.x+MINING_SITE.approachRadius,z:MINING_SITE.z},{...MINING_INSTALLATION.park.entry}];
  else if(zone==='sled')anchors=[SLED_COURSE.approach];
  else if(zone==='bench')anchors=actions.HARBOR_SEATS.filter(seat=>!people.some(person=>person.seatId===seat.id&&person.action==='sit')).map(seat=>({...benchApproach(seat),benchId:seat.benchId,rotation:seat.rotation})).sort((a,b)=>distance(a,origin)-distance(b,origin));
  else return null;
  for(const anchor of anchors) {
    const candidates=[{x:anchor.x,z:anchor.z}];
    if(zone!=='bench')for(const radius of [.65,1.3,1.95,2.6])for(let step=0;step<16;step++) {
      const angle=Math.PI/2+step*Math.PI/8;candidates.push({x:anchor.x+Math.sin(angle)*radius,z:anchor.z+Math.cos(angle)*radius});
    }
    for(const point of candidates) {
      if(zone==='dock'&&(point.z> -4.5||point.z< -6.65))continue;
      if(zone==='sled'&&!isNearSledStart(point))continue;
      if(!isStandable(point.x,point.z,people))continue;
      const facing=zone==='mining'?MINING_SITE:zone==='sled'?SLED_COURSE.start:null;
      const rotation=anchor.rotation??(facing?Math.atan2(facing.x-point.x,facing.z-point.z):Math.PI);
      return {...point,rotation,...(anchor.benchId?{benchId:anchor.benchId}:{})};
    }
  }
  return null;
}
export function projectToHarbor(x,z) {
  if(isStandable(x,z))return {x,z};
  const beach={x:clamp(x,BEACH_BOUNDS.minX,BEACH_BOUNDS.maxX),z:clamp(z,BEACH_BOUNDS.minZ,BEACH_BOUNDS.maxZ)};
  const dock={x:clamp(x,-1.23,1.23),z:clamp(z,-6.65,2)};
  const shallowX=clamp(x<0?Math.min(x,-1.85):Math.max(x,1.85),BEACH_BOUNDS.minX,BEACH_BOUNDS.maxX);
  const shallows={x:shallowX,z:clamp(z,coastalShoreZ(shallowX)-2.6,BEACH_BOUNDS.minZ)};
  const dunes=dunePaths.map(path=>({x:clamp(x,path.minX,path.maxX),z:clamp(z,path.minZ,path.maxZ)}));
  const raw={x,z};let point=[beach,dock,shallows,...dunes].sort((a,b)=>distance(raw,a)-distance(raw,b))[0];
  for(let pass=0;pass<8;pass++) {
    let changed=false;
    for(const box of colliders()) {
      const p=local(point,box.bench);
      if(p.x>box.minX&&p.x<box.maxX&&p.z>box.minZ&&p.z<box.maxZ){
        const candidates=[{x:box.minX-.012,z:p.z},{x:box.maxX+.012,z:p.z},{x:p.x,z:box.minZ-.012},{x:p.x,z:box.maxZ+.012}].map(c=>world(c,box.bench)).filter(c=>isOnHarborSurface(c.x,c.z));
        candidates.sort((a,b)=>distance(a,point)-distance(b,point));
        if(candidates[0]){point=candidates[0];changed=true;}
      }
    }
    for(const circle of circles())if(distance(circle,point)<circle.radius){
      const angle=Math.atan2(point.z-circle.z,point.x-circle.x),candidates=[];
      for(let i=0;i<65;i++){
        const a=i===0?angle:(i-1)*Math.PI/32;
        const candidate={x:circle.x+Math.cos(a)*(circle.radius+.012),z:circle.z+Math.sin(a)*(circle.radius+.012)};
        if(isOnHarborSurface(candidate.x,candidate.z))candidates.push(candidate);
      }
      candidates.sort((a,b)=>distance(a,point)-distance(b,point));
      if(candidates[0]){point=candidates[0];changed=true;}
    }
    if(!changed)break;
  }
  if(isStandable(point.x,point.z))return point;
  // Adjacent shoreline rocks can overlap their clearance circles. A bounded
  // nearby search guarantees the final projection satisfies both constraints.
  const origin=distance(raw,beach)<=distance(raw,dock)?beach:dock;
  for(let radius=.12;radius<=6;radius+=.12)for(let i=0;i<64;i++){
    const angle=i*Math.PI/32,candidate={x:origin.x+Math.cos(angle)*radius,z:origin.z+Math.sin(angle)*radius};
    if(isStandable(candidate.x,candidate.z))return candidate;
  }
  return {x:1.8,z:3.2};
}
export function segmentIsClear(a,b,people=[]) {
  // A narrow rotated bench corner can fall entirely between distance samples.
  // Clip the complete segment against each inflated local bench rectangle.
  for(const box of colliders()){
    const from=local(a,box.bench),to=local(b,box.bench);let enter=0,leave=1,intersects=true;
    for(const axis of ['x','z']){
      const delta=to[axis]-from[axis],low=axis==='x'?box.minX:box.minZ,high=axis==='x'?box.maxX:box.maxZ;
      if(Math.abs(delta)<1e-12){if(from[axis]<=low||from[axis]>=high){intersects=false;break;}continue;}
      let first=(low-from[axis])/delta,last=(high-from[axis])/delta;
      if(first>last)[first,last]=[last,first];enter=Math.max(enter,first);leave=Math.min(leave,last);
      if(enter>=leave-1e-12){intersects=false;break;}
    }
    if(intersects)return false;
  }
  const steps=Math.max(1,Math.ceil(distance(a,b)/.12));
  for(let i=0;i<=steps;i++){const t=i/steps;if(!isStandable(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,people))return false;}
  return true;
}
function beachPath(start,end,people) {
  if(segmentIsClear(start,end,people))return [end];
  const step=.6,minZ=-6.65,xs=[];
  for(let x=BEACH_BOUNDS.minX;x<BEACH_BOUNDS.maxX;x+=step)xs.push(x);
  // Preserve edge lanes when a guest leaves enough actual lateral room.
  // The beach and dock belong to one connected grid.
  xs.push(BEACH_BOUNDS.maxX,-1.18,1.18);xs.sort((a,b)=>a-b);
  const maxZ=start.z>BEACH_BOUNDS.maxZ||end.z>BEACH_BOUNDS.maxZ?dunePaths.at(-1).maxZ:BEACH_BOUNDS.maxZ;
  const cols=xs.length,rows=Math.ceil((maxZ-minZ)/step)+1;
  const point=id=>({x:xs[id%cols],z:Math.min(maxZ,minZ+Math.floor(id/cols)*step)});
  const nearest=p=>{
    let col=0;for(let i=1;i<cols;i++)if(Math.abs(xs[i]-p.x)<Math.abs(xs[col]-p.x))col=i;
    const row=Math.round((p.z-minZ)/step),candidates=[];
    for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){const x=col+dx,z=row+dz;if(x<0||x>=cols||z<0||z>=rows)continue;const id=z*cols+x,q=point(id);if(segmentIsClear(p,q,people))candidates.push(id);}
    return candidates.sort((a,b)=>distance(point(a),p)-distance(point(b),p))[0];
  };
  const first=nearest(start),last=nearest(end);if(first===undefined||last===undefined)return [];
  const costs=new Map([[first,0]]),previous=new Map(),closed=new Set(),heap=[];
  function push(id,score){let i=heap.length;heap.push({id,score});while(i){const parent=(i-1)>>1;if(heap[parent].score<=score)break;heap[i]=heap[parent];i=parent;}heap[i]={id,score};}
  function pop(){const top=heap[0],tail=heap.pop();if(heap.length){let i=0;while(true){let child=i*2+1;if(child>=heap.length)break;if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;if(heap[child].score>=tail.score)break;heap[i]=heap[child];i=child;}heap[i]=tail;}return top.id;}
  push(first,distance(point(first),end));
  while(heap.length&&closed.size<cols*rows) {
    const id=pop();if(closed.has(id))continue;if(id===last){
      const path=[end];let cursor=id;while(cursor!==undefined){path.unshift(point(cursor));cursor=previous.get(cursor);}
      const result=[];let from=start,index=0;while(index<path.length){let next=index;for(let i=index+1;i<path.length;i++){if(segmentIsClear(from,path[i],people))next=i;}result.push(path[next]);from=path[next];index=next+1;}return result;
    }
    closed.add(id);const x=id%cols,z=Math.floor(id/cols),a=point(id);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=x+dx,nz=z+dz;if(nx<0||nx>=cols||nz<0||nz>=rows)continue;const next=nz*cols+nx;if(closed.has(next))continue;const b=point(next);if(!segmentIsClear(a,b,people))continue;const cost=costs.get(id)+distance(a,b);if(cost<(costs.get(next)??Infinity)){costs.set(next,cost);previous.set(next,id);push(next,cost+distance(b,end));}}
  }
  return [];
}
export function findHarborPath(start,end,people=[]) {
  if(!isStandable(start.x,start.z)||!isStandable(end.x,end.z,people))return [];
  const clearance=p=>p.physical?(p.radius||0)+.50:Math.max(PLAYER_CLEARANCE,(p.radius||.52)+.50);
  const contacts=people.filter(p=>distance(start,p)<clearance(p)-.0001);
  if(contacts.length){
    const others=people.filter(p=>!contacts.includes(p)),angles=[],candidates=[];
    for(let i=0;i<64;i++)angles.push(i*Math.PI/32);
    for(const p of contacts){const a=Math.atan2(start.z-p.z,start.x-p.x);angles.push(a,a-Math.PI/2,a+Math.PI/2);}
    for(const angle of angles){
      const dx=Math.cos(angle),dz=Math.sin(angle);let amount=0,valid=true;
      for(const p of contacts){
        const sx=start.x-p.x,sz=start.z-p.z,dot=sx*dx+sz*dz;
        // Distance along a straight escape must never decrease, even before
        // the actor has fully left a guest's clearance circle.
        if(dot<-.0000001){valid=false;break;}
        amount=Math.max(amount,-dot+Math.sqrt(Math.max(0,dot*dot+clearance(p)**2-sx*sx-sz*sz))+.03);
      }
      if(!valid)continue;
      const point={x:start.x+dx*amount,z:start.z+dz*amount};
      if(isStandable(point.x,point.z,people)&&segmentIsClear(start,point,others))candidates.push(point);
    }
    candidates.sort((a,b)=>(distance(start,a)+distance(a,end))-(distance(start,b)+distance(b,end)));
    for(const point of candidates){const tail=beachPath(point,end,people);if(tail.length)return [point,...tail];}
    return [];
  }
  return beachPath(start,end,people);
}
