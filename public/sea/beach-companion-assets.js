/** Generated beach companions. No browser, Three or loading side effects at import time. */
// Inspected against corgi-v1.glb after body yaw, grounding AND XZ bounds centering.
// The generated head has an authored sideways glance. Its rest pose is preserved.
const corgiProfile={joints:[
 {name:'body',pivot:[-.025,.22,-.055],inner:[[-.23,.14,-.39],[.23,.82,.39]],outer:[[-.23,.07,-.39],[.23,.82,.39]],limits:[.06,.03,.03]},
 {name:'head',parent:'body',pivot:[0,.325,.115],inner:[[-.24,.38,-.065],[.24,.83,.40]],outer:[[-.25,.305,-.11],[.25,.83,.40]],limits:[.10,.30,.12]},
 {name:'ear0',parent:'head',pivot:[-.11,.65,.16],inner:[[-.21,.675,.06],[.012,.82,.25]],outer:[[-.225,.63,.045],[.025,.83,.265]],limits:[.02,.02,.12]},
 {name:'ear1',parent:'head',pivot:[.14,.65,.03],inner:[[.04,.675,-.045],[.225,.75,.14]],outer:[[.025,.63,-.06],[.24,.77,.155]],limits:[.02,.02,.12]},
 // Four distinct ground-contact clusters. Only the short upper-leg seam blends.
 {name:'leg0',pivot:[-.125,.145,-.215],inner:[[-.197,-.01,-.292],[-.07,.06,-.163]],outer:[[-.21,-.015,-.305],[-.055,.13,-.15]],limits:[.28,.02,.02]},
 {name:'leg1',pivot:[-.11,.15,.175],inner:[[-.19,-.01,.095],[-.065,.06,.253]],outer:[[-.205,-.015,.08],[-.05,.14,.27]],limits:[.28,.02,.02]},
 {name:'leg2',pivot:[.07,.145,-.17],inner:[[.005,-.01,-.255],[.135,.06,-.12]],outer:[[-.005,-.015,-.27],[.15,.13,-.105]],limits:[.28,.02,.02]},
 {name:'leg3',pivot:[.06,.15,.155],inner:[[-.005,-.01,.08],[.12,.06,.233]],outer:[[-.02,-.015,.065],[.135,.14,.25]],limits:[.28,.02,.02]},
]};
// Eight toe clusters and two wrists, inspected after the approved front yaw.
const crabProfile={joints:[
 {name:'body',pivot:[0,.18,0],inner:[[-.36,-.01,-.25],[.36,.56,.25]],limits:[.02,.02,.02]},
 {name:'claw0',parent:'body',pivot:[.20,.30,.10],inner:[[.175,.35,.015],[.36,.48,.22]],outer:[[.16,.285,-.015],[.365,.49,.23]],limits:[.02,.02,.30]},
 {name:'claw1',parent:'body',pivot:[-.20,.30,.07],inner:[[-.36,.35,-.02],[-.175,.47,.18]],outer:[[-.365,.285,-.035],[-.16,.48,.19]],limits:[.02,.02,.30]},
 {name:'leg0',parent:'body',pivot:[-.10,.115,.15],inner:[[-.16,-.01,.114],[-.064,.07,.245]],outer:[[-.17,-.015,.105],[-.055,.115,.25]],limits:[.02,.02,.12]},
 {name:'leg1',parent:'body',pivot:[-.19,.13,.10],inner:[[-.265,.015,.085],[-.17,.08,.18]],outer:[[-.28,.005,.075],[-.155,.12,.19]],limits:[.02,.02,.12]},
 {name:'leg2',parent:'body',pivot:[-.225,.135,-.075],inner:[[-.315,.05,-.135],[-.22,.09,-.035]],outer:[[-.325,.04,-.145],[-.205,.125,-.025]],limits:[.02,.02,.12]},
 {name:'leg3',parent:'body',pivot:[-.14,.12,-.145],inner:[[-.21,-.01,-.245],[-.095,.07,-.114]],outer:[[-.22,-.015,-.25],[-.085,.115,-.10]],limits:[.02,.02,.12]},
 {name:'leg4',parent:'body',pivot:[.10,.115,.15],inner:[[.064,-.01,.114],[.16,.07,.245]],outer:[[.055,-.015,.105],[.17,.115,.25]],limits:[.02,.02,.12]},
 {name:'leg5',parent:'body',pivot:[.20,.13,.10],inner:[[.183,.015,.08],[.275,.08,.181]],outer:[[.165,.005,.07],[.29,.12,.195]],limits:[.02,.02,.12]},
 {name:'leg6',parent:'body',pivot:[.235,.135,-.075],inner:[[.225,.05,-.135],[.327,.09,-.035]],outer:[[.21,.04,-.145],[.337,.125,-.025]],limits:[.02,.02,.12]},
 {name:'leg7',parent:'body',pivot:[.14,.12,-.145],inner:[[.10,-.01,-.245],[.21,.07,-.11]],outer:[[.085,-.015,-.25],[.22,.115,-.10]],limits:[.02,.02,.12]},
]};
export const COMPANION_ASSETS=Object.freeze({
 dog:Object.freeze({kind:'corgi',url:'/sea/assets/companions/corgi-v2.glb',rotation:[0,-.8847,0],profile:corgiProfile}),
 crab:Object.freeze({kind:'crab',url:'/sea/assets/companions/crab-v2.glb',rotation:[0,-Math.PI/2,0],profile:crabProfile}),
 volleyball:Object.freeze({kind:'ball',url:'/sea/assets/companions/ball-v1.glb',rotation:[0,0,0]}),
});
export const COMPANION_TARGETS=Object.freeze({
 ball:Object.freeze({size:Object.freeze({x:.56,y:.56,z:.56}),pivot:'center',triangles:4000}),
 corgi:Object.freeze({size:Object.freeze({y:.8,z:1.2}),pivot:'ground',triangles:16000}),
 crab:Object.freeze({size:Object.freeze({x:.7}),pivot:'ground',triangles:12000}),
});
const kinds={volleyball:'ball',dog:'corgi',crab:'crab'};
const finite3=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite);
const clamp=(value,limit)=>Math.max(-limit,Math.min(limit,Number.isFinite(value)?value:0));
const smooth=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
function resourceOwner(source){
 const geometries=new Set(),materials=new Set(),textures=new Set();let disposed=false;
 source?.traverse?.(node=>{if(node.geometry)geometries.add(node.geometry);for(const mat of Array.isArray(node.material)?node.material:node.material?[node.material]:[]){materials.add(mat);for(const item of Object.values(mat))if(item?.isTexture)textures.add(item);}});
 return {geometries,materials,textures,dispose(){if(disposed)return;disposed=true;for(const value of geometries)value.dispose();for(const value of materials)value.dispose();const images=new Set();for(const value of textures){value.dispose();const image=value.source?.data||value.image;if(image&&typeof image.close==='function')images.add(image);}for(const image of images)image.close();}};
}
function boxWeight(point,inner,outer){
 let distance=0;
 for(let i=0;i<3;i++){
  const v=point.getComponent(i);
  if(v<outer[0][i]||v>outer[1][i])return 0;
  if(v<inner[0][i])distance=Math.max(distance,(inner[0][i]-v)/Math.max(1e-8,inner[0][i]-outer[0][i]));
  if(v>inner[1][i])distance=Math.max(distance,(v-inner[1][i])/Math.max(1e-8,outer[1][i]-inner[1][i]));
 }
 return 1-smooth(distance);
}
// Authored v2 files are already in canonical space. Sample paused actions at
// absolute room times. Rejoining, tab suspension and different render rates
// must never advance an animal's stride independently of its public route.
function installClips(THREE,root,gltf,kind,joints){
 const required=kind==='corgi'?['Idle','Walk','Trot','Pet']:['Idle','SideStep','Greet'];
 const clips=required.map(name=>gltf.animations?.find(clip=>clip.name===name));
 if(clips.some(clip=>!clip||!(clip.duration>0)||!clip.tracks.length))throw Error('invalid_companion_clips');
 const mixer=new THREE.AnimationMixer(root);
 const actions=clips.map(clip=>mixer.clipAction(clip));
 const head=joints.get('head')?.bone,base=new THREE.Quaternion();
 const unit=value=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
 let active=false;
 function drive(index,progress,weight){
  const action=actions[index];
  action.time=unit(progress)*clips[index].duration;
  action.setEffectiveWeight(weight);
 }
 function stop(){
  if(active){mixer.stopAllAction();active=false;}
 }
 return {names:required,stop,dispose(){stop();mixer.uncacheRoot(root);},
  sample(time,pose){
   if(!active){
    for(const joint of joints.values()){
     joint.bone.position.copy(joint.rest);joint.bone.quaternion.identity();
    }
    for(const action of actions){action.play();action.paused=true;}
    active=true;
   }else if(head)head.quaternion.copy(base);
   const {gait,pet,greet}=pose.motion;
   const age=kind==='corgi'?pet:greet;
   const responding=Number.isFinite(age)&&age>=0;
   const strength=responding?0:unit(gait?.amount),trot=unit(gait?.trot);
   const phase=(gait?.phase||0)/(2*Math.PI)%1;
   drive(0,(time/clips[0].duration)%1,responding?0:1-strength);
   if(kind==='corgi'){
    drive(1,phase,strength*(1-trot));drive(2,phase,strength*trot);
    drive(3,age/clips[3].duration,responding?1:0);
   }else{
    drive(1,phase,strength);drive(2,age/clips[2].duration,responding?1:0);
   }
   mixer.update(0);
   if(head){
    base.copy(head.quaternion);
    const gaze=clamp(pose.joints?.head?.rotation?.[1],.30);
    head.rotation.y=clamp(head.rotation.y+gaze,.30);
   }
  },
 };
}
/** Consumes an exclusively owned GLTF. v2 uses its embedded skin and clips.
 * Static legacy assets and test fixtures can still supply inspected regions.
 * Profiles use canonical normalized coordinates. No anatomy is inferred from a mesh.
 */
export function createCompanionAssetRig(THREE,gltf,{kind,rotation=[0,0,0],profile=null,targetSize,maxTriangles,maxTextureSize=1024}={}){
 const source=gltf?.scene||gltf,owned=resourceOwner(source),root=new THREE.Group();
 const joints=new Map();let disposed=false,skeleton=null,animation=null;
 try {
  const target=COMPANION_TARGETS[kind];if(!target||!source?.isObject3D||!finite3(rotation))throw Error('invalid_companion_asset');
  root.name='OseyCompanion-'+kind;source.updateWorldMatrix(true,true);
  const meshes=[];source.traverse(node=>{if(node.isMesh)meshes.push(node);});
  const baked=meshes.length===1&&meshes[0].isSkinnedMesh===true;
  if(baked)skeleton=meshes[0].skeleton;
  if(!meshes.length||meshes.some(mesh=>(mesh.isSkinnedMesh&&!baked)||Object.keys(mesh.geometry?.morphAttributes||{}).length))throw Error('invalid_companion_mesh');
  const triangles=meshes.reduce((sum,mesh)=>sum+(mesh.geometry.index?.count??mesh.geometry.attributes.position?.count??0)/3,0);
  if(!Number.isFinite(triangles)||triangles<=0||triangles>(maxTriangles??target.triangles))throw Error('companion_triangle_budget');
  const textureSizes=[...owned.textures].map(texture=>{const image=texture.source?.data||texture.image;return{width:image?.width||0,height:image?.height||0};});
  if(textureSizes.some(size=>size.width>maxTextureSize||size.height>maxTextureSize))throw Error('companion_texture_budget');
  let scale=1,normalizedBounds;
  if(baked){
   const mesh=meshes[0],a=mesh.geometry.attributes;
   if(!profile||!skeleton||!a.skinIndex||!a.skinWeight||a.skinWeight.count!==a.position.count||a.skinIndex.count!==a.position.count||skeleton.bones.length>32)throw Error('invalid_companion_skin');
   normalizedBounds=new THREE.Box3().setFromBufferAttribute(a.position);
   const size=normalizedBounds.getSize(new THREE.Vector3());
   if(Math.abs(normalizedBounds.min.y)>.0001||Object.entries(targetSize||target.size).some(([key,v])=>!Number.isFinite(size[key])||size[key]>v+.0001))throw Error('invalid_companion_dimensions');
   for(const bone of skeleton.bones){
    const name=bone.name.replace(/^Companion-/,'');
    if(name==='root')continue;
    const definition=profile.joints.find(d=>d.name===name);
    if(!definition&&!/^paw[0-3]$/.test(name))throw Error('invalid_companion_skin');
    joints.set(name,{bone,definition:definition||{},rest:bone.position.clone()});
   }
   if(!profile.joints.every(def=>joints.has(def.name))||
      kind==='corgi'&&![0,1,2,3].every(index=>joints.has('paw'+index)))throw Error('invalid_companion_skin');
   root.add(...source.children);
   mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
   animation=installClips(THREE,root,gltf,kind,joints);
  }else{
  const orientation=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation));
  const inverse=source.matrixWorld.clone().invert(),rawBounds=new THREE.Box3(),point=new THREE.Vector3();
  const sourceMatrices=meshes.map(mesh=>new THREE.Matrix4().multiplyMatrices(orientation,new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)));
  meshes.forEach((mesh,index)=>{const positions=mesh.geometry.attributes.position;if(!positions)throw Error('invalid_companion_geometry');for(let i=0;i<positions.count;i++)rawBounds.expandByPoint(point.fromBufferAttribute(positions,i).applyMatrix4(sourceMatrices[index]));});
  const rawSize=rawBounds.getSize(new THREE.Vector3()),fit=targetSize||target.size;
  const scales=Object.entries(fit).map(([axis,size])=>{if(!['x','y','z'].includes(axis)||!Number.isFinite(size)||size<=0||rawSize[axis]<=1e-6)throw Error('invalid_companion_dimensions');return size/rawSize[axis];});
  scale=Math.min(...scales);if(!Number.isFinite(scale)||scale<=0)throw Error('invalid_companion_dimensions');
  const center=rawBounds.getCenter(new THREE.Vector3()),offset=new THREE.Vector3(-center.x,target.pivot==='center'?-center.y:-rawBounds.min.y,-center.z);
  const normalization=new THREE.Matrix4().makeScale(scale,scale,scale).multiply(new THREE.Matrix4().makeTranslation(offset.x,offset.y,offset.z));
  normalizedBounds=rawBounds.clone().translate(offset);normalizedBounds.min.multiplyScalar(scale);normalizedBounds.max.multiplyScalar(scale);
  const definitions=profile?.joints||[];if(!Array.isArray(definitions)||definitions.length>32)throw Error('invalid_companion_profile');
  const rootBone=definitions.length?new THREE.Bone():null;
  if(rootBone){rootBone.name='CompanionRoot';root.add(rootBone);}
  for(const definition of definitions){
   const {name,pivot,inner}=definition,outer=definition.outer||inner;
   if(typeof name!=='string'||!name||joints.has(name)||!finite3(pivot)||!Array.isArray(inner)||inner.length!==2||!inner.every(finite3)||!Array.isArray(outer)||outer.length!==2||!outer.every(finite3))throw Error('invalid_companion_profile');
   for(let axis=0;axis<3;axis++)if(outer[0][axis]>inner[0][axis]||inner[0][axis]>inner[1][axis]||inner[1][axis]>outer[1][axis])throw Error('invalid_companion_profile');
   if(definition.limits&&!finite3(definition.limits))throw Error('invalid_companion_profile');
   const bone=new THREE.Bone();bone.name='Companion-'+name;
   joints.set(name,{definition:{...definition,outer},bone,pivot:new THREE.Vector3(...pivot),index:joints.size+1});
  }
  const attach=(joint,visiting=new Set())=>{
   if(joint.bone.parent)return;if(visiting.has(joint))throw Error('invalid_companion_profile');visiting.add(joint);
   const parent=joint.definition.parent?joints.get(joint.definition.parent):null;if(joint.definition.parent&&!parent)throw Error('invalid_companion_profile');
   if(parent)attach(parent,visiting);(parent?.bone||rootBone).add(joint.bone);joint.bone.position.copy(joint.pivot).sub(parent?.pivot||new THREE.Vector3());joint.rest=joint.bone.position.clone();joint.depth=(parent?.depth||0)+1;visiting.delete(joint);
  };
  for(const joint of joints.values())attach(joint);
  if(rootBone){root.updateMatrixWorld(true);skeleton=new THREE.Skeleton([rootBone,...[...joints.values()].map(joint=>joint.bone)]);}
  const priority=[...joints.values()].sort((a,b)=>b.depth-a.depth||b.index-a.index);
  meshes.forEach((mesh,index)=>{
   const geometry=mesh.geometry.clone();owned.geometries.add(geometry);const transform=new THREE.Matrix4().multiplyMatrices(normalization,sourceMatrices[index]);geometry.applyMatrix4(transform);
   if(transform.determinant()<0){if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i));const indices=geometry.index.array;for(let i=0;i+2<indices.length;i+=3){const value=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=value;}}
   let visual;
   if(skeleton){
    const positions=geometry.attributes.position,indices=new Uint16Array(positions.count*4),weights=new Float32Array(positions.count*4);
    for(let i=0;i<positions.count;i++){
     point.fromBufferAttribute(positions,i);let selected=null,weight=0;
     for(const joint of priority){const value=boxWeight(point,joint.definition.inner,joint.definition.outer);if(value>0){selected=joint;weight=value;break;}}
     indices[i*4]=selected?.index||0;weights[i*4]=selected?weight:1;
     if(selected&&weight<1){indices[i*4+1]=selected.definition.parent?joints.get(selected.definition.parent).index:0;weights[i*4+1]=1-weight;}
    }
    geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    visual=new THREE.SkinnedMesh(geometry,mesh.material);root.add(visual);visual.bind(skeleton);visual.frustumCulled=false;
   }else{visual=new THREE.Mesh(geometry,mesh.material);root.add(visual);}
   visual.name=mesh.name||'CompanionSurface';visual.castShadow=true;visual.receiveShadow=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
  });
  }
  const metadata=Object.freeze({
   kind,triangles,embeddedSkin:baked,clipNames:animation?.names||[],meshCount:meshes.length,textureSizes,
   scale,rotation:rotation.slice(),jointNames:[...joints.keys()],rigged:!!skeleton,
   bounds:{min:normalizedBounds.min.toArray(),max:normalizedBounds.max.toArray(),size:normalizedBounds.getSize(new THREE.Vector3()).toArray()},
  });
  function update(pose={},time=0,reduced=false){
   if(disposed)return;const position=finite3(pose.position)?pose.position:[0,0,0],angles=finite3(pose.rotation)?pose.rotation:[0,0,0];
   root.position.set(...position.map(value=>clamp(value,5)));root.rotation.set(...angles.map(value=>clamp(value,1e6)));
   if(animation&&pose.motion&&!reduced)animation.sample(time,pose);
   else{
    animation?.stop();
    for(const [name,joint]of joints){
     const value=pose.joints?.[name],limits=joint.definition.limits||[.35,.35,.35];
     joint.bone.position.copy(joint.rest);joint.bone.rotation.set(0,0,0);
     if(finite3(value?.position))joint.bone.position.add(new THREE.Vector3(...value.position.map(v=>clamp(v,.08))));
     if(finite3(value?.rotation))joint.bone.rotation.set(...value.rotation.map((v,i)=>clamp(v,Math.abs(limits[i]))));
    }
   }
   root.updateMatrixWorld(true);skeleton?.update();
  }
  function dispose(){if(disposed)return;disposed=true;animation?.dispose();root.removeFromParent();root.clear();skeleton?.dispose();owned.dispose();}
  update();return{root,metadata,update,dispose};
 }catch(error){animation?.dispose();root.removeFromParent();root.clear();skeleton?.dispose();owned.dispose();throw error;}
}
/** Keeps procedural fallbacks intact until a fully normalized asset is installed. */
export function createBeachCompanionAssets(THREE,{parents={},assets=COMPANION_ASSETS,loadAsset,onReady=()=>{},onError=()=>{}}={}){
 const rigs=new Map();let disposed=false;const abort=typeof AbortController==='function'?new AbortController():null;
 const defaultLoad=async url=>{const{GLTFLoader}=await import('./vendor/GLTFLoader.js');return new GLTFLoader().loadAsync(url);};
 const canLoad=typeof loadAsset==='function'||typeof location!=='undefined';
 const ready=Promise.all(Object.entries(assets).map(async([id,entry])=>{
  if(!canLoad||!parents[id]||!entry?.url)return;
  try{
   const asset=await(loadAsset||defaultLoad)(entry.url,id,abort?.signal);
   const rig=createCompanionAssetRig(THREE,asset,{...entry,kind:entry.kind||kinds[id]});
   if(disposed){rig.dispose();return;}
   rigs.set(id,rig);parents[id].add(rig.root);onReady(id,rig);
  }catch(error){if(!disposed)onError(id,error);}
 })).then(()=>undefined);
 return{ready,get:id=>disposed?null:rigs.get(id)||null,update(time,_dt,{reduced=false,states={}}={}){if(!disposed)for(const[id,rig]of rigs)rig.update(states[id]||{},time,reduced);},dispose(){if(disposed)return;disposed=true;abort?.abort();for(const rig of rigs.values())rig.dispose();rigs.clear();}};
}
