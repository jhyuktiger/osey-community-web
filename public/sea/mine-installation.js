import { MINING_SITE, MINING_INSTALLATION } from './mining-rules.js';
import { BLOCK_VERIFICATION_NODES } from './block-verification.js';
import { createParkCraft } from './park-craft.js';
import { createMuseumInstallation } from './museum-installation.js';

const INFO_LABELS=Object.freeze({work:'채굴 체험',nodes:'네트워크 정원',chain:'블록 산책로',blocks:'블록 정보',history:'비트코인 역사'});
const VERIFICATION_LABELS=new Map(BLOCK_VERIFICATION_NODES.map(({id,label})=>[id,`검증 ${label}`]));
const BLUE=0x5da8ce,AMBER=0xf2ad45;

/** Coastal observatory built over the shared Bitcoin park survey. */
export function createMineInstallation(THREE,{root,geometry,material,basic,groundHeightAt,terrainColor}) {
  const textures=new Set(),origin=root.position;
  // Shell stone, weathered wood and blue paint hold their contrast at night.
  const limestone=material(0xefdabe,{roughness:.90,emissive:0xa49d8a,emissiveIntensity:.14});
  const deck=material(0xe2b989,{roughness:.90,emissive:0x9d7658,emissiveIntensity:.12});
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
    const paint=canvas.getContext('2d');
    if(paint){
      const shades=['#dbac80','#ecc79b','#d4a37b','#e5b98a'];
      for(let row=0;row<4;row++){
        const x=row*32,seam=(row*71+38)%248;
        const grain=paint.createLinearGradient(x,0,x+32,0);
        if(grain){
          grain.addColorStop(0,'#926744');grain.addColorStop(.075,shades[row]);grain.addColorStop(.9,shades[row]);grain.addColorStop(1,'#a17a54');
        }
        paint.fillStyle=grain||shades[row];paint.fillRect(x,0,32,256);
        for(let streak=0;streak<8;streak++){
          const line=x+3+(streak*11+row*3)%26;
          paint.fillStyle=streak%2?'#6b5c4f17':'#fff7e52e';
          paint.fillRect(line,0,1,256);
        }
        paint.fillStyle='#84726065';paint.fillRect(x+1,seam,30,1);
        paint.fillStyle='#fff8e866';paint.fillRect(x+1,seam+1,30,1);
        for(const peg of [x+5,x+27]){
          paint.fillStyle='#7145298c';paint.fillRect(peg,seam+4,1.5,1.5);
          paint.fillStyle='#fff0ca9e';paint.fillRect(peg,seam+5.5,1.5,1);
        }
      }
      const texture=new THREE.CanvasTexture(canvas);
      texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
      texture.anisotropy=2;deck.color.setHex(0xffffff);deck.map=texture;textures.add(texture);
    }
  }
  const porcelain=material(0xf9f1e0,{roughness:.68,emissive:0xc4bda8,emissiveIntensity:.19});
  const seaBlue=material(0x359e9d,{roughness:.60,emissive:0x258f90,emissiveIntensity:.23});
  const driftwood=material(0xc58d61,{roughness:.88,emissive:0x9f6238,emissiveIntensity:.10});
  const enamel=basic(0xfff5e4,{toneMapped:false});
  const blueInk=basic(0x164f5a,{toneMapped:false});
  const woodInk=basic(0x79624d,{toneMapped:false});
  const gold=material(AMBER,{roughness:.42,metalness:.17,emissive:0xb86720,emissiveIntensity:.25});
  const cyan=basic(0xa8e5ed,{toneMapped:false}),warmWhite=basic(0xffdd94,{toneMapped:false});
  const blueLight=material(0x89c8da,{emissive:BLUE,emissiveIntensity:.28});
  const goldLight=material(0xedbc77,{emissive:AMBER,emissiveIntensity:.28});
  const unitBox=geometry(new THREE.BoxGeometry(1,1,1));
  const unitCylinder=geometry(new THREE.CylinderGeometry(1,1,1,16));
  const unitSphere=geometry(new THREE.SphereGeometry(1,10,6));
  const unitRing=geometry(new THREE.TorusGeometry(1,.017,5,48));
  const unitOctahedron=geometry(new THREE.OctahedronGeometry(1));
  const unitPlane=geometry(new THREE.PlaneGeometry(1,1));
  const roundedShape=new THREE.Shape();
  roundedShape.moveTo(-.40,-.48);roundedShape.lineTo(.40,-.48);roundedShape.quadraticCurveTo(.48,-.48,.48,-.40);roundedShape.lineTo(.48,.40);roundedShape.quadraticCurveTo(.48,.48,.40,.48);roundedShape.lineTo(-.40,.48);roundedShape.quadraticCurveTo(-.48,.48,-.48,.40);roundedShape.lineTo(-.48,-.40);roundedShape.quadraticCurveTo(-.48,-.48,-.40,-.48);
  const unitRounded=geometry(new THREE.ExtrudeGeometry(roundedShape,{depth:.88,bevelEnabled:true,bevelThickness:.06,bevelSize:.025,bevelSegments:1,steps:1,curveSegments:3}));unitRounded.translate(0,0,-.44);
  function height(x,z){const value=typeof groundHeightAt==='function'?groundHeightAt(x,z):0;return Number.isFinite(value)?value:0;}
  function group(parent,name,x=0,y=0,z=0){const item=new THREE.Group();item.name=name;item.position.set(x,y,z);parent.add(item);return item;}
  function place(parent,name,x,z){const item=group(parent,name,x-origin.x,height(x,z)-origin.y,z-origin.z);item.userData.oseyParkGroundAnchor=true;return item;}
  function mesh(parent,name,geo,mat,x,y,z,sx=1,sy=1,sz=1){const item=new THREE.Mesh(geo,mat);item.name=name;item.position.set(x,y,z);item.scale.set(sx,sy,sz);item.receiveShadow=true;parent.add(item);return item;}
  const box=(parent,name,mat,x,y,z,sx,sy,sz)=>mesh(parent,name,unitBox,mat,x,y,z,sx,sy,sz);
  const rounded=(parent,name,mat,x,y,z,sx,sy,sz)=>mesh(parent,name,unitRounded,mat,x,y,z,sx,sy,sz);
  function board(parent,name,text,x,y,z,width=1.5,tall=.34,{doubleSided=false,subtitle='',depth=.045,dark=false}={}){
    const sign=group(parent,name,x,y,z);sign.userData.label=text;
    const backing=subtitle||doubleSided?rounded:box;
    backing(sign,name+'Backing',dark?blueInk:enamel,0,0,0,width,tall,depth);
    if(typeof document!=='undefined'){
      const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.ceil(768*tall/width);
      const context=canvas.getContext('2d');
      if(context){
        const h=canvas.height;
        context.textAlign='center';context.textBaseline='middle';context.fillStyle=dark?'#fff9eb':'#164f5a';
        context.font=`750 ${Math.round(h*(subtitle ? .455 : .62))}px system-ui, sans-serif`;
        context.fillText(text,384,h*(subtitle ? .39 : .51),700);
        if(subtitle){context.fillStyle=dark?'#d8f3f4':'#79624d';context.font=`650 ${Math.round(h*.223)}px system-ui, sans-serif`;context.fillText(subtitle,384,h*.77,695);}
        const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;textures.add(texture);
        const faceMaterial=basic(0xffffff,{map:texture,transparent:true,toneMapped:false});
        mesh(sign,name+'Text',unitPlane,faceMaterial,0,0,depth/2+.002,width,tall,1);
        if(doubleSided)mesh(sign,name+'TextBack',unitPlane,faceMaterial,0,0,-depth/2-.002,width,tall,1).rotation.y=Math.PI;
      }
    }
    return sign;
  }
  function profile(points,depth){
    const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const point of points.slice(1))shape.lineTo(...point);shape.closePath();
    const geo=geometry(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}));geo.translate(0,0,-depth/2);return geo;
  }
  // Sand paths and native grasses share one terrain surface.
  const lawnPositions=[],lawnIndices=[],lawnColumns=128,lawnRows=80,lawnVertexIds=new Map();
  const parkBounds=MINING_INSTALLATION.park.bounds,lawnX=(parkBounds.minX+parkBounds.maxX)/2,lawnZ=(parkBounds.minZ+parkBounds.maxZ)/2;
  const lawnRadiusX=(parkBounds.maxX-parkBounds.minX)/2-.20,lawnRadiusZ=(parkBounds.maxZ-parkBounds.minZ)/2-.18;
  const lawnInside=([x,z])=>Math.abs((x-lawnX)/lawnRadiusX)**6+Math.abs((z-lawnZ)/lawnRadiusZ)**6<=1;
  function lawnVertex([x,z]){const key=x.toFixed(6)+','+z.toFixed(6),known=lawnVertexIds.get(key);if(known!==undefined)return known;const id=lawnPositions.length/3;lawnPositions.push(x-origin.x,height(x,z)-origin.y+.008,z-origin.z);lawnVertexIds.set(key,id);return id;}
  function lawnTriangle(points){
    const clipped=[];for(let i=0;i<3;i++){
      const a=points[i],b=points[(i+1)%3],inside=lawnInside(a);if(inside)clipped.push(a);
      if(inside!==lawnInside(b)){let lo=0,hi=1;for(let step=0;step<20;step++){const t=(lo+hi)/2,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];if(lawnInside(p)===inside)lo=t;else hi=t;}const t=(lo+hi)/2;clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
    }
    for(let i=1;i<clipped.length-1;i++){const a=clipped[0],b=clipped[i],c=clipped[i+1];if(Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))>1e-10)lawnIndices.push(lawnVertex(a),lawnVertex(b),lawnVertex(c));}
  }
  for(let col=0;col<lawnColumns;col++)for(let row=0;row<lawnRows;row++){
    const left=lawnX-lawnRadiusX+col/lawnColumns*2*lawnRadiusX,right=lawnX-lawnRadiusX+(col+1)/lawnColumns*2*lawnRadiusX,front=lawnZ-lawnRadiusZ+row/lawnRows*2*lawnRadiusZ,back=lawnZ-lawnRadiusZ+(row+1)/lawnRows*2*lawnRadiusZ;
    lawnTriangle([[left,front],[left,back],[right,front]]);lawnTriangle([[left,back],[right,back],[right,front]]);
  }
  const plantingBeds=[[-21.4,28.0,3.15,1.50],[-23.35,31.2,1.32,2.6],[-19.3,37.0,3.0,1.4],[-13.1,38.1,3.5,1.0],[-6.15,36.7,1.6,2.35],[-7.35,28.25,2.7,1.6]];
  function plantingAt(x,z){
    let cover=0;
    for(const [cx,cz,rx,rz] of plantingBeds){
      const distance=Math.hypot((x-cx)/rx,(z-cz)/rz);
      cover=Math.max(cover,1-THREE.MathUtils.smoothstep(distance,.45,1.23));
    }
    return cover;
  }
  const beachColor=terrainColor?.isColor ? terrainColor : new THREE.Color(0xe8dbbc);
  const sandTint=new THREE.Color(0xffffff),duneTint=new THREE.Color(0x87c9aa),reedTint=new THREE.Color(0xb5dfaf),groundColor=new THREE.Color();
  const lawnColors=[];
  for(let i=0;i<lawnPositions.length;i+=3){
    const x=lawnPositions[i]+origin.x,z=lawnPositions[i+2]+origin.z;
    const edge=Math.pow(Math.abs((x-lawnX)/lawnRadiusX),6)+Math.pow(Math.abs((z-lawnZ)/lawnRadiusZ),6);
    const grain=.5+.5*Math.sin(x*2.73+Math.sin(z*1.2))*Math.sin(z*2.31);
    const cover=plantingAt(x,z)*(1-THREE.MathUtils.smoothstep(edge,.66,1));
    groundColor.copy(sandTint).lerp(duneTint,cover).lerp(reedTint,cover*grain*.32);
    // Soft soil below the raised beds is baked into the shared sand tint.
    for(const bed of MINING_INSTALLATION.planters){
      const distanceSquared=(x-bed.x)**2+(z-bed.z)**2;
      if(distanceSquared<2)groundColor.multiplyScalar(.61+.39*THREE.MathUtils.smoothstep(distanceSquared,0,(bed.radius+.46)**2));
    }
    lawnColors.push(groundColor.r,groundColor.g,groundColor.b);
  }
  const lawnGeometry=geometry(new THREE.BufferGeometry());lawnGeometry.setAttribute('position',new THREE.Float32BufferAttribute(lawnPositions,3));lawnGeometry.setAttribute('color',new THREE.Float32BufferAttribute(lawnColors,3));lawnGeometry.setIndex(lawnIndices);lawnGeometry.computeVertexNormals();
  const lawnMaterial=material(0xffffff,{vertexColors:true,roughness:1,flatShading:false});
  lawnMaterial.color=beachColor;
  const lawn=mesh(root,'OseyBitcoinParkLawn',lawnGeometry,lawnMaterial,0,0,0);lawn.userData.groundOffset=.008;
  const paths=group(root,'OseyBitcoinParkPaths');
  function curve(points,closed=false){return new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),closed,'centripetal');}
  function ribbon(name,route,width,mat,offset=.035,lateral=0){
    const positions=[],indices=[],uv=[],steps=72,across=Math.max(1,Math.ceil(width/.20)),stride=across+1;
    let travel=0,previous=null;
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=route.getPoint(t),d=route.getTangent(t),length=Math.hypot(d.x,d.z)||1,nx=-d.z/length,nz=d.x/length;
      if(previous)travel+=p.distanceTo(previous);previous=p;
      // Width subdivisions keep the middle of the path above curved terrain.
      for(let side=0;side<=across;side++){const distance=lateral+(side/across-.5)*width,x=p.x+nx*distance,z=p.z+nz*distance;positions.push(x-origin.x,height(x,z)-origin.y+offset,z-origin.z);if(mat===deck)uv.push((distance+.6)/.92,travel/2.8);}
      if(i<steps)for(let side=0;side<across;side++){const a=i*stride+side,b=a+1,c=a+stride,d=c+1;indices.push(a,b,c,b,d,c);}
    }
    const geo=geometry(new THREE.BufferGeometry());geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
    if(uv.length)geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const item=mesh(paths,name,geo,mat,0,0,0);item.userData.oseyParkPath=true;item.userData.groundOffset=offset;return item;
  }
  const entry=MINING_INSTALLATION.park.entry,candidatePoint=MINING_INSTALLATION.candidate;
  const {nodes:nodePoints}=MINING_INSTALLATION;
  const networkX=nodePoints.reduce((sum,point)=>sum+point.x,0)/nodePoints.length;
  const networkZ=nodePoints.reduce((sum,point)=>sum+point.z,0)/nodePoints.length;
  const workRoute=curve([[MINING_SITE.x,MINING_SITE.z],[-19.1,31.1],[-18.3,30.95],[-17.3,31.15],[candidatePoint.x,candidatePoint.z]]);
  const gardenRoute=curve([[candidatePoint.x,candidatePoint.z],[-15.2,30.8],[-12.5,30.1],[-10.3,30.8],[-9.5,32.5]]);
  const chainRoute=curve([[-9.5,32.5],[-10.5,34.6],[-12.3,35.5],[-14.5,35.6],[-16,37]]);
  const entryRoute=curve([[entry.x,entry.z-.1],[-15.3,28],[-17.0,29.8],[-19.3,30.7]]);
  const pavilionRoute=curve([[-20.0,32],[-21.1,33],[-21.8,34.3],[-22,35.5]]);
  const orbitPoints=(radius,phase=0)=>Array.from({length:24},(_,i)=>[networkX+Math.cos(phase+i*Math.PI/12)*radius,networkZ+Math.sin(phase+i*Math.PI/12)*radius]);
  [entryRoute,workRoute,gardenRoute,chainRoute,pavilionRoute].forEach((route,index)=>{
    ribbon('OseyBitcoinParkPaving'+index,route,index===0?2.16:1.3,deck,.035+index*.001);
    if(index===0)ribbon('OseyBitcoinParkInsetLight0',route,.056,blueInk,.055,-.83);
  });

  const entrance=place(root,'OseyBitcoinParkEntrance',entry.x,entry.z);
  const craft=createParkCraft(THREE,{mesh,profile,rounded,unitBox,unitCylinder,unitSphere,unitOctahedron,seaBlue,porcelain,gold,driftwood,warmWhite});
  craft.portal(entrance);
  const parkSign=board(entrance,'OseyBitcoinParkSign','달빛파크',0,3.63,0,3.65,.55,{subtitle:'BITCOIN OBSERVATORY',doubleSided:true,depth:.25,dark:true});
  parkSign.rotation.y=Math.PI;

  const pavilionLayout=MINING_INSTALLATION.pavilion;
  const pavilion=place(root,'OseyMiningPavilion',pavilionLayout.x,pavilionLayout.z);
  const pavilionGround=height(pavilionLayout.x,pavilionLayout.z);
  const roofHalfWidth=2.19;
  const roofHeight=x=>{
    const t=(x+roofHalfWidth)/(2*roofHalfWidth);
    return 2.58+.71*Math.sin(t*Math.PI)+.13*t;
  };
  const roofEdge=Array.from({length:33},(_,index)=>{
    const x=-roofHalfWidth+index*roofHalfWidth/16;
    return [x,roofHeight(x)];
  });
  const roofBand=(top,bottom,depth)=>profile([
    ...roofEdge.map(([x,y])=>[x,y+top]),
    ...roofEdge.slice().reverse().map(([x,y])=>[x,y+bottom]),
  ],depth);
  for(const point of pavilionLayout.posts){
    const post=place(root,'OseyMiningPavilionPost',point.x,point.z);
    const eaveTop=roofHeight(point.x-pavilionLayout.x)-.11;
    const postHeight=eaveTop+pavilionGround-height(point.x,point.z);
    mesh(post,'OseyMiningPavilionPostShoe',unitCylinder,seaBlue,0,.117,0,.17,.234,.17);
    box(post,'OseyMiningPavilionPostColumn',driftwood,0,postHeight/2,0,.145,postHeight,.16).castShadow=true;
    craft.repeat(post,'OseyMiningPavilionPostInset',unitCylinder,gold,[.234,.302,postHeight-.207].map(y=>[0,y,0,.123,.041,.123]));
  }
  const canopy=mesh(pavilion,'OseyMiningPavilionCanopy',roofBand(0,-.145,3.36),porcelain,0,0,0);canopy.castShadow=true;canopy.userData.oseyParkRoof=true;
  const roofSkin=roofBand(.037,.003,3.39);
  mesh(pavilion,'OseyMiningPavilionRoofSkin',roofSkin,seaBlue,0,0,0).userData.oseyParkRoof=true;
  const fascia=roofBand(.048,-.014,.034);
  craft.canopy(pavilion,fascia,roofHeight);
  const workSign=board(pavilion,'OseyMiningWorkSign','비트코인 박물관',0,2.65,-1.42,2.12,.44,{subtitle:'BITCOIN MUSEUM'});
  workSign.rotation.y=Math.PI;workSign.userData.oseyMiningInfo='work';
  workSign.traverse(object=>{if(object.isMesh)object.userData.oseyParkRoof=true;});
  const plinthPoint=MINING_INSTALLATION.pavilion.plinth,plinth=place(root,'OseyMiningPavilionCabinet',plinthPoint.x,plinthPoint.z);
  box(plinth,'OseyMiningPavilionWelcomePlinth',limestone,0,.27,0,.42,.54,.37);
  box(plinth,'OseyParkCabinetTop',seaBlue,0,.56,0,.46,.048,.40);
  board(plinth,'OseyMiningWorkEmblem','₿',0,.34,-.192,.24,.26,{depth:.02,dark:true}).rotation.y=Math.PI;
  const museum=createMuseumInstallation(THREE,{root,place,group,mesh,box,rounded,board,craft,gold,unitBox,unitCylinder,unitSphere,limestone,porcelain,seaBlue,driftwood,blueInk,woodInk,warmWhite});

  // Salt-tolerant dune grass softens the terrace edges. Leaves share one mesh.
  const bladePositions=[],bladeColors=[];
  const bladeTip=new THREE.Color(),bladeBase=new THREE.Color(0x357d69),bladeMid=new THREE.Color();
  for(let i=0;i<12;i++){
    const a=i*2.39996,x=Math.cos(a),z=Math.sin(a),reach=.48+(i%4)*.128,h=.52+(i%5)*.115;
    const width=.096+i%3*.021;
    const leaf=(r,w,y)=>[x*r-z*w,y,z*r+x*w];
    const base=leaf(.07,0,0),left=leaf(reach*.45,width,h*.78),right=leaf(reach*.45,-width,h*.78);
    const crease=leaf(reach*.51,0,h*.92),tip=leaf(reach,0,h*.83);
    bladePositions.push(...base,...left,...crease,...base,...crease,...right,...left,...tip,...crease,...crease,...tip,...right);
    bladeTip.setHex([0xdae896,0xa8d992,0x75c39e,0xb3d787][i%4]);
    bladeMid.copy(bladeBase).lerp(bladeTip,.53);
    for(const color of [bladeBase,bladeMid,bladeTip,bladeBase,bladeTip,bladeMid,bladeMid,bladeTip,bladeTip,bladeTip,bladeTip,bladeMid]){
      bladeColors.push(color.r,color.g,color.b);
    }
  }
  const grassGeometry=geometry(new THREE.BufferGeometry());grassGeometry.setAttribute('position',new THREE.Float32BufferAttribute(bladePositions,3));grassGeometry.setAttribute('color',new THREE.Float32BufferAttribute(bladeColors,3));grassGeometry.computeVertexNormals();
  const grass=material(0xffffff,{vertexColors:true,side:THREE.DoubleSide,roughness:1,emissive:0x718c72,emissiveIntensity:.09});
  const flowers=group(root,'OseyBitcoinParkFlowerbeds');
  const bloomPositions=[];
  for(let petal=0;petal<5;petal++){
    const angle=-petal*Math.PI*2/5;
    const petalPoint=(turn,radius,y)=>[Math.cos(angle+turn)*radius,y,Math.sin(angle+turn)*radius];
    const center=[0,.28,0],left=petalPoint(.43,.64,.55),tip=petalPoint(0,1,.40),right=petalPoint(-.43,.64,.55);
    bloomPositions.push(...center,...left,...tip,...center,...tip,...right);
  }
  const bloomGeometry=geometry(new THREE.BufferGeometry());
  bloomGeometry.setAttribute('position',new THREE.Float32BufferAttribute(bloomPositions,3));
  bloomGeometry.computeVertexNormals();
  const bloomColors=[0xff9471,0xfff8ea,0xffcc65,0xffada5];
  const blooms=[],hearts=[],foliage=[],soil=[],stems=[];
  MINING_INSTALLATION.planters.forEach(({x,z,size},index)=>{
    const bed=place(flowers,'OseyBitcoinParkFlowerbed'+index,x,z);
    const {x:bx,y:by,z:bz}=bed.position;
    mesh(bed,'OseyBitcoinParkBedRim',unitCylinder,limestone,0,.062,0,size+.08,.124,size*.78+.06);
    soil.push([bx,by+.123,bz,size,.028,size*.78]);
    foliage.push([bx,by+.134,bz,size,.23+size*.36,size*.75,[0,index*.84,0]]);
    for(let i=0;i<5;i++){
      const angle=index*.84+i*Math.PI/2,radius=.075+size*.092;
      const reach=i===4?0:size*.46;
      const flowerX=bx+Math.cos(angle)*reach,flowerZ=bz+Math.sin(angle)*reach*.75;
      const h=.143+size*.237+(i===4 ? .12 : .037*((index+i)%3));
      const base=by+.13+h;
      stems.push([flowerX,by+.13+h/2,flowerZ,.015,h,.015,[0,angle,0]]);
      blooms.push([flowerX,base,flowerZ,radius,radius*1.34,radius,[.21,angle,.16],bloomColors[(index+i)%4]]);
      hearts.push([flowerX,base+radius*.52,flowerZ,radius*.32,radius*.29,radius*.32]);
    }
  });
  craft.repeat(flowers,'OseyParkPlanterSoil',unitCylinder,driftwood,soil);
  craft.repeat(flowers,'OseyParkPlanterGrasses',grassGeometry,grass,foliage);
  craft.repeat(flowers,'OseyParkFlowerStems',unitBox,seaBlue,stems);
  craft.repeat(flowers,'OseyParkCoastalBlossoms',bloomGeometry,porcelain,blooms);
  craft.repeat(flowers,'OseyParkBlossomCenters',unitOctahedron,gold,hearts);
  const grassPatches=[[-23.6,27.95,1.35,.75],[-21.1,27.45,1.2,.50],[-23.7,32.3,.74,1.38],[-19.7,37.35,1.36,.53],[-13.05,38.0,1.22,.32],[-6.5,37.25,.88,.72],[-5.4,33.95,.52,.83],[-8.1,27.35,1.3,.48]];
  const tufts=[];
  grassPatches.forEach(([cx,cz,rx,rz],patch)=>{
    for(let i=0;i<8;i++){
      const angle=i*2.39996+patch,radius=Math.sqrt((i+.5)/8),x=cx+Math.cos(angle)*rx*radius,z=cz+Math.sin(angle)*rz*radius;
      const width=.24+(i*7+patch*3)%8*.049;
      tufts.push([x-origin.x,height(x,z)-origin.y+.014,z-origin.z,width,.26+i%3*.105,width*.87,[0,angle,0]]);
    }
  });
  craft.repeat(root,'OseyParkDuneGrasses',grassGeometry,grass,tufts);

  const network=group(root,'OseyMiningNetwork');network.userData.active=false;
  const courtPositions=[networkX-origin.x,height(networkX,networkZ)-origin.y+.047,networkZ-origin.z],courtIndices=[];
  const courtSteps=64,courtRings=18;
  for(let ring=1;ring<=courtRings;ring++)for(let i=0;i<courtSteps;i++){
    const a=i/courtSteps*Math.PI*2,radius=2.86*ring/courtRings;
    const x=networkX+Math.cos(a)*radius,z=networkZ+Math.sin(a)*radius;
    courtPositions.push(x-origin.x,height(x,z)-origin.y+.047,z-origin.z);
    const current=1+(ring-1)*courtSteps+i,next=1+(ring-1)*courtSteps+(i+1)%courtSteps;
    if(ring===1)courtIndices.push(0,next,current);
    else courtIndices.push(current-courtSteps,next-courtSteps,current,next-courtSteps,next,current);
  }
  const courtGeometry=geometry(new THREE.BufferGeometry());courtGeometry.setAttribute('position',new THREE.Float32BufferAttribute(courtPositions,3));courtGeometry.setIndex(courtIndices);courtGeometry.computeVertexNormals();
  const court=mesh(network,'OseyParkNetworkCourt',courtGeometry,porcelain,0,0,0);court.userData.oseyParkPath=true;court.userData.groundOffset=.047;
  ribbon('OseyParkNetworkCompass',curve(orbitPoints(2.74),true),.066,woodInk,.062);
  const courtCrown=group(network,'OseyParkCourtCrown',networkX-origin.x,height(networkX,networkZ)-origin.y+2.88,networkZ-origin.z);
  const crownSection=[[2.30,-.06],[2.36,-.115],[2.56,-.115],[2.61,-.064],[2.61,.083],[2.57,.126],[2.32,.126],[2.28,.071],[2.30,-.06]];
  const crownGeometry=geometry(new THREE.LatheGeometry(crownSection.map(([radius,y])=>new THREE.Vector2(radius,y)),72));
  mesh(courtCrown,'OseyParkCourtCrownBand',crownGeometry,seaBlue,0,0,0);
  const crownLip=mesh(courtCrown,'OseyParkCourtCrownLip',unitRing,porcelain,0,.118,0,2.57,2.57,1.6);
  crownLip.rotation.x=-Math.PI/2;
  const crownLight=mesh(courtCrown,'OseyParkCourtCrownLight',unitRing,warmWhite,0,-.108,0,2.365,2.365,1.1);
  crownLight.rotation.x=-Math.PI/2;
  craft.compass(courtCrown);
  // The raised frame uses existing node footprints, keeping all approaches open.
  for(const index of [0,2,4,6]){
    const point=nodePoints[index];
    const support=place(network,'OseyParkCourtCrownSupport',point.x,point.z);
    support.rotation.y=-index*Math.PI/4;
    const top=2.88+height(networkX,networkZ)-height(point.x,point.z);
    const lean=Math.atan2(.15,top),length=Math.hypot(.15,top);
    mesh(support,'OseyParkCourtCrownPost',unitCylinder,driftwood,.10,top/2,0,.069,length,.069).rotation.z=lean;
    box(support,'OseyParkCourtCrownInlay',porcelain,.032,top/2,0,.012,length-.16,.044).rotation.z=lean;
  }
  const nodes=[],verificationTargets=[],verificationChecks=new Map();
  const checkShape=profile([[-.10,.006],[-.074,.037],[-.027,-.011],[.070,.091],[.101,.061],[-.027,-.074]],.012);
  const checkFace=basic(0xccffdd,{toneMapped:false});
  MINING_INSTALLATION.nodes.forEach((point,index)=>{
    const node=place(network,'OseyMiningNodeStructure'+index,point.x,point.z);
    node.rotation.y=-index*Math.PI/4;
    mesh(node,'OseyMiningNodeFoot',unitCylinder,limestone,0,.08,0,.28,.16,.28);
    mesh(node,'OseyParkTransceiverMount',unitCylinder,driftwood,0,.17,0,.245,.025,.245);
    for(const x of [-.14,.14])box(node,'OseyParkTransceiverFin',porcelain,x,.52,.025,.076,.77,.18).rotation.z=x*.8;
    const lens=mesh(node,'OseyMiningNode'+index,unitOctahedron,material(0xa5cee0,{emissive:BLUE,emissiveIntensity:.30}),0,.71,0,.137,.245,.137);lens.userData.oseyMiningNode=true;lens.userData.validated=false;nodes.push(lens);
    mesh(node,'OseyParkTransceiverHalo',unitRing,seaBlue,0,.71,0,.205,.205,.205).rotation.y=Math.PI/2;
    mesh(node,'OseyParkTransceiverGroundRing',unitRing,warmWhite,0,.188,0,.235,.235,.235).rotation.x=-Math.PI/2;
    const verificationLabel=VERIFICATION_LABELS.get(point.id);
    if(verificationLabel){
      node.userData.oseyBlockVerificationNode=point.id;
      verificationTargets.push(node);
      const marker=group(node,'OseyParkVerificationMarker-'+point.id);
      marker.rotation.y=-node.rotation.y;
      board(marker,'OseyParkVerificationLabel-'+point.id,verificationLabel,0,1.045,0,.52,.215,{doubleSided:true,dark:true});
      const checked=group(marker,'OseyParkVerificationCheck-'+point.id,0,1.326,0);
      checked.visible=false;
      mesh(checked,'OseyParkVerificationBadge',unitCylinder,blueInk,0,0,0,.151,.056,.151).rotation.x=Math.PI/2;
      mesh(checked,'OseyParkVerificationBadgeRing',unitRing,checkFace,0,0,0,.15,.15,2);
      for(const side of [-1,1])mesh(checked,'OseyParkVerificationTick',checkShape,checkFace,0,0,.033*side).rotation.y=side===1?0:Math.PI;
      verificationChecks.set(point.id,checked);
    }
  });
  const nodeInfo=place(network,'OseyMiningGardenSignpost',networkX,networkZ-1.24);
  const nodesSign=board(nodeInfo,'OseyMiningNodesSign',INFO_LABELS.nodes,0,.092,0,1.48,.32,{subtitle:'3 노드 검증',depth:.027});
  nodesSign.userData.stageLabel='3 노드 검증';
  nodesSign.rotation.set(-Math.PI/2,0,Math.PI);nodesSign.userData.oseyMiningInfo='nodes';


  const workMarker=place(paths,'OseyParkStageAnchor1',-18.67,30.98);
  const workStage=board(workMarker,'OseyParkStage1','1 채굴 · 작업증명',0,.076,0,1.35,.30,{depth:.022,dark:true});
  workStage.rotation.set(-Math.PI/2,0,Math.PI);

  const candidate=place(network,'OseyMiningCandidatePedestal',candidatePoint.x,candidatePoint.z);
  mesh(candidate,'OseyMiningCandidateFoot',unitCylinder,limestone,0,.105,0,.51,.21,.51);
  const stem=box(candidate,'OseyMiningCandidateStem',seaBlue,0,.48,0,.59,.66,.59);stem.rotation.y=Math.PI/4;
  mesh(candidate,'OseyMiningCandidateTop',unitCylinder,porcelain,0,.83,0,.46,.10,.46);
  mesh(candidate,'OseyParkCandidateAperture',unitRing,cyan,0,.888,0,.35,.35,.35).rotation.x=-Math.PI/2;
  const block=rounded(candidate,'OseyMiningFoundBlock',gold,0,1.16,0,.52,.48,.52);block.visible=false;
  const relayStage=board(candidate,'OseyParkStage2','2 전파',0,.48,-.43,.53,.24,{subtitle:'시범 신호',depth:.022,dark:true});
  relayStage.rotation.y=Math.PI;
  const candidateStatus=mesh(candidate,'OseyMiningCandidateStatus',unitRing,material(0x89c8da,{emissive:BLUE,emissiveIntensity:.28}),0,.45,-.295,.142,.142,.142);
  const chain=[];let chainSign=null;
  MINING_INSTALLATION.chain.forEach((point,index)=>{
    const record=place(network,'OseyMiningChainMonument'+index,point.x,point.z);
    mesh(record,'OseyMiningChainPlinth'+index,unitCylinder,limestone,0,.20,0,.495,.40,.495);
    mesh(record,'OseyParkChainSeat',unitCylinder,driftwood,0,.416,0,.397,.032,.397);
    const tablet=rounded(record,'OseyMiningChainBlock'+index,material(AMBER,{emissive:AMBER,emissiveIntensity:.20,roughness:.39,metalness:.16}),0,.76,0,.66,.66,.66);
    tablet.rotation.y=[-.16,.16,-.10][index];tablet.userData.oseyMiningChainBlock=true;tablet.userData.confirmed=false;chain.push(tablet);
    for(let row=0;row<3;row++)box(tablet,'OseyMiningChainEntry',blueInk,-.04,.17-row*.17,-.505,.58-row*.09,.045,.022);
    if(index===1){const sign=board(record,'OseyMiningChainSign',INFO_LABELS.chain,0,.245,-.401,.57,.22,{subtitle:'4 블록 연결',depth:.025});sign.rotation.y=Math.PI;sign.userData.oseyMiningInfo='chain';sign.userData.stageLabel='4 블록 연결';chainSign=sign;}
  });
  const sculpturePoint=MINING_INSTALLATION.sculpture,sculpture=place(root,'OseyBitcoinParkSculpture',sculpturePoint.x,sculpturePoint.z);
  mesh(sculpture,'OseyBitcoinParkSculpturePlinth',unitCylinder,limestone,0,.16,0,.65,.32,.65);
  mesh(sculpture,'OseyParkBeaconFoundation',unitCylinder,driftwood,0,.34,0,.55,.040,.55);
  const pillar=box(sculpture,'OseyParkBeaconSupport',porcelain,0,1.225,0,.31,1.76,.31);pillar.rotation.y=Math.PI/4;
  mesh(sculpture,'OseyParkBeaconSupportInlay',unitRing,warmWhite,0,.372,0,.51,.51,.51).rotation.x=-Math.PI/2;
  for(const [y,radius,thickness] of [[.418,.348,.112],[.515,.266,.082],[2.01,.272,.153]]){
    mesh(sculpture,'OseyParkBeaconCollar',unitCylinder,seaBlue,0,y,0,radius,thickness,radius);
  }
  const orbit=group(sculpture,'OseyParkBeaconOrbit',0,3.29,0);
  const mainOrbit=mesh(orbit,'OseyParkBeaconMeridian',unitRing,seaBlue,0,0,0,1.23,1.27,1.55);mainOrbit.rotation.y=-.41;mainOrbit.rotation.z=-.21;
  const latitude=mesh(orbit,'OseyParkBeaconLatitude',unitRing,gold,0,.08,0,1.25,1.21,1.55);latitude.rotation.set(.52,.53,.22);
  const inlay=mesh(orbit,'OseyParkBeaconOrbitLight',unitRing,warmWhite,0,0,.014,1.16,1.22,1.00);inlay.rotation.copy(mainOrbit.rotation);
  const kinetic=group(orbit,'OseyBitcoinParkKineticLogo');kinetic.rotation.y=Math.PI-.15;
  const bitcoinShape=new THREE.Shape();bitcoinShape.moveTo(-.38,-.55);bitcoinShape.lineTo(-.38,.55);bitcoinShape.lineTo(.05,.55);bitcoinShape.bezierCurveTo(.61,.55,.65,.08,.29,.02);bitcoinShape.bezierCurveTo(.76,-.03,.66,-.55,.06,-.55);bitcoinShape.closePath();
  const upper=new THREE.Path();upper.moveTo(-.10,.34);upper.lineTo(.03,.34);upper.bezierCurveTo(.30,.34,.30,.12,.03,.12);upper.lineTo(-.10,.12);upper.closePath();bitcoinShape.holes.push(upper);
  const lower=new THREE.Path();lower.moveTo(-.10,-.08);lower.lineTo(.06,-.08);lower.bezierCurveTo(.35,-.08,.35,-.34,.06,-.34);lower.lineTo(-.10,-.34);lower.closePath();bitcoinShape.holes.push(lower);
  const bitcoinGeometry=geometry(new THREE.ExtrudeGeometry(bitcoinShape,{depth:.15,bevelEnabled:true,bevelThickness:.035,bevelSize:.025,bevelSegments:2,curveSegments:12}));bitcoinGeometry.translate(0,0,-.075);
  mesh(kinetic,'OseyBitcoinParkBitcoinMark',bitcoinGeometry,gold,0,0,-.06,1.39,1.42,1.0).castShadow=true;
  for(const x of [-.34,-.08])box(kinetic,'OseyBitcoinParkBitcoinStroke',gold,x,0,-.06,.075,1.95,.17);

  // Flush LED inlays explain the route without adding overhead cables or
  // blocking the garden. One draw per strip and four shared-geometry signals
  // per stage keeps the effect light enough for a mobile visitor.
  const validationRoute=curve(orbitPoints(2.5,Math.PI),true);
  const broadcastRoute=curve([[candidatePoint.x,candidatePoint.z],[-14.6,31.9],[-13.2,32.1],[-12,32.5]]);
  const confirmationRoute=curve([[-11.27,34.27],[-12.4,35.3],[-14.2,35.9],...MINING_INSTALLATION.chain.map(point=>[point.x,point.z])]);
  const ledRoutes=[['work',workRoute,BLUE],['broadcast',broadcastRoute,BLUE],['validation',validationRoute,BLUE],['confirmation',confirmationRoute,AMBER]].map(([stage,route,color])=>{
    const mat=stage==='work'?blueLight:stage==='confirmation'?goldLight:material(color,{emissive:color,emissiveIntensity:.12,roughness:.45});
    const strip=ribbon('OseyParkLED-'+stage,route,.112,mat,.072);strip.userData.active=false;strip.userData.stage=stage;
    const signals=Array.from({length:4},(_,index)=>{
      const signal=mesh(network,'OseyParkLEDSignal-'+stage+'-'+index,unitSphere,stage==='confirmation'?warmWhite:cyan,0,0,0,.065,.032,.19);
      signal.userData.oseyParkLEDSignal=true;signal.userData.stage=stage;signal.visible=false;return signal;
    });
    return {stage,route,strip,signals};
  });

  const peerLinks=MINING_INSTALLATION.nodes.map((_,index)=>[index,(index+1)%MINING_INSTALLATION.nodes.length]);
  peerLinks.push([0,3],[2,5],[4,7],[6,1]);
  peerLinks.forEach(([from,to],index)=>{
    const point=MINING_INSTALLATION.nodes[from],target=MINING_INSTALLATION.nodes[to],heightOffset=.068+index*.001;
    const start=new THREE.Vector3(point.x-origin.x,height(point.x,point.z)-origin.y+heightOffset,point.z-origin.z);
    const end=new THREE.Vector3(target.x-origin.x,height(target.x,target.z)-origin.y+heightOffset,target.z-origin.z);
    const delta=end.clone().sub(start),middle=start.clone().add(end).multiplyScalar(.5);
    const link=mesh(network,'OseyParkPeerLink'+index,unitCylinder,index<8?blueLight:cyan,middle.x,middle.y,middle.z,.027,delta.length(),.027);
    link.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    link.userData.oseyParkPeerLink=true;link.userData.from=from;link.userData.to=to;
  });

  const infoTargets=[workSign,nodesSign,chainSign,...museum.getInfoTargets()].filter(Boolean);
  let confirmationUntil=-Infinity;
  return {
    getBlockVerificationTargets(){return verificationTargets;},
    setBlockVerification(results=[]){
      for(const [nodeId,check] of verificationChecks){
        check.visible=results.some(result=>result?.nodeId===nodeId&&result.verdict==='valid');
      }
    },
    update(progress,phase,clock,reduced){
      museum.update(clock,reduced);
      const active=progress>=0&&progress<1;network.userData.active=active;
      const demoStages=['work','broadcast','validation','confirmation'];
      const demoStage=active?null:demoStages[reduced?0:Math.floor(((clock%16)+16)%16/4)];network.userData.demoStage=demoStage;
      block.visible=active&&(phase==='found'||phase==='validate');
      candidateStatus.material.emissiveIntensity=block.visible?.68:.24;
      kinetic.rotation.y=Math.PI-.15+(reduced?0:Math.sin(clock*.24)*.24);
      for(let i=0;i<nodes.length;i++){
        const validated=phase==='validate'&&progress>=.86+.12*((i*3)%8)/8;
        nodes[i].userData.validated=validated;nodes[i].material.color.setHex(validated?BLUE:0xa5cee0);nodes[i].material.emissiveIntensity=validated?.95:phase==='found'?.42:.28;
      }
      if(phase==='validate'&&progress>=.992)confirmationUntil=clock+3;
      for(let i=0;i<chain.length;i++){const confirmed=clock<confirmationUntil||(phase==='validate'&&progress>=.972+i*.010);chain[i].userData.confirmed=confirmed;chain[i].material.emissiveIntensity=confirmed?.68:.20;}
      for(const circuit of ledRoutes){
        const lit=active&&(circuit.stage==='work'?phase==='work':circuit.stage==='broadcast'?phase==='found'||phase==='validate'&&progress<.91:circuit.stage==='validation'?phase==='validate':phase==='validate'&&progress>=.972);
        circuit.strip.userData.active=lit;
        circuit.strip.material.emissiveIntensity=lit?1.35:!active&&circuit.stage===demoStage?.52:.24;
        for(let i=0;i<circuit.signals.length;i++){
          const signal=circuit.signals[i];signal.visible=lit&&!reduced;if(!signal.visible)continue;
          const along=((clock*.26+i/circuit.signals.length)%1+1)%1,p=circuit.route.getPoint(along),tangent=circuit.route.getTangent(along);
          signal.position.set(p.x-origin.x,height(p.x,p.z)-origin.y+.10,p.z-origin.z);signal.rotation.y=Math.atan2(tangent.x,tangent.z);
        }
      }
    },
    getInfoTargets(){return infoTargets;},
    getInfoInteraction(position){
      if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return null;
      let nearest=null,distance=Infinity;
      for(const point of MINING_INSTALLATION.info){const value=Math.hypot(position.x-point.x,position.z-point.z);if(value<=point.radius&&value<distance){nearest=point;distance=value;}}
      return nearest?{type:'mining-info',id:nearest.id,label:INFO_LABELS[nearest.id]}:null;
    },
    dispose(){craft.dispose();for(const texture of textures)texture.dispose();},
  };
}
