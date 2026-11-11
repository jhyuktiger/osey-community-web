import {wadingDepthAt} from './harbor-layout.js';

/** Recycled shallow-water foot ripples for local and visible remote visitors. */
export function createWadingRipples(THREE,{scene}) {
 const root=new THREE.Group();root.name='OseyWadingRipples';scene.add(root);
 const geometry=new THREE.RingGeometry(.22,.245,28),rings=[];
 for(let i=0;i<12;i++){
  const material=new THREE.MeshBasicMaterial({color:0xe0efeb,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const mesh=new THREE.Mesh(geometry,material);mesh.rotation.x=-Math.PI/2;mesh.renderOrder=3;mesh.visible=false;root.add(mesh);rings.push({mesh,at:-Infinity});
 }
 const tracks=new Map();let cursor=0,disposed=false;
 function update(time,{players=[],reduced=false}={}) {
  if(disposed||!Number.isFinite(time))return;
  const seen=new Set();
  for(const person of players){
   if(!person?.id||!Number.isFinite(person.x)||!Number.isFinite(person.z))continue;
   seen.add(person.id);const previous=tracks.get(person.id),travel=previous?Math.hypot(person.x-previous.x,person.z-previous.z):0;
   const distance=previous&&travel<2.5?previous.distance+travel:0;
   if(!reduced&&person.moving&&wadingDepthAt(person.x,person.z)>.04&&distance>=.38){
    const ring=rings[cursor++%rings.length];ring.at=time;ring.mesh.position.set(person.x,-.255,person.z);
    tracks.set(person.id,{x:person.x,z:person.z,distance:0});
   }else tracks.set(person.id,{x:person.x,z:person.z,distance:person.moving?distance:0});
  }
  for(const id of tracks.keys())if(!seen.has(id))tracks.delete(id);
  for(const ring of rings){const age=time-ring.at,p=age/1.25,bounded=Math.max(0,Math.min(1,p));ring.mesh.visible=!reduced&&p>=0&&p<1;ring.mesh.scale.setScalar(1+bounded*2.4);ring.mesh.material.opacity=.34*(1-bounded);}
 }
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();geometry.dispose();for(const ring of rings)ring.mesh.material.dispose();root.clear();tracks.clear();}
 return {root,update,dispose};
}
