// Procedural materials and static details for the harbor. No image downloads.
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const TAU = 2 * Math.PI;
function randomSequence(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function makeCoastalTextures(THREE, textures) {
  function tile(size, sample, height = size) {
    const bytes = new Uint8Array(size * height * 4);
    for (let j = 0; j < height; j++) for (let i = 0; i < size; i++) {
      const rgba = sample((i+.5)/size, (j+.5)/height);
      const index = (j*size+i)*4;
      for (let c = 0; c < 4; c++) bytes[index+c] = Math.round(Math.max(0, Math.min(255, rgba[c] ?? 255)));
    }
    const texture = new THREE.DataTexture(bytes,size,height);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    textures.add(texture);
    return texture;
  }
  const rand = randomSequence(713);
  const sand = tile(256,(u,v)=>{
    const x = u*TAU, y = v*TAU;
    const drift = Math.sin(y*5+x+1.3*Math.sin(x*2)+Math.sin(y*2+x));
    const eddy = Math.cos(x*2+y*3+.7*Math.sin(x*3-y*2));
    const d = 227 + 6*drift + 6*eddy + (rand()-.5)*31 - (rand()>.978 ? 40 : 0);
    return [d+5,d,d-6];
  });
  const wood = tile(128,(u,v)=>{
    const ring = Math.sin(TAU*(v*10 + .24*Math.sin(TAU*u) + .08*Math.sin(TAU*(2*u+3*v))));
    const t = 223 + 9*ring + (rand()-.5)*12 + 12*Math.sin(TAU*(2*v+u)) - (ring>.93 ? 19 : 0);
    return [t+7,t,t-5];
  });
  const feather = tile(64,(u,v)=>{
    const r = Math.hypot(u-.5,v-.5)*2;
    return [255,255,255,255*Math.max(0,1-r*r)**3];
  });
  feather.wrapS=feather.wrapT=THREE.ClampToEdgeWrapping;
  // A low-resolution sky probe, filtered once by r170. The time-of-day
  // lights and environment intensity provide the continuous color transition.
  const environment = tile(128,(u,v)=>{
    const t = Math.max(0,(v-.5)*2);
    const rim = 110*Math.exp(-Math.pow((v-.55)*9,2));
    const sun = 120*Math.exp(-Math.pow((u-.2)*21,2)-Math.pow((v-.63)*18,2));
    return [60+13*t+rim+sun,44+75*t+rim+sun*.74,31+163*t+rim+sun*.48];
  },64);
  environment.mapping=THREE.EquirectangularReflectionMapping;
  environment.wrapT=THREE.ClampToEdgeWrapping;
  return {sand,wood,feather,environment};
}

export function applySandUV(THREE,geo,zOffset,xOffset=0) {
  const p=geo.attributes.position,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++) {
    uv[2*i]=(p.getX(i)+xOffset)/4.8;
    uv[2*i+1]=(p.getZ(i)+zOffset)/4.8;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv,2));
}

// Fold independent, static pieces into a single vertex-colored mesh. All
// temporary source geometries are disposed before the first rendered frame.
export function coastalBatch(T, parent, name, material, retain) {
  const parts=[];
  function add(geo, hex, x,y,z, sx=1,sy=1,sz=1, rx=0,ry=0,rz=0) {
    const part = geo.index ? geo.toNonIndexed() : geo;
    if (part!==geo) geo.dispose();
    part.deleteAttribute('uv');
    part.scale(sx,sy,sz);
    if(rx)part.rotateX(rx);
    if(ry)part.rotateY(ry);
    if(rz)part.rotateZ(rz);
    part.translate(x,y,z);
    const tint = new T.Color(hex), colors = new Float32Array(part.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)tint.toArray(colors,i);
    part.setAttribute('color',new T.BufferAttribute(colors,3));
    parts.push(part);
  }
  function finish() {
    const geometry=retain(mergeGeometries(parts));
    for(const part of parts)part.dispose();
    parts.length=0;
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name; parent.add(mesh);
    return mesh;
  }
  return {add,finish};
}

export function dressCoast(T,{scene,materials,geometry,trees,rocks,benchSeats,groundHeightAt,feather}) {
  const rng=randomSequence(417);
  const opaque=materials(new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide,forceSinglePass:true}));
  const unlit=materials(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  const stone=(detail=0)=>new T.IcosahedronGeometry(1,detail);
  const pole=(top,bottom,height,n=12)=>new T.CylinderGeometry(top,bottom,height,n);
  // An offshore beacon gives the open water a landmark and a sense of scale.
  const island=new T.Group();island.position.set(-16.9,-.28,-24);scene.add(island);
  const cape=coastalBatch(T,island,'Lantern cape',opaque,geometry);
  const paint=coastalBatch(T,island,'Beacon lantern and limewash',unlit,geometry);
  for(let i=0;i<23;i++){
    const x=(rng()-.5)*9.3, z=(rng()-.5)*3.2;
    cape.add(stone(1),[0x73938d,0x617e86,0x758684,0x7b9592][i%4],x,.04,z,.7+rng(),.32+1.4*(1-Math.abs(x)/5),.75+rng(),0,rng()*3);
  }
  cape.add(stone(2),0x698c70,0,.7,0,3.4,1.05,1.7);
  for(let i=0;i<20;i++){
    const x=(rng()<.5?-1:1)*(.95+rng()*2.45);
    cape.add(stone(1),[0x448477,0x598a6d,0x33675d][i%3],x,1.67-.25*Math.abs(x),rng()-.5,.49,.3+.59*rng(),.38);
  }
  cape.add(pole(.54,.79,2.7,18),0xfff2cc,0,2.92,0);
  cape.add(pole(.597,.651,.55,18),0xdf624a,0,3.48,0);
  cape.add(pole(.76,.7,.15,18),0x274957,0,4.3,0);
  paint.add(pole(.38,.38,.65),0xffdf95,0,4.65,0);
  cape.add(pole(.07,.64,.54),0xc34f3b,0,5.22,0);
  cape.add(pole(.035,.05,.38),0x234356,0,5.6,0);
  for(let i=0;i<8;i++)cape.add(pole(.025,.025,.7,5),0x234356,Math.sin(i*TAU/8)*.41,4.67,Math.cos(i*TAU/8)*.41);
  for(let i=0;i<3;i++)cape.add(new T.BoxGeometry(.15,.25,.12),0x284558,0,2.22+i*.75,.712-.07*i);
  cape.finish();paint.finish();
  const beacon=new T.Sprite(materials(new T.SpriteMaterial({map:feather,color:0xffcd75,blending:T.AdditiveBlending,opacity:.8,depthWrite:false,toneMapped:false})));
  beacon.position.set(0,4.66,.48);beacon.scale.setScalar(2.1);island.add(beacon);
  const sails=[];
  for (const [x,z,scale,tint] of [[2.8,-19,.9,0xe48762],[-31,-30,.65,0x55a4ac]]) {
    const boat=new T.Group();scene.add(boat);boat.position.set(x,-.26,z);boat.scale.setScalar(scale);
    const sail=coastalBatch(T,boat,'Harbor sloop',opaque,geometry);
    sail.add(stone(1),0x386173,0,.1,0,1.12,.25,.32);
    sail.add(pole(.021,.027,2.4,6),0x7d6353,-.08,1.24,0);
    for(const side of [-1,1]){
      const shape=new T.Shape();
      shape.moveTo(0,0);shape.lineTo(side*.04,side<0?2.06:1.68);
      shape.quadraticCurveTo(side*.67,1.1,side*.92,.025);
      shape.quadraticCurveTo(side*.38,-.11,0,0);
      sail.add(new T.ShapeGeometry(shape,6),side<0?0xfff2d1:tint,side*.042-.08,.42,0);
    }
    sail.finish();sails.push(boat);
  }
  // Little coastal gardens are confined to existing palm/rock footprints.
  const garden=coastalBatch(T,scene,'Sea oats and beach daisies',opaque,geometry);
  for(const {x,z} of trees){
    for(let i=0;i<31;i++){
      const a=rng()*TAU,r=.12+rng()*.34, h=.1+rng()*.3;
      const px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      garden.add(stone(),[0x528166,0x8fa457,0x438676,0xacc078][i%4],px,h*.41,pz,.065,h*.66,.041,.6*Math.sin(a),0,-.66*Math.cos(a));
      if(i%7===0)garden.add(stone(1),i%2?0xffdd83:0xfff2c6,px,h*.94,pz,.067,.055,.067);
    }
  }
  for (const [x,z,r] of rocks) {
    for(let i=0;i<6;i++){
      const a=TAU*i/6;
      garden.add(stone(1),i%2?0x96a696:0xc6b391,x+Math.sin(a)*r,.008,z+Math.cos(a)*r,r*.24,r*.14,r*.22);
    }
  }
  garden.finish().receiveShadow=true;
  const shade=materials(new T.MeshBasicMaterial({map:feather,color:0x493346,transparent:true,depthWrite:false,opacity:.46}));
  const patches=[...benchSeats.map(b=>[b.x,b.z,3.55,1.56,b.rotation]),...trees.map(t=>[t.x,t.z,1.87,1.46,0]),
    ...rocks.map(([x,z,r])=>[x,z,3.7*r,2.8*r,0]),[-5.3,6.8,2.8,2.12,0],[3.55,3.05,.52,.47,0]];
  const shadows=new T.InstancedMesh(geometry(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)),shade,patches.length);
  const stamp=new T.Object3D();
  patches.forEach(([x,z,w,d,yaw],i)=>{
    stamp.position.set(x,groundHeightAt(x,z)+.005,z);stamp.scale.set(w,1,d);stamp.rotation.y=yaw;stamp.updateMatrix();
    shadows.setMatrixAt(i,stamp.matrix);
  });
  shadows.name='Ground contact';scene.add(shadows);
  const tracks=['volleyball','dog','crab'].map((id,i)=>{
    const shadow=new T.Mesh(shadows.geometry,materials(shade.clone()));
    shadow.name=id+' contact';scene.add(shadow);
    return {shadow,id,width:[.91,1.5,.99][i]};
  });
  return {
    update(time,life,night,reduced,viewer) {
      beacon.material.opacity=.23+night*.57;
      for(let i=0;i<sails.length;i++){
        const boat=sails[i];boat.rotation.z=reduced?0:Math.sin(time*.72+i)*.044;
        boat.position.y=-.26+(reduced?0:Math.sin(time*.9+i)*.045);
        boat.visible=viewer.z<35;
      }
      for (const {shadow,id,width} of tracks) {
        const p=life.getPosition(id);shadow.visible=!!p;
        if(!p)continue;
        const floor=groundHeightAt(p.x,p.z);
        const rise=id==='volleyball'?Math.max(0,p.y-floor-.28):0;
        shadow.position.set(p.x,floor+.009,p.z);
        shadow.material.opacity=.59/(1+rise*2.2);
        shadow.scale.set(width*(1+rise*.24),1,width*.74);
      }
    },
    dispose(){shadows.dispose();}
  };
}
