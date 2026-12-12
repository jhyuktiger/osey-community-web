import { MINING_SITE, MINING_STRIKES, MINING_INSTALLATION_OBSTACLES, isNearMiningSite, miningPhase } from './mining-rules.js';
import { createMineInstallation } from './mine-installation.js';
import { createBitcoinReward } from './bitcoin-reward.js';

const clamp=value=>Math.max(0,Math.min(1,value));

/** Garden teaching trail: work → candidate → independent checks → chain. */
export function createMiningSite(THREE,{scene,groundHeightAt,terrainColor,bitcoinReward}={}) {
  const geometries=new Set(),materials=new Set(),textures=new Set();
  const geometry=value=>{geometries.add(value);return value;};
  const material=(color,extra={})=>{const value=new THREE.MeshStandardMaterial({color,roughness:.82,flatShading:true,...extra});materials.add(value);return value;};
  const basic=(color,extra={})=>{const value=new THREE.MeshBasicMaterial({color,...extra});materials.add(value);return value;};
  const root=new THREE.Group();root.name='OseyMiningSite';
  const sampledHeight=typeof groundHeightAt==='function'?groundHeightAt(MINING_SITE.x,MINING_SITE.z):0;
  const y=Number.isFinite(sampledHeight)?sampledHeight:0;
  root.position.set(MINING_SITE.x,y,MINING_SITE.z);root.userData.oseyMiningPhase='idle';scene.add(root);
  const stone=material(0xe7c9a6,{emissive:0xa98c67,emissiveIntensity:.13,vertexColors:true});
  const strata=geometry(new THREE.DodecahedronGeometry(.79,0));
  const vertices=strata.attributes.position,tints=[];
  for(let i=0;i<vertices.count;i++){
    const exposure=THREE.MathUtils.smoothstep(vertices.getY(i),-.61,.51);
    tints.push(.46+.54*exposure,.39+.61*exposure,.36+.64*exposure);
  }
  strata.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const rock=new THREE.Mesh(strata,stone);
  rock.name='OseyMiningRock';rock.position.y=.36;rock.scale.set(1,.50,.87);rock.rotation.y=.3;
  rock.castShadow=true;rock.receiveShadow=true;rock.userData.oseyMiningSite=true;root.add(rock);
  const seam=material(0xffaf36,{emissive:0xdf7f24,emissiveIntensity:.24,roughness:.38,metalness:.2});
  const seamGeometry=geometry(new THREE.CylinderGeometry(.032,.032,1,5));
  function segment(a,b,name){
    const delta=b.clone().sub(a),part=new THREE.Mesh(seamGeometry,seam);part.name=name;
    part.position.copy(a).add(b).multiplyScalar(.5);part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.clone().normalize());part.scale.y=delta.length();root.add(part);
  }
  segment(new THREE.Vector3(-.31,.681,.12),new THREE.Vector3(.16,.708,-.07),'OseyMiningVein');
  segment(new THREE.Vector3(.16,.708,-.07),new THREE.Vector3(.39,.53,.23),'OseyMiningVein');
  segment(new THREE.Vector3(-.23,.65,-.23),new THREE.Vector3(-.03,.722,.03),'OseyMiningVein');
  const oreGeometry=geometry(new THREE.DodecahedronGeometry(.11,0));
  for(const [x,y,z] of [[-.31,.69,.11],[.03,.73,.01],[.26,.66,.22],[-.18,.67,-.22]]){
    const patch=new THREE.Mesh(oreGeometry,seam);patch.name='OseyMiningOrePatch';patch.position.set(x,y,z);patch.scale.set(1.15,.16,.70);root.add(patch);
  }
  const ringMaterial=basic(0xf2ad45,{transparent:true,opacity:.52,depthWrite:false});
  const ring=new THREE.Mesh(geometry(new THREE.TorusGeometry(MINING_SITE.approachRadius,.019,4,48)),ringMaterial);ring.name='OseyMiningWorkRing';ring.rotation.x=Math.PI/2;ring.position.y=.024;root.add(ring);
  let guideTexture=null;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const context=canvas.getContext('2d');
    if(context){context.fillStyle='rgba(244,234,213,.97)';context.beginPath();context.roundRect(5,5,502,118,24);context.fill();context.strokeStyle='#e8bc6b';context.lineWidth=4;context.stroke();context.fillStyle='#244f72';context.font='700 64px system-ui, sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText('채굴 바위',256,68,450);guideTexture=new THREE.CanvasTexture(canvas);guideTexture.colorSpace=THREE.SRGBColorSpace;textures.add(guideTexture);}
  }
  const guideMaterial=new THREE.SpriteMaterial({map:guideTexture,color:guideTexture?0xffffff:0xffdca0,transparent:true,opacity:guideTexture?1:.8,depthWrite:false,toneMapped:false,fog:false});materials.add(guideMaterial);
  const guide=new THREE.Sprite(guideMaterial);guide.geometry=geometry(guide.geometry.clone());guide.name='OseyMiningRockGuide';guide.userData.oseyMiningSite=true;guide.userData.label='채굴 바위';guide.position.set(0,(1.3-rock.position.y)/rock.scale.y,0);guide.scale.set(1.35,.34/rock.scale.y,1);rock.add(guide);
  const guideRaycast=guide.raycast;guide.raycast=function(raycaster,hits){if(this.visible)guideRaycast.call(this,raycaster,hits);};
  const installation=createMineInstallation(THREE,{root,geometry,material,basic,groundHeightAt,terrainColor});
  const chipGeometry=geometry(new THREE.OctahedronGeometry(.022));
  const chipMaterial=basic(0xf2ad45,{transparent:true,opacity:0});
  const chips=Array.from({length:6},()=>{const chip=new THREE.Mesh(chipGeometry,chipMaterial);chip.visible=false;root.add(chip);return chip;});
  const position={x:MINING_SITE.x,y,z:MINING_SITE.z};
  const reward=createBitcoinReward(THREE,{parent:root,...bitcoinReward});
  let disposed=false;
  return {
    update(time,dt,{reduced=false,miners=[],viewer=null}={}) {
      if(disposed)return;
      const clock=Number.isFinite(time)?time:0;
      const valid=Array.isArray(miners)?miners.filter(miner=>Number.isFinite(miner?.actionProgress)&&miner.actionProgress>=0&&miner.actionProgress<1&&isNearMiningSite(miner.position)):[];
      let progress=-1;
      for(const miner of valid)progress=Math.max(progress,clamp(miner.actionProgress));
      const active=progress>=0&&progress<1,phase=active?miningPhase(progress):'idle';
      reward.update(clock,{reduced,viewer});
      // Once the visitor reaches the rock, the nearby action identifies it.
      // Keep the large landmark label out of the avatar and two-hand tool view.
      guide.visible=!active&&!reward.isActive()&&!(Number.isFinite(viewer?.x)&&Number.isFinite(viewer?.z)&&Math.hypot(viewer.x-MINING_SITE.x,viewer.z-MINING_SITE.z)<3.5);
      root.userData.oseyMiningPhase=phase;installation.update(progress,phase,clock,reduced);
      let impulse=0;
      if(!reduced&&phase==='work')for(const miner of valid)for(const strike of MINING_STRIKES)impulse=Math.max(impulse,1-Math.abs(miner.actionProgress-strike)/.022);
      impulse=Math.max(0,impulse);stone.emissiveIntensity=.13+.65*impulse;seam.emissiveIntensity=.24+.5*impulse;
      chipMaterial.opacity=impulse*.85;
      for(let i=0;i<chips.length;i++){
        const chip=chips[i];chip.visible=active&&!reduced&&impulse>.015;
        if(!chip.visible)continue;
        const angle=i*Math.PI*2/chips.length;
        chip.position.set(Math.cos(angle)*(.15+.18*(1-impulse)),.74+.14*Math.sin((1-impulse)*Math.PI),Math.sin(angle)*(.15+.18*(1-impulse)));
        chip.rotation.set(angle,0,1-impulse);
      }
    },
    celebrateReward(id,time,reduced=false,pickup=null){return !disposed&&reward.play(id,time,reduced,pickup);},
    getBlockVerificationTargets(){return disposed?[]:installation.getBlockVerificationTargets();},
    setBlockVerification(results){if(!disposed)installation.setBlockVerification(results);},
    cancelPickup(){return !disposed&&reward.cancelPickup();},
    pickupProgress(time){return disposed?undefined:reward.pickupProgress(time);},
    getTargets(){return disposed?[]:[rock];},
    getInfoTargets(){return disposed?[]:installation.getInfoTargets();},
    getInfoInteraction(position){return disposed?null:installation.getInfoInteraction(position);},
    getObstacles(){return disposed?[]:[{id:MINING_SITE.id,x:MINING_SITE.x,z:MINING_SITE.z,radius:MINING_SITE.radius},...MINING_INSTALLATION_OBSTACLES.map(point=>({...point}))];},
    getPosition(){return {...position};},
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();reward.dispose();installation.dispose();for(const item of textures)item.dispose();for(const item of geometries)item.dispose();for(const item of materials)item.dispose();root.clear();},
  };
}
