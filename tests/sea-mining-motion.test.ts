import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// @ts-expect-error Decode the actual production rigs.
import { GLTFLoader } from '../public/sea/vendor/GLTFLoader.js';
// @ts-expect-error Vendored browser Three.js.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Exercise the real avatar controller.
import { createLibraryFromTemplates } from '../public/sea/avatar-library.js';
import { MINING_SITE, MINING_STRIKES } from '../public/sea/mining-rules.js';
// @ts-expect-error Compare exact posed prop geometry against the real scene rock.
import { createMiningSite } from '../public/sea/mining-site.js';
// @ts-expect-error Sample the same timing used by both production rigs.
import { sampleChibiMining } from '../public/sea/chibi-mining.js';
// @ts-expect-error Exercise the real reward with both normalized production rigs.
import { createBitcoinReward } from '../public/sea/bitcoin-reward.js';

test('each mining strike accelerates into a brief planted contact before a separate recovery', () => {
  for (const strike of MINING_STRIKES) {
    const loaded = sampleChibiMining(strike - .04), halfway = sampleChibiMining(strike - .02);
    assert.ok(loaded.lift > .97, 'The loaded pose needs a readable preparation before the fast downstroke');
    assert.ok(halfway.lift > .70, 'The downstroke should accelerate rather than start quickly then float onto the stone');
    const impact = sampleChibiMining(strike), contact = sampleChibiMining(strike + .005);
    assert.equal(impact.lift, 0); assert.equal(contact.lift, 0, 'Hold the exact tip contact for 40ms instead of immediately lifting off');
    assert.ok(sampleChibiMining(strike + .025).lift > .08, 'A small visible rebound follows impact');
    assert.ok(sampleChibiMining(strike + .05).lift < .20, 'Recovery does not instantly return to a raised hover');
    assert.ok(loaded.torsoPitch < impact.torsoPitch, 'The torso carries weight forward through contact');
  }
});

async function fixture(gender: string) {
  const loader = new GLTFLoader();
  loader.register(() => ({ name:'NODE_TEXTURE', loadTexture:() => Promise.resolve(new T.Texture()) }));
  const bytes = fs.readFileSync(new URL('../public/sea/characters/osey-' + gender + '-v2.glb', import.meta.url));
  const template = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const library = createLibraryFromTemplates({ male:template, female:template }), avatar = library.create({ gender });
  const node = (name: string) => avatar.root.getObjectByName(name);
  const position = (name: string) => { avatar.root.updateMatrixWorld(true); return avatar.root.worldToLocal(node(name).getWorldPosition(new T.Vector3())); };
  const pose = (p: number, reduced = false) => { avatar.animate(p * 8, false, reduced, { dt:0, action:'mine', actionProgress:p }); avatar.root.updateMatrixWorld(true); };
  let mesh: any;
  avatar.root.traverse((item: any) => { if (item.isSkinnedMesh) mesh = item; });
  const selected: Record<string, number[]> = {};
  for (const [key, expression] of Object.entries({
    head:/^(Head|head_end|headfront|neck)$/,
    body:/^(Hips|Spine.*|(?:Left|Right)(?:Shoulder|UpLeg|Leg|Foot|ToeBase))$/,
    left:/^LeftHand$/, right:/^RightHand$/, arms:/^(?:Left|Right)(?:ForeArm|Hand)$/,
    shoes:/^(?:Left|Right)(?:Foot|ToeBase)$/,
  })) {
    selected[key] = [];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++) if (expression.test(mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.array[i * 4 + j]].name)) weight += mesh.geometry.attributes.skinWeight.array[i * 4 + j];
      if (weight > .60) selected[key].push(i);
    }
  }
  const triangles: Record<string, number[][]> = {};
  for (const region of ['head','body']) {
    const indices = new Set(selected[region]); triangles[region] = [];
    for (let i = 0; i < mesh.geometry.index.count; i += 3) {
      const triangle = [0,1,2].map(offset => mesh.geometry.index.getX(i + offset));
      if (triangle.every(index => indices.has(index))) triangles[region].push(triangle);
    }
  }
  const points: any[] = [];
  function update() {
    avatar.root.updateMatrixWorld(true); mesh.skeleton.update(); points.length = 0;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) points.push(avatar.root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i,new T.Vector3()))));
  }
  function penetration(region: string, probes: any[]) {
    const bins = new Map<string, any[]>(), size = .04;
    for (const triangle of triangles[region]) {
      const p = triangle.map(i => points[i]), xs = p.map(v => v.x), ys = p.map(v => v.y);
      for (let x = Math.floor(Math.min(...xs)/size); x <= Math.floor(Math.max(...xs)/size); x++) for (let y = Math.floor(Math.min(...ys)/size); y <= Math.floor(Math.max(...ys)/size); y++) {
        const key = x + ',' + y; if (!bins.has(key)) bins.set(key, []); bins.get(key)!.push(p);
      }
    }
    let maximum = 0;
    for (const p of probes) {
      const hits: number[] = [];
      for (const [a,b,c] of bins.get(Math.floor(p.x/size) + ',' + Math.floor(p.y/size)) || []) {
        const d = (b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y); if (Math.abs(d)<1e-12) continue;
        const u=((b.y-c.y)*(p.x-c.x)+(c.x-b.x)*(p.y-c.y))/d, v=((c.y-a.y)*(p.x-c.x)+(a.x-c.x)*(p.y-c.y))/d;
        if (u>=0&&v>=0&&u+v<=1) hits.push(u*a.z+v*b.z+(1-u-v)*c.z);
      }
      hits.sort((a,b)=>a-b); const unique=hits.filter((v,i)=>!i||v-hits[i-1]>.0001);
      for(let i=0;i+1<unique.length;i+=2) maximum=Math.max(maximum,Math.min(p.z-unique[i],unique[i+1]-p.z));
    }
    return maximum;
  }
  const palm = (side: string) => new T.Box3().setFromPoints(selected[side].map(i=>points[i])).getCenter(new T.Vector3());
  const palmMeetsSleeve = (side: string, gripName: string) => {
    const tool=node('OseyMiningPickaxe'),sleeve=node('OseyMiningGripWrap'),grip=node(gripName);
    const {height,radiusTop}=sleeve.geometry.parameters;
    return selected[side].map(i=>tool.worldToLocal(avatar.root.localToWorld(points[i].clone())))
      .some(point=>Math.abs(point.y-grip.position.y)<.09&&Math.abs(point.y-sleeve.position.y)<=height/2&&Math.hypot(point.x,point.z)<radiusTop);
  };
  update();
  return { avatar, library, node, position, pose, selected, points, update, penetration, palm, palmMeetsSleeve };
}

for (const gender of ['male','female']) {
  test(gender + ' mining coordinates pelvis, waist, shoulders, elbows and supported knees across three real pickaxe strikes', async context => {
    const f=await fixture(gender);
    try {
      f.pose(.06); const baseline=['Hips','Spine02','Spine','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftLeg','RightLeg'].map(name=>f.node(name).quaternion.clone());
      const ranges=baseline.map(()=>0), hips:number[]=[], floor:number[]=[];
      for(let frame=0;frame<=80;frame++) {
        f.pose(frame/80); f.update(); hips.push(f.position('Hips').y);
        ['Hips','Spine02','Spine','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftLeg','RightLeg'].forEach((name,i)=>ranges[i]=Math.max(ranges[i],f.node(name).quaternion.angleTo(baseline[i])));
        floor.push(Math.min(...f.selected.shoes.map(i=>f.points[i].y)));
      }
      assert.ok(Math.max(...hips)-Math.min(...hips)>.025,'The pickaxe must load and release visible body weight');
      ranges.forEach((range,i)=>assert.ok(range>.025,'Full-body joint '+i+' must participate; range='+range));
      assert.ok(Math.max(...floor)-Math.min(...floor)<.014,'Weighted shoe soles must stay supported rather than bobbing through sand');
      let minimumCrestClearance=Infinity, minimumTipArc=Infinity;
      for(const strike of MINING_STRIKES) {
        const tipPosition=()=>{
          const head=f.node('OseyMiningForgedHead'),attribute=head.geometry.attributes.position,points:any[]=[];
          for(let i=0;i<attribute.count;i++)if(attribute.getX(i)<-.31)points.push(f.avatar.root.worldToLocal(head.localToWorld(new T.Vector3().fromBufferAttribute(attribute,i))));
          return new T.Box3().setFromPoints(points).getCenter(new T.Vector3());
        };
        f.pose(strike-.055); f.update(); const headTop=Math.max(...f.selected.head.map(i=>f.points[i].y)); const lift=f.node('OseyMiningPickaxe')?.getWorldPosition(new T.Vector3()).y,loadedTip=tipPosition();
        assert.ok(f.node('OseyMiningPickaxe')?.visible,'The overhead tool must remain visibly held by both hands');
        for(const [side,name]of [['left','OseyMiningGripLeft'],['right','OseyMiningGripRight']]){
          assert.ok(f.palm(side).distanceTo(f.position(name))<.035,'Both real loaded palms must stay on the visible shaft');
          assert.ok(f.palmMeetsSleeve(side,name),'Actual weighted mitten surface must meet the fixed grip sleeve');
        }
        const head=f.node('OseyMiningForgedHead'),attribute=head.geometry.attributes.position;
        const crest=Math.max(...Array.from({length:attribute.count},(_,i)=>f.avatar.root.worldToLocal(head.localToWorld(new T.Vector3().fromBufferAttribute(attribute,i))).y));
        minimumCrestClearance=Math.min(minimumCrestClearance,crest-headTop);
        assert.ok(crest>headTop+.08&&loadedTip.y>headTop-.08,'The raised forged head must show over the crown, with its curved point near crown height: '+JSON.stringify({crest,tip:loadedTip.y,headTop}));
        f.pose(strike); const hit=f.node('OseyMiningPickaxe')?.getWorldPosition(new T.Vector3()).y,hitTip=tipPosition();
        minimumTipArc=Math.min(minimumTipArc,loadedTip.y-hitTip.y);
        assert.ok(Number.isFinite(lift)&&lift>hit+.055,'Each shared strike clock needs a visible loaded-to-hit arc');
        assert.ok(loadedTip.y>hitTip.y+1.0,'The raised point must descend through a broad vertical arc to the rock');
        let previousHeight=loadedTip.y;
        for(let phase=1;phase<=12;phase++){
          f.pose(strike-.04+.04*phase/12);const current=tipPosition().y;
          assert.ok(current<previousHeight,'The loaded pick must move down continuously through the strike');previousHeight=current;
          assert.deepEqual(f.node('OseyMiningPickaxe').scale.toArray(),[1,1,1],'The swing must not telescope or stretch the tool');
        }
      }
      context.diagnostic(JSON.stringify({minimumCrestClearance,minimumTipArc}));
      assert.deepEqual(f.avatar.root.position.toArray(),[0,0,0]);
    } finally {f.library.dispose();}
  });
  test(gender + ' actual palms hold one fixed-length pickaxe while its geometry and real forearms clear the head and clothing', async context=>{
    const f=await fixture(gender);let worst=0,maxRadius=0,maxGrip=0,worstAt:any=null;
    try {
      for(let frame=0;frame<=160;frame++) {
        const progress=frame/160;
        f.pose(progress);f.update();const tool=f.node('OseyMiningPickaxe');
        if(frame===0||frame===160){assert.equal(tool,undefined,'Inactive props stay detached from avatar bounds');continue;}
        assert.ok(tool,'Mining supplies a held tool');
        const arms=f.selected.arms.map(i=>f.points[i]);
        for(const [region,probes] of [['head',arms],['body',[...f.selected.left,...f.selected.right].map(i=>f.points[i])]] as any){const depth=f.penetration(region,probes);if(depth>worst){worst=depth;worstAt={frame,region};}}
        if(sampleChibiMining(progress).weight>.999)assert.ok(tool.visible&&f.node('OseyMiningWoodHandle').material.opacity>=.90,'A full-weight mining tool cannot disappear to conceal unreachable grips at '+progress);
        if(!tool.visible)continue;
        const toolPoints:any[]=[];
        tool.traverse((part:any)=>{if(!part.isMesh)return;const attr=part.geometry.attributes.position;for(let i=0;i<attr.count;i++)toolPoints.push(f.avatar.root.worldToLocal(part.localToWorld(new T.Vector3().fromBufferAttribute(attr,i))));});
        for(const region of ['head','body']){const depth=f.penetration(region,toolPoints);if(depth>worst){worst=depth;worstAt={frame,region,tool:true};}}
        for(const [side,name]of [['left','OseyMiningGripLeft'],['right','OseyMiningGripRight']])maxGrip=Math.max(maxGrip,f.palm(side).distanceTo(f.position(name)));
        for(const p of toolPoints)maxRadius=Math.max(maxRadius,Math.hypot(p.x,p.z));
      }
      context.diagnostic(JSON.stringify({worst,worstAt,maxGrip,maxRadius}));
      assert.ok(worst<.004,'Real skin/tool enters the head or clothing by '+worst);
      assert.ok(maxGrip<.055,'Both weighted palm centers must meet visible handle grips: '+maxGrip);
      assert.ok(maxRadius<1.25,'The compact tool must stay within its bounded working reach: '+maxRadius);
      f.pose(0);assert.equal(f.node('OseyMiningPickaxe'),undefined);
      f.pose(1);assert.equal(f.node('OseyMiningPickaxe'),undefined);
      f.pose(.44); f.avatar.animate(4,false,false,{dt:.25,action:'idle'});f.avatar.animate(4.1,false,false,{dt:.10,action:'idle'});assert.equal(f.node('OseyMiningPickaxe'),undefined,'Cancellation releases the tool');
    } finally {f.library.dispose();}
  });
  test(gender + ' pickaxe stays opaque and physically gripped through every impact',async context=>{
    const f=await fixture(gender),samples:any[]=[];
    try{
      for(const strike of MINING_STRIKES)for(const offset of [-.01,0,.01]){
        const p=strike+offset;f.pose(p);f.update();const tool=f.node('OseyMiningPickaxe');
        const opacity=f.node('OseyMiningWoodHandle').material.opacity;
        const gap=Math.max(f.palm('left').distanceTo(f.position('OseyMiningGripLeft')),f.palm('right').distanceTo(f.position('OseyMiningGripRight')));
        samples.push({p,opacity,gap});
        assert.ok(tool?.visible&&opacity>=.90,'The full-weight strike must keep an opaque pickaxe: '+JSON.stringify({p,opacity,gap}));
        assert.ok(gap<.055,'Both actual palms must hold the impact tool: '+JSON.stringify({p,gap}));
        for(const [side,name]of [['left','OseyMiningGripLeft'],['right','OseyMiningGripRight']]){
          assert.ok(f.palmMeetsSleeve(side,name),'Impact opacity must be supported by actual mitten/sleeve contact at '+p+' '+side);
        }
      }
      context.diagnostic(JSON.stringify(samples));
    }finally{f.library.dispose();}
  });
  test(gender + ' reduced-motion mining holds a stable readable tool pose while retaining the shared action envelope',async()=>{
    const f=await fixture(gender);
    try {
      f.pose(.25,true);const tool=f.node('OseyMiningPickaxe');assert.ok(tool?.visible);
      const initial=f.position('LeftHand'),hip=f.position('Hips');
      f.pose(.60,true);assert.ok(f.position('LeftHand').distanceTo(initial)<.001);assert.ok(f.position('Hips').distanceTo(hip)<.001);
      f.pose(1,true);assert.equal(tool.visible,false);assert.equal(tool.parent,null);
    }finally{f.library.dispose();}
  });
}

for(const gender of ['male','female'])test(gender+' pick head meets the actual rock surface from every work anchor',async context=>{
  const f=await fixture(gender),scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt:()=>0}),rock=site.getTargets()[0];
  scene.add(f.avatar.root);scene.updateMatrixWorld(true);
  const attribute=rock.geometry.attributes.position,index=rock.geometry.index,triangles:any[]=[];
  for(let i=0;i<(index?index.count:attribute.count);i+=3){const vertices=[0,1,2].map(offset=>rock.localToWorld(new T.Vector3().fromBufferAttribute(attribute,index?index.getX(i+offset):i+offset)));triangles.push(new T.Triangle(...vertices));}
  let worst=0,worstTip=0;
  try{
    for(let anchor=0;anchor<16;anchor++)for(const strike of MINING_STRIKES){
      const angle=anchor*Math.PI/8,radius=MINING_SITE.approachRadius;f.avatar.root.position.set(MINING_SITE.x+Math.sin(angle)*radius,0,MINING_SITE.z+Math.cos(angle)*radius);f.avatar.root.rotation.y=angle+Math.PI;f.pose(strike);scene.updateMatrixWorld(true);
      let nearest=Infinity,nearestTip=Infinity;const tool=f.node('OseyMiningPickaxe'),head:any[]=[];
      assert.ok(tool?.visible&&f.node('OseyMiningWoodHandle').material.opacity>=.90,'Rock contact must use a visibly opaque held tool');
      tool.traverse((part:any)=>{if(!part.userData.oseyMiningPickHead)return;const attr=part.geometry.attributes.position;for(let i=0;i<attr.count;i++)head.push(part.localToWorld(new T.Vector3().fromBufferAttribute(attr,i)));});
      const headMesh=f.node('OseyMiningForgedHead'),local=head.map(point=>headMesh.worldToLocal(point.clone())),tip=-.320;
      head.forEach((point,index)=>{for(const triangle of triangles){const gap=point.distanceTo(triangle.closestPointToPoint(point,new T.Vector3()));nearest=Math.min(nearest,gap);if(Math.abs(local[index].x-tip)<.012)nearestTip=Math.min(nearestTip,gap);}});
      worst=Math.max(worst,nearest);worstTip=Math.max(worstTip,nearestTip);
    }
    context.diagnostic('maximum actual pick-head/rock gap: '+worst);
    context.diagnostic('maximum pointed pick-tip/rock gap: '+worstTip);
    assert.ok(worst<.035,'The swing must contact the stone rather than striking empty air; gap='+worst);
    assert.ok(worstTip<.035,'The long pointed end must strike the stone rather than point back at the miner; gap='+worstTip);
  }finally{f.library.dispose();site.dispose();}
});

for(const gender of ['male','female'])test(gender+' cancelling the loaded swing releases real arms smoothly into travel, jump and each gesture',async context=>{
  const f=await fixture(gender),baseline=await fixture(gender),fine=await fixture(gender),names=['LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'];
  let worst=0,step=0,meshStep=0,fineStep=0,worstAt:any=null,stepAt:any=null;
  try{
    const actions=[{action:'idle',moving:true},{action:'jump',moving:false},...['wave','cheer','dance','laugh','heart','sad'].map(emote=>({action:'emote',emote,moving:false}))];
    for(const action of actions){
      for(const model of [f,baseline,fine]){model.avatar.animate(0,false,false,{dt:0,action:'idle'});for(let i=0;i<3;i++)model.avatar.animate(i*.25,false,false,{dt:.25,action:'idle'});}
      f.pose(.145);baseline.pose(1);f.update();let previous=names.map(name=>f.node(name).quaternion.clone()),previousVertices=f.selected.arms.map(i=>f.points[i].clone());
      for(let frame=1;frame<=12;frame++){
        const motion={dt:1/60,distance:action.moving ? .016 : 0,action:action.action,emote:'emote' in action?action.emote:undefined,actionProgress:.1+frame/120};
        f.avatar.animate(1.16+frame/60,action.moving,false,motion);f.update();baseline.avatar.animate(1.16+frame/60,action.moving,false,motion);baseline.update();
        f.selected.arms.forEach((index,i)=>{meshStep=Math.max(meshStep,previousVertices[i].distanceTo(f.points[index]));previousVertices[i].copy(f.points[index]);});
        names.forEach((name,i)=>{const delta=previous[i].angleTo(f.node(name).quaternion);if(delta>step){step=delta;stepAt={action,frame,name};}previous[i]=f.node(name).quaternion.clone();});
        for(const [region,probes] of [['head',f.selected.arms.map(i=>f.points[i])],['body',[...f.selected.left,...f.selected.right].map(i=>f.points[i])]] as any){const depth=f.penetration(region,probes),existing=baseline.penetration(region,(region==='head'?baseline.selected.arms:[...baseline.selected.left,...baseline.selected.right]).map((i:number)=>baseline.points[i]));const added=Math.max(0,depth-existing);if(added>worst){worst=added;worstAt={action,frame,region,depth,existing};}}
      }
      assert.equal(f.node('OseyMiningPickaxe'),undefined,'Released tools leave avatar bounds');
      fine.pose(.145);fine.update();let fineVertices=fine.selected.arms.map(i=>fine.points[i].clone());
      for(let frame=1;frame<=24;frame++){
        fine.avatar.animate(1.16+frame/120,action.moving,false,{dt:1/120,distance:action.moving ? .008 : 0,action:action.action,emote:'emote' in action?action.emote:undefined,actionProgress:.1+frame/240});fine.update();
        fine.selected.arms.forEach((index,i)=>{fineStep=Math.max(fineStep,fineVertices[i].distanceTo(fine.points[index]));fineVertices[i].copy(fine.points[index]);});
      }
    }
    context.diagnostic(JSON.stringify({worst,worstAt,largestJointStep:step,stepAt,largestVisibleVertexStep:meshStep,halfFrameVertexStep:fineStep}));
    assert.ok(worst<.004,'Cancellation must not add hand/forearm penetration beyond the receiving gait: '+worst);
    assert.ok(fineStep<meshStep*.75,'Actual vertex motion must scale down at half the frame interval rather than retain a branch snap: '+JSON.stringify({meshStep,fineStep}));
  }finally{f.library.dispose();baseline.library.dispose();fine.library.dispose();}
});

for(const gender of ['male','female'])test(gender+' shaft rises and falls in one vertical plane without sideways handle slip',async()=>{
  const f=await fixture(gender);
  try{
    for(const strike of MINING_STRIKES){
      let first:any=null;
      for(let i=0;i<=20;i++){
        f.pose(strike-.075+i*.075/20);f.update();const tool=f.node('OseyMiningPickaxe');
        const axis=new T.Vector3(0,1,0).applyQuaternion(tool.quaternion);
        assert.ok(Math.abs(axis.x)<.025,'The shaft must not lean or sweep to the right: '+axis.x);
        const grips=['OseyMiningGripLeft','OseyMiningGripRight'].map(name=>f.node(name).position.y);
        if(!first)first=grips;else grips.forEach((value,index)=>assert.ok(Math.abs(value-first[index])<.001,'Both grips must keep their purchase through the strike'));
      }
    }
  }finally{f.library.dispose();}
});

for(const gender of ['male','female'])test(gender+' confirmed pickup bends both knees and reaches the coin before lifting it to the pocket',async()=>{
  const f=await fixture(gender);
  const pose=(p:number)=>{f.avatar.animate(p*4.4,false,false,{dt:0,action:'idle',pickupProgress:p});f.update();};
  try{
    pose(0);const hip=f.position('Hips').y,knees=['LeftLeg','RightLeg'].map(name=>f.node(name).quaternion.clone());
    pose(.50);
    assert.ok(hip-f.position('Hips').y>.20,'Pickup must lower the pelvis into a real crouch');
    knees.forEach((q,i)=>assert.ok(q.angleTo(f.node(['LeftLeg','RightLeg'][i]).quaternion)>.20,'Both knees bend under the crouch'));
    const marker=f.node('OseyPickupPalm');assert.ok(marker,'A coin must attach to a measured actual palm');
    assert.ok(f.position('OseyPickupPalm').distanceTo(new T.Vector3(-.14,.075,.36))<.04,'The hand reaches the landed coin');
    assert.ok(f.palm('right').distanceTo(f.position('OseyPickupPalm'))<.045,'The attachment follows the actual weighted mitten');
    pose(.75);assert.ok(f.position('OseyPickupPalm').y>.55,'The actor lifts the held coin');
    pose(.92);assert.ok(f.position('OseyPickupPalm').x<-.15,'The hand brings the coin toward the pocket');
    pose(1);assert.ok(Math.abs(f.position('Hips').y-hip)<.01,'The actor stands after stowing the coin');
  }finally{f.library.dispose();}
});

for(const gender of ['male','female'])test(gender+' cancelled pickup stands smoothly while giving travel control back',async()=>{
 const f=await fixture(gender);
 try{
  f.avatar.animate(2.2,false,false,{dt:0,action:'idle',pickupProgress:.5});const low=f.position('Hips').y;
  f.avatar.animate(2.216,true,false,{dt:1/60,action:'idle',distance:.01});const first=f.position('Hips').y;
  assert.ok(first-low<.035,'Cancellation must not snap the crouched body upright in one frame');
  for(let i=0;i<16;i++)f.avatar.animate(2.23+i/60,true,false,{dt:1/60,action:'idle',distance:.01});
  assert.ok(f.position('Hips').y>low+.30,'The crouch releases fully into walking');
 }finally{f.library.dispose();}
});

for(const gender of ['male','female'])test(gender+' confirmed coin clears the actual head before landing and keeps its original palm-contact clock',async()=>{
 const f=await fixture(gender),scene=new T.Scene(),actorGroup=new T.Group(),rig=new T.Group(),ore=new T.Group();
 actorGroup.position.set(-20,.27,30);actorGroup.rotation.y=.7;actorGroup.add(rig);rig.add(f.avatar.root);scene.add(actorGroup,ore);ore.position.set(-20,.27,32);
 const loader=new GLTFLoader();loader.register(()=>({name:'NODE_TEXTURE',loadTexture:()=>Promise.resolve(new T.Texture())}));
 const bytes=fs.readFileSync(new URL('../public/sea/assets/bitcoin-reward/bitcoin-coin.glb',import.meta.url));
 const coin=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const reward=createBitcoinReward(T,{parent:ore,template:coin}),actor=f.avatar.root,hand=f.node('OseyPickupPalm');
 const pose=(time:number)=>{f.avatar.animate(time,false,false,{dt:0,action:'idle',pickupProgress:time/4.4});scene.updateMatrixWorld(true);reward.update(time);scene.updateMatrixWorld(true);};
 try{
  reward.play('visible-'+gender,0,false,{actor,hand,canContinue:()=>true});pose(.5);f.update();
  const headTop=Math.max(...f.selected.head.map(i=>actor.localToWorld(f.points[i].clone()).y));
  const coinBottom=new T.Box3().setFromObject(scene.getObjectByName('OseyBitcoinRewardModel'),true).min.y;
  assert.ok(coinBottom>headTop+.10,'The whole coin must clear the measured real head by ten centimetres: '+JSON.stringify({coinBottom,headTop}));
  for(const time of [1,1.2,2.28]){pose(time);const actual=scene.getObjectByName('OseyBitcoinReward').getWorldPosition(new T.Vector3());assert.ok(actual.distanceTo(actor.localToWorld(new T.Vector3(-.14,.075,.36)))<.00001,'Landing stays at one second and holds the original ground point until contact');}
  pose(4.4*.52);assert.ok(scene.getObjectByName('OseyBitcoinReward').getWorldPosition(new T.Vector3()).distanceTo(hand.getWorldPosition(new T.Vector3()))<.00001,'Grasp still occurs at the same confirmed pickup contact fraction');
  pose(4.4);assert.equal(reward.isActive(),false,'The complete pickup still lasts 4.4 seconds');
 }finally{reward.dispose();f.library.dispose();}
});
