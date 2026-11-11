/** Shared educational simulation timings; no device mining or BTC payout. */
export const MINING_SITE = Object.freeze({ id:'mining-rock', x:-20, z:32, radius:.85, approachRadius:1.54, interactionRadius:2.6 });
export const MINING_DURATION_MS = 8000;
export const MINING_STRIKES = Object.freeze([.20,.44,.68]);
export const MINING_BOAT_EFFECT = 'mining-glow';
export function miningProgress(active, now=Date.now()) {
  if(!active||!Number.isFinite(active.startedAt)||!Number.isFinite(active.endsAt)||active.endsAt<=active.startedAt)return 0;
  return Math.max(0,Math.min(1,(now-active.startedAt)/(active.endsAt-active.startedAt)));
}
export function miningPhase(progress) {
  const p=Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0));
  return p>=1?'complete':p>=.86?'validate':p>=.74?'found':'work';
}
export function isNearMiningSite(position) {
  return !!position&&Number.isFinite(position.x)&&Number.isFinite(position.z)&&Math.hypot(position.x-MINING_SITE.x,position.z-MINING_SITE.z)<=MINING_SITE.interactionRadius;
}

const pavilion = Object.freeze({
  x:-22,z:35.5,width:3.6,depth:2.4,height:3.4,frontX:-20.2,backX:-23.8,
  // The small cabinet joins the museum base, leaving one clear reading strip.
  plinth:Object.freeze({id:'pavilion-welcome',x:-23.03,z:36.36,radius:.34}),
  posts:Object.freeze([
    {id:'pavilion-front-west',x:-23.8,z:34.3,radius:.18},
    {id:'pavilion-front-east',x:-20.2,z:34.3,radius:.18},
    {id:'pavilion-back-west',x:-23.8,z:36.7,radius:.18},
    {id:'pavilion-back-east',x:-20.2,z:36.7,radius:.18},
  ].map(Object.freeze)),
});
const museum=Object.freeze({
  x:-22,z:36.55,width:3.30,height:1.94,depth:.18,
  panels:Object.freeze([
    {id:'nodes',title:'네트워크',x:-20.97,z:35.45},
    {id:'blocks',title:'블록 정보',x:-22,z:35.45},
    {id:'history',title:'비트코인 역사',x:-23.03,z:35.45},
  ].map(Object.freeze)),
  wallFootprints:Object.freeze(Array.from({length:11},(_,index)=>Object.freeze({id:'museum-wall-'+index,x:-23.5+index*.30,z:36.55,radius:.18}))),
});
/** Shared physical footprints for the rear Bitcoin park and its teaching garden. */
export const MINING_INSTALLATION = Object.freeze({
  park:Object.freeze({
    bounds:Object.freeze({minX:-25,maxX:-4,minZ:26,maxZ:39}),
    entry:Object.freeze({x:-15,z:26.5}),center:Object.freeze({x:-15,z:32.5}),
  }),
  pavilion,museum,
  // These aliases retain the old reader contract without retaining mine solids.
  mine:pavilion,cart:Object.freeze({x:pavilion.x,z:pavilion.z,radius:0}),mineColliders:pavilion.posts,
  entryPosts:Object.freeze([[-17.8,26.5],[-12.2,26.5]].map(([x,z],i)=>Object.freeze({id:'park-entry-'+i,x,z,radius:.16}))),
  sculpture:Object.freeze({id:'bitcoin-sculpture',x:-9.5,z:37.3,radius:.65}),
  planters:Object.freeze([[-24,27,.34],[-5.2,37,.34],[-19,27.5,.68],[-21.6,27.1,.50],[-24,32,.58],[-24.6,38,.50],[-19.3,38,.50],[-17.5,35.3,.40],[-11,27.5,.50],[-4.7,27.4,.45],[-4.7,34.5,.50],[-7,38,.58]].map(([x,z,size],i)=>Object.freeze({id:'park-planter-'+i,x,z,size,radius:size+.08}))),
  nodes:Object.freeze(Array.from({length:8},(_,i)=>Object.freeze({id:'node-'+(i+1),x:-9.5+Math.cos(i*Math.PI/4)*2.5,z:32.5+Math.sin(i*Math.PI/4)*2.5,radius:.28}))),
  candidate:Object.freeze({x:-16.5,z:32,radius:.52}),
  chain:Object.freeze([[-16,37],[-14.5,37.3],[-13,37]].map(([x,z],i)=>Object.freeze({id:'chain-'+(i+1),x,z,radius:.50}))),
  info: Object.freeze([
    {id:'work',x:-22,z:34.3,radius:1.0},
    {id:'nodes',x:-9.5,z:32.5,radius:2.1},
    {id:'chain',x:-14.5,z:37.3,radius:2.1},
    ...museum.panels.map(({id,x,z})=>({id,x,z,radius:1.20})),
  ].map(Object.freeze)),
});
export const MINING_INSTALLATION_OBSTACLES = Object.freeze([
  ...MINING_INSTALLATION.pavilion.posts,MINING_INSTALLATION.pavilion.plinth,...museum.wallFootprints,...MINING_INSTALLATION.entryPosts,MINING_INSTALLATION.sculpture,...MINING_INSTALLATION.planters,
  MINING_INSTALLATION.candidate,...MINING_INSTALLATION.nodes,...MINING_INSTALLATION.chain,
].map((p,i)=>Object.freeze({...p,id:p.id||'installation-'+i})));
