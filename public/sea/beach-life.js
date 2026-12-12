import { createBeachCompanionAssets } from './beach-companion-assets.js';
import { CREATURE_IDS, creaturePosition, creatureClock, creatureMoving, creatureHeading, crabGait, dogGait, readCreatureMotion } from './creature-motion.js';
/** Small public beach activities. Time and action timestamps are seconds on the same clock. */
export const BEACH_LIFE_COPY = Object.freeze({
  volleyball: Object.freeze({ label: '공 굴리기', caption: '공을 톡 차서 모래 위로 굴려 보세요.' }),
  dog: Object.freeze({ label: '강아지 쓰다듬기', caption: '해변을 산책하는 웰시코기와 눈을 맞춰 보세요.' }),
  crab: Object.freeze({ label: '게에게 인사하기', caption: '작은 게가 집게발을 들어 인사해요.' }),
  sandcastle: Object.freeze({ label: '모래성 건드리기', caption: '모래성을 세 번 건드려 무너뜨려 보세요.' }),
  bonfire: Object.freeze({ label: '불가에 머물기', caption: '잠시 멈춰 모닥불의 온기를 느껴 보세요.' }),
});

export const BEACH_LIFE_ANCHORS = Object.freeze([
  { id: 'volleyball', action: 'kick', x: 3.4, z: 4.4, radius: 1.55 },
  { id: 'dog', action: 'pet', x: 3.6, z: 7, radius: 1.65 },
  { id: 'crab', action: 'greet', x: -3.5, z: 1.85, radius: 1.5 },
  { id: 'sandcastle', action: 'build', x: -5.3, z: 6.8, radius: 1.9, obstacle: .75 },
  { id: 'bonfire', action: 'warm', x: 8.1, z: 9.2, radius: 2, obstacle: .78 },
].map(item => Object.freeze(item)));
const DEFINITIONS = BEACH_LIFE_ANCHORS;
const TAU = Math.PI * 2;
const DOG_WALK_OFFSETS = [0, 1.5*Math.PI, Math.PI, .5*Math.PI];
const DOG_TROT_OFFSETS = [0, Math.PI, Math.PI, 0];
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finitePoint = point => !!point && Number.isFinite(point.x) && Number.isFinite(point.z);
// Envelopes have a flat hold between their ramps. Their input may exceed one;
// an unclamped cubic reverses sign there and can rotate the neck several turns.
const smooth = value => { const t=clamp(value,0,1);return t*t*(3-2*t); };
const shortYaw = (from,to,t) => from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*smooth(t);
function dogPathHeading(time) { return creatureHeading('dog',time); }
function dogFacing(time,event,pathTime=time) {
  const walking=dogPathHeading(pathTime),age=event?time-event.at:-1;
  if(age<0)return walking;
  const toward=event.rotation+Math.PI;
  if(age<3.2)return shortYaw(Number.isFinite(event.startYaw)?event.startYaw:dogPathHeading(event.at),toward,age/.55);
  return shortYaw(toward,walking,(age-3.2)/.8);
}

function rollEnd(definition, event, canStand) {
  let x = event.x, z = event.z;
  for (let step = 1; step <= 24; step++) {
    const nextX = event.x + Math.sin(event.rotation) * step * .09, nextZ = event.z + Math.cos(event.rotation) * step * .09;
    if (Math.hypot(nextX - definition.x, nextZ - definition.z) > 3.3 || nextZ < 1.5 || !canStand(nextX, nextZ)) break;
    x = nextX; z = nextZ;
  }
  if(Number.isFinite(event.endX)&&Number.isFinite(event.endZ)){
    const dx=event.endX-event.x,dz=event.endZ-event.z,s=Math.sin(event.rotation),c=Math.cos(event.rotation),travel=dx*s+dz*c;
    if(travel>=-1e-8 && travel<=Math.hypot(x-event.x,z-event.z)+1e-8 && Math.abs(dx*c-dz*s)<1e-8)return {x:event.endX,z:event.endZ};
  }
  return { x, z };
}

/** Sample a validated immutable roll endpoint without repeating collision work. */
export function beachBallRollPosition(time,event,end){
  const p=clamp((time-event.at)/3,0,1),roll=1-(1-p)**2;
  if(p===1)return {x:end.x,z:end.z};
  return {x:event.x+(end.x-event.x)*roll,z:event.z+(end.z-event.z)*roll};
}

/** Pure shared server/client position. Accessibility settings affect decoration, never shared reach.
 * Keep the last ball event: a settled ball stays put.
 */
export function beachLifePosition(id, time, event = null, options = {}) {
  const definition = DEFINITIONS.find(item => item.id === id);
  if (!definition) return null;
  const clock = Number.isFinite(time) ? time : 0, t = Number.isFinite(options.pathTime) ? options.pathTime : clock;
  const age = event && event.id === id && Number.isFinite(event.at) && finitePoint(event) ? clock - event.at : -1;
  const active = age >= 0;
  if (id === 'volleyball' && active && Number.isFinite(event.rotation)) {
    const end = rollEnd(definition, event, typeof options.isStandable === 'function' ? options.isStandable : () => true);
    return beachBallRollPosition(clock,event,end);
  }
  let x = definition.x, z = definition.z, hold = 0, resume = 0;
  if (id === 'dog' || id === 'crab') {
    ({x,z}=creaturePosition(id,t)); hold=id==='dog'?3.2:2.5; resume=id==='dog'?2:1.4;
  }
  if (active && hold) {
    if (age < hold) return { x: event.x, z: event.z };
    if (!Number.isFinite(options.pathTime) && age < hold + resume) { const p = smooth((age - hold) / resume); x = event.x + (x - event.x) * p; z = event.z + (z - event.z) * p; }
  }
  return { x, z };
}

/**
 * createBeachLife(THREE, {scene, groundHeightAt, isStandable})
 * update(time, dt, {mode, reduced, playerPosition})
 * getInteraction(position) -> {id,type,label,caption} | null
 * interact(id, {position, rotation?, at?, actionId?}) -> public event | false
 * applyAction(event) -> boolean; getTargets(); getPosition(id); getObstacles(); dispose().
 * getObstacles returns physical radii, without a guest's own clearance.
 */
export function createBeachLife(THREE, options) {
  const { scene } = options;
  const heightAt = typeof options.groundHeightAt === 'function' ? options.groundHeightAt : () => 0;
  const canStand = typeof options.isStandable === 'function' ? options.isStandable : () => true;
  const geometries = new Set(), materials = new Set(), geometryCache = new Map(), entities = new Map();
  const recentActions = new Set(), motion = {};
  function applyMotion(value, snapshot=false) {
    if(disposed || !value || typeof value!=='object')return false;
    // A full snapshot belongs to the app's new socket epoch. An empty room
    // may have been recreated; live packets still require newer revisions.
    if(snapshot && CREATURE_IDS.every(id=>readCreatureMotion(value[id]))){
      for(const id of CREATURE_IDS)motion[id]=readCreatureMotion(value[id]);
      return true;
    }
    let changed=false;
    for(const id of CREATURE_IDS){const next=readCreatureMotion(value[id],motion[id]?.revision??-1);if(next){motion[id]=next;changed=true;}}
    return changed;
  }
  const pathTime = (id,time=currentTime) => creatureClock(motion[id],time);
  const sampleOptions = id => motion[id]?{pathTime:pathTime(id)}:{};
  const root = new THREE.Group(); root.name = 'beach-life'; scene.add(root);
  let disposed = false, currentTime = 0, currentMode = 'sunset', reduced = false, sequence = 0;
  const geo = (key, build) => {
    if (!geometryCache.has(key)) { const value = build(); geometryCache.set(key, value); geometries.add(value); }
    return geometryCache.get(key);
  };
  const mat = (color, extra) => {
    const value = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .85, metalness: 0, flatShading: true }, extra));
    materials.add(value); return value;
  };
  const basic = (color, extra) => { const value = new THREE.MeshBasicMaterial(Object.assign({ color }, extra)); materials.add(value); return value; };
  const unitBox = geo('box', () => new THREE.BoxGeometry(1, 1, 1));
  const unitIco = geo('ico', () => new THREE.IcosahedronGeometry(1, 1));
  const unitSphere = geo('sphere', () => new THREE.SphereGeometry(1, 12, 8));
  const unitCylinder = geo('cylinder', () => new THREE.CylinderGeometry(1, 1, 1, 10));
  const unitCone = geo('cone', () => new THREE.ConeGeometry(1, 1, 7));
  function mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const item = new THREE.Mesh(geometry, material); item.position.set(x, y, z); item.scale.set(sx, sy, sz); parent.add(item); return item;
  }
  const box = (parent, material, x, y, z, sx, sy, sz) => mesh(parent, unitBox, material, x, y, z, sx, sy, sz);
  const ellipsoid = (parent, material, x, y, z, sx, sy, sz) => mesh(parent, unitIco, material, x, y, z, sx, sy, sz);
  function group(parent, name, x = 0, y = 0, z = 0) {
    const value = new THREE.Group(); value.name = name; value.position.set(x, y, z); parent.add(value); return value;
  }
  function safeHeight(x, z) { const y = heightAt(x, z); return Number.isFinite(y) ? y : 0; }
  function safePlace(entity, x, z) {
    // No creature or toy may wander onto the dock, ocean or a static obstacle.
    if (Number.isFinite(x) && Number.isFinite(z) && z >= 1.2 && canStand(x, z)) {
      entity.root.position.set(x, safeHeight(x, z), z); return true;
    }
    return false;
  }
  const sand = mat(0xd8bd87), sandLight = mat(0xe8d29f), sandShade = mat(0xb89d6c);
  const cream = mat(0xffefd0), tan = mat(0xd69854), tanDark = mat(0xae6d37), ink = mat(0x273438);
  const blue = mat(0x386f94), coral = mat(0xdc795d), crabLight = mat(0xf3a17d), brown = mat(0x77533b), stone = mat(0x8e9283);
  const pink = basic(0xe99594, { side: THREE.DoubleSide }), sparkleMaterial = basic(0xffe6a4, { transparent: true, opacity: .85, depthWrite: false });
  const triangle = geo('triangle', () => {
    const value = new THREE.BufferGeometry();
    value.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .29, -.09, 0, 0, -.19, 0], 3));
    value.computeVertexNormals(); return value;
  });
  const flagMaterial = mat(0x568ca4, { side: THREE.DoubleSide });
  const heartGeometry = geo('heart', () => {
    const shape = new THREE.Shape(); shape.moveTo(0, -.5);
    shape.bezierCurveTo(-.95, .15, -.65, .9, 0, .48);
    shape.bezierCurveTo(.65, .9, .95, .15, 0, -.5);
    return new THREE.ShapeGeometry(shape, 5);
  });

  for (const definition of DEFINITIONS) {
    const item = group(root, `beach-life-${definition.id}`);
    item.userData.oseyBeachLifeId = definition.id; item.userData.interactionRadius = definition.radius;
    const entity = { ...definition, root: item, event: null, parts: {} };
    safePlace(entity, definition.x, definition.z); entities.set(definition.id, entity);
  }
  const ball = entities.get('volleyball');
  const ballGeometry = geo('volleyball', () => {
    const indexed = new THREE.SphereGeometry(1, 18, 12);
    const value = indexed.toNonIndexed(); indexed.dispose();
    const points = value.attributes.position, colors = new Float32Array(points.count * 3);
    const palette = [new THREE.Color(0xf5edd2), new THREE.Color(0xe8b743), new THREE.Color(0x527f9a)];
    for (let i = 0; i < points.count; i += 3) {
      const phi = Math.atan2(points.getZ(i), points.getX(i));
      const panel = ((Math.floor((phi + Math.PI) / (TAU / 6) + points.getY(i) * .65) % 3) + 3) % 3;
      const color = palette[panel];
      for (let j = 0; j < 3; j++) color.toArray(colors, (i + j) * 3);
    }
    value.setAttribute('color', new THREE.BufferAttribute(colors, 3)); return value;
  });
  const ballMaterial = mat(0xffffff, { vertexColors: true, roughness: .7 });
  ball.parts.body = mesh(ball.root, ballGeometry, ballMaterial, 0, .28, 0, .28, .28, .28);
  const seamGeometry = geo('ball-seam', () => new THREE.TorusGeometry(1.002, .012, 3, 40));
  for (let i = 0; i < 3; i++) {
    const seam = mesh(ball.parts.body, seamGeometry, cream, 0, 0, 0); seam.rotation.y = i * Math.PI / 3;
  }

  const dog = entities.get('dog');
  // Pembroke silhouette: a sturdy low chest, short legs, foxy tapered muzzle,
  // broad triangular ears and two rounded haunches. Avoid a spherical snout.
  const corgiTan = mat(0xcf8b43, { flatShading:false, roughness:.92 });
  const corgiWarm = mat(0xe5aa62, { flatShading:false, roughness:.92 });
  const corgiCream = mat(0xfff7e7, { flatShading:false, roughness:.94 });
  const corgiInnerEar = mat(0xd89b91, { flatShading:false, roughness:.94 });
  const corgiInk = mat(0x253138, { flatShading:false, roughness:.5 });
  const corgiBlue = mat(0x1755e8, { flatShading:false, roughness:.85 });
  const corgiSphere=geo('corgi-smooth-sphere',()=>new THREE.SphereGeometry(1,20,14));
  const soft = (parent, material, x, y, z, sx, sy, sz, name) => {
    const part = mesh(parent, corgiSphere, material, x, y, z, sx, sy, sz);
    if (name) part.name = name;
    return part;
  };
  dog.parts.body = group(dog.root, 'beach-dog-body', 0, .30, 0);
  soft(dog.parts.body,corgiTan,0,.025,-.065,.29,.205,.53,'beach-corgi-torso');
  soft(dog.parts.body,corgiWarm,0,.02,.21,.27,.225,.285,'beach-corgi-chest');
  soft(dog.parts.body,corgiCream,0,-.07,.36,.235,.19,.135,'beach-corgi-white-bib');
  for(const side of [-1,1]) {
    soft(dog.parts.body,corgiWarm,side*.15,-.015,-.46,.18,.20,.21,'beach-corgi-haunch');
    soft(dog.parts.body,corgiCream,side*.12,-.115,-.53,.13,.10,.12);
  }
  dog.parts.head = group(dog.parts.body,'beach-dog-head',0,.235,.40);
  soft(dog.parts.head,corgiTan,0,.015,-.025,.275,.23,.225,'beach-corgi-skull');
  for(const side of [-1,1])soft(dog.parts.head,corgiWarm,side*.19,-.035,.095,.12,.13,.15,'beach-corgi-cheek');
  const muzzle=geo('corgi-tapered-muzzle',()=>{
    const positions=[],indices=[],rings=[[.11,.175,.105,-.07],[.25,.125,.079,-.085],[.36,.055,.046,-.071]],sides=12;
    for(const [z,w,h,cy]of rings)for(let i=0;i<sides;i++){const angle=i/sides*TAU;positions.push(Math.cos(angle)*w,cy+Math.sin(angle)*h,z);}
    for(let row=0;row<rings.length-1;row++)for(let i=0;i<sides;i++){const a=row*sides+i,b=row*sides+(i+1)%sides,c=a+sides,d=b+sides;indices.push(a,b,c,b,d,c);}
    for(let i=1;i<sides-1;i++){indices.push(0,i+1,i);const end=(rings.length-1)*sides;indices.push(end,end+i,end+i+1);}
    const value=new THREE.BufferGeometry();value.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));value.setIndex(indices);value.computeVertexNormals();return value;
  });
  mesh(dog.parts.head,muzzle,corgiCream).name='beach-corgi-tapered-muzzle';
  const blaze=geo('corgi-forehead-blaze',()=>{
    const shape=new THREE.Shape();shape.moveTo(-.026,.22);shape.quadraticCurveTo(-.045,.12,-.057,.015);shape.lineTo(-.087,-.085);shape.quadraticCurveTo(0,-.13,.087,-.085);shape.lineTo(.057,.015);shape.quadraticCurveTo(.045,.12,.026,.22);shape.closePath();
    return new THREE.ShapeGeometry(shape,10);
  });
  mesh(dog.parts.head,blaze,corgiCream,0,.015,.212).name='beach-corgi-blaze';
  const nose=geo('corgi-triangle-nose',()=>{
    const shape=new THREE.Shape();shape.moveTo(-.057,.023);shape.quadraticCurveTo(0,.043,.057,.023);shape.quadraticCurveTo(.058,-.004,0,-.038);shape.quadraticCurveTo(-.058,-.004,-.057,.023);
    return new THREE.ExtrudeGeometry(shape,{depth:.032,bevelEnabled:true,bevelSize:.007,bevelThickness:.006,bevelSegments:2,steps:1,curveSegments:6});
  });
  mesh(dog.parts.head,nose,corgiInk,0,-.065,.354).name='beach-corgi-nose';
  const mouth=geo('corgi-smile',()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.10,-.12,.267),new THREE.Vector3(-.045,-.135,.327),new THREE.Vector3(0,-.11,.356),new THREE.Vector3(.045,-.135,.327),new THREE.Vector3(.10,-.12,.267)]),14,.006,5,false));
  mesh(dog.parts.head,mouth,corgiInk);
  const earGeometry=geo('corgi-rounded-ear',()=>{
    const shape=new THREE.Shape();shape.moveTo(-.145,-.025);shape.quadraticCurveTo(-.17,.09,-.048,.30);shape.quadraticCurveTo(0,.36,.048,.30);shape.quadraticCurveTo(.17,.09,.145,-.025);shape.quadraticCurveTo(0,-.065,-.145,-.025);
    return new THREE.ExtrudeGeometry(shape,{depth:.055,steps:1,bevelEnabled:true,bevelSize:.017,bevelThickness:.016,bevelSegments:3,curveSegments:8});
  });
  dog.parts.ears=[];
  for(const side of [-1,1]) {
    const ear=group(dog.parts.head,side<0?'beach-corgi-ear-left':'beach-corgi-ear-right',side*.205,.205,-.075);ear.rotation.z=-side*.15;ear.rotation.x=-.08;
    mesh(ear,earGeometry,corgiTan);mesh(ear,earGeometry,corgiInnerEar,0,.025,.058,.63,.75,.12);dog.parts.ears.push(ear);
    const eye=soft(dog.parts.head,corgiInk,side*.139,.067,.192,.046,.038,.027,'beach-corgi-eye');eye.rotation.z=-side*.1;
    soft(dog.parts.head,corgiCream,side*.128,.079,.216,.013,.014,.009);
    soft(dog.parts.head,corgiWarm,side*.16,.126,.177,.062,.027,.043);
  }
  dog.parts.tongue=soft(dog.parts.head,corgiInnerEar,0,-.14,.323,.026,.038,.016,'beach-corgi-tongue');dog.parts.tongue.visible=false;
  const collar=mesh(dog.parts.body,unitCylinder,corgiBlue,0,.07,.34,.225,.045,.225);collar.rotation.x=Math.PI/2;
  const bandana=mesh(dog.parts.body,triangle,corgiBlue,-.10,-.015,.481,.55,.55,.55);bandana.rotation.z=-.6;
  dog.parts.legs=[];
  for(const x of [-.205,.205])for(const z of [-.42,.28]) {
    const leg=group(dog.root,'beach-dog-leg',x,.17,z);
    soft(leg,corgiTan,0,-.025,0,.095,.115,.10);soft(leg,corgiCream,0,-.12,.028,.105,.055,.135);dog.parts.legs.push(leg);
  }
  dog.parts.tail=group(dog.parts.body,'beach-dog-tail',0,.09,-.58);
  const tail=soft(dog.parts.tail,corgiWarm,0,.055,-.045,.075,.10,.075);tail.rotation.x=-.45;soft(dog.parts.tail,corgiCream,0,.125,-.065,.06,.045,.055);
  dog.parts.hearts=group(dog.root,'beach-dog-hearts',0,.9,0);dog.parts.hearts.visible=false;
  for(let i=0;i<3;i++)mesh(dog.parts.hearts,heartGeometry,pink,(i-1)*.28,i%2*.2,.03,.13,.13,.13);

  const crab = entities.get('crab');
  crab.parts.body = group(crab.root, 'beach-crab-body', 0, .13, 0);
  ellipsoid(crab.parts.body, coral, 0, .04, 0, .23, .12, .17);
  ellipsoid(crab.parts.body, crabLight, 0, .11, .035, .16, .045, .13);
  crab.parts.legs = []; crab.parts.claws = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const leg = group(crab.root, 'beach-crab-leg', side * .16, .12, (i - 1) * .09);
      const upper = box(leg, coral, side * .095, -.015, 0, .20, .035, .035); upper.rotation.z = -side * .32;
      const foot = box(leg, coral, side * .19, -.07, .025, .035, .13, .035); foot.rotation.z = side * .3;
      crab.parts.legs.push(leg);
    }
    const claw = group(crab.parts.body, 'beach-crab-claw', side * .20, .04, .12);
    const arm = box(claw, coral, side * .06, .035, .035, .14, .05, .055); arm.rotation.z = side * .45;
    ellipsoid(claw, crabLight, side * .13, .10, .07, .09, .095, .06);
    for (const split of [-1, 1]) { const tip = mesh(claw, unitCone, coral, side * .13 + split * .045, .19, .07, .045, .13, .045); tip.rotation.z = -split * .22; }
    crab.parts.claws.push(claw);
    box(crab.parts.body, coral, side * .10, .16, .10, .025, .15, .025);
    mesh(crab.parts.body, unitSphere, ink, side * .10, .24, .11, .038, .043, .035);
    mesh(crab.parts.body, unitSphere, cream, side * .095, .25, .14, .012, .013, .008);
  }

  const castle = entities.get('sandcastle');
  mesh(castle.root, unitCylinder, sandShade, 0, .015, 0, .76, .035, .69);
  castle.parts.build = group(castle.root, 'beach-sandcastle-build');
  castle.parts.intact = group(castle.parts.build, 'beach-sandcastle-intact');
  const intact=castle.parts.intact;
  box(intact, sand, 0, .21, 0, .85, .40, .65);
  box(intact, sandLight, 0, .41, 0, .91, .065, .71);
  castle.parts.fragileTops=group(intact,'beach-sandcastle-fragile-tops');
  for (const x of [-.43, .43]) for (const z of [-.33, .33]) {
    mesh(intact, unitCylinder, sand, x, .31, z, .21, .60, .21);
    mesh(intact, unitCylinder, sandLight, x, .62, z, .23, .07, .23);
    const top=x*z>0?castle.parts.fragileTops:intact;
    for (let i = 0; i < 5; i++) { const angle = i * TAU / 5; box(top, sandLight, x + Math.sin(angle) * .17, .69, z + Math.cos(angle) * .17, .105, .12, .10); }
  }
  box(intact, sandShade, 0, .115, .331, .20, .23, .018);
  mesh(intact, unitCylinder, brown, .05, .72, 0, .016, .62, .016);
  castle.parts.flag = group(intact, 'beach-sandcastle-flag', .065, 1.02, 0);
  mesh(castle.parts.flag, triangle, flagMaterial, 0, 0, 0);
  castle.parts.chips=group(castle.root,'beach-sandcastle-chips');
  for(let i=0;i<5;i++){const a=i*TAU/5,chip=box(castle.parts.chips,sandLight,Math.sin(a)*.62,.06,Math.cos(a)*.52,.15,.12,.12);chip.rotation.z=a*.3;}
  castle.parts.fragments=group(castle.root,'beach-sandcastle-fragments');
  for(let i=0;i<6;i++){
    const a=i*TAU/6,part=box(castle.parts.fragments,i%2?sand:sandLight,Math.sin(a)*.39,.12,Math.cos(a)*.32,.34,.22,.25);
    part.rotation.set(.15*Math.cos(a),a,.28*Math.sin(a));
  }
  for(const x of [-.46,.46]){const tower=mesh(castle.parts.fragments,unitCylinder,sand,x,.13,-.20,.19,.28,.19);tower.rotation.z=x<0?.55:-.55;}
  castle.parts.rubble=group(castle.root,'beach-sandcastle-rubble');
  for(let i=0;i<9;i++){const a=i*2.4,r=(i%3)*.19;ellipsoid(castle.parts.rubble,i%2?sand:sandLight,Math.sin(a)*r,.055+(i%2)*.025,Math.cos(a)*r,.22,.09,.19);}
  const dustMaterial=basic(0xe8d29f,{transparent:true,opacity:.45,depthWrite:false});
  castle.parts.dust=group(castle.root,'beach-sandcastle-dust');
  for(let i=0;i<7;i++){const a=i*2.4;mesh(castle.parts.dust,unitSphere,dustMaterial,Math.sin(a)*.52,.2+(i%3)*.10,Math.cos(a)*.44,.09,.09,.09);}
  castle.parts.dustMaterial=dustMaterial;

  const fire = entities.get('bonfire');
  mesh(fire.root, unitCylinder, sandShade, 0, .012, 0, .68, .025, .68);
  for (let i = 0; i < 11; i++) {
    const angle = i * TAU / 11;
    const rock = ellipsoid(fire.root, stone, Math.cos(angle) * .63, .10, Math.sin(angle) * .63, .15, .12, .13); rock.rotation.y = angle;
  }
  for (let i = 0; i < 3; i++) {
    const log = mesh(fire.root, unitCylinder, brown, 0, .13 + (i % 2) * .08, 0, .085, .88, .085);
    log.rotation.z = Math.PI / 2; log.rotation.y = i * TAU / 3 + .25;
  }
  fire.parts.flame = group(fire.root, 'beach-bonfire-flame', 0, .17, 0);
  const flameOrange = basic(0xf3a05b, { transparent: true, opacity: .86, depthWrite: false });
  const flameGold = basic(0xffd388, { transparent: true, opacity: .95, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5;
    const flame = mesh(fire.parts.flame, unitCone, i % 2 ? flameGold : flameOrange, Math.sin(angle) * .12, .27, Math.cos(angle) * .12, .18, .60 + (i % 3) * .1, .17);
    flame.rotation.z = Math.sin(angle) * .2;
  }
  mesh(fire.parts.flame, unitCone, flameGold, 0, .18, 0, .19, .43, .19);
  const glowGeometry = geo('glow', () => new THREE.CircleGeometry(1.55, 24));
  fire.parts.glow = mesh(fire.root, glowGeometry, basic(0xffbf79, { transparent: true, opacity: .10, depthWrite: false }), 0, .035, 0);
  fire.parts.glow.rotation.x = -Math.PI / 2;
  fire.parts.light = new THREE.PointLight(0xffba70, 0, 4.6, 2); fire.parts.light.name = 'beach-bonfire-light'; fire.parts.light.position.y = .55; fire.root.add(fire.parts.light);

  // Generated meshes live under the authoritative interaction roots. Their
  // loader owns only model resources; procedural fallback resources stay here.
  const companionStates = {
    volleyball:{position:[0,.28,0],rotation:[0,0,0]},
    dog:{motion:{gait:null,pet:-1},position:[0,0,0],joints:{body:{position:[0,0,0],rotation:[0,0,0]},head:{rotation:[0,0,0]},tail:{rotation:[0,0,0]},ear0:{rotation:[0,0,0]},ear1:{rotation:[0,0,0]}}},
    crab:{motion:{gait:null,greet:-1},position:[0,0,0],joints:{body:{position:[0,0,0]},claw0:{rotation:[0,0,0]},claw1:{rotation:[0,0,0]}}},
  };
  for(let i=0;i<4;i++)companionStates.dog.joints['leg'+i]={rotation:[0,0,0]};
  for(let i=0;i<8;i++)companionStates.crab.joints['leg'+i]={rotation:[0,0,0]};
  const fallbackVisuals={volleyball:[ball.parts.body],dog:[dog.parts.body,...dog.parts.legs],crab:[crab.parts.body,...crab.parts.legs]};
  const noRaycast=()=>{};
  function syncCompanionPoses(){
    const ballPose=companionStates.volleyball,dogPose=companionStates.dog,crabPose=companionStates.crab;
    ballPose.position[1]=ball.parts.body.position.y;ballPose.rotation[0]=ball.parts.body.rotation.x;ballPose.rotation[2]=ball.parts.body.rotation.z;
    dogPose.joints.body.position[1]=dog.parts.body.position.y-.30;dogPose.joints.body.rotation[0]=dog.parts.body.rotation.x;
    const head=dogPose.joints.head.rotation;head[0]=dog.parts.head.rotation.x;head[1]=dog.parts.head.rotation.y;head[2]=dog.parts.head.rotation.z;
    dogPose.joints.tail.rotation[2]=dog.parts.tail.rotation.z;
    for(let i=0;i<2;i++)dogPose.joints['ear'+i].rotation[2]=dog.parts.ears[i].rotation.z-(i?-.15:.15);
    for(let i=0;i<4;i++)dogPose.joints['leg'+i].rotation[0]=dog.parts.legs[i].rotation.x;
    crabPose.joints.body.position[1]=crab.parts.body.position.y-.13;
    for(let i=0;i<2;i++)crabPose.joints['claw'+i].rotation[2]=crab.parts.claws[i].rotation.z*.45;
  }
  let companions;
  companions=createBeachCompanionAssets(THREE,{
    parents:{volleyball:ball.root,dog:dog.root,crab:crab.root},assets:options.companionAssets,loadAsset:options.loadCompanionAsset,
    onReady(id,rig){
      if(disposed)return;
      for(const visual of fallbackVisuals[id]||[]){visual.visible=false;visual.traverse(part=>{if(part.isMesh)part.raycast=noRaycast;});}
      syncCompanionPoses();companions?.update(currentTime,0,{reduced,states:companionStates});
      if(typeof options.onCompanionReady==='function')options.onCompanionReady(id,rig);
    },
  });
  const assetsReady=Promise.resolve(companions.ready).then(()=>undefined,()=>undefined);

  function elapsed(entity, duration) {
    if (!entity.event) return -1;
    const value = currentTime - entity.event.at;
    return value >= 0 && value < duration ? value : -1;
  }
  function rememberAction(id) {
    recentActions.add(id);
    if (recentActions.size > 96) recentActions.delete(recentActions.values().next().value);
  }
  function applyAction(event) {
    if (disposed || !event || event.type !== 'beach-life') return false;
    const entity = entities.get(event.id);
    if (!entity || event.action !== entity.action || !Number.isFinite(event.at) || !Number.isFinite(event.x) || !Number.isFinite(event.z) || !Number.isFinite(event.rotation)) return false;
    if (event.actionId !== undefined && (typeof event.actionId !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(event.actionId))) return false;
    if (event.actionId && recentActions.has(event.actionId)) return false;
    if (Math.hypot(event.x - entity.x, event.z - entity.z) > (entity.id === 'volleyball' ? 3.5 : entity.id==='dog'||entity.id==='crab'?20:2) || event.z < 1.2 || !canStand(event.x, event.z)) return false;
    if (entity.event && entity.event.at > event.at) return false;
    const accepted = { type: 'beach-life', id: entity.id, action: entity.action, at: event.at, x: event.x, z: event.z, rotation: event.rotation };
    if (event.actionId) accepted.actionId = event.actionId;
    if(entity.id==='sandcastle'){if(event.stage!==undefined&&(!Number.isInteger(event.stage)||event.stage<1||event.stage>3))return false;accepted.stage=event.stage??Math.min(3,(entity.event&&event.at-entity.event.at<45?entity.event.stage??0:0)+1);}
    if (entity.id === 'volleyball') {
      // Short sampled rolls respect existing bench/tree collision geometry.
      const end = rollEnd(entity, event, canStand);
      if(event.endX!==undefined||event.endZ!==undefined){
        if(!Number.isFinite(event.endX)||!Number.isFinite(event.endZ)||Math.abs(end.x-event.endX)>1e-8||Math.abs(end.z-event.endZ)>1e-8)return false;
        accepted.endX=end.x;accepted.endZ=end.z;
      }
      entity.endX = end.x; entity.endZ = end.z;
    }
    if(entity.id==='dog')accepted.startYaw=dogFacing(event.at,entity.event,pathTime('dog',event.at));
    if(event.actionId)rememberAction(event.actionId);
    entity.event = accepted;
    return true;
  }
  function interact(id, context = {}) {
    if (disposed || !finitePoint(context.position)) return false;
    const entity = entities.get(id);
    if (!entity || (id === 'bonfire' && currentMode !== 'night')) return false;
    const p = entity.root.position;
    if (Math.hypot(context.position.x - p.x, context.position.z - p.z) > entity.radius + .05) return false;
    const dx = p.x - context.position.x, dz = p.z - context.position.z;
    const rotation = dx * dx + dz * dz > .01 ? Math.atan2(dx, dz) : (Number.isFinite(context.rotation) ? context.rotation : 0);
    const at = Number.isFinite(context.at) ? context.at : currentTime;
    const actionId = context.actionId || (globalThis.crypto?.randomUUID?.() || `beach-${Math.round(at * 1000)}-${++sequence}`);
    const event = { type: 'beach-life', id, action: entity.action, at, x: p.x, z: p.z, rotation, actionId };
    return applyAction(event) ? event : false;
  }
  function update(time, _dt, state = {}) {
    if (disposed) return;
    if (Number.isFinite(time)) currentTime = time;
    if (['day', 'sunset', 'night'].includes(state.mode)) currentMode = state.mode;
    reduced = !!state.reduced;
    const t = currentTime;
    const pet = elapsed(dog, 3.2), greet = elapsed(crab, 2.5);
    const dogTime=pathTime('dog'),crabTime=pathTime('crab');
    const gait = !reduced && pet < 0 && creatureMoving(motion.dog,currentTime) ? dogGait(dogTime) : null;
    const scuttle = !reduced && greet < 0 && creatureMoving(motion.crab,currentTime) ? crabGait(crabTime) : null;
    companionStates.dog.motion.gait = gait;
    companionStates.dog.motion.pet = pet;
    companionStates.crab.motion.gait = scuttle;
    companionStates.crab.motion.greet = greet;
    if (pet >= 0) safePlace(dog, dog.event.x, dog.event.z);
    else {
      const p = beachLifePosition('dog', currentTime, dog.event, sampleOptions('dog'));
      safePlace(dog, p.x, p.z);
    }
    dog.root.rotation.y=dogFacing(currentTime,dog.event,dogTime);
    const stride = gait?.amount ?? 0, trot = gait?.trot ?? 0, dogStep = gait?.phase ?? 0;
    dog.parts.body.position.y = .30 + Math.sin(dogStep*2)*stride*(.009+.026*trot);
    dog.parts.body.rotation.x = (!reduced && pet < 0 ? .055*(1-stride) : 0) + Math.sin(dogStep)*.035*trot;
    for (let i = 0; i < dog.parts.legs.length; i++) {
      const offset = DOG_WALK_OFFSETS[i]+(DOG_TROT_OFFSETS[i]-DOG_WALK_OFFSETS[i])*trot;
      dog.parts.legs[i].rotation.x = Math.sin(dogStep+offset)*stride*(.16+.11*trot);
    }
    dog.parts.tail.rotation.z = reduced ? 0 : Math.sin(t * (pet >= 0 ? 15 : 7)) * (pet >= 0 ? .65 : .25);
    const petEase = pet >= 0 ? smooth(Math.min(pet / .35, (3.2 - pet) / .35)) : 0;
    dog.parts.head.rotation.x = -.075 * petEase;
    dog.parts.head.rotation.y = 0; dog.parts.head.rotation.z = pet >= 0 && !reduced ? Math.sin(pet * 3) * .095 * petEase : 0;
    for (let i = 0; i < dog.parts.ears.length; i++) dog.parts.ears[i].rotation.z = (i ? -1 : 1) * (.15 + .10 * petEase + (pet >= 0 && !reduced ? Math.sin(pet * 5) * .025 : 0));
    dog.parts.tongue.visible = pet >= .35 && pet < 2.85;
    if (!reduced && finitePoint(state.playerPosition)) {
      const dx = state.playerPosition.x - dog.root.position.x, dz = state.playerPosition.z - dog.root.position.z;
      if (dx * dx + dz * dz < 12) {
        const yaw = Math.atan2(dx, dz) - dog.root.rotation.y;
        // While receiving a stroke, keep the neck aligned with the person
        // touching it rather than looking sideways at each viewer's camera.
        dog.parts.head.rotation.y = clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -.48, .48)*(1-petEase);
      }
    }
    dog.parts.hearts.visible = pet >= 0 && !reduced;
    dog.parts.hearts.position.y = .97 + (pet >= 0 ? pet * .17 : 0);
    dog.parts.hearts.rotation.y = dog.root.rotation.y * -.65;

    if (greet >= 0) safePlace(crab, crab.event.x, crab.event.z);
    else {
      const p = beachLifePosition('crab', currentTime, crab.event, sampleOptions('crab'));
      safePlace(crab, p.x, p.z);
    }
    crab.root.rotation.y = creatureHeading('crab',crabTime);
    const crabStep = scuttle ? Math.sin(scuttle.phase)*scuttle.amount : 0;
    crab.parts.body.position.y = .13 + Math.abs(crabStep)*.009;
    for (let i = 0; i < crab.parts.legs.length; i++) crab.parts.legs[i].rotation.z = crabStep*(i%2?-1:1)*.18;
    for (let i = 0; i < 8; i++) companionStates.crab.joints['leg'+i].rotation[2] = crabStep*((i+Math.floor(i/4))%2?-1:1)*.12;
    for (let i = 0; i < crab.parts.claws.length; i++) crab.parts.claws[i].rotation.z = !reduced && greet >= 0 ? (i ? -1 : 1) * (.45 + Math.sin(greet * 9) * .18) : 0;

    const kick = ball.event ? Math.max(0, currentTime - ball.event.at) : -1;
    if (kick >= 0) {
      const p = clamp(kick / 3, 0, 1);
      const position=beachBallRollPosition(currentTime,ball.event,{x:ball.endX,z:ball.endZ});
      safePlace(ball,position.x,position.z);
      ball.parts.body.position.y = .28 + Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p) * .72;
      ball.parts.body.rotation.x = reduced ? 0 : (ball.root.position.z - ball.event.z) / .28;
      ball.parts.body.rotation.z = reduced ? 0 : -(ball.root.position.x - ball.event.x) / .28;
    } else ball.parts.body.position.y = .28;
    const castleStage=castle.event && t>=castle.event.at && t-castle.event.at<45 ? castle.event.stage??0 : 0;
    const collapseAge=castleStage ? Math.max(0,t-castle.event.at) : 1;
    const falling=!reduced && castleStage>0 ? 1-smooth(collapseAge/.7) : 0;
    castle.parts.intact.visible=castleStage<2;
    castle.parts.fragileTops.visible=castleStage===0;
    castle.parts.chips.visible=castleStage===1;
    castle.parts.fragments.visible=castleStage===2;
    castle.parts.rubble.visible=castleStage===3;
    castle.parts.chips.position.y=falling*.48;
    castle.parts.fragments.position.y=falling*.34;
    castle.parts.rubble.position.y=falling*.22;
    castle.parts.flag.rotation.y = reduced ? 0 : Math.sin(t * 1.8) * .10;
    castle.parts.dust.visible=falling>0;
    castle.parts.dust.position.y=(1-falling)*.20;
    castle.parts.dustMaterial.opacity=.45*falling;
    const night = currentMode === 'night';
    fire.parts.flame.visible = night; fire.parts.glow.visible = night;
    const flicker = reduced ? 1 : 1 + Math.sin(t * 7.3) * .065 + Math.sin(t * 11.7) * .035;
    fire.parts.flame.scale.set(1, flicker, 1);
    fire.parts.light.intensity = night ? 3.2 * flicker : 0;
    syncCompanionPoses();companions.update(currentTime,Number.isFinite(_dt)?clamp(_dt,0,.25):0,{reduced,states:companionStates});
  }
  function getPosition(id) {
    const entity = !disposed && entities.get(id); if (!entity) return null;
    const p = entity.root.position;
    return { x: p.x, y: p.y + (id === 'volleyball' ? entity.parts.body.position.y : 0), z: p.z };
  }
  function getInteraction(position) {
    if (disposed || !finitePoint(position)) return null;
    let nearest = null, distance = Infinity;
    for (const entity of entities.values()) {
      if (entity.id === 'bonfire' && currentMode !== 'night') continue;
      const d = Math.hypot(position.x - entity.root.position.x, position.z - entity.root.position.z);
      if (d <= entity.radius && d < distance) { distance = d; nearest = entity; }
    }
    return nearest ? { id: nearest.id, type: 'beach-life', ...BEACH_LIFE_COPY[nearest.id] } : null;
  }
  function getObstacles() {
    if (disposed) return [];
    return [...DEFINITIONS.filter(item => item.obstacle).map(item => ({ id: item.id, x: item.x, z: item.z, radius: item.obstacle })),
      ...[['dog', .30], ['crab', .30]].map(([id, radius]) => { const p = entities.get(id).root.position; return { id, x:p.x, z:p.z, radius, physical:true }; })];
  }
  function dispose() {
    if (disposed) return; disposed = true;
    companions.dispose();
    scene.remove(root);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    geometries.clear(); materials.clear(); geometryCache.clear(); recentActions.clear(); entities.clear();
  }
  update(0, 0, { mode: 'sunset' });
  return { update, getInteraction, interact, applyAction, applyMotion, getPosition, getObstacles, assetsReady,
    getTargets: () => disposed ? [] : Array.from(entities.values(), entity => entity.root), dispose };
}
