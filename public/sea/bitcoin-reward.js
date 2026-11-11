import { PICKUP_DURATION, PICKUP_CONTACT, PICKUP_GROUND } from './chibi-pickup.js';
const ASSET_URL='/sea/assets/bitcoin-reward/bitcoin-coin.glb';
const clamp=value=>Math.max(0,Math.min(1,value));

function studioReflection(THREE) {
  const width=128,height=64,pixels=new Uint8Array(width*height*4);
  const distance=(u,center)=>Math.min(Math.abs(u-center),1-Math.abs(u-center));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const u=(x+.5)/width,v=(y+.5)/height,sky=.5+.5*Math.cos(v*Math.PI);
    // Broad softboxes and a warm floor produce restrained metallic highlights.
    // The two opposing panels light both real coin faces during its single turn.
    const panel=Math.max(...[.18,.68].map(center=>Math.exp(-Math.pow(distance(u,center)/.13,4)-Math.pow((v-.43)/.36,4))));
    const shade=1-.24*Math.exp(-Math.pow(distance(u,.43)/.055,2));
    const index=(y*width+x)*4;
    const base=[105+130*sky,96+145*sky,79+170*sky];
    for(let channel=0;channel<3;channel++)pixels[index+channel]=Math.round(base[channel]*shade*(1-panel)+[255,251,240][channel]*panel);
    pixels[index+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat,THREE.UnsignedByteType);
  texture.name='OseyBitcoinStudioReflection';texture.mapping=THREE.EquirectangularReflectionMapping;
  texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;
  texture.generateMipmaps=false;texture.needsUpdate=true;
  return texture;
}

function ownedResources() {
  const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  function collect(root) {
    root?.traverse?.(node=>{
      if(node.geometry)geometries.add(node.geometry);
      if(node.skeleton)skeletons.add(node.skeleton);
      for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[]){
        materials.add(material);
        for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
        for(const uniform of Object.values(material.uniforms||{}))if(uniform?.value?.isTexture)textures.add(uniform.value);
      }
    });
  }
  return {geometries,materials,textures,collect,dispose(){
    const images=new Set();
    for(const item of skeletons)item.dispose();
    for(const item of geometries)item.dispose();
    for(const item of materials)item.dispose();
    for(const item of textures){item.dispose();if(item.image?.close)images.add(item.image);}
    for(const item of images)item.close();
    geometries.clear();materials.clear();textures.clear();skeletons.clear();
  }};
}

/** One cosmetic, server-confirmed coin. Takes ownership of an injected GLTF template. */
export function createBitcoinReward(THREE,{parent,template=null,loader=null,url=ASSET_URL,onAppear=()=>{}}={}) {
  const resources=ownedResources(),seen=new Set(),fades=[];
  let effect=null,model=null,sparkles=null,sparkleMaterial=null,light=null;
  let disposed=false,failed=false,loading=null,pending=null,active=null;
  let clock=0,nextAllowed=-Infinity,viewer=null;

  function install(gltf) {
    resources.collect(gltf?.scene);
    if(!gltf?.scene?.isObject3D)throw new Error('Missing Bitcoin reward geometry.');
    const visual=gltf.scene.clone(true),oriented=new THREE.Group();
    model=new THREE.Group();model.name='OseyBitcoinRewardModel';oriented.add(visual);model.add(oriented);
    const reflection=studioReflection(THREE);resources.textures.add(reflection);
    const originals=new Map();
    visual.traverse(node=>{
      if(!node.material)return;
      const own=original=>{
        if(!originals.has(original)){
          const material=original.clone();originals.set(original,material);resources.materials.add(material);
          material.envMap=reflection;material.envMapIntensity=1.15;
          fades.push({material,opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite});
          // A small warm lift keeps PBR gold readable in the park's plain daylight.
          // Maps, roughness, metalness and relief remain the generated asset's own.
          if(material.emissive&&material.emissive.getHex()===0){material.emissive.setHex(0xb36b13);material.emissiveIntensity=.10;}
        }
        return originals.get(original);
      };
      node.material=Array.isArray(node.material)?node.material.map(own):own(node.material);
      node.castShadow=false;node.receiveShadow=false;
    });
    oriented.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(oriented,true),size=box.getSize(new THREE.Vector3());
    const thin=['x','y','z'].reduce((axis,next)=>size[next]<size[axis]?next:axis,'x');
    // Tripo's coin is Y-up with its face along X; tolerate other thin export axes.
    if(thin==='x')oriented.rotation.y=-Math.PI/2;
    else if(thin==='y')oriented.rotation.x=Math.PI/2;
    oriented.updateMatrixWorld(true);box.setFromObject(oriented,true);box.getSize(size);
    const diameter=Math.max(size.x,size.y),center=box.getCenter(new THREE.Vector3());
    if(!Number.isFinite(diameter)||diameter<.0001||!Number.isFinite(size.z)||size.z<.00001)throw new Error('Unmeasurable Bitcoin reward geometry.');
    const scale=.52/diameter;
    model.scale.set(scale,scale,Math.min(scale,.085/size.z));
    oriented.position.sub(center);
    effect=new THREE.Group();effect.name='OseyBitcoinReward';effect.visible=false;effect.add(model);
    sparkles=new THREE.Group();sparkles.name='OseyBitcoinRewardSparkles';effect.add(sparkles);
    const sparkleGeometry=new THREE.OctahedronGeometry(.013,0);resources.geometries.add(sparkleGeometry);
    sparkleMaterial=new THREE.MeshBasicMaterial({color:0xffdf9d,transparent:true,opacity:0,depthWrite:false,toneMapped:false});resources.materials.add(sparkleMaterial);
    for(let i=0;i<8;i++)sparkles.add(new THREE.Mesh(sparkleGeometry,sparkleMaterial));
    light=new THREE.PointLight(0xffe2a8,1.15,2.1,2);light.position.set(.35,.36,.55);effect.add(light);
    parent.add(effect);
  }

  function fade(value) {
    for(const original of fades){
      const transparent=original.transparent||value<.999;
      if(original.material.transparent!==transparent){original.material.transparent=transparent;original.material.needsUpdate=true;}
      original.material.opacity=original.opacity*value;
      original.material.depthWrite=value<.999?false:original.depthWrite;
    }
  }

  function cancelPickup() {
    const cancelled=!!(pending?.pickup||active?.pickup);
    if(pending?.pickup)pending=null;
    if(active?.pickup){active=null;if(effect)effect.visible=false;if(light)light.intensity=0;}
    return cancelled;
  }

  function pose(time,reduced=false) {
    if(!active||!effect)return;
    const age=Math.max(0,time-active.started);
    active.reduced=active.reduced||reduced;
    const duration=active.pickup?PICKUP_DURATION:active.reduced?3:3.6;
    if(active.pickup&&!active.pickup.canContinue()){cancelPickup();return;}
    if(age>=duration){active=null;effect.visible=false;light.intensity=0;return;}
    effect.visible=true;
    if(active.pickup){
      const p=clamp(age/PICKUP_DURATION),pickup=active.pickup;
      const ground=parent.worldToLocal(pickup.actor.localToWorld(new THREE.Vector3(...PICKUP_GROUND)));
      const landed=clamp(age/1.0),travel=landed*landed*(3-2*landed);
      effect.position.set(0,.72,0).lerp(ground,travel);
      // A brief overhead ejection stays visible above the oversized head even
      // when the reaching hand is on the far side. Ground/contact timing stays fixed.
      if(!active.reduced)effect.position.y+=Math.sin(travel*Math.PI)*1.65;
      if(p>=PICKUP_CONTACT)effect.position.copy(parent.worldToLocal(pickup.hand.getWorldPosition(new THREE.Vector3())));
      effect.rotation.set(1.1*(1-clamp((p-PICKUP_CONTACT)/.08)),active.yaw+(active.reduced?0:Math.PI*2*travel),0,'YXZ');
      const stored=clamp((p-.90)/.06);effect.scale.setScalar(.46*(1-stored));fade(1-stored);light.intensity=.7*(1-stored);
      sparkles.visible=false;return;
    }
    if(active.reduced){
      effect.position.set(.70,1.72,.015);effect.rotation.set(0,active.yaw,0,'XYZ');effect.scale.setScalar(1);
      sparkles.visible=false;fade(1);light.intensity=1.15;return;
    }
    const rise=1-Math.pow(1-clamp(age/.85),3),endFade=1-clamp((age-2.8)/.8);
    effect.position.set(.08+.62*rise,.50+1.22*rise+.09*Math.sin(rise*Math.PI),.015-.06*Math.sin(rise*Math.PI));
    const turn=clamp(age/1.55),turnEase=turn*turn*(3-2*turn);
    effect.rotation.set(0,active.yaw+Math.PI*2*turnEase,-.075,'XYZ');
    effect.scale.setScalar(.62+.38*rise);fade(endFade);light.intensity=1.15*endFade;
    const glint=clamp(age/.20)*(1-clamp((age-.45)/.85));
    sparkles.visible=glint>.001;sparkleMaterial.opacity=glint*.75;
    for(let i=0;i<sparkles.children.length;i++){
      const angle=i*Math.PI/4+.17,radius=.29+clamp(age/1.3)*.12,part=sparkles.children[i];
      part.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius*.75,.04+Math.sin(i*1.7)*.08);
      part.rotation.set(age*.3,angle,Math.PI/4);part.scale.setScalar(.7+glint*.3);
    }
  }

  function start(request) {
    let yaw=.24;
    if(Number.isFinite(viewer?.x)&&Number.isFinite(viewer?.z)){
      const origin=parent.getWorldPosition(new THREE.Vector3());
      yaw=Math.atan2(viewer.x-origin.x,viewer.z-origin.z);
    }
    active={started:Math.max(request.time,clock),reduced:request.reduced,yaw,pickup:request.pickup};
    nextAllowed=active.started+(active.pickup?PICKUP_DURATION:4);pose(active.started);
    if(active&&effect.visible)try{onAppear(request.id);}catch{/* Feedback must not interrupt the visual reward. */}
  }

  function load() {
    if(loading)return loading;
    loading=(async()=>{
      let loaded;
      try {
        if(!loader){const {GLTFLoader}=await import('./vendor/GLTFLoader.js');if(disposed)return false;loader=new GLTFLoader();}
        loaded=await loader.loadAsync(url);
        if(disposed){const late=ownedResources();late.collect(loaded?.scene);late.dispose();return false;}
        install(loaded);
        if(pending){const request=pending;pending=null;start(request);}
        return true;
      } catch {
        pending=null;resources.dispose();effect?.removeFromParent();fades.length=0;
        effect=null;model=null;sparkles=null;light=null;sparkleMaterial=null;return false;
      }
    })().then(ready=>{
      // Only a different confirmed reward may retry; updates and old nonces cannot.
      if(!ready)loading=null;
      return ready;
    });
    return loading;
  }

  if(template){try{install(template);}catch{failed=true;resources.dispose();effect?.removeFromParent();effect=null;model=null;}}

  return {
    get ready(){return loading||Promise.resolve(!!model&&!disposed);},
    play(id,time,reduced=false,pickup=null){
      if(disposed||failed||typeof id!=='string'||!id.trim()||id.length>200||!Number.isFinite(time)||seen.has(id))return false;
      seen.add(id);
      if(active||pending||time<nextAllowed)return false;
      const request={id,time,reduced:!!reduced,pickup:pickup?.actor?.isObject3D&&pickup?.hand?.isObject3D&&typeof pickup.canContinue==='function'?pickup:null};clock=Math.max(clock,time);
      if(request.pickup&&!request.pickup.canContinue())return false;
      if(model)start(request);else{pending=request;load();}
      return true;
    },
    update(time,{reduced=false,viewer:nextViewer=null}={}){
      if(disposed)return;
      if(Number.isFinite(time))clock=Math.max(clock,time);
      if(nextViewer)viewer=nextViewer;
      // Loading has no active pose yet, but interruption still consumes its receipt.
      if(pending?.pickup&&!pending.pickup.canContinue())cancelPickup();
      pose(clock,reduced);
    },
    cancelPickup,
    pickupProgress(time){return active?.pickup&&active.pickup.canContinue()&&time-active.started<PICKUP_DURATION?clamp((time-active.started)/PICKUP_DURATION):undefined;},
    isActive(){return !disposed&&!!active;},
    dispose(){
      if(disposed)return;disposed=true;active=null;pending=null;seen.clear();
      effect?.removeFromParent();effect?.clear();resources.dispose();fades.length=0;
      effect=null;model=null;sparkles=null;light=null;sparkleMaterial=null;viewer=null;
    },
  };
}
