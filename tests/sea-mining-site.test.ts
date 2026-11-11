import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Production browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
import { MINING_SITE, MINING_STRIKES, MINING_INSTALLATION, MINING_INSTALLATION_OBSTACLES } from '../public/sea/mining-rules.js';
import { groundHeightAt } from '../public/sea/harbor-layout.js';

async function fixture(groundHeightAt:(x:number,z:number)=>number=()=>.3){
  const source=new URL('../public/sea/mining-site.js',import.meta.url);
  assert.ok(fs.existsSync(source),'The local scene supplies one interactive mining rock');
  // @ts-expect-error Production browser scene.
  const {createMiningSite}=await import('../public/sea/mining-site.js');
  const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt});
  const miner=(p:number,id='guest',actionId='first')=>({id,actionId,position:{x:MINING_SITE.x,y:.3,z:MINING_SITE.z-1.6},actionProgress:p});
  const update=(p:number,reduced=false,time=10)=>site.update(time,1/60,{reduced,miners:[miner(p)]});
  return{scene,site,miner,update};
}

test('one mining target occupies the frozen site and preserves its collision radius without moving terrain',async()=>{
  const f=await fixture();try{
    const targets=f.site.getTargets();assert.equal(targets.length,1);assert.equal(targets[0].userData.oseyMiningSite,true);
    assert.deepEqual(f.site.getPosition(),{x:MINING_SITE.x,y:.3,z:MINING_SITE.z});
    const obstacles=f.site.getObstacles();assert.equal(obstacles.length,1+MINING_INSTALLATION_OBSTACLES.length);assert.equal(obstacles[0].radius,MINING_SITE.radius);
    assert.equal(obstacles[0].x,MINING_SITE.x);assert.equal(obstacles[0].z,MINING_SITE.z);
    assert.deepEqual(obstacles.slice(1),MINING_INSTALLATION_OBSTACLES);
    f.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromBufferAttribute(targets[0].geometry.attributes.position).applyMatrix4(targets[0].matrixWorld);assert.ok(bounds.max.y<1.25&&bounds.min.y>=.29);
  }finally{f.site.dispose();}
});

test('the work rock has a readable camera-facing guide, amber ring and obvious gold ore without moving its strike face',async()=>{
  const f=await fixture();try{
    const rock=f.site.getTargets()[0],guide=f.scene.getObjectByName('OseyMiningRockGuide');
    assert.ok(guide?.isSprite,'The work label faces the viewer from every camera angle');assert.equal(guide.userData.label,'채굴 바위');assert.equal(guide.userData.oseyMiningSite,true);
    f.scene.updateMatrixWorld(true);const point=guide.getWorldPosition(new T.Vector3());assert.ok(Math.abs(point.x-MINING_SITE.x)<.001&&Math.abs(point.z-MINING_SITE.z)<.001&&Math.abs(point.y-1.6)<.001);
    assert.equal(rock.position.y,.36);assert.deepEqual(rock.scale.toArray(),[1,.50,.87]);assert.equal(rock.rotation.y,.3);
    const ring=f.scene.getObjectByName('OseyMiningWorkRing');assert.equal(ring.material.color.getHex(),0xf2ad45);
    const patches:any[]=[];f.scene.traverse((node:any)=>{if(node.name==='OseyMiningOrePatch')patches.push(node);});assert.ok(patches.length>=3,'Upper-face gold patches distinguish the work ore at a distance');
    const ray=new T.Raycaster(new T.Vector3(MINING_SITE.x,1.6,MINING_SITE.z+3),new T.Vector3(0,0,-1));
    const camera=new T.PerspectiveCamera(58,1,.1,50);camera.position.set(MINING_SITE.x,1.6,MINING_SITE.z+3);camera.lookAt(MINING_SITE.x,1.6,MINING_SITE.z);camera.updateMatrixWorld(true);ray.camera=camera;
    assert.ok(ray.intersectObjects(f.site.getTargets(),true).some((hit:any)=>hit.object===guide),'Tapping the guide reaches the same single work site');
    f.site.update(10,.016,{viewer:{x:MINING_SITE.x,z:MINING_SITE.z+2}});
    assert.equal(guide.visible,false,'The nearby landmark label leaves the avatar and held tool unobstructed');
    assert.ok(!ray.intersectObjects(f.site.getTargets(),true).some((hit:any)=>hit.object===guide),'A hidden label cannot steal a world tap');
    f.site.update(10,.016,{viewer:{x:MINING_SITE.x,z:MINING_SITE.z+5}});
    assert.equal(guide.visible,true,'The landmark becomes readable again from a distance');
    f.update(.2);assert.equal(guide.visible,false,'A miner remains visible to friends watching the work');
  }finally{f.site.dispose();}
});

test('the Bitcoin observatory has an open portal, folded museum canopy and illuminated network court',async()=>{
  const f=await fixture();try{
    for(const name of ['OseyBitcoinParkEntrance','OseyMiningPavilion','OseyBitcoinParkSculpture','OseyBitcoinParkPaths','OseyParkNetworkCourt','OseyParkNetworkCompass','OseyParkGatewayReveal','OseyParkBeaconOrbit'])assert.ok(f.scene.getObjectByName(name),name);
    assert.equal(f.scene.getObjectByName('OseyBitcoinParkSign').userData.label,'달빛파크');
    assert.equal(f.scene.getObjectByName('OseyMiningNodesSign').userData.label,'네트워크 정원');
    assert.equal(f.scene.getObjectByName('OseyMiningChainSign').userData.label,'블록 산책로');
    f.scene.updateMatrixWorld(true);const pavilion=f.scene.getObjectByName('OseyMiningPavilion'),bounds=new T.Box3().setFromObject(pavilion),size=bounds.getSize(new T.Vector3());
    assert.ok(size.x>=3.6&&size.x<4.5&&size.y<3.5,'The folded roof stays within the open exhibit');
    assert.ok(bounds.min.z>MINING_SITE.z+1.5,'The pavilion leaves the working ore face open');
    const canopy=pavilion.getObjectByName('OseyMiningPavilionCanopy');assert.ok(canopy?.userData.oseyParkRoof,'The camera can fade the new canopy independently');
    const high=new T.Box3().setFromObject(canopy).max.y,low=new T.Box3().setFromObject(canopy).min.y;
    assert.ok(high-low>.35,'The canopy has a visible fold from its low eave to the raised ridge');
    f.scene.traverse((node:any)=>{
      if(node.name!=='OseyMiningPavilionPostColumn')return;
      const bounds=new T.Box3().setFromObject(node),base=bounds.getCenter(new T.Vector3());
      base.y=bounds.max.y-.3;
      const ray=new T.Raycaster(base,new T.Vector3(0,1,0),0,.3);
      assert.ok(ray.intersectObject(canopy).length,'Each column reaches the underside of the folded roof');
    });
    const portal=f.scene.getObjectByName('OseyBitcoinParkEntrance'),entry=MINING_INSTALLATION.park.entry;
    for(const height of [.65,1.35,2.05]){
      const ray=new T.Raycaster(new T.Vector3(entry.x,.3+height,entry.z-3),new T.Vector3(0,0,1),0,6);
      assert.equal(ray.intersectObject(portal,true).length,0,'The entry stays open to a walking guest');
    }
  }finally{f.site.dispose();}
});

test('the elevated Bitcoin orbit meets its support and its low vertices remain inside the surveyed footprint',async()=>{
  const f=await fixture(()=>0);try{
    f.scene.updateMatrixWorld(true);
    const sculpture=f.scene.getObjectByName('OseyBitcoinParkSculpture'),ring=sculpture.getObjectByName('OseyParkBeaconMeridian');
    const support=new T.Box3().setFromObject(sculpture.getObjectByName('OseyParkBeaconSupport'));
    const {x,z,radius}=MINING_INSTALLATION.sculpture,lowest=new T.Vector3(0,Infinity,0);
    sculpture.traverse((mesh:any)=>{
      const positions=mesh.geometry?.attributes.position;if(!positions)return;
      const point=new T.Vector3();
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld);
        if(mesh===ring&&point.y<lowest.y)lowest.copy(point);
        if(point.y<2.2)assert.ok(Math.hypot(point.x-x,point.z-z)<=radius+.001,'Low sculpture pieces cannot spill into the walking area');
      }
    });
    assert.ok(support.containsPoint(lowest),'The ring is seated on the support');
  }finally{f.site.dispose();}
});

test('eight grounded node structures distinguish work, candidate, independent validation and the block chain',async()=>{
  const f=await fixture();try{
    const root=f.scene.getObjectByName('OseyMiningSite'),network=f.scene.getObjectByName('OseyMiningNetwork');
    const nodes:any[]=[];network.traverse((node:any)=>{if(node.userData.oseyMiningNode)nodes.push(node);});
    assert.equal(nodes.length,8);assert.equal(network.visible,true,'The physical installation is visible while idle');
    f.scene.updateMatrixWorld(true);
    nodes.forEach((node,i)=>{const p=node.getWorldPosition(new T.Vector3());assert.ok(Math.abs(p.x-MINING_INSTALLATION.nodes[i].x)<.001&&Math.abs(p.z-MINING_INSTALLATION.nodes[i].z)<.001);assert.ok(p.y<1.6);});
    f.update(.35);assert.equal(root.userData.oseyMiningPhase,'work');
    const block=f.scene.getObjectByName('OseyMiningFoundBlock');assert.equal(block.visible,false);
    f.update(.78);assert.equal(block.visible,true);assert.equal(root.userData.oseyMiningPhase,'found');assert.equal(block.material.color.getHex(),0xf2ad45);
    assert.ok(f.scene.getObjectByName('OseyMiningCandidateStatus').material.emissiveIntensity>=.45,'The found candidate keeps its visible status light while the network broadcasts');
    const candidatePosition=block.getWorldPosition(new T.Vector3());assert.ok(Math.abs(candidatePosition.x-MINING_INSTALLATION.candidate.x)<.001&&Math.abs(candidatePosition.z-MINING_INSTALLATION.candidate.z)<.001);
    f.update(.90);assert.equal(root.userData.oseyMiningPhase,'validate');
    const confirmed=nodes.filter(node=>node.userData.validated);assert.ok(confirmed.length>0&&confirmed.length<8,'Validators confirm in independent turns');
    confirmed.forEach(node=>assert.equal(node.material.color.getHex(),0x5da8ce));
    f.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(network);assert.ok(bounds.getSize(new T.Vector3()).x>8,'The three teaching gardens occupy distinct places');
    f.update(.999);assert.equal(nodes.filter(node=>node.userData.validated).length,8);
    const records:any[]=[];network.traverse((node:any)=>{if(node.userData.oseyMiningChainBlock)records.push(node);});
    assert.equal(records.length,3);assert.ok(records.every(record=>record.userData.confirmed),'The chain records light only after independent checks');
    f.site.update(12,.016,{miners:[]});assert.equal(network.visible,true);assert.ok(nodes.every(node=>!node.userData.validated));
  }finally{f.site.dispose();}
});

test('the two visitor verification stations show persistent, independent checkmarks',async()=>{
  const f=await fixture();try{
    assert.equal(typeof f.site.setBlockVerification,'function');
    const targets=f.site.getBlockVerificationTargets();
    assert.deepEqual(targets.map((target:any)=>target.userData.oseyBlockVerificationNode).sort(),['node-3','node-7']);
    f.scene.updateMatrixWorld(true);
    for(const target of targets){
      const node=MINING_INSTALLATION.nodes.find(({id})=>id===target.userData.oseyBlockVerificationNode)!;
      const front=new T.Vector3(node.x,.3+1.045,node.z+(node.id==='node-7'?1.1:-1.1));
      const ray=new T.Raycaster(front,new T.Vector3(0,0,node.id==='node-7'?-1:1),0,1.65);
      assert.ok(ray.intersectObject(target,true).length,'A visitor at the station can tap its nameplate');
    }
    const stationA=f.scene.getObjectByName('OseyParkVerificationMarker-node-7');
    const stationB=f.scene.getObjectByName('OseyParkVerificationMarker-node-3');
    assert.ok(stationA&&stationB);
    assert.equal(stationA.getObjectByName('OseyParkVerificationLabel-node-7').userData.label,'검증 A');
    assert.equal(stationB.getObjectByName('OseyParkVerificationLabel-node-3').userData.label,'검증 B');
    const checkA=stationA.getObjectByName('OseyParkVerificationCheck-node-7');
    const checkB=stationB.getObjectByName('OseyParkVerificationCheck-node-3');
    f.update(.999);assert.deepEqual([checkA.visible,checkB.visible],[false,false],'The mining demo never awards a visitor checkmark');
    const resultA={nodeId:'node-7',playerId:'visitor-a',verdict:'valid'},resultB={nodeId:'node-3',playerId:'visitor-b',verdict:'valid'};
    f.site.setBlockVerification([resultA]);
    f.site.update(90,.016,{reduced:true});
    assert.deepEqual([checkA.visible,checkB.visible],[true,false],'A real check persists through the idle phase and reduced motion');
    f.site.setBlockVerification([resultA,resultB]);
    assert.deepEqual([checkA.visible,checkB.visible],[true,true]);
    f.site.setBlockVerification([]);
    assert.deepEqual([checkA.visible,checkB.visible],[false,false],'Clearing the candidate restores both stations');
  }finally{f.site.dispose();}
});

test('physical teaching signs provide separate nearby info interactions without becoming ore targets',async()=>{
  const f=await fixture();try{
    const targets=f.site.getInfoTargets();assert.deepEqual(targets.map((target:any)=>target.userData.oseyMiningInfo).sort(),['blocks','chain','history','nodes','nodes','work']);
    assert.ok(targets.every((target:any)=>target.name!=='OseyMiningPavilion'),'The open building never steals taps from its compact signs');
    assert.equal(f.site.getTargets().length,1);
    for(const point of MINING_INSTALLATION.info){const result=f.site.getInfoInteraction({x:point.x,z:point.z});assert.equal(result.type,'mining-info');assert.equal(result.id,point.id);}
    for(const position of [{x:0,z:0},{x:NaN,z:7},null])assert.equal(f.site.getInfoInteraction(position),null);
    f.site.dispose();assert.deepEqual(f.site.getInfoTargets(),[]);assert.equal(f.site.getInfoInteraction({x:-20,z:4.6}),null);
  }finally{f.site.dispose();}
});

test('the compact museum wall exposes three independently tappable faces toward the pavilion entrance',async()=>{
  const f=await fixture();try{
    const wall=f.scene.getObjectByName('OseyBitcoinMuseumWall');assert.ok(wall,'The pavilion contains a physical museum rather than only a text sheet');
    f.scene.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(wall),size=bounds.getSize(new T.Vector3());
    assert.ok(size.x>3&&size.x<3.6&&size.y<2.2&&size.z<.5,'The shallow wall fits beneath the existing open canopy');
    assert.ok(bounds.min.z>36&&bounds.max.z<36.9,'The wall occupies the pavilion back rather than a garden path');
    const panels=f.site.getInfoTargets().filter((target:any)=>target.userData.oseyMuseumPanel);
    assert.deepEqual(panels.map((target:any)=>target.userData.oseyMiningInfo),['nodes','blocks','history']);
    for(const panel of panels){
      const p=panel.getWorldPosition(new T.Vector3()),ray=new T.Raycaster(new T.Vector3(p.x,p.y,p.z-2),new T.Vector3(0,0,1));
      const hits=ray.intersectObjects(f.site.getInfoTargets(),true);assert.ok(hits.length,'The actual front face accepts a world tap');
      let target=hits[0].object;while(target&&!target.userData.oseyMiningInfo)target=target.parent;
      assert.equal(target.userData.oseyMiningInfo,panel.userData.oseyMiningInfo,'Each face opens its own chapter');
      const panelSize=new T.Box3().setFromObject(panel).getSize(new T.Vector3());assert.ok(panelSize.x<1.05&&panelSize.y<1.7);
    }
  }finally{f.site.dispose();}
});

test('museum wall animation reuses resources and reduced motion keeps its diagram still',async()=>{
  const f=await fixture();try{
    const wall=f.scene.getObjectByName('OseyBitcoinMuseumWall');assert.ok(wall);
    const positions=()=>{const result:any[]=[];wall.traverse((node:any)=>{if(node.isMesh&&node.visible)result.push([node.uuid,node.position.toArray(),node.quaternion.toArray(),node.scale.toArray()]);});return result;};
    f.site.update(1,.016,{reduced:false});const moving=positions();f.site.update(2,.016,{reduced:false});assert.notDeepEqual(positions(),moving,'A small point makes the peer flow discoverable while idle');
    f.site.update(3,.016,{reduced:true});const still=positions();f.site.update(99,.016,{reduced:true});assert.deepEqual(positions(),still,'The diagram remains readable with movement disabled');
  }finally{f.site.dispose();}
});

test('the integrated museum cabinet and its emblem remain inside the shared physical footprint',async()=>{
  const f=await fixture();try{
    f.scene.updateMatrixWorld(true);const cabinet=f.scene.getObjectByName('OseyMiningPavilionCabinet'),footprint=MINING_INSTALLATION.pavilion.plinth;assert.ok(cabinet);
    cabinet.traverse((node:any)=>{const positions=node.geometry?.attributes?.position;if(!positions)return;
      for(let index=0;index<positions.count;index++){
        const p=new T.Vector3().fromBufferAttribute(positions,index).applyMatrix4(node.matrixWorld);
        assert.ok(Math.hypot(p.x-footprint.x,p.z-footprint.z)<=footprint.radius+.001,'A guest cannot pass through the cabinet or its attached plaque');
      }
    });
  }finally{f.site.dispose();}
});

test('a completed validation leaves the three chain records readable briefly after work stops',async()=>{
  const f=await fixture();try{
    const records:any[]=[];f.scene.traverse((node:any)=>{if(node.userData.oseyMiningChainBlock)records.push(node);});
    f.update(.999,false,10);f.site.update(10.2,.016,{miners:[]});
    assert.ok(records.every(record=>record.userData.confirmed),'The final state lasts longer than the last fraction of the eight-second action');
    f.site.update(14,.016,{miners:[]});assert.ok(records.every(record=>!record.userData.confirmed),'The visual hold is bounded');
  }finally{f.site.dispose();}
});

test('a finished miner never hides another active miner and cancellation cannot light the chain',async()=>{
  const f=await fixture();try{
    f.site.update(10,.016,{miners:[f.miner(1,'finished'),f.miner(.9,'working')]});
    assert.equal(f.scene.getObjectByName('OseyMiningSite').userData.oseyMiningPhase,'validate');
    f.site.update(10.1,.016,{miners:[]});const records:any[]=[];f.scene.traverse((node:any)=>{if(node.userData.oseyMiningChainBlock)records.push(node);});
    assert.ok(records.every(record=>!record.userData.confirmed),'Stopping at .9 does not produce a success state');
  }finally{f.site.dispose();}
});

test('shared strike times pulse the rock while reduced motion keeps each educational phase static',async()=>{
  const f=await fixture();try{
    const target=f.site.getTargets()[0];
    f.update(.10);const baseline=target.material.emissiveIntensity;
    for(const strike of MINING_STRIKES){f.update(strike);assert.ok(target.material.emissiveIntensity>baseline+.1);}
    f.update(.90,true,1);f.scene.updateMatrixWorld(true);const initial:any[]=[];
    f.scene.traverse((node:any)=>{if(node.isMesh&&node.visible)initial.push([node.uuid,node.position.toArray(),node.quaternion.toArray(),node.scale.toArray(),node.material.opacity]);});
    f.update(.90,true,100);f.scene.updateMatrixWorld(true);const next:any[]=[];
    f.scene.traverse((node:any)=>{if(node.isMesh&&node.visible)next.push([node.uuid,node.position.toArray(),node.quaternion.toArray(),node.scale.toArray(),node.material.opacity]);});
    assert.deepEqual(next,initial,'Reduced motion does not orbit, sparkle or pulse');
  }finally{f.site.dispose();}
});

test('invalid or distant miners cannot animate the scene and disposing releases all owned resources once',async()=>{
  const f=await fixture(),counts=new Map<string,number>();
  f.scene.traverse((node:any)=>{for(const resource of [node.geometry,...(Array.isArray(node.material)?node.material:[node.material])].filter(Boolean))if(!counts.has(resource.uuid)){counts.set(resource.uuid,0);resource.addEventListener('dispose',()=>counts.set(resource.uuid,counts.get(resource.uuid)!+1));}});
  f.site.update(1,.1,{miners:[{...f.miner(.5),position:{x:100,y:0,z:100}},f.miner(Number.NaN)]});
  assert.equal(f.scene.getObjectByName('OseyMiningSite').userData.oseyMiningPhase,'idle');
  assert.equal(f.scene.getObjectByName('OseyMiningFoundBlock').visible,false);
  const resources=()=>{const ids=new Set<string>();let meshes=0;f.scene.traverse((node:any)=>{if(node.isMesh)meshes++;for(const resource of [node.geometry,...(Array.isArray(node.material)?node.material:[node.material])].filter(Boolean))ids.add(resource.uuid);});return{ids:[...ids].sort(),meshes};};
  const before=resources();assert.ok(before.ids.length<=70&&before.meshes<=320,'The crafted park has a bounded rendering cost');
  for(let i=0;i<100;i++)f.update((i%100)/100,false,i);assert.deepEqual(resources(),before,'Animation reuses its resources');
  f.site.dispose();f.site.dispose();assert.equal(f.scene.children.length,0);assert.ok(counts.size>8);assert.ok([...counts.values()].every(count=>count===1));
  f.site.update(2,.1,{miners:[f.miner(.9)]});assert.equal(f.scene.children.length,0);
});


test('chain records retain their cubic amber form beside angular node transceivers',async()=>{
 const f=await fixture();try{f.scene.updateMatrixWorld(true);for(let i=0;i<3;i++){const block=f.scene.getObjectByName('OseyMiningChainBlock'+i),size=new T.Box3().setFromObject(block).getSize(new T.Vector3());assert.ok(size.z/size.x>.8&&size.y/size.x<1.2,'The records read as solid cubes');assert.equal(block.material.color.getHex(),0xf2ad45);}assert.ok(f.scene.getObjectByName('OseyParkTransceiverFin'));}finally{f.site.dispose();}
});

test('walkways and exhibit bases reflect warm light and retain a luminous floor at night',async()=>{
  const f=await fixture();try{
    for(const name of ['OseyBitcoinParkPaving0','OseyParkNetworkCourt','OseyMiningChainPlinth0','OseyMiningRock','OseyMuseumPanelFace']){
      const {material}=f.scene.getObjectByName(name),{r,g,b}=material.color;
      const luminance=.2126*r+.7152*g+.0722*b;
      assert.ok(luminance>.33&&r>g&&g>b,name+' reads as light warm stone');
      assert.ok(material.isMeshBasicMaterial||material.emissiveIntensity>.07&&material.emissive.r>.1,name+' retains some surface light in low lighting');
    }
  }finally{f.site.dispose();}
});

test('the walkable lawn, all park anchors and every path edge follow the sloped inland ground',async()=>{
  const height=(x:number,z:number)=>.08*(x+25)+.025*(z-26),f=await fixture(height);
  try{f.scene.updateMatrixWorld(true);let anchors=0,paths=0;const lawn=f.scene.getObjectByName('OseyBitcoinParkLawn');assert.ok(lawn,'One soft green lawn unifies the park');assert.equal(lawn.material.roughness,1);
    f.scene.traverse((node:any)=>{
      if(node.userData.oseyParkGroundAnchor){const p=node.getWorldPosition(new T.Vector3());assert.ok(Math.abs(p.y-height(p.x,p.z))<.0001,node.name+' is grounded');anchors++;}
      if(node.userData.oseyParkPath||node===lawn){const positions=node.geometry.attributes.position,normals=node.geometry.attributes.normal;for(let i=0;i<positions.count;i++){const p=new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);assert.ok(Math.abs(p.y-height(p.x,p.z)-node.userData.groundOffset)<.0001,'The surface follows the same ground field');assert.ok(normals.getY(i)>0,'The surface faces upward for the park camera');if(node===lawn){const b=MINING_INSTALLATION.park.bounds;assert.ok(p.x>=b.minX&&p.x<=b.maxX&&p.z>=b.minZ&&p.z<=b.maxZ,'The lawn remains inside the park');}}if(node!==lawn)paths++;}
    });
    assert.ok(anchors>=20&&paths>=5,'Independent props and curved paving use terrain samples');
  }finally{f.site.dispose();}
});

test('every paving triangle stays above the lawn across the actual dunes and curved ore terrace',async()=>{
  const f=await fixture(groundHeightAt);try{f.scene.updateMatrixWorld(true);let triangles=0;
    f.scene.traverse((node:any)=>{if(!node.userData.oseyParkPath)return;const positions=node.geometry.attributes.position,index=node.geometry.index;
      for(let i=0;i<index.count;i+=3){const center=new T.Vector3();for(let corner=0;corner<3;corner++)center.add(new T.Vector3().fromBufferAttribute(positions,index.getX(i+corner)).applyMatrix4(node.matrixWorld));center.multiplyScalar(1/3);const clearance=center.y-groundHeightAt(center.x,center.z)-.008;assert.ok(clearance>=.012,node.name+' remains above the lawn at each triangle center; clearance='+clearance);triangles++;}
    });assert.ok(triangles>0);
  }finally{f.site.dispose();}
});

test('park LED paths show directional work, broadcast, validation and chain flow in the correct order',async()=>{
  const f=await fixture();try{
    const routes=['work','broadcast','validation','confirmation'].map(stage=>f.scene.getObjectByName('OseyParkLED-'+stage));
    assert.ok(routes.every(Boolean),'Distinct inlaid LED circuits make the network readable from the garden');
    f.update(.35,false,10);
    assert.equal(routes[0].userData.active,true);assert.ok(routes.slice(1).every(route=>!route.userData.active));
    const signals:any[]=[];f.scene.traverse((node:any)=>{if(node.userData.oseyParkLEDSignal)signals.push(node);});
    assert.ok(signals.some(signal=>signal.visible&&signal.userData.stage==='work'));
    const before=signals.filter(signal=>signal.visible).map(signal=>signal.position.toArray());
    f.update(.35,false,10.3);assert.notDeepEqual(signals.filter(signal=>signal.visible).map(signal=>signal.position.toArray()),before,'Signals travel along the circuit instead of all blinking together');
    f.update(.78,false,11);assert.equal(routes[1].userData.active,true);assert.equal(routes[3].userData.active,false,'A found candidate has not entered the confirmed chain');
    f.update(.9,false,12);assert.equal(routes[2].userData.active,true);assert.equal(routes[3].userData.active,false);
    f.update(.99,false,13);assert.equal(routes[3].userData.active,true);
    f.update(.9,true,50);assert.equal(routes[2].userData.active,true);assert.ok(signals.every(signal=>!signal.visible),'Reduced motion keeps the explanatory LED strip but removes moving beads');
    f.site.update(60,.016,{miners:[]});assert.ok(routes.every(route=>!route.userData.active),'Idle paths never claim a live validation');
    assert.ok(routes.every(route=>route.material.emissiveIntensity>0),'The route remains discoverable when no guest is mining');
  }finally{f.site.dispose();}
});
