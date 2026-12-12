// node scripts/bake-sea-companions.mjs
// Deterministic v1 -> v2. Keep the approved UVs, materials and image bytes.
// The legacy rig is used only to reproduce its inspected orientation and size.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {readGlb,writeGlb} from './recompress-sea-glb.mjs';
import * as T from '../public/sea/vendor/three.module.js';
import {GLTFLoader} from '../public/sea/vendor/GLTFLoader.js';
import {COMPANION_ASSETS,createCompanionAssetRig} from '../public/sea/beach-companion-assets.js';

const directory=new URL('../public/sea/assets/companions/',import.meta.url);
const smooth=(low,high,x)=>T.MathUtils.smoothstep(x,low,high);
const ankles=[[-.129,.051,-.221],[-.116,.051,.183],[.068,.051,-.18],[.062,.051,.162]];
// Lowest rigid vertex of each toe. The middle paddles curve up off the sand.
const toes=[[-.11045,.00117,.20639],[-.23597,.02090,.14318],[-.28211,.05709,-.08950],[-.16450,.00570,-.20969],
            [.11065,.00093,.20838],[.23637,.02014,.14589],[.29766,.05596,-.08858],[.17624,0,-.19810]];

// Pin contact surfaces and faces exactly. Blend the torso along the oblique
// neckline, with a separate flexion zone behind each paw and ear.
function corgiWeights(x,y,z) {
  if (y>.61) {
    const ear=x<.025?'ear0':'ear1';
    const w=smooth(.615,.694,y);
    return {head:1-w,[ear]:w};
  }
  const neck=smooth(.285,.407,y+.10*(z-.12));
  if(y>.17) return {body:1-neck,head:neck};
  const i=(x<-.03?0:2)+(z>0?1:0);
  const [ax,,az]=ankles[i];
  const d=Math.hypot((x-ax)/.097,(z-az)/.116);
  const leg=1-smooth(.064,.167,y+Math.max(0,d-.54)*.060);
  const paw=1-smooth(.042,.085,y);
  return {body:1-leg,['leg'+i]:leg*(1-paw),['paw'+i]:leg*paw};
}
function crabWeights(x,y,z){
  if(y>.19){
    const lift=smooth(.259,.347,y)*smooth(.152,.208,Math.abs(x))*smooth(-.065,-.01,z);
    return {body:1-lift,[x>0?'claw0':'claw1']:lift};
  }
  // These eight curled toes sit at different heights in the original mesh.
  // Use the distal anchors on the correct side of the shell, not a Y cutoff.
  let best=Infinity,index=0;
  for(let i=0;i<toes.length;i++){
    const [tx,ty,tz]=toes[i],d=Math.hypot(x-tx,z-tz,(y-ty)*.5);
    if(d<best){best=d;index=i;}
  }
  const leg=(1-smooth(.047,.120,best))*(1-smooth(toes[index][1]+.044,.155,y));
  return {body:1-leg,['leg'+index]:leg};
}
function paint(geometry,bones,dog){
  const p=geometry.attributes.position,index=geometry.index.array;
  const byPoint=new Map(),verts=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),key=[x,y,z].join('/');
    if(!byPoint.has(key)){
      const mask=dog?corgiWeights(x,y,z):crabWeights(x,y,z);
      const pinned=dog?y<=.042||y>.43||y>=.18&&y<.27:
        y>.351||y>.165&&Math.abs(x)<.15||y<.046;
      byPoint.set(key,{weights:bones.map(b=>mask[b.name]||0),pinned,neighbors:new Set()});
    }
    verts.push(byPoint.get(key));
  }
  // Diffuse across triangle edges and welded UV seams, never through air.
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=verts[index[i+j]],b=verts[index[i+(j+1)%3]];
    a.neighbors.add(b);b.neighbors.add(a);
  }
  for(let pass=0;pass<4;pass++){
    for(const v of byPoint.values())if(!v.pinned&&v.neighbors.size){
      const ring=[...v.neighbors];
      v.next=v.weights.map((w,k)=>.45*w+.55*ring.reduce((s,n)=>s+n.weights[k],0)/ring.length);
    }
    for(const v of byPoint.values())if(v.next)v.weights=v.next;
  }
  const joints=new Uint8Array(p.count*4),weights=new Uint8Array(p.count*4);
  verts.forEach((v,i)=>{
    const strongest=v.weights.map((w,k)=>({w,k})).filter(b=>b.w>0).sort((a,b)=>b.w-a.w).slice(0,4);
    const total=strongest.reduce((sum,b)=>sum+b.w,0);
    let left=255;
    for(let j=strongest.length-1;j>=0;j--){
      const {w,k}=strongest[j],byte=j?Math.round(w*255/total):left;
      if(!byte)continue;
      joints[4*i+j]=k;weights[4*i+j]=byte;left-=byte;
    }
    assert.equal(left,0);
  });
  return {joints,weights};
}

// One cycle in local space. Linear stance cancels forward travel, then the
// paw/toe rolls up, swings through and slows down before ground contact.
function contact(t,stride,height){
  const phase=(t+1)%1;
  if(phase<=.5)return [stride*(.25-phase),0];
  const u=2*phase-1;
  return [stride*(.5*smooth(0,1,u)-.25),height*16*u*u*(1-u)*(1-u)];
}
function authorClips(dog,bones,clip){
  const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z)).toArray();
  if(dog){
    clip('Idle',4.8,[0,.15,.34,.48,.59,.625,.66,.71,.79,.91,1],(t,k)=>{
      const breath=[0,.003,.006,.004,.001,0,0,0,.001,.002,0][k];
      const glance=[0,0,.025,.055,.042,.035,.028,.018,0,-.008,0][k];
      return {body:{p:[0,breath,0]},head:{r:rot(-breath*3,glance,glance*.43)},
              ear0:{r:rot(0,0,[0,0,0,0,0,.071,-.025,.009,0,0,0][k])}};
    });
    for(const trot of [false,true]){
      const frames=Array.from({length:25},(_,i)=>i/24);
      clip(trot?'Trot':'Walk',trot?.35:.72,frames,t=>{
        const wave=t*2*Math.PI,bounce=Math.sin(wave)**2;
        const pose={
          body:{p:[Math.sin(wave)*(trot?.003:.007),bounce*(trot?.024:.010),0],
                r:rot(Math.sin(wave*2)*(trot?.026:.012),0,Math.cos(wave)*.014)},
          head:{r:rot(-Math.sin(wave*2-.52)*(trot?.031:.018),0,-Math.cos(wave)*.013)},
          ear0:{r:rot(0,0,Math.sin(wave*2-.8)*(trot?.052:.019))},
          ear1:{r:rot(0,0,-Math.sin(wave*2-1.1)*(trot?.047:.016))},
        };
        for(let i=0;i<4;i++){
          const phase=t+(trot?[0,.5,.5,0]:[0,.75,.5,.25])[i];
          const [forward,lift]=contact(phase,.29,trot?.043:.024);
          const swing=-forward*(trot?3.75:2.55);
          const pivot=bones.find(b=>b.name==='leg'+i).pivot;
          const fromHip=new T.Vector3(...ankles[i]).sub(new T.Vector3(...pivot));
          const delta=fromHip.clone().applyAxisAngle(new T.Vector3(1,0,0),swing).sub(fromHip);
          pose['leg'+i]={p:[0,lift-delta.y,forward-delta.z],r:rot(swing)};
          pose['paw'+i]={r:rot(-swing)};
        }
        return pose;
      });
    }
    clip('Pet',3.2,[0,.055,.11,.22,.32,.44,.57,.68,.79,.89,.96,1],(_,k)=>{
      const lean=[0,.42,1,.90,.98,.94,1,.93,1,.88,.24,0][k];
      const tilt=[0,.012,.042,.084,.014,-.065,-.079,.022,.066,.018,-.008,0][k];
      const ear=[0,.045,.11,.083,.112,.09,.102,.076,.11,.078,.018,0][k];
      return {body:{p:[tilt*.072,-lean*.005,lean*.009]},head:{r:rot(-.081*lean,0,tilt)},
              ear0:{r:rot(0,0,ear)},ear1:{r:rot(0,0,-ear*.94)}};
    });
  }else{
    clip('Idle',4.2,[0,.22,.38,.47,.54,.62,.74,.88,1],(_,k)=>{
      const lift=[0,.003,.004,.003,.002,.001,0,.001,0][k];
      return {body:{p:[0,lift,0]},claw0:{r:rot(0,0,[0,.012,.015,.05,.018,.026,.008,0,0][k])},
              claw1:{r:rot(0,0,-lift*5)}};
    });
    clip('SideStep',.42,Array.from({length:17},(_,i)=>i/16),t=>{
      const wave=t*2*Math.PI;
      const pose={body:{p:[0,.006*Math.sin(wave)**2,0],r:rot(0,.015*Math.sin(wave),.011*Math.cos(wave))},
                  claw0:{r:rot(0,0,.036*Math.sin(wave))},claw1:{r:rot(0,0,.036*Math.sin(wave))}};
      for(let i=0;i<8;i++){
        const [side,lift]=contact(t+[0,.50,.0625,.5625,.50,0,.5625,.0625][i],.16,.020);
        const swing=side*2.8;
        const pivot=bones.find(b=>b.name==='leg'+i).pivot;
        const arm=new T.Vector3(...toes[i]).sub(new T.Vector3(...pivot));
        const delta=arm.clone().applyAxisAngle(new T.Vector3(0,0,1),swing).sub(arm);
        pose['leg'+i]={p:[side-delta.x,lift-delta.y,0],r:rot(0,0,swing)};
      }
      return pose;
    });
    clip('Greet',2.5,[0,.05,.12,.20,.32,.44,.57,.70,.82,.91,1],(_,k)=>{
      const raise=[0,.12,.26,.20,.29,.14,.28,.18,.25,.12,0][k];
      const echo=[0,.04,.17,.29,.17,.27,.15,.27,.19,.15,0][k];
      return {body:{p:[0,(raise+echo)*.017,0]},claw0:{r:rot(0,0,raise)},claw1:{r:rot(0,0,-echo)}};
    });
  }
}

export async function bakeCompanion(id){
  const entry=COMPANION_ASSETS[id],dog=id==='dog';
  const bytes=await readFile(new URL(entry.kind+'-v1.glb',directory));
  const data=readGlb(bytes),model=data.model,views=model.bufferViews.map((_,i)=>data.view(i));
  const loader=new GLTFLoader();
  loader.register(()=>({name:'BAKE_NO_TEXTURE_DECODE',loadTexture:async()=>new T.Texture()}));
  const source=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const rig=createCompanionAssetRig(T,source,{...entry,profile:null});
  try{
    assert.equal(rig.metadata.meshCount,1);
    const geometry=rig.root.children[0].geometry,primitive=model.meshes[0].primitives[0];
    const bones=[{name:'root',pivot:[0,0,0]},...entry.profile.joints.map(j=>({
      name:j.name,pivot:j.pivot,parent:j.name.startsWith('leg')?'root':j.parent||'root',
    }))];
    if(dog)ankles.forEach((pivot,i)=>bones.push({name:'paw'+i,pivot,parent:'leg'+i}));
    const {joints,weights}=paint(geometry,bones,dog);
    function add(array,type,size,extras={}){
      const bufferView=views.length;
      model.bufferViews.push({buffer:0});views.push(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
      return model.accessors.push({bufferView,componentType:array instanceof Uint8Array?5121:5126,
        count:array.length/size,type,...extras})-1;
    }
    for(const [key,name] of [['POSITION','position'],['NORMAL','normal']]){
      const accessor=model.accessors[primitive.attributes[key]],a=geometry.attributes[name];
      views[accessor.bufferView]=Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
      const box=new T.Box3().setFromBufferAttribute(a);
      accessor.min=box.min.toArray();accessor.max=box.max.toArray();
    }
    // Reclaim index padding before adding the skin. No vertex is reordered.
    const indices=model.accessors[primitive.indices];assert.ok(indices.max[0]<65535);
    views[indices.bufferView]=Buffer.from(Uint16Array.from(geometry.index.array).buffer);
    indices.componentType=5123;
    primitive.attributes.JOINTS_0=add(joints,'VEC4',4);
    primitive.attributes.WEIGHTS_0=add(weights,'VEC4',4,{normalized:true});
    const nodeOf=name=>bones.findIndex(b=>b.name===name)+1;
    model.nodes[0].skin=0;
    model.scenes[0].nodes.push(1);
    for(const b of bones){
      const parent=bones.find(p=>p.name===b.parent);
      b.rest=b.pivot.map((v,k)=>v-(parent?.pivot[k]||0));
      const children=bones.filter(c=>c.parent===b.name).map(c=>nodeOf(c.name));
      model.nodes.push({name:'Companion-'+b.name,translation:b.rest,...(children.length?{children}:{})});
    }
    const inverses=bones.flatMap(b=>new T.Matrix4().makeTranslation(...b.pivot.map(v=>-v)).toArray());
    model.skins=[{skeleton:1,joints:bones.map(b=>nodeOf(b.name)),inverseBindMatrices:add(Float32Array.from(inverses),'MAT4',16)}];
    model.animations=[];
    authorClips(dog,bones,(name,duration,times,sample)=>{
      const frames=times.map(sample),samplers=[],channels=[];
      const seconds=Float32Array.from(times,t=>t*duration);
      const input=add(seconds,'SCALAR',1,{min:[0],max:[seconds.at(-1)]});
      for(const [key,pose] of Object.entries(frames[0]))for(const field of Object.keys(pose)){
        const node=nodeOf(key),position=field==='p',rest=bones[node-1].rest;
        const values=frames.flatMap(frame=>position?frame[key].p.map((v,k)=>v+rest[k]):frame[key].r);
        const output=add(Float32Array.from(values),position?'VEC3':'VEC4',position?3:4);
        channels.push({sampler:samplers.length,target:{node,path:position?'translation':'rotation'}});
        samplers.push({input,output,interpolation:'LINEAR'});
      }
      model.animations.push({name,channels,samplers});
    });
    return writeGlb(model,views);
  }finally{rig.dispose();}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  for(const id of ['dog','crab']){
    const bytes=await bakeCompanion(id);
    const file=new URL(COMPANION_ASSETS[id].kind+'-v2.glb',directory);
    await writeFile(file,bytes);console.log(file.pathname,bytes.length);
  }
}
