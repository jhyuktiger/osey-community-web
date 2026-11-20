import { SLED_COURSE } from './sled-course.js';
import { SLED_RACE } from './sled-race.js';
import { SLED_DECK_HEIGHT, SLED_GRIP_X, SLED_GRIP_Y, SLED_GRIP_Z, SLED_SEAT_HEIGHT } from './chibi-sled.js';

/** Cedar sleds and boundary markers follow the shared dune field. */
export function createSledSite(THREE, { scene, mesh, box, cylinder, material, basic, groundHeightAt, sandColor, registerTexture }) {
  const start = SLED_COURSE.start;
  const cedar = material(0xc98756, { roughness: .62 });
  const edge = material(0x794832);
  const seatColors = [material(0x32847f), material(0xa25242)];
  const rope = material(0xe7c28e);
  const runner = material(0x527475, { roughness: .51, metalness: .15 });
  let fadedAt = null;

  function railTube(points, radius, mat, group) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, radius, 6, false), mat, group);
  }
  function buildSled(parent, seatColor) {
    const deck = new THREE.Group(); parent.add(deck);
    const shell = new THREE.Shape();
    shell.moveTo(-.30, -.43); shell.lineTo(.30, -.43); shell.quadraticCurveTo(.35, -.43, .35, -.32);
    shell.lineTo(.34, .43); shell.quadraticCurveTo(.27, .60, 0, .64); shell.quadraticCurveTo(-.27, .60, -.34, .43);
    shell.lineTo(-.35, -.32); shell.quadraticCurveTo(-.35, -.43, -.30, -.43);
    const deckGeo = new THREE.ExtrudeGeometry(shell, { depth: .034, bevelThickness: .013, bevelSize: .012, bevelSegments: 2, steps: 1, curveSegments: 7 });
    deckGeo.rotateX(Math.PI / 2); deckGeo.translate(0, SLED_DECK_HEIGHT - .015, 0);
    mesh(deckGeo, cedar, deck);
    box(.59, .09, .44, seatColor, deck, 0, SLED_SEAT_HEIGHT - .045, -.16);
    for (const side of [-1, 1]) {
      railTube([
        new THREE.Vector3(side * .245, .035, -.42), new THREE.Vector3(side * .25, .018, -.29),
        new THREE.Vector3(side * .25, .018, .42), new THREE.Vector3(side * .23, .13, .60),
      ], .025, runner, deck);
      railTube([
        new THREE.Vector3(side * .29, .10, -.28), new THREE.Vector3(side * SLED_GRIP_X, SLED_GRIP_Y - .018, SLED_GRIP_Z - .061),
        new THREE.Vector3(side * SLED_GRIP_X, SLED_GRIP_Y - .010, SLED_GRIP_Z + .062), new THREE.Vector3(side * .29, .103, .44),
      ], .018, rope, deck);
      const handle = cylinder(.031, .031, .118, 8, edge, deck, side * SLED_GRIP_X, SLED_GRIP_Y, SLED_GRIP_Z);
      handle.rotation.x = Math.PI / 2;
    }
    return deck;
  }
  function positionAt(group, x, z) { group.position.set(x, groundHeightAt(x, z), z); }
  function flag(x, z, scale) {
    const group = new THREE.Group(); scene.add(group); positionAt(group, x, z); group.scale.setScalar(scale);
    cylinder(.035, .052, 1.12, 7, edge, group, 0, .56, 0);
    const cloth = new THREE.BufferGeometry();
    cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.08, 0, .43, .96, .055, 0, .81, 0], 3)); cloth.computeVertexNormals();
    const mat = material(0x32847f, { side: THREE.DoubleSide });
    mesh(cloth, mat, group); return group;
  }
  const {minX,maxX,finishZ,starts}=SLED_RACE;
  for(const x of [minX-.65,maxX+.65]) {
    flag(x,start.z,1.16);
    flag(x,finishZ,1.32);
  }
  // A line across the hill marks the finish. The slope itself has no fixed tracks.
  const finishStripe=material(0xf3d7a7,{side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const finishMesh=new THREE.BufferGeometry(),finishVertices=[],finishFaces=[];
  for(let i=0;i<=40;i++) {
    const x=minX+(maxX-minX)*i/40;
    for(const offset of [-.09,.09])finishVertices.push(x,groundHeightAt(x,finishZ+offset)+.017,finishZ+offset);
    if(i<40){const index=i*2;finishFaces.push(index,index+1,index+2,index+1,index+3,index+2);}
  }
  finishMesh.setAttribute('position',new THREE.Float32BufferAttribute(finishVertices,3));
  finishMesh.setIndex(finishFaces);finishMesh.computeVertexNormals();
  mesh(finishMesh,finishStripe).name='dune-sled-finish-line';
  const sign = new THREE.Group(); sign.name = 'dune-sled-sign'; scene.add(sign);
  positionAt(sign, minX-.68, start.z+1.45);
  cylinder(.058, .071, 1.25, 8, edge, sign, -.51, .625, 0);
  cylinder(.058, .071, 1.25, 8, edge, sign, .51, .625, 0);
  box(1.42, .51, .083, edge, sign, 0, 1.12, 0);
  const signCanvas = document.createElement('canvas'); signCanvas.width = 448; signCanvas.height = 160;
  const ctx = signCanvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e8c397'; ctx.fillRect(0, 0, 448, 160);
    ctx.strokeStyle = '#a57d5b'; ctx.lineWidth = 4; ctx.strokeRect(11, 11, 426, 138);
    ctx.fillStyle = '#255554'; ctx.font = '700 50px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('모래언덕 썰매장', 224, 82, 404);
    const texture = registerTexture(new THREE.CanvasTexture(signCanvas)); texture.colorSpace = THREE.SRGBColorSpace;
    const ink = basic(0xffffff, { map: texture });
    mesh(new THREE.PlaneGeometry(1.39, .48), ink, sign, 0, 1.12, .043);
    const back = mesh(new THREE.PlaneGeometry(1.39, .48), ink, sign, 0, 1.12, -.043); back.rotation.y = Math.PI;
  }

  const maxTrailPoints=27;
  const dustGeo = new THREE.IcosahedronGeometry(.077, 0);
  const sleds=seatColors.map(seatColor=>{
    const group=new THREE.Group();scene.add(group);
    const deck=buildSled(group,seatColor);
    const paint=basic(sandColor.clone().multiplyScalar(.75),{
      transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    });
    const geometry=new THREE.BufferGeometry();
    const buffer=new THREE.Float32BufferAttribute(new Float32Array((maxTrailPoints-1)*12*3),3);
    buffer.setUsage(THREE.DynamicDrawUsage);geometry.setAttribute('position',buffer);geometry.setDrawRange(0,0);
    const trail=mesh(geometry,paint);trail.frustumCulled=false;
    const particles=Array.from({length:8},()=>{
      const dust=mesh(dustGeo,basic(0xe9cfaa,{transparent:true,opacity:0,depthWrite:false}));
      dust.visible=false;
      return dust;
    });
    return {group,deck,trail,buffer,particles,points:[],trackAt:0};
  });
  function parkSled(sled,slot){
    const name='dune-sled-at-start-'+slot;
    if(sled.group.visible&&sled.group.name===name)return;
    const {x,z}=starts[slot];
    sled.group.name=name;
    sled.group.visible=true;
    positionAt(sled.group,x,z);sled.group.rotation.y=Math.PI;
    sled.deck.rotation.x=Math.atan2(groundHeightAt(x,z+.25)-groundHeightAt(x,z-.25),.5);
    sled.deck.rotation.z=0;
    sled.points.length=0;sled.trail.geometry.setDrawRange(0,0);
  }
  sleds.forEach(parkSled);

  function addTrailPoint(sled,sample,elapsed) {
    const x=sample.boardX,z=sample.boardZ,previous=sled.points.at(-1);
    if(previous&&Math.hypot(x-previous.x,z-previous.z)<.23)return;
    const c=Math.cos(sample.rotation),s=Math.sin(sample.rotation);
    const runners=[-.279,-.211,.211,.279].map(offset=>{
      const px=x+offset*c,pz=z-offset*s;
      return [px,groundHeightAt(px,pz)+.018,pz];
    });
    sled.points.push({x,z,runners});
    if(sled.points.length>maxTrailPoints)sled.points.shift();
    sled.trackAt=elapsed;
    let i=0;
    const write=point=>{sled.buffer.array.set(point,i);i+=3;};
    for(let knot=1;knot<sled.points.length;knot++) {
      const a=sled.points[knot-1].runners,b=sled.points[knot].runners;
      for(const left of [0,2]){
        const right=left+1;
        write(a[left]);write(a[right]);write(b[left]);write(a[right]);write(b[right]);write(b[left]);
      }
    }
    sled.buffer.needsUpdate=true;sled.trail.geometry.setDrawRange(0,i/3);
  }
  function drawSled(sled,sample,slot,elapsed,reduced) {
    const x = sample.boardX, z = sample.boardZ;
    const {group,deck,particles}=sled;
    group.name='dune-sled-in-motion-'+slot;
    positionAt(group,x,z);
    group.rotation.y=sample.phase==='board'?Math.PI:sample.rotation;
    deck.rotation.x=sample.pitch;deck.rotation.z=sample.lean*.37;
    group.visible=true;
    const running = sample.phase === 'slide' || sample.phase === 'brake' || sample.phase === 'push';
    const strength = Math.min(1, sample.velocity / 3.0);
    if(running&&strength>.07&&!reduced)addTrailPoint(sled,sample,elapsed);
    const c=Math.cos(group.rotation.y),s=Math.sin(group.rotation.y);
    for (let i = 0; i < particles.length; i++) {
      const dust = particles[i]; dust.visible = running && !reduced && strength > .07;
      if (!dust.visible) continue;
      const life = (elapsed * 2.25 + i / particles.length) % 1;
      const side = i % 2 ? 1 : -1, offset = .22 + life * .58;
      const lag=.35+life*(1+strength),px=x+side*offset*c-lag*s,pz=z-side*offset*s-lag*c;
      dust.position.set(px, groundHeightAt(px, pz) + .028 + Math.sin(life * Math.PI) * .10, pz);
      dust.scale.set(1 + life * .86, .45 + life * .27, 1 + life * 1.1);
      dust.material.opacity = .28 * (1 - life) * strength;
    }
  }
  function render(samples,mode,elapsed,reduced) {
    if(samples.length&&fadedAt!==null){sleds.forEach(parkSled);fadedAt=null;}
    sleds.forEach((sled,slot)=>{
      const sample=samples.find(value=>value.slot===slot);
      if(sample)drawSled(sled,sample,slot,elapsed,reduced);
      else {
        for(const dust of sled.particles)dust.visible=false;
        if(mode==='solo')sled.group.visible=false;
        else if(fadedAt===null||elapsed-fadedAt>=.68)parkSled(sled,slot);
      }
      sled.trail.material.color.copy(sandColor).multiplyScalar(.75);
      sled.trail.material.opacity=reduced?0:Math.max(0,.29*(1-(elapsed-sled.trackAt)/.9));
    });
    if(!samples.length&&fadedAt!==null&&elapsed-fadedAt>=.68)fadedAt=null;
  }
  function finishRide(elapsed) { fadedAt=elapsed; }
  function createGhostSled() {
    const group=new THREE.Group(),deck=sleds[0].deck.clone(true);
    const paint=basic(0xa6d3e5,{transparent:true,opacity:.32,depthWrite:false});
    deck.traverse(node=>{if(node.isMesh)node.material=paint;});
    group.name='sled-record-ghost-board';group.add(deck);group.visible=false;scene.add(group);
    return {group,deck};
  }

  return { render, finishRide, createGhostSled, getTargets:()=>[sign,...sleds.map(sled=>sled.group).filter(group=>group.visible&&group.name.startsWith('dune-sled-at-start'))] };
}
