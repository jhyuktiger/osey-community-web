import { SKIPPING_SPOTS, sampleSkippingReplay, skippingImpactPoints } from './skipping-rules.js';
export { sampleSkippingReplay, skippingImpactPoints } from './skipping-rules.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const valid=e=>e&&e.type==='skipping-throw'&&typeof e.id==='string'&&e.id.length>0&&e.id.length<=100&&typeof e.playerId==='string'&&['practice','daily','coin','challenge'].includes(e.mode)&&Number.isFinite(e.at)&&Number.isInteger(e.seed)&&e.seed>=0&&e.seed<=0xffffffff&&sampleSkippingReplay(e,0)!==null;
export function createSkippingSite(THREE,{scene,spots=SKIPPING_SPOTS,onSplash=()=>{},loadCoin=null}={}){
 const root=new THREE.Group();root.name='OseySkippingSite';scene.add(root);
 const geometries=new Set(),materials=new Set(),textures=new Set(),released=new WeakSet(),seen=new Set(),targets=[];
 const geometry=g=>(geometries.add(g),g),material=m=>(materials.add(m),m);
 const disc=geometry(new THREE.CylinderGeometry(.16,.16,.035,32)),stone=geometry(new THREE.SphereGeometry(.15,12,8)),ring=geometry(new THREE.RingGeometry(.88,1,32));
 const gold=material(new THREE.MeshStandardMaterial({color:0xeeb84e,metalness:.82,roughness:.25})),silver=material(new THREE.MeshStandardMaterial({color:0x9cabbe,metalness:.25,roughness:.65}));
 const blue=material(new THREE.MeshBasicMaterial({color:0x1755e8,transparent:true,opacity:.30,depthWrite:false}));
 const markerGeo=geometry(new THREE.RingGeometry(.47,.51,36));
 for(const spot of spots){const marker=new THREE.Mesh(markerGeo,blue);marker.name='OseySkippingSpot-'+spot.id;marker.position.set(spot.x,.015,spot.z);marker.rotation.x=-Math.PI/2;marker.userData.oseySkipping=true;root.add(marker);targets.push(marker);}
 const guide=new THREE.Group();guide.name='OseySkippingAim';guide.visible=false;root.add(guide);
 const guideMat=material(new THREE.MeshBasicMaterial({color:0x8bd6f2,transparent:true,opacity:.72,depthWrite:false})),pipGeo=geometry(new THREE.SphereGeometry(.04,7,5));
 for(let i=0;i<16;i++){const pip=new THREE.Mesh(pipGeo,guideMat);pip.scale.set(1,.5,1);guide.add(pip);}
 const pool=Array.from({length:6},()=>{
  const group=new THREE.Group();group.visible=false;root.add(group);
  const coin=new THREE.Group();coin.name='OseySkippingCoin';group.add(coin);
  // Coin faces are authored in the XY plane. Lay them on the water and
  // spin the projectile around the vertical axis, in the coin's own plane.
  const coinFace=new THREE.Group();coinFace.rotation.x=-Math.PI/2;coin.add(coinFace);
  const disk=new THREE.Mesh(disc,gold);disk.name='OseySkippingFallbackCoin';disk.rotation.x=Math.PI/2;coinFace.add(disk);
  const edge=new THREE.Mesh(geometry(new THREE.TorusGeometry(.148,.008,5,36)),gold);edge.name='OseySkippingFallbackCoinEdge';edge.position.z=.021;coinFace.add(edge);
  const pebble=new THREE.Mesh(stone,silver);pebble.name='OseySkippingPebble';pebble.scale.set(1,.24,.8);coin.add(pebble);
  const ripples=Array.from({length:7},()=>{const mat=material(new THREE.MeshBasicMaterial({color:0xbceeff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));const mesh=new THREE.Mesh(ring,mat);mesh.rotation.x=-Math.PI/2;mesh.visible=false;group.add(mesh);return mesh;});
  const dropsGeo=geometry(new THREE.BufferGeometry());const dropPositions=new Float32Array(7*5*3);dropsGeo.setAttribute('position',new THREE.BufferAttribute(dropPositions,3));
  const drops=new THREE.Points(dropsGeo,material(new THREE.PointsMaterial({color:0xd6f5ff,size:.045,transparent:true,opacity:.72,depthWrite:false})));drops.frustumCulled=false;group.add(drops);
  return {group,coin,coinFace,disk,edge,pebble,ripples,drops,dropPositions,event:null,impacts:[],lastAge:-1,asset:null};
 });
 let disposed=false,template=null,loading=null,aimState=null;
 function collect(node){const found={geometries:new Set(),materials:new Set(),textures:new Set()};node?.traverse?.(part=>{if(part.geometry)found.geometries.add(part.geometry);for(const mat of Array.isArray(part.material)?part.material:part.material?[part.material]:[]){found.materials.add(mat);for(const v of Object.values(mat))if(v?.isTexture)found.textures.add(v);}});return found;}
 function releaseResources(resources){for(const set of [resources.geometries,resources.materials,resources.textures])for(const value of set)if(!released.has(value)){released.add(value);value.dispose();}}
 function installCoin(slot){
  if(!template||slot.asset)return;
  slot.asset=template.clone(true);slot.asset.name='OseySkippingBitcoinModel';slot.coinFace.add(slot.asset);
  const isCoin=slot.event?.mode==='coin';slot.asset.visible=isCoin;slot.disk.visible=false;slot.edge.visible=false;slot.pebble.visible=!isCoin;
 }
 function ensureCoin(){
  if(loading||template||disposed)return;
  if(!loadCoin&&typeof location==='undefined')return;
  loading=Promise.resolve().then(()=>loadCoin?loadCoin():import('./vendor/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader().loadAsync('/sea/assets/bitcoin-reward/bitcoin-coin.glb'))).then(gltf=>{
   const visual=gltf.scene||gltf,loaded=collect(visual);if(disposed){releaseResources(loaded);return;}
   for(const value of loaded.geometries)geometries.add(value);for(const value of loaded.materials)materials.add(value);for(const value of loaded.textures)textures.add(value);
   const oriented=new THREE.Group();oriented.add(visual);oriented.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(oriented,true),size=bounds.getSize(new THREE.Vector3());
   const thin=['x','y','z'].reduce((a,b)=>size[b]<size[a]?b:a,'x');if(thin==='x')visual.rotation.y=-Math.PI/2;else if(thin==='y')visual.rotation.x=Math.PI/2;
   oriented.updateMatrixWorld(true);bounds.setFromObject(oriented,true);bounds.getSize(size);const scale=.32/Math.max(size.x,size.y);
   if(!Number.isFinite(scale))return;visual.position.sub(bounds.getCenter(new THREE.Vector3()));oriented.scale.setScalar(scale);template=oriented;
   for(const slot of pool)installCoin(slot);
  }).catch(()=>{});
 }
 function applyEvent(event){
  if(disposed||!valid(event)||seen.has(event.id))return false;seen.add(event.id);if(seen.size>128)seen.delete(seen.values().next().value);
  const slot=pool.find(s=>!s.event)||pool.reduce((a,b)=>a.event.at<b.event.at?a:b);slot.event={...event,spot:{...event.spot}};slot.impacts=skippingImpactPoints(event);slot.lastAge=-1;
  slot.group.name='OseySkippingReplay-'+event.id;slot.group.visible=true;const isCoin=event.mode==='coin';slot.disk.visible=isCoin&&!slot.asset;slot.edge.visible=isCoin&&!slot.asset;slot.pebble.visible=!isCoin;
  if(isCoin){ensureCoin();installCoin(slot);}if(slot.asset)slot.asset.visible=isCoin;
  return true;
 }
 function setAim(value){
  if(disposed)return false;
  const anchor=value?.active&&value.spot?spots.find(spot=>spot.id===value.spot.id&&Math.abs(spot.x-value.spot.x)<1e-6&&Math.abs(spot.z-value.spot.z)<1e-6&&Math.abs(spot.rotation-value.spot.rotation)<1e-6):null;
  aimState=anchor&&Number.isFinite(value.aim)?{spot:{...anchor},aim:clamp(value.aim,-1,1)}:null;guide.visible=!!aimState;
  if(aimState){const angle=aimState.spot.rotation-aimState.aim*.45;for(let i=0;i<guide.children.length;i++){const d=.8+i*.70;guide.children[i].position.set(aimState.spot.x+Math.sin(angle)*d,.05,aimState.spot.z+Math.cos(angle)*d);}}
 }
 function update(now,{reduced=false}={}){
  if(disposed||!Number.isFinite(now))return;
  for(const slot of pool){if(!slot.event)continue;const event=slot.event,age=now-event.at,p=sampleSkippingReplay(event,age);
   if(age>=event.duration+1.2){slot.event=null;slot.group.visible=false;continue;}
   slot.group.visible=age>=0;slot.coin.visible=p.visible;slot.coin.position.set(p.x,p.y,p.z);
   if(event.mode==='coin')slot.coin.rotation.set(0,reduced?0:p.spin,0);
   else slot.coin.rotation.set(reduced?.22:p.spin*.5,p.spin,reduced?0:.14);
   if(slot.asset){slot.asset.visible=event.mode==='coin';slot.disk.visible=false;slot.edge.visible=false;}
   const positions=slot.dropPositions;positions.fill(0);let count=0;
   for(let i=0;i<slot.ripples.length;i++){
    const hit=slot.impacts[i],ripple=slot.ripples[i];if(!hit){ripple.visible=false;continue;}const t=age-hit.age,active=t>=0&&t<1.1;
    ripple.visible=active;ripple.position.set(hit.x,.018,hit.z);ripple.scale.setScalar(.12+clamp(t/1.1)*1.18);ripple.material.opacity=active?(1-t/1.1)*(reduced?.22:.44):0;
    if(t>=0&&t<.18&&slot.lastAge<hit.age&&!reduced)onSplash({x:hit.x,z:hit.z,index:i,playerId:event.playerId});
    if(!reduced&&t>=0&&t<.6)for(let n=0;n<5;n++){const angle=(n*2.399+event.seed%19),reach=.25+t*.65,offset=count++*3;positions[offset]=hit.x+Math.cos(angle)*reach*t;positions[offset+1]=.025+Math.max(0,t*(1.6+n*.08)-3*t*t);positions[offset+2]=hit.z+Math.sin(angle)*reach*t;}
   }
   slot.drops.geometry.setDrawRange(0,count);slot.drops.geometry.attributes.position.needsUpdate=true;slot.drops.visible=!reduced&&count>0;slot.lastAge=age;
  }
 }
 function getInteraction(point){if(disposed||!point||![point.x,point.z].every(Number.isFinite))return null;return spots.some(s=>Math.hypot(point.x-s.x,point.z-s.z)<1.8)?{type:'skipping',label:'물수제비',caption:'바다 위로 코인을 튕겨 기록을 남겨 보세요.'}:null;}
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();releaseResources({geometries,materials,textures});geometries.clear();materials.clear();textures.clear();seen.clear();targets.length=0;aimState=null;template=null;}
 return {applyEvent,setAim,update,getInteraction,getTargets:()=>targets.slice(),dispose};
}
