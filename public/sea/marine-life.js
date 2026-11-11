/** A small decorative school beneath the shallow water film.
 * Opaque foreground depth hides fish behind the pier, land and visitors.
 */
export function createMarineLife(THREE,{scene}={}) {
 const root=new THREE.Group();root.name='OseyMarineLife';scene.add(root);
 const count=12,geometries=new Set(),materials=new Set(),meshes=[];
 const geo=value=>{geometries.add(value);return value;};
 const mat=color=>{const value=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.46,depthWrite:false,depthTest:true,side:THREE.DoubleSide,forceSinglePass:true,toneMapped:false});materials.add(value);return value;};
 const surface=mat(0x427f83),finMaterial=mat(0x2c6873);
 const bodyGeometry=geo(new THREE.SphereGeometry(1,10,6));
 const tailGeometry=geo(new THREE.BufferGeometry());tailGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.045,-.105,0,-.115,.105,0,-.115],3));tailGeometry.computeVertexNormals();
 const finGeometry=geo(new THREE.BufferGeometry());finGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.06,0,.09,-.035,0,0,-.11],3));finGeometry.computeVertexNormals();
 const body=new THREE.InstancedMesh(bodyGeometry,surface,count);body.name='OseyFishBodies';
 const tails=new THREE.InstancedMesh(tailGeometry,finMaterial,count);tails.name='OseyFishTails';
 const fins=new THREE.InstancedMesh(finGeometry,finMaterial,count);fins.name='OseyFishFins';
 for(const mesh of [body,tails,fins]){mesh.renderOrder=-1;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.raycast=()=>{};root.add(mesh);meshes.push(mesh);}
 const transform=new THREE.Object3D(),position=new THREE.Vector3(),tailOffset=new THREE.Vector3(),rotation=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
 let disposed=false,animationTime=0;
 function update(time,_dt,{reduced=false,mode='sunset'}={}) {
  if(disposed)return;if(!reduced&&Number.isFinite(time))animationTime=time;
  const night=mode==='night',opacity=night?.44:mode==='day'?.78:.72;
  surface.color.setHex(night?0xa6cccb:0x427f83);finMaterial.color.setHex(night?0x80adb2:0x2c6873);
  surface.opacity=opacity;finMaterial.opacity=opacity*.86;
  for(let i=0;i<count;i++){
   const side=i<6?-1:1,n=i%6,phase=n*.43,angle=animationTime*.15+phase*.19;
   // Both shoals stay in shallow water beside the pier, never beneath its deck.
   const x=side*(4.18+Math.sin(angle)*1.05)+(n%3-1)*.29;
   const z=-3.7+Math.cos(angle)*1.65+Math.floor(n/3)*.34+(n%2)*.11;
   const y=-.50-(n%3)*.045+Math.sin(animationTime*.65+phase)*.015;
   const dx=side*Math.cos(angle)*1.05,dz=-Math.sin(angle)*1.65,yaw=Math.atan2(dx,dz),size=.87+(n%3)*.10;
   position.set(x,y,z);rotation.setFromAxisAngle(up,yaw);
   transform.position.copy(position);transform.quaternion.copy(rotation);transform.scale.set(.083*size,.042*size,.205*size);transform.updateMatrix();body.setMatrixAt(i,transform.matrix);
   tailOffset.set(0,0,-.205*size).applyQuaternion(rotation);transform.position.copy(position).add(tailOffset);transform.quaternion.setFromAxisAngle(up,yaw+(reduced?0:Math.sin(animationTime*5+phase)*.34));transform.scale.setScalar(size);transform.updateMatrix();tails.setMatrixAt(i,transform.matrix);
   transform.position.copy(position);transform.quaternion.copy(rotation);transform.scale.setScalar(size);transform.updateMatrix();fins.setMatrixAt(i,transform.matrix);
  }
  for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
 }
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const mesh of meshes)mesh.dispose();for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();root.clear();}
 update(0,0,{reduced:true});return{root,update,dispose};
}
