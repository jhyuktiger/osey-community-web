import { readWardrobeAppearance } from './wardrobe.js';

const TRAIL_CAPACITY=96,TRAIL_LIFETIME=4.2;

/** Small reusable geometry accents; no model downloads, balances, or inventory live here. */
export function createWardrobeVisuals(THREE,{scene,groundHeightAt=()=>0}={}){
  const avatars=new Map(),boats=new Map(),appearances=new Map(),resources=new Set();
  const worldScale=new THREE.Vector3(),inverse=new THREE.Matrix4();
  const own=resource=>(resources.add(resource),resource);
  const fabric=own(new THREE.MeshStandardMaterial({color:0xe9dab9,roughness:.94,side:THREE.DoubleSide}));
  const band=own(new THREE.MeshStandardMaterial({color:0x879c94,roughness:.93}));
  const stitch=own(new THREE.MeshStandardMaterial({color:0xc1ab7e,roughness:1,side:THREE.DoubleSide}));
  const points=[[.47,-.025],[.46,.007],[.34,.048],[.315,.244],[.285,.273],[0,.273]].map(([x,y])=>new THREE.Vector2(x,y));
  const hatGeometry=own(new THREE.LatheGeometry(points,40));
  const bandGeometry=own(new THREE.CylinderGeometry(.325,.335,.052,40,1,true));
  const seamGeometry=own(new THREE.TorusGeometry(.324,.0024,4,40));
  function star(radius){
    const shape=new THREE.Shape();
    for(let i=0;i<10;i++){const angle=Math.PI/2+i*Math.PI/5,r=i%2===0?radius:radius*.43,x=Math.cos(angle)*r,y=Math.sin(angle)*r;if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);}
    shape.closePath();return own(new THREE.ShapeGeometry(shape));
  }
  const embroideredStar=star(.027),boatStar=star(.033);
  const starMaterial=own(new THREE.MeshStandardMaterial({color:0x718c99,roughness:1,side:THREE.DoubleSide}));
  const patchMaterial=own(new THREE.MeshStandardMaterial({color:0xf4e8c8,roughness:1,side:THREE.DoubleSide}));
  function makeHat(){
    const group=new THREE.Group();group.name='OseyWardrobeBucketHat';
    const crown=new THREE.Mesh(hatGeometry,fabric);crown.castShadow=true;group.add(crown);
    const ribbon=new THREE.Mesh(bandGeometry,band);ribbon.position.y=.087;group.add(ribbon);
    const seam=new THREE.Mesh(seamGeometry,stitch);seam.rotation.x=Math.PI/2;seam.position.y=.123;group.add(seam);
    const patch=new THREE.Mesh(embroideredStar,patchMaterial);patch.position.set(.025,.087,.337);group.add(patch);
    group.visible=false;return group;
  }
  function findHead(root){let head;root.traverse(node=>{if(!head&&node.isBone&&/^(?:mixamorig[:_])?head$/i.test(node.name))head=node;});return head;}
  function headBounds(root,head){
    root.updateWorldMatrix(true,true);inverse.copy(head.matrixWorld).invert();
    const bounds=new THREE.Box3(),point=new THREE.Vector3();
    const headBones=new Set();head.traverse(node=>{if(node.isBone)headBones.add(node);});
    root.traverse(node=>{
      if(node.isSkinnedMesh&&node.geometry?.attributes?.skinWeight){
        const indices=node.geometry.attributes.skinIndex,weights=node.geometry.attributes.skinWeight,positions=node.geometry.attributes.position;
        const relevant=new Set(node.skeleton.bones.flatMap((bone,index)=>headBones.has(bone)?[index]:[]));
        node.skeleton.update();
        for(let index=0;index<positions.count;index++){
          let weight=0;for(let part=0;part<4;part++)if(relevant.has(indices.array[index*4+part]))weight+=weights.array[index*4+part];
          if(weight<.55)continue;
          node.getVertexPosition(index,point);node.localToWorld(point);point.applyMatrix4(inverse);bounds.expandByPoint(point);
        }
      }
    });
    if(bounds.isEmpty())head.traverse(node=>{if(node.isMesh&&!node.isSkinnedMesh){const box=new THREE.Box3().setFromObject(node);for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])bounds.expandByPoint(point.set(x,y,z).applyMatrix4(inverse));}});
    return bounds;
  }
  function fitHat(person){
    const head=findHead(person.root);if(!head){person.hat.visible=false;return;}
    if(person.head===head&&person.hat.parent===head)return;
    person.hat.removeFromParent();
    const bounds=headBounds(person.root,head);if(bounds.isEmpty()){person.head=null;return;}
    head.getWorldScale(worldScale);
    if(![worldScale.x,worldScale.y,worldScale.z].every(value=>Number.isFinite(value)&&value>.00001)){person.head=null;return;}
    const width=(bounds.max.x-bounds.min.x)*worldScale.x,depth=(bounds.max.z-bounds.min.z)*worldScale.z;
    const fit=Math.max(.8,Math.min(1.65,Math.max(width,depth)/.72));
    // The brim sits at the crown, safely above the face. Bone-space fitting
    // cancels source-centimeter scale while preserving animated head rotation.
    person.hat.scale.set(fit/worldScale.x,fit/worldScale.y,fit/worldScale.z);
    person.hat.position.set((bounds.min.x+bounds.max.x)/2,bounds.max.y-.055/worldScale.y,(bounds.min.z+bounds.max.z)/2);
    head.add(person.hat);person.head=head;
  }
  const sole=new THREE.Shape();sole.moveTo(-.033,-.105);sole.bezierCurveTo(-.074,-.08,-.075,.06,-.045,.105);sole.bezierCurveTo(-.018,.14,.052,.123,.066,.075);sole.bezierCurveTo(.08,.015,.056,-.045,.046,-.09);sole.quadraticCurveTo(.028,-.121,-.033,-.105);
  const soleGeometry=own(new THREE.ShapeGeometry(sole,8));
  const fade= new Float32Array(TRAIL_CAPACITY),fadeAttribute=new THREE.InstancedBufferAttribute(fade,1);
  soleGeometry.setAttribute('footprintFade',fadeAttribute);
  const footprintMaterial=own(new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{ink:{value:new THREE.Color(0x8c7455)}},vertexShader:'attribute float footprintFade; varying float vFade; void main(){vFade=footprintFade;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}',fragmentShader:'uniform vec3 ink; varying float vFade; void main(){gl_FragColor=vec4(ink,vFade);}',polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  const trail=new THREE.InstancedMesh(soleGeometry,footprintMaterial,TRAIL_CAPACITY);trail.name='OseyWardrobeFootprints';trail.frustumCulled=false;trail.renderOrder=1;
  const dummy=new THREE.Object3D(),marks=Array.from({length:TRAIL_CAPACITY},()=>({at:-Infinity}));let nextMark=0,closed=false;
  dummy.scale.setScalar(0);dummy.updateMatrix();for(let i=0;i<TRAIL_CAPACITY;i++)trail.setMatrixAt(i,dummy.matrix);
  scene?.add(trail);
  function emit(person,player,time){
    const index=nextMark++%TRAIL_CAPACITY,side=person.side=-person.side;
    const lateral=.115*side,x=player.x+Math.cos(player.rotation)*lateral,z=player.z-Math.sin(player.rotation)*lateral;
    dummy.position.set(x,groundHeightAt(x,z)+.012,z);dummy.rotation.set(-Math.PI/2,0,-player.rotation+side*.08);dummy.scale.set(1,1,1);dummy.updateMatrix();trail.setMatrixAt(index,dummy.matrix);marks[index].at=time;
  }
  function refreshBoat(boat){boat.pattern.visible=appearances.get(boat.ownerId)?.boat==='paper-boat-stars';}
  function removeAvatar(id){const person=avatars.get(id);if(!person)return;person.hat.removeFromParent();avatars.delete(id);}
  function removeBoat(id){const boat=boats.get(String(id));if(!boat)return;boat.pattern.removeFromParent();boats.delete(String(id));}
  return {
    attachAvatar(id,root){if(closed||!id||!root?.isObject3D)return;removeAvatar(id);const person={root,hat:makeHat(),head:null,previous:null,side:1};avatars.set(id,person);if(appearances.get(id)?.hat==='beach-bucket-hat'){fitHat(person);person.hat.visible=Boolean(person.head);}},
    removeAvatar,
    setAppearance(id,value){if(closed||!id)return;const appearance=readWardrobeAppearance(value);appearances.set(id,appearance);const person=avatars.get(id);if(person){if(appearance.hat){fitHat(person);person.hat.visible=Boolean(person.head);}else person.hat.visible=false;if(!appearance.trail)person.previous=null;}for(const boat of boats.values())if(boat.ownerId===id)refreshBoat(boat);},
    attachBoat(id,group,ownerId){if(closed||!group?.isObject3D)return;removeBoat(id);const pattern=new THREE.Group();pattern.name='OseyWardrobeBoatStars';for(const front of [1,-1])for(const [x,y,scale] of [[.10,.34,1],[.045,.53,.72],[.245,.245,.64]]){const mesh=new THREE.Mesh(boatStar,starMaterial);mesh.position.set(x*front,y,.008*front);mesh.scale.setScalar(scale);if(front<0)mesh.rotation.y=Math.PI;pattern.add(mesh);}group.add(pattern);const boat={pattern,ownerId};boats.set(String(id),boat);refreshBoat(boat);},
    removeBoat,
    update(time,{paused=false,reduced=false,players=[]}={}){
      if(closed||!Number.isFinite(time))return;
      for(const [id,person] of avatars){if(appearances.get(id)?.hat==='beach-bucket-hat'){fitHat(person);person.hat.visible=Boolean(person.head);}}
      const seen=new Set();
      for(const player of players){const person=avatars.get(player.id);if(!person)continue;seen.add(player.id);const valid=[player.x,player.z,player.rotation].every(Number.isFinite);
        const active=valid&&!paused&&!reduced&&player.moving===true&&player.grounded!==false&&player.surface==='sand'&&appearances.get(player.id)?.trail==='shore-footprints';
        if(!active){person.previous=null;continue;}
        const previous=person.previous;if(previous){const distance=Math.hypot(player.x-previous.x,player.z-previous.z);if(distance>=.36&&distance<2){emit(person,player,time);person.previous={x:player.x,z:player.z};}else if(distance>=2)person.previous={x:player.x,z:player.z};}else person.previous={x:player.x,z:player.z};
      }
      for(const [id,person] of avatars)if(!seen.has(id))person.previous=null;
      for(let i=0;i<TRAIL_CAPACITY;i++){const age=Math.max(0,time-marks[i].at);fade[i]=reduced?0:Math.max(0,1-age/TRAIL_LIFETIME)*.20;}
      fadeAttribute.needsUpdate=true;trail.instanceMatrix.needsUpdate=true;
    },
    forgetAppearance(id){appearances.delete(id);removeAvatar(id);},
    dispose(){if(closed)return;closed=true;for(const id of avatars.keys())removeAvatar(id);for(const id of boats.keys())removeBoat(id);trail.removeFromParent();for(const resource of resources)resource.dispose();resources.clear();appearances.clear();trail.dispose();},
  };
}
