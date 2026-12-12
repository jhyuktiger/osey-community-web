/** Standalone OSEY harbor. Camera-relative controls: +x right, +z down. */
import { HARBOR_BENCHES, HARBOR_SEATS, BENCH_GEOMETRY, JUMP_DURATION, JUMP_TAKEOFF, JUMP_LANDING, SEAT_STEP_SPEED, jumpHeight, seatById, seatMotion, seatExitProgress, SEAT_ENTRY_DURATION, SEAT_EXIT_DURATION, emoteById } from './harbor-actions.js';
import { BEACH_BOUNDS, BEACH_SURFACE, PLAYER_CLEARANCE, HARBOR_TREES, HARBOR_ROCKS, groundHeightAt, isOnHarborSurface, isStandable, projectToHarbor, benchApproach, findHarborPath, wadingDepthAt } from './harbor-layout.js';
import { makeCoastalTextures, applySandUV, coastalBatch, dressCoast } from './coastal-craft.js';
import { createCoastalAtmosphere } from './atmosphere.js';
import { createHarborCameraRig } from './camera-rig.js';
import { badgeById, badgeForGuest, phraseById } from './social-actions.js';
import { createBeachLife } from './beach-life.js';
import { createMarineLife } from './marine-life.js';
import { EVENING_LOOKOUT, isAtEveningLookout } from './evening-event.js';
import { createEveningScene } from './evening-scene.js';
import { createWadingRipples } from './wading-ripples.js';
import {createSkippingSite,sampleSkippingReplay} from './skipping-site.js';
import {SKIPPING_SPOTS} from './skipping-rules.js';
import {SKIPPING_GESTURE_DURATION} from './chibi-skipping.js';
import { PET_DURATION } from './chibi-pet.js';
import { createMiningSite } from './mining-site.js';
import { blockVerificationNode, nearbyBlockVerificationNode } from './block-verification.js';
import { fitParkFrame } from './park-camera.js';
import { createRenderQuality } from './render-quality.js';
import { MINING_SITE,MINING_INSTALLATION,MINING_DURATION_MS,MINING_STRIKES,MINING_BOAT_EFFECT,miningPhase,isNearMiningSite } from './mining-rules.js';
import { SLED_COURSE, SLED_DECK_BACK_Z, isNearSledStart } from './sled-course.js';
import { SLED_RACE, sampleSledRace } from './sled-race.js';
import { createSledSite } from './sled-site.js';
import { createWardrobeVisuals } from './wardrobe-visuals.js';
import { readWardrobeAppearance } from './wardrobe.js';
import { sampleSledGhost } from './sled-records.js';
import { PHOTO_SPOT, PHOTO_POSES } from './photo-booth.js';
export const SEA_WALK_SPEED = 1.00;
export const SEA_RUN_SPEED = 1.98;
const SLED_CORRECTION_MS = 180;
const SLED_DISPLAY_FIELDS = ['x','z','boardX','boardZ','rotation','pitch','lean'];

export function cameraRelativeDirection(x, z, yaw) {
  x = Number.isFinite(x) ? x : 0;
  z = Number.isFinite(z) ? z : 0;
  yaw = Number.isFinite(yaw) ? yaw : 0;
  var divisor = Math.max(1, Math.hypot(x, z));
  var cosine = Math.cos(yaw), sine = Math.sin(yaw);
  return { x: (x * cosine + z * sine) / divisor, z: (-x * sine + z * cosine) / divisor };
}

export function createOseyWorld(THREE, mount, callbacks) {
  'use strict';
  callbacks = callbacks || {};
  if (!THREE || !mount) throw new Error('The harbor needs Three.js and a mount element.');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  } catch (error) { throw new Error('The 3D harbor could not start: ' + error.message); }
  // Limit the physical drawing buffer on high-DPI monitors. The HUD stays at
  // native resolution, and manual clarity mode can still use the full ratio.
  const quality = createRenderQuality({
    devicePixelRatio: window.devicePixelRatio,
    onReport(report) { notify('onQualityReport', {...report,pixelRatio:renderRatio()}); }
  });
  function renderRatio() {
    const requested = quality.getPixelRatio();
    if (quality.getMode()==='clear') return requested;
    const area = Math.max(1,(mount.clientWidth || 410)*(mount.clientHeight || 650));
    return Math.min(requested, Math.sqrt((quality.getMode()==='save'? 1800000 : 3200000)/area));
  }
  let appliedRatio;
  function applyRenderRatio() {
    const ratio=renderRatio();
    if(appliedRatio!==ratio){renderer.setPixelRatio(ratio);appliedRatio=ratio;}
  }
  applyRenderRatio();
  if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (THREE.ACESFilmicToneMapping !== undefined) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.setClearColor(0x0b1b32, 1);
  var canvas = renderer.domElement;
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  canvas.setAttribute('aria-label', '달빛별모래. 바닥을 누르면 걸어가고, 화면을 끌면 시점이 돌아갑니다.');
  mount.appendChild(canvas);
  var scene = new THREE.Scene();
  var wardrobeVisuals = createWardrobeVisuals(THREE, { scene, groundHeightAt: groundHeight });
  var wardrobeAppearances = new Map();
  scene.background = new THREE.Color(0x0b1b32);
  scene.fog = new THREE.FogExp2(0x0b1b32, 0.020);
  var camera = new THREE.PerspectiveCamera(58, 1, 0.1, 130);
  var raycaster = new THREE.Raycaster();
  // Open park structures use exact mesh checks after the broad bounds test.
  var parkOcclusionRaycaster = new THREE.Raycaster(), parkOcclusionHits = [];
  var bodySightHeights = [.65,1.35], parkSightHeights = [.65,1.35,1.85,2.05];
  var pointer = new THREE.Vector2();
  var remotePlayers = new Map();
  var localIdentity = { id: null, nickname: '여행자', gender: 'male', color: '#1755e8' };
  var lastPoseAt = -Infinity, lastPublishedPose = null;
  var groundTargets = [], boatMap = new Map(), lanterns = [], foliageCrowns = [], viewOccluders = [], lanternLights = [];
  var disposed = false, paused = false, controlsLocked = false, reduced = false, raf = 0, lastTime = 0, elapsed = 0, inFrame = false;
  var input = { x: 0, z: 0 }, waypoints = [], wasMoving = false;
  var action = 'idle', actionProgress = 0, activeSeat = null, pendingBench = null, seatStart = null;
  var pendingBeach=null,lastBeachAction=-Infinity;
  var petActions=new Map(),skippingActions=new Map(),skippingMode=false,skippingSpot=null,savedSkippingView=null;
  var sledRace=null, sledWatch=null, sledView=null, sledFraming=0, sledViewport=null;
  var sledGhost=null, ghostBoard=null, ghostMaterials=new WeakSet();
  var miningActive=null,pendingMining=false,miningRequestId=null,miningFinishNotified=false,lastMiningProgress=-1;
  var activeEmote = null;
  var photoState = null;
  var activeActionId = null,localActionStartedAt=0;
  var seatLeaving=false,seatTurnTime=0,seatExitDelay=0,runRequested=false,runBlend=0,routeGoal=null,blockedFor=0;
  var lastInteractionKey = '', lastActionKey = '';
  var benchTargets = [];
  var position = new THREE.Vector3(1.8, 0, 3.2);
  var lastZoneKey = '', currentZone = 'shore', nearDock = false;
  var focusedBoat=null,focusedMine=false,savedMiningView=null,autoNavigationView=false;
  var parkCenter=MINING_INSTALLATION.park.center;
  var miningViewAnchor={group:{position:new THREE.Vector3(parkCenter.x,groundHeightAt(parkCenter.x,parkCenter.z)+1.3,parkCenter.z)}};
  var parkViewBounds=null;
  var parkSafeRect=null,parkViewportWidth=410,parkViewportHeight=650,parkFrameCache=null;
  var defaultYaw = 0.32, orbitYaw = defaultYaw, orbitElevation = 0.28, orbitDistance = 10.2;
  var cameraRig=createHarborCameraRig(),skyPreviousMode=null;
  const coarsePointer=window.matchMedia?.('(pointer: coarse)');
  var viewChanged = false;
  var cameraTarget = new THREE.Vector3(position.x, 0.6, position.z - 1.65);
  var desiredCamera = new THREE.Vector3(), desiredTarget = new THREE.Vector3();
  var viewDirection=new THREE.Vector3(),skyEye=new THREE.Vector3(),skyDirection=new THREE.Vector3();
  var scratch = new THREE.Vector3();
  var foliagePoint = new THREE.Vector3(), sightline = new THREE.Vector3(), foliageOffset = new THREE.Vector3(), closestSightPoint = new THREE.Vector3();
  var lampRay = new THREE.Ray(), lampTarget = new THREE.Vector3(), lampHit = new THREE.Vector3();
  var geometries = new Set(), materials = new Set(), textures = new Set();
  function rememberGeometry(geometry) { geometries.add(geometry); return geometry; }
  function rememberMaterial(material) { materials.add(material); return material; }
  function material(color, extra) { return rememberMaterial(new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.86, metalness: 0, flatShading: true }, extra || {}))); }
  function basic(color, extra) { return rememberMaterial(new THREE.MeshBasicMaterial(Object.assign({ color: color }, extra || {}))); }
  function mesh(geometry, mat, parent, x, y, z) {
    var item = new THREE.Mesh(rememberGeometry(geometry), mat);
    item.position.set(x || 0, y || 0, z || 0);
    (parent || scene).add(item); return item;
  }
  function box(w, h, d, mat, parent, x, y, z) { return mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z); }
  function cylinder(rt, rb, h, segments, mat, parent, x, y, z) { return mesh(new THREE.CylinderGeometry(rt, rb, h, segments || 7), mat, parent, x, y, z); }
  function ico(radius, detail, mat, parent, x, y, z) { return mesh(new THREE.IcosahedronGeometry(radius, detail || 0), mat, parent, x, y, z); }
  function clearFocus(){var mine=focusedMine;focusedBoat=null;focusedMine=false;if(mine&&camera.view?.enabled)camera.clearViewOffset();if(mine)notify('onMineViewChange',false);stopWatchingSledRide();}
  function cameraGesture(){autoNavigationView=false;if(!focusedMine)clearFocus();}
  function notify(name, value) { if (typeof callbacks[name] === 'function') { try { callbacks[name](value); } catch (error) { console.error(error); } } }
  const surfaces = makeCoastalTextures(THREE, textures);
  scene.environment = surfaces.environment;
  scene.environmentIntensity = .28;
  var wood = material(0xac7046), woodLight = material(0xe1a564), woodDark = material(0x724537);
  var metal = material(0x285660,{metalness:.32,roughness:.51}), stone = material(0x687d7b);
  var sand = material(0xa9a98b), sandDark = material(0x939d85), ivory = material(0xf1dfad);
  wood.map = woodLight.map = woodDark.map = surfaces.wood;
  var lampGlow = basic(0xffe7aa,{toneMapped:false});
  const brass=material(0xd19448,{metalness:.46,roughness:.46});
  const bloomLights=[];
  var hemisphere = new THREE.HemisphereLight(0xa5d8e4, 0x786d51, 0.72); scene.add(hemisphere);
  var moonlight = new THREE.DirectionalLight(0xb7dce6, 0.85);
  moonlight.position.set(-14, 24, -13); scene.add(moonlight);
  var beachFill = new THREE.DirectionalLight(0xffce8d, 0.45);
  beachFill.position.set(5, 8, 12); scene.add(beachFill);

  // One near-field sun. The hemisphere and the lanterns never render shadow passes.
  const shadowDirection = new THREE.Vector3();
  const shadowResolution = coarsePointer?.matches ? 512 : 1024;
  if (renderer.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.add(moonlight.target);
    moonlight.shadow.mapSize.set(shadowResolution,shadowResolution);
    Object.assign(moonlight.shadow.camera,{left:-11,right:11,bottom:-11,top:11,near:.5,far:68});
    moonlight.shadow.camera.updateProjectionMatrix();
    moonlight.shadow.normalBias=.023;
    moonlight.shadow.bias=-.00022;
  }
  function updateSunShadow() {
    if(!renderer.shadowMap)return;
    const mode=quality.getMode();
    const enabled=mode!=='save' && !(mode==='auto' && quality.getPixelRatio()<=1 && window.devicePixelRatio>1);
    moonlight.castShadow=enabled;
    shadowDirection.copy(atmosphere.keyOffset);
    const step=22/shadowResolution;
    moonlight.target.position.set(Math.round(position.x/step)*step, groundHeight(position.x,position.z),Math.round(position.z/step)*step);
    moonlight.position.copy(moonlight.target.position).add(shadowDirection);
  }

  // A deliberately low polygon ocean with slow, shallow swell.
  var waterGeometry = rememberGeometry(new THREE.PlaneGeometry(120, 115, 28, 28));
  waterGeometry.rotateX(-Math.PI / 2);
  var waterBase = Float32Array.from(waterGeometry.attributes.position.array);
  var water = new THREE.Mesh(waterGeometry, material(0x123a52, { roughness: 0.43, metalness: 0.17 }));
  water.position.set(0, -0.27, -40); scene.add(water);
  const underlay = box(BEACH_SURFACE.width,.55,BEACH_SURFACE.depth,sand,scene,0,-.31,BEACH_SURFACE.centerZ);
  underlay.receiveShadow=true;
  // Add fine coordinates around the park's curved level patios. One continuous
  // grid keeps the coarse beach connected and every vertex on the shared field.
  var terrainGeometry=new THREE.BufferGeometry(),terrainVertices=[],terrainIndices=[];
  var terrainMinX=-BEACH_SURFACE.width/2,terrainMinZ=BEACH_SURFACE.centerZ-BEACH_SURFACE.depth/2;
  var parkBounds=MINING_INSTALLATION.park.bounds;
  var fineMinX=Math.floor(parkBounds.minX-2-terrainMinX)+terrainMinX,fineMaxX=Math.ceil(parkBounds.maxX+2-terrainMinX)+terrainMinX;
  var fineMinZ=Math.floor(parkBounds.minZ-2-terrainMinZ)+terrainMinZ,fineMaxZ=Math.min(terrainMinZ+BEACH_SURFACE.depth,Math.ceil(parkBounds.maxZ+2-terrainMinZ)+terrainMinZ);
  function terrainCoordinates(min,size,fineMin,fineMax){
    var values=[];for(var cell=0;cell<size;cell++){var start=min+cell,divisions=start>=fineMin-.00001&&start<fineMax-.00001?5:1;for(var part=0;part<divisions;part++)values.push(start+part/divisions);}values.push(min+size);return values;
  }
  var terrainXs=terrainCoordinates(terrainMinX,BEACH_SURFACE.width,fineMinX,fineMaxX),terrainZs=terrainCoordinates(terrainMinZ,BEACH_SURFACE.depth,fineMinZ,fineMaxZ),terrainStride=terrainXs.length;
  for(var terrainZ=0;terrainZ<terrainZs.length;terrainZ++)for(var terrainX=0;terrainX<terrainXs.length;terrainX++){
    var x=terrainXs[terrainX],z=terrainZs[terrainZ];terrainVertices.push(x,groundHeightAt(x,z),z-BEACH_SURFACE.centerZ);
    if(terrainZ<terrainZs.length-1&&terrainX<terrainXs.length-1){var a=terrainZ*terrainStride+terrainX,b=a+terrainStride,c=a+1,d=b+1;terrainIndices.push(a,b,c,b,d,c);}
  }
  terrainGeometry.setAttribute('position',new THREE.Float32BufferAttribute(terrainVertices,3));terrainGeometry.setIndex(terrainIndices);
  terrainGeometry.computeVertexNormals();sand.flatShading=false;
  // Preserve the collision field under the pier. Mask those raised vertices
  // from the sand surface so the continuous deck always covers them.
  const beachSurface = sand.clone();rememberMaterial(beachSurface);
  beachSurface.color=sand.color;
  beachSurface.map=surfaces.sand;
  applySandUV(THREE,terrainGeometry,BEACH_SURFACE.centerZ);
  const beachRenderPositions = terrainGeometry.attributes.position;
  const deckMask = new Float32Array(beachRenderPositions.count);
  for(let i=0;i<deckMask.length;i++) deckMask[i]=Math.abs(beachRenderPositions.getX(i))<1.42 && beachRenderPositions.getZ(i)+BEACH_SURFACE.centerZ<1.97 ? 1 : 0;
  terrainGeometry.setAttribute('underPier',new THREE.BufferAttribute(deckMask,1));
  beachSurface.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float underPier;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y -= underPier * .201;');
  };
  var landTarget=mesh(terrainGeometry,beachSurface,scene,0,0,BEACH_SURFACE.centerZ);landTarget.name='walkable-beach';landTarget.receiveShadow=true;groundTargets.push(landTarget);
  // The rear dune shares both the beach's last row and the room's height field.
  const rearEdge = terrainZs[terrainZs.length - 1];
  const dunePositions = [], duneColors = [], duneIndices = [];
  const fineDuneDepth = SLED_DECK_BACK_Z - rearEdge + 1.2;
  const duneDepths = Array.from({ length: Math.ceil(fineDuneDepth / .36) + 1 }, (_, row) => row * .36);
  for (let depth = duneDepths.at(-1) + 2.4; depth < 42; depth += 2.4) duneDepths.push(depth);
  // Vertex colors multiply the sand palette, so light tints retain its dusk and night colors.
  const duneSandTint = new THREE.Color(0xfffbf4), duneGrassTint = new THREE.Color(0xdff6ff);
  const duneWhite = new THREE.Color(0xffffff), duneTint = new THREE.Color();
  for (let row = 0; row < duneDepths.length; row++) {
    const depth = duneDepths[row];
    const z = rearEdge + depth;
    const spread = 1 + .65 * THREE.MathUtils.smoothstep(depth, 0, 30);
    const tintAmount = THREE.MathUtils.smoothstep(depth, 0, 22);
    for (let col = 0; col < terrainStride; col++) {
      const x = terrainXs[col] * spread;
      const sage = .48 + .24 * Math.sin(x * .11 + z * .16) + .14 * Math.cos(x * .28 - z * .08);
      duneTint.copy(duneSandTint).lerp(duneGrassTint, sage).lerp(duneWhite, 1 - tintAmount);
      dunePositions.push(x, groundHeightAt(x, z), z);
      duneColors.push(duneTint.r, duneTint.g, duneTint.b);
      if (row < duneDepths.length - 1 && col < terrainStride - 1) {
        const a = row * terrainStride + col, b = a + terrainStride;
        duneIndices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const duneGeometry = new THREE.BufferGeometry();
  duneGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dunePositions, 3));
  duneGeometry.setAttribute('color', new THREE.Float32BufferAttribute(duneColors, 3));
  duneGeometry.setIndex(duneIndices);
  duneGeometry.computeVertexNormals();
  // Matching normals keep the exact seam from catching a stripe of light at dusk.
  const terrainNormals = terrainGeometry.attributes.normal;
  const duneNormals = duneGeometry.attributes.normal;
  const rearRow = (terrainZs.length - 1) * terrainStride;
  for (let col = 0; col < terrainStride; col++) {
    const i = rearRow + col;
    duneNormals.setXYZ(col, terrainNormals.getX(i), terrainNormals.getY(i), terrainNormals.getZ(i));
  }
  const duneMaterial = material(0xffffff, { flatShading: false, vertexColors: true });
  duneMaterial.color = sand.color;
  duneMaterial.map=surfaces.sand;
  applySandUV(THREE,duneGeometry,0);
  const duneTarget = mesh(duneGeometry, duneMaterial);
  duneTarget.receiveShadow=true; duneTarget.name = 'coastal-inland-dunes'; groundTargets.push(duneTarget);
  const duneApron = new THREE.PlaneGeometry(210, 106);
  duneApron.rotateX(-Math.PI / 2);
  mesh(duneApron, sand, scene, 0, -.048, 71).name = 'coastal-dune-apron';
  const sledSite = createSledSite(THREE, { scene, mesh, box, cylinder, material, basic, groundHeightAt, sandColor: sand.color,
    registerTexture: function(texture) { textures.add(texture); return texture; } });
  var dockTarget = mesh(new THREE.PlaneGeometry(2.5, 9), basic(0xffffff, { visible: false }), scene, 0, 0.16, -2.5);
  dockTarget.rotation.x = -Math.PI / 2; groundTargets.push(dockTarget);

  // Planks, posts and rope railings give the pier a readable human scale.
  box(2.82, 0.18, 9.4, woodDark, scene, 0, -0.045, -2.45);
  const timber=rememberMaterial(new THREE.MeshStandardMaterial({map:surfaces.wood,roughness:.74}));
  const deck=new THREE.InstancedMesh(rememberGeometry(new THREE.BoxGeometry(2.72,.13,.305)),timber,29);
  const nails=new THREE.InstancedMesh(rememberGeometry(new THREE.CylinderGeometry(.021,.021,.008,6)),brass,20);
  deck.position.y=.095;
  const plankMatrix=new THREE.Matrix4();
  for(let i=0;i<29;i++) {
    const z=1.91-i*.32;
    deck.setMatrixAt(i,plankMatrix.makeTranslation(0,0,z));
    deck.setColorAt(i,new THREE.Color([0xd69c63,0xc68b5e,0xe4ac76,0xd39965,0xca905d][(i*7)%5]));
    if(i%3===0)for(let edge=0;edge<2;edge++)
      nails.setMatrixAt(i/3*2+edge,plankMatrix.makeTranslation(edge?1.13:-1.13,.165,z));
  }
  deck.name='Harbor cedar deck'; deck.receiveShadow=true; scene.add(deck,nails);
  box(0.16, 0.23, 9.3, woodDark, scene, -1.32, -0.05, -2.5);
  box(0.16, 0.23, 9.3, woodDark, scene, 1.32, -0.05, -2.5);
  var postZs = [1.65, -0.5, -2.65, -4.8, -6.9];
  const postTrim = coastalBatch(THREE,scene,'Pier rope and brass',rememberMaterial(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.67})),rememberGeometry);
  function ropeBetween(a, b) {
    var mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5); mid.y -= 0.12;
    var curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    postTrim.add(new THREE.TubeGeometry(curve, 12, .026, 6, false),0xf0ce92,0,0,0);
  }
  [-1, 1].forEach(function(side) {
    postZs.forEach(function(z, index) {
      cylinder(.092,.117,1.5,12,woodDark,scene,side*1.39,-.10,z).castShadow=true;
      for(let i=0;i<3;i++)postTrim.add(new THREE.TorusGeometry(.097,.013,5,12),0xe7c186,side*1.39,.56+i*.029,z,1,1,1,Math.PI/2);
      postTrim.add(new THREE.CylinderGeometry(.114,.123,.03,12),0xc18d4f,side*1.39,.735,z);
      cylinder(0.12, 0.12, 0.08, 7, woodLight, scene, side * 1.39, 0.69, z);
      if (index) ropeBetween(new THREE.Vector3(side * 1.39, 0.58, postZs[index - 1]), new THREE.Vector3(side * 1.39, 0.58, z));
    });
  });
  postTrim.finish().receiveShadow=true;
  function lamp(x, z, height, strong) {
    var group = new THREE.Group(); group.position.set(x, groundHeightAt(x,z)-.01, z); scene.add(group);
    cylinder(0.035, 0.055, height, 7, metal, group, 0, height / 2, 0);
    cylinder(0.22, 0.22, 0.06, 6, metal, group, 0, height + 0.10, 0);
    cylinder(0.14, 0.14, 0.3, 6, lampGlow, group, 0, height - 0.08, 0);
    cylinder(0.23, 0.04, 0.16, 6, metal, group, 0, height + 0.21, 0);
    [-1, 1].forEach(function(a) { [-1, 1].forEach(function(b) { box(0.025, 0.36, 0.025, metal, group, a * 0.105, height - 0.07, b * 0.105); }); });
    cylinder(.105,.145,.18,10,metal,group,0,.09,0);
    cylinder(.065,.084,.08,10,brass,group,0,.23,0);
    cylinder(.185,.165,.05,10,brass,group,0,height-.235,0);
    cylinder(.04,.064,.08,8,brass,group,0,height+.32,0);
    const halo = new THREE.Sprite(rememberMaterial(new THREE.SpriteMaterial({
      map:surfaces.feather, color:0xffb256, blending:THREE.AdditiveBlending,
      depthWrite:false, opacity:.42, toneMapped:false
    })));
    halo.position.set(0,height-.06,0);halo.scale.setScalar(1.54);
    lanterns.push(halo);
    // Only these clones fade; shared metal, wood and light materials stay intact.
    var copies = new Map(), fadingMaterials = [];
    group.traverse(function(object) {
      if (!object.isMesh) return;
      var original = object.material, copy = copies.get(original);
      if (!copy) {
        copy = rememberMaterial(original.clone()); copy.transparent = true; copies.set(original, copy);
        fadingMaterials.push({ material: copy, opacity: original.opacity, depthWrite: original.depthWrite });
      }
      object.material = copy;
    });
    // Keep a shoulder's width around the post, even without its old halo mesh.
    viewOccluders.push({ object:group,bounds: new THREE.Box3().setFromObject(group).expandByScalar(.29), materials: fadingMaterials, fade: 1 });
    // Only the fixture belongs to the camera occlusion bounds.
    group.add(halo);
    bloomLights.push({halo,fixture:viewOccluders.at(-1)});
    var light = new THREE.PointLight(0xffb365, strong ? 9.3 : 6.7, strong ? 7.8 : 6.2, 2);
    light.position.set(x, height + 0.05, z); scene.add(light);
    lanternLights.push(light);
    var pool = mesh(new THREE.CircleGeometry(strong ? 1.5 : 1.15, 24), basic(0xffc276, { map:surfaces.feather,transparent:true,opacity:.24,depthWrite:false,blending:THREE.AdditiveBlending }), scene, x, z < 1 ? 0.172 : 0.022, z);
    pool.rotation.x = -Math.PI / 2; lanterns.push(pool);
  }
  lamp(-1.40, -6.8, 1.95, true);
  lamp(1.40, -2.6, 1.9, false);
  lamp(-3.0, 3.0, 2.5, true);
  lamp(6.7, 5.6, 2.8, false);
  // End-of-pier brass detail and a calm launch circle.
  // A quiet shared photo mark on existing walkable sand, never a collision obstacle.
  var photoMark = new THREE.Group(); photoMark.name='beach-photo-spot'; scene.add(photoMark);
  var photoRing=mesh(new THREE.RingGeometry(.80,.835,48),basic(0xf2d7a1,{transparent:true,opacity:.47,depthWrite:false,side:THREE.DoubleSide}),photoMark,PHOTO_SPOT.x,groundHeightAt(PHOTO_SPOT.x,PHOTO_SPOT.z)+.018,PHOTO_SPOT.z);
  photoRing.rotation.x=-Math.PI/2;
  var photoSignX=PHOTO_SPOT.x+1.45,photoSignZ=PHOTO_SPOT.z-.25,photoSignY=groundHeightAt(photoSignX,photoSignZ);
  cylinder(.035,.045,.64,6,woodLight,photoMark,photoSignX,photoSignY+.32,photoSignZ);
  var photoSign=box(.58,.36,.075,woodLight,photoMark,photoSignX,photoSignY+.72,photoSignZ);
  box(.32,.19,.02,basic(0x315a83),photoSign,0,0,.049);
  var photoLens=cylinder(.064,.064,.034,16,basic(0xdbe8f2),photoSign,0,0,.07);photoLens.rotation.x=Math.PI/2;
  box(.10,.045,.02,ivory,photoSign,.17,.07,.07);
  var launchRing = mesh(new THREE.RingGeometry(0.43, 0.46, 40), basic(0xf6d69a, { transparent: true, opacity: 0.42, depthWrite: false }), scene, 0, 0.17, -5.93);
  launchRing.rotation.x = -Math.PI / 2;
  box(0.62, 0.035, 0.12, metal, scene, 0, 0.185, -7.02);
  cylinder(0.075, 0.08, 0.16, 8, metal, scene, 0, 0.25, -6.91);

  function bench(x, z, rotation, id) {
    var group = new THREE.Group(); group.position.set(x, groundHeightAt(x,z), z); group.rotation.y = rotation || 0; scene.add(group);
    group.userData.oseyBenchId = id; benchTargets.push(group);
    var g=BENCH_GEOMETRY,seatY=g.seatSurface-group.position.y;
    function part(w,h,d,mat,xp,yp,zp,type){var item=box(w,h,d,mat,group,xp,yp,zp);item.castShadow=type!=='frame';item.receiveShadow=true;item.userData.oseyBenchPart=type;return item;}
    for (var slat = 0; slat < 4; slat++) {
      part(g.width,.055,g.seatDepth/4-.01,woodLight,0,seatY-.0275,g.seatCenterZ-g.seatDepth/2+(slat+.5)*g.seatDepth/4,'seat');
      part(g.width,.085,g.backDepth,wood,0,seatY+.16+slat*.105,g.backZ,'back');
    }
    [-g.width/2+.16,g.width/2-.16].forEach(function(xp) {
      part(.075,seatY,.075,metal,xp,seatY/2,-.15,'frame');
      part(.075,seatY+.53,.075,metal,xp,(seatY+.53)/2,g.backZ,'frame');
      part(.09,.055,.54,metal,xp,seatY+.17,0,'frame');
    });
  }
  HARBOR_BENCHES.forEach(function(seat) { bench(seat.x, seat.z, seat.rotation, seat.id); });
  // A few coastal trees and boulders frame the sand without becoming invisible walls.
  function tree(x, z, height, lean, planter=false) {
    var group = new THREE.Group(); group.position.set(x, groundHeightAt(x,z), z); group.rotation.z = lean || 0; scene.add(group);
    var trunk=cylinder(planter ? .09 : .12, planter ? .135 : .19, height, 12, material(0x80674d, { flatShading: false,transparent:true }), group, 0, height / 2, 0);
    trunk.castShadow=true;
    trunk.material.map=surfaces.wood;
    group.updateWorldMatrix(true,true);
    viewOccluders.push({object:trunk,bounds:new THREE.Box3().setFromObject(trunk).expandByScalar(.10),materials:[{material:trunk.material,opacity:1,depthWrite:true}],fade:1});
    var crown = new THREE.Group();
    crown.userData.oseyFoliageCrown=true;
    crown.position.y=height;
    if(planter) {
      group.name='Park planter palm';
      crown.scale.setScalar(.81);
    }
    group.add(crown);
    foliageCrowns.push(crown);
    const leaves=coastalBatch(THREE,crown,'Folded palm leaves',rememberMaterial(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.91})),rememberGeometry);
    for (var frond = 0; frond < 15; frond++) {
      var a = frond * 2.39996 + x*.57;
      var frondGeo = new THREE.BufferGeometry();
      var length = 1.92 - .045*frond + Math.sin(x+frond)*.18, segments = planter ? 11 : 18, vertices = [], indices = [];
      for (var segment = 0; segment <= segments; segment++) {
        var t = segment / segments, distance = length * t;
        var width = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.32 * (1 - t * 0.25) * (segment%4===2?.7:1) + 0.004;
        var arc = .015 + Math.sin(t*Math.PI)*(.43+.12*Math.sin(a)) + t*(frond*.083-.28) - t*t*(.89+.17*Math.cos(a));
        var curve = a + Math.sin(t * Math.PI) * 0.055;
        var cx = Math.cos(curve) * distance, cz = Math.sin(curve) * distance;
        vertices.push(cx - Math.sin(curve) * width, arc, cz + Math.cos(curve) * width,
          cx, arc + Math.sin(t * Math.PI) * 0.045, cz,
          cx + Math.sin(curve) * width, arc, cz - Math.cos(curve) * width);
        if (segment < segments) {
          var offset = segment * 3;
          indices.push(offset, offset + 3, offset + 1, offset + 1, offset + 3, offset + 4,
            offset + 1, offset + 4, offset + 2, offset + 2, offset + 4, offset + 5);
        }
      }
      frondGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); frondGeo.setIndex(indices);
      frondGeo.computeVertexNormals();
      leaves.add(frondGeo,[0x247965,0x388465,0x4b9864,0x73aa57,0x9ab958][Math.floor(frond/3)],0,0,0);
    }
    for(let k=0;k<3;k++)leaves.add(new THREE.IcosahedronGeometry(.17,1),0xb77a37,.17*Math.sin(k*2.09),-.13,.17*Math.cos(k*2.09));
    leaves.finish().castShadow=true;
  }
  HARBOR_TREES.forEach(function(p){tree(p.x,p.z,p.height,p.lean);});
  // The trunks grow inside existing planter colliders, clear of seats and
  // navigation. Use the same near-camera crown and trunk fade as on the beach.
  const parkPalms = [[2,3.96,.065],[4,3.31,-.058],[6,3.73,.053],[9,3.24,-.037],[11,3.85,.049]];
  for(const [index,height,lean] of parkPalms) {
    const bed=MINING_INSTALLATION.planters[index];
    tree(bed.x,bed.z,height,lean,true);
  }
  var rockLocations = HARBOR_ROCKS;
  rockLocations.forEach(function(r, i) { var rock = ico(r[2], 1, stone, scene, r[0], r[2] * 0.34, r[1]); rock.scale.set(1.2, 0.7, 0.85); rock.rotation.y = i;rock.castShadow=rock.receiveShadow=true; });
  // Small shells and soft path stones suggest destinations without billboard text.
  for (var shell = 0; shell < 27; shell++) {
    var sx = Math.sin(shell * 12.13) * 8.2, sz = 1.55 + ((shell * 2.27) % 8.0);
    var shellMesh = ico(0.035 + (shell % 3) * 0.012, 0, ivory, scene, sx, 0.028, sz); shellMesh.scale.y = 0.35;
  }
  for (var paver = 0; paver < 7; paver++) {
    var pathStone = cylinder(0.25, 0.28, 0.025, 7, sandDark, scene, -0.18 + Math.sin(paver) * 0.12, 0.02, 2.55 + paver * 0.64);
    pathStone.scale.z = 0.72; pathStone.rotation.y = paver;
  }

  var atmosphere = createCoastalAtmosphere(THREE,{scene:scene,renderer:renderer,camera:camera,water:water,sandMaterials:[sand,sandDark],hemisphere:hemisphere,keyLight:moonlight,fillLight:beachFill,lanternLights:lanternLights,lampHalos:lanterns});
  var shallowTarget=scene.getObjectByName('coastal-wet-sand');if(shallowTarget)groundTargets.push(shallowTarget);
  var wadingRipples=createWadingRipples(THREE,{scene:scene});
  var beachLife=createBeachLife(THREE,{scene:scene,groundHeightAt:groundHeightAt,isStandable:isStandable});
  const coast=dressCoast(THREE,{scene,materials:rememberMaterial,geometry:rememberGeometry,trees:HARBOR_TREES,rocks:HARBOR_ROCKS,
    benchSeats:HARBOR_BENCHES,groundHeightAt,feather:surfaces.feather});
  var marineLife=createMarineLife(THREE,{scene:scene});
  var eveningScene=createEveningScene(THREE,{scene,camera,renderer,groundHeightAt});
  var eveningDisplay={showcase:null,preview:false,previewOccurrence:null};
  var miningSite=createMiningSite(THREE,{scene:scene,groundHeightAt:groundHeightAt,terrainColor:sand.color,bitcoinReward:{onAppear:()=>notify('onActionSound',{type:'mine-reward'})}});
  var skippingSite=createSkippingSite(THREE,{scene:scene,onSplash:function(hit){var distance=Math.hypot(hit.x-position.x,hit.z-position.z);if(distance<32)notify('onActionSound',{type:'skip',surface:'water',distance:distance,remote:hit.playerId!==localIdentity.id});}});
  var miningObstacles=miningSite.getObstacles().map(function(item){return {...item,physical:true};});
  var parkBranch=scene.getObjectByName('OseyMiningSite');
  // Separate fading materials let an occluding fixture clear the sightline
  // while nearby structures that share its colors remain visible.
  function parkViewOccluder(objects,precise) {
    var copies=new Map(),fadingMaterials=[],bounds=new THREE.Box3();
    objects.forEach(function(object){
      object.updateWorldMatrix(true,false);
      bounds.union(new THREE.Box3().setFromObject(object));
      function copyMaterial(original){
        var copy=copies.get(original);
        if(!copy){copy=rememberMaterial(original.clone());copy.transparent=true;copies.set(original,copy);fadingMaterials.push({material:copy,opacity:original.opacity,depthWrite:original.depthWrite});}
        return copy;
      }
      object.material=Array.isArray(object.material)?object.material.map(copyMaterial):copyMaterial(object.material);
    });
    if(fadingMaterials.length)viewOccluders.push({bounds:bounds.expandByScalar(.08),materials:fadingMaterials,fade:1,preciseObjects:precise?objects:null});
  }
  if(parkBranch){
    const parkGround=parkBranch.getObjectByName('OseyBitcoinParkLawn');
    if(parkGround) {
      parkGround.material.map=surfaces.sand;
      applySandUV(THREE,parkGround.geometry,parkBranch.position.z,parkBranch.position.x);
    }
    var roofPieces=[];
    parkBranch.traverse(function(object){
      if(object.isMesh&&object.userData.oseyParkRoof===true)roofPieces.push(object);
      const courtFrame = object.name === 'OseyParkCourtCrown' || object.name === 'OseyParkCourtCrownSupport';
      if (courtFrame || object.name === 'OseyMiningPavilionPost') {
        const pieces = [];
        object.traverse(function(part) { if (part.isMesh) pieces.push(part); });
        parkViewOccluder(pieces, courtFrame);
      }
    });
    parkViewOccluder(roofPieces);
    var museumWall=parkBranch.getObjectByName('OseyBitcoinMuseumWall'),museumPieces=[];
    if(museumWall){museumWall.traverse(function(object){if(object.isMesh)museumPieces.push(object);});parkViewOccluder(museumPieces);}
    var parkEntrance=parkBranch.getObjectByName('OseyBitcoinParkEntrance'),entrancePieces=[];
    if(parkEntrance){parkEntrance.traverse(function(object){if(object.isMesh)entrancePieces.push(object);});parkViewOccluder(entrancePieces,true);}
  }
  if(parkBranch){parkBranch.updateWorldMatrix(true,true);parkViewBounds=new THREE.Box3().setFromObject(parkBranch);}
  beachLife.update(Date.now()/1000,0,{mode:atmosphere.getMode(),reduced:reduced,playerPosition:position});
  function setAtmosphere(mode,immediate) { if(cameraRig.getState().stargazing&&mode!=='night')setStargazing(false);var result=atmosphere.setMode(mode,immediate); notify('onAtmosphereChange',atmosphere.getMode()); wake(); return result; }
  function getAtmosphere() { return atmosphere.getMode(); }
  function setStargazing(value) {
    value=!!value;if(disposed||controlsLocked||value&&action==='jump')return false;
    if(cameraRig.getState().stargazing===value)return false;
    if(value){interruptMining();cancelEmote();input.x=0;input.z=0;waypoints=[];pendingBench=null;pendingBeach=null;routeGoal=null;setRunning(false);wasMoving=false;clearFocus();destinationRing.visible=false;skyPreviousMode=getAtmosphere();}
    cameraRig.setStargazing(value);pointerCancel();
    notify('onStargazingChange',value);
    atmosphere.setMode(value?'night':skyPreviousMode||'night',reduced);
    if(atmosphere.setStargazing)atmosphere.setStargazing(value);
    notify('onAtmosphereChange',getAtmosphere());publishPose(true);publishView();wake();return true;
  }
  function adjustCamera(command){if(controlsLocked||disposed)return false;cameraGesture();
    if(command.startsWith('preset-')){if(!cameraRig.preset(command.slice(7)))return false;}
    else if(command==='near')cameraRig.zoom(-180);else if(command==='far')cameraRig.zoom(180);
    else if(command==='up')cameraRig.rotate(0,35);else if(command==='down')cameraRig.rotate(0,-35);
    else if(command==='left')cameraRig.rotate(45,0);else if(command==='right')cameraRig.rotate(-45,0);
    else if(!cameraRig.preset(command))return false;
    publishView();wake();return true;
  }

  function safeNickname(value) {
    var text = String(value == null ? '여행자' : value).replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
    // The host appends a short public suffix. Bound the name by Unicode code points,
    // keeping that suffix even when a long name consists of two-unit emoji.
    var suffix = text.match(/( · [a-z\d]{4})$/i);
    var ending = suffix ? suffix[1] : '';
    var name = ending ? text.slice(0, -ending.length) : text;
    return Array.from(name).slice(0, 32).join('') + ending || '여행자';
  }
  function safeColor(value, fallback) { return typeof value === 'string' && /^#[a-f\d]{6}$/i.test(value) ? value : (fallback || '#1755e8'); }
  function canvasTexture(paint, width, height) {
    var element = document.createElement('canvas'); element.width = width; element.height = height;
    var context = element.getContext('2d'); if (!context) return null;
    paint(context, width, height);
    var texture = new THREE.CanvasTexture(element); textures.add(texture);
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
  function nameTag(identity, mine) {
    var label = (mine ? '나 · ' : '') + safeNickname(identity.nickname),accent=safeColor(identity.color),badge=badgeById(identity.badge)||badgeForGuest(identity.id);
    // Size the badge to the displayed name. Keep the text height independent
    // of the nickname length, especially on short landscape screens.
    const nameUnits=Array.from(label).reduce((n,c)=>n+(c.charCodeAt(0)<128 ? .64 : 1),0);
    const tagWidth=Math.min(512,Math.max(274,Math.ceil(132+nameUnits*38)));
    var texture = canvasTexture(function(ctx, w, h) {
      // Keep the full reading area reserved for greetings and longer names.
      // Trim only the painted backing, leaving the typographic scale intact.
      ctx.translate((w-tagWidth)/2,0);
      w=tagWidth;
      ctx.fillStyle = 'rgba(15,30,46,0.84)';
      ctx.strokeStyle = accent; ctx.lineWidth = mine?5:3;
      var r = 44;
      ctx.beginPath(); ctx.moveTo(r, 3); ctx.lineTo(w-r, 3); ctx.quadraticCurveTo(w-3, 3, w-3, r);
      ctx.lineTo(w-3, h-r); ctx.quadraticCurveTo(w-3, h-3, w-r, h-3); ctx.lineTo(r, h-3);
      ctx.quadraticCurveTo(3, h-3, 3, h-r); ctx.lineTo(3, r); ctx.quadraticCurveTo(3, 3, r, 3); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle=accent;ctx.beginPath();ctx.arc(49,h/2,31,0,Math.PI*2);ctx.fill();
      ctx.font='40px system-ui, Apple Color Emoji, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffefa';ctx.fillText(badge.emoji,49,h/2+1);
      ctx.fillStyle = '#f8f7f3'; ctx.font = '600 36px system-ui, sans-serif';
      // Participant-controlled names are canvas text, never HTML.
      ctx.fillText(label, (w+85)/2, h/2+1, w-112);
    }, 512, 92);
    if (!texture) return new THREE.Group();
    var tag = new THREE.Sprite(rememberMaterial(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped:false })));
    tag.name='name-tag';tag.position.set(0, nameTagHeight(identity.id), 0); tag.scale.set(1.60, 0.29, 1); tag.renderOrder = mine ? 20 : 15; return tag;
  }
  function showQuickChat(event){
    if(disposed||!event||!Number.isFinite(event.at))return false;
    var phrase=phraseById(event.phraseId),person=event.playerId===localIdentity.id?localAvatar:remotePlayers.get(event.playerId);
    var age=Math.max(0,Date.now()/1000-event.at);if(!phrase||!person||age>=4)return false;
    if(person.speech)disposeBranch(person.speech);
    var texture=canvasTexture(function(ctx,w,h){ctx.fillStyle='#fffaf0';ctx.beginPath();ctx.moveTo(22,2);ctx.lineTo(w-22,2);ctx.quadraticCurveTo(w-2,2,w-2,22);ctx.lineTo(w-2,h-22);ctx.quadraticCurveTo(w-2,h-2,w-22,h-2);ctx.lineTo(22,h-2);ctx.quadraticCurveTo(2,h-2,2,h-22);ctx.lineTo(2,22);ctx.quadraticCurveTo(2,2,22,2);ctx.fill();ctx.fillStyle='#172333';ctx.font='600 38px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(phrase.label,w/2,h/2,w-32);},512,100);
    if(!texture)return false;
    var bubble=new THREE.Sprite(rememberMaterial(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false})));
    bubble.name='speech-bubble';bubble.position.y=2.48;bubble.scale.set(1.7,.34,1);bubble.renderOrder=30;person.group.add(bubble);person.speech=bubble;person.speechUntil=elapsed+4-age;wake();return true;
  }
  function clearQuickChat(playerId){
    if(disposed)return false;
    var person=playerId===localIdentity.id?localAvatar:remotePlayers.get(playerId);
    if(!person||!person.speech)return false;
    disposeBranch(person.speech);person.speech=null;person.speechUntil=0;wake();return true;
  }
  function updateIdentityLabels(dt){
    camera.updateMatrixWorld(true);
    var list=[localAvatar,...[...remotePlayers.values()].sort(function(a,b){return String(a.identity.id).localeCompare(String(b.identity.id));}),...(sledGhost?[sledGhost]:[])],rectangles=[];
    var height=Math.max(1,mount.clientHeight||650),width=Math.max(1,mount.clientWidth||410),pixelScale=height/(2*Math.tan(camera.fov*Math.PI/360));
    var cameraUp=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion),cameraRight=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
    list.forEach(function(person){
      if(person.speech&&elapsed>=person.speechUntil){disposeBranch(person.speech);person.speech=null;}
      var tag=person.tag;if(!tag)return;tag.updateWorldMatrix(true,false);var worldPoint=new THREE.Vector3();tag.getWorldPosition(worldPoint);var depth=-worldPoint.clone().applyMatrix4(camera.matrixWorldInverse).z;
      tag.visible=depth>.1&&!focusedMine&&!cameraRig.getState().stargazing&&!(skippingMode&&person===localAvatar);if(!tag.visible){if(person.speech)person.speech.visible=false;return;}
      const racing=sledRace?.race.mode==='race'&&isSledRider(person.group.userData.oseyPlayerId);
      const labelWidth=racing?Math.min(148,width*.35):Math.min(180,width*.44);
      const labelHeight=labelWidth*32/180,speechWidth=labelWidth,speechHeight=labelWidth*35/180;
      var point=worldPoint.clone().project(camera),x=(point.x+1)*width/2,y=(1-point.y)*height/2;
      var fittedX=x>=0&&x<=width?Math.max(labelWidth/2+8,Math.min(width-labelWidth/2-8,x)):x,horizontalShift=fittedX-x;
      x=fittedX;
      // Reserve the name and its greeting as one stack, so a neighboring name
      // cannot land in the small gap between them. Dimensions are CSS pixels.
      var spacing=(labelHeight+speechHeight)/2+7,stackHeight=labelHeight+(person.speech?speechHeight+7:0);
      var stackY=y-(person.speech?(speechHeight+7)/2:0);
      // Keep the hairline clear when the camera backs off in landscape.
      var lift=!sledRace && height<=500 && width>height ? 6 : 0;
      for(var attempt=0;attempt<=rectangles.length;attempt++){
        var blocked=rectangles.find(function(rect){return Math.abs(rect.x-x)<(rect.w+labelWidth)/2+5&&Math.abs(rect.y-(stackY-lift))<(rect.h+stackHeight)/2+5;});
        if(!blocked)break;lift=Math.max(lift,stackY-blocked.y+(blocked.h+stackHeight)/2+7);
      }
      var previous=tag.userData.lift||0;
      // Move out of a collision immediately; settle back gently once it clears.
      var shownLift=lift>=previous||reduced?lift:previous+(lift-previous)*(1-Math.exp(-dt*15));
      if(rectangles.some(function(rect){return Math.abs(rect.x-x)<(rect.w+labelWidth)/2+5&&Math.abs(rect.y-(stackY-shownLift))<(rect.h+stackHeight)/2+5;}))shownLift=lift;
      tag.userData.lift=shownLift;rectangles.push({x:x,y:stackY-shownLift,w:labelWidth,h:stackHeight});
      var unitsPerPixel=depth/pixelScale;
      tag.scale.set(labelWidth*unitsPerPixel,labelHeight*unitsPerPixel,1);
      // Camera-plane offsets retain depth and the readable screen dimensions.
      var fittedPoint=worldPoint.clone().addScaledVector(cameraRight,horizontalShift*unitsPerPixel);
      tag.position.copy(person.group.worldToLocal(fittedPoint.clone().addScaledVector(cameraUp,shownLift*unitsPerPixel)));
      if(person.speech){
        person.speech.visible=true;person.speech.scale.set(speechWidth*unitsPerPixel,speechHeight*unitsPerPixel,1);
        person.speech.position.copy(person.group.worldToLocal(fittedPoint.clone().addScaledVector(cameraUp,(shownLift+spacing)*unitsPerPixel)));
        person.speech.material.opacity=Math.min(1,(person.speechUntil-elapsed)/.25);
      }
    });
  }
  function disposeBranch(branch) {
    if (!branch) return;
    var controller = branch.userData.oseyAvatarController;
    if (controller) { controller.dispose(); avatarControllers.delete(controller); }
    branch.traverse(function(object) {
      if (object.geometry && geometries.has(object.geometry)) { object.geometry.dispose(); geometries.delete(object.geometry); }
      var mats = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      mats.forEach(function(mat) {
        if (!materials.has(mat)) return;
        if (mat.map && mat.map!==surfaces.feather && textures.has(mat.map)) { mat.map.dispose(); textures.delete(mat.map); }
        mat.dispose(); materials.delete(mat);
      });
    });
    if (branch.parent) branch.parent.remove(branch);
  }
  // Models are supplied by the asset library; the world owns placement and identity.
  var avatarControllers = new Set();
  function nameTagHeight(id) { return wardrobeAppearances.get(id)?.hat === 'beach-bucket-hat' ? 2.36 : 2.02; }
  function wardrobeOwnerInUse(id) {
    return id === localIdentity.id || remotePlayers.has(id) || [...boatMap.values()].some(boat => boat.ownerId === id);
  }
  function forgetUnusedWardrobe(id) {
    if (id == null || wardrobeOwnerInUse(id)) return false;
    wardrobeAppearances.delete(id); wardrobeVisuals.forgetAppearance(id); return true;
  }
  function setWardrobe(value) {
    if (disposed || !value || typeof value !== 'object' || Array.isArray(value)) return;
    const incoming = new Map(Object.entries(value).map(([id, appearance]) => [id, readWardrobeAppearance(appearance)]));
    for (const id of wardrobeAppearances.keys()) if (!incoming.has(id)) {
      if (!forgetUnusedWardrobe(id)) wardrobeVisuals.setAppearance(id, null);
    }
    wardrobeAppearances = incoming;
    for (const [id, appearance] of incoming) wardrobeVisuals.setAppearance(id, appearance);
    wake();
  }
  function buildAvatar(identity, mine, virtual = false) {
    if (typeof callbacks.createAvatar !== 'function') throw new Error('The OSEY avatar library is required.');
    var group = new THREE.Group(), rig = new THREE.Group(); group.add(rig); scene.add(group);
    group.userData.oseyPlayerId = identity.id; group.userData.oseyLocal = mine;
    var model = callbacks.createAvatar(identity);
    rig.add(model.root); avatarControllers.add(model); group.userData.oseyAvatarController = model;
    if (!virtual && identity.id !== null) wardrobeVisuals.attachAvatar(identity.id, model.root);
    var shadow = mesh(new THREE.PlaneGeometry(1.3,.95), basic(0x342943, {transparent:true, opacity:.59, depthWrite:false}), group, 0, 0.007, 0); shadow.rotation.x = -Math.PI/2;
    shadow.material.map=surfaces.feather;
    // A chosen marker color distinguishes people without tinting their skin or clothes.
    var marker = mesh(new THREE.RingGeometry(0.33, 0.36, 40), basic(safeColor(identity.color), {transparent:true, opacity:0.68, depthWrite:false, side:THREE.DoubleSide}), group, 0, 0.010, 0); marker.rotation.x = -Math.PI/2;
    if (mine) {
      var halo = mesh(new THREE.RingGeometry(0.40, 0.435, 48), basic(0x1755e8, {transparent:true, opacity:0.92, depthWrite:false, side:THREE.DoubleSide}), group, 0, 0.013, 0); halo.rotation.x = -Math.PI/2;
      var haloFill = mesh(new THREE.CircleGeometry(0.40, 48), basic(0x1755e8, {transparent:true, opacity:0.08, depthWrite:false}), group, 0, 0.009, 0); haloFill.rotation.x = -Math.PI/2;
    }
    var tag = nameTag(identity, mine); group.add(tag);
    return {group:group, rig:rig, model:model, tag:tag};
  }
  function animateAvatar(person, moving, phase, distance, dt, state) {
    var motion = Object.assign({ distance: distance || 0, dt: dt || 0 }, state || {});
    if (motion.action === 'jump' || motion.action === 'emote' || motion.action === 'mine') motion.actionId = person === localAvatar ? activeActionId : person.actionId;
    if (person === localAvatar) motion.onFootstep = localFootstep;
    person.model.animate(phase, moving, reduced, motion);
    const source=person.model.root.children[0] || person.model.root;
    if(source!==person.shadowSource){
      source.traverse(node=>{if(node.isSkinnedMesh)node.castShadow=true;});
      person.shadowSource=source;
    }
  }
  function soundSurface() { return wadingDepthAt(position.x,position.z)>.04?'water':Math.abs(position.x) < 1.42 && position.z < 1.97 ? 'wood' : 'sand'; }
  function localFootstep(detail) {
    var groundedJump = action === 'jump' && actionProgress >= JUMP_LANDING;
    if ((action !== 'idle' && !groundedJump && !(action === 'sit' && seatMotion(actionProgress,seatLeaving).stepping)) || controlsLocked || paused) return;
    notify('onActionSound', Object.assign({}, detail, { type: 'step', surface: soundSurface() }));
  }
  var localAvatar=buildAvatar(localIdentity,true),avatar=localAvatar.group;
  avatar.position.copy(position); avatar.rotation.y=0;
  var destinationRing=mesh(new THREE.RingGeometry(0.20,0.235,32),basic(0xf8e4b5,{transparent:true,opacity:0.7,depthWrite:false}),scene,0,0.03,0);
  destinationRing.rotation.x=-Math.PI/2; destinationRing.visible=false;
  function setLocalAvatar(data) {
    if (disposed) return; data=data||{};
    var identity={id:data.id===undefined?localIdentity.id:data.id===null?null:String(data.id),nickname:data.nickname===undefined?localIdentity.nickname:safeNickname(data.nickname),gender:data.gender==='female'?'female':data.gender==='male'?'male':localIdentity.gender,color:safeColor(data.color,localIdentity.color),badge:(badgeById(data.badge)||badgeById(localIdentity.badge)||badgeForGuest(data.id)).id};
    var previousId=localIdentity.id;
    var changed=identity.nickname!==localIdentity.nickname||identity.gender!==localIdentity.gender||identity.color!==localIdentity.color||identity.badge!==localIdentity.badge;
    if(previousId!==identity.id)wardrobeVisuals.removeAvatar(previousId);
    localIdentity=identity;
    if (identity.id!==null&&remotePlayers.has(identity.id)) removePlayer(identity.id);
    if(changed) { var rotation=avatar.rotation.y; wardrobeVisuals.removeAvatar(previousId); disposeBranch(avatar); localAvatar=buildAvatar(localIdentity,true); avatar=localAvatar.group; avatar.position.set(position.x,groundHeight(position.x,position.z),position.z); avatar.rotation.y=rotation; }
    else if(identity.id !== null && previousId!==identity.id) wardrobeVisuals.attachAvatar(identity.id, localAvatar.model.root);
    if(previousId!==identity.id)forgetUnusedWardrobe(previousId);
    avatar.userData.oseyPlayerId = identity.id;
    wake(); return Object.assign({},localIdentity);
  }
  function removePlayer(id) { id=String(id);petActions.delete(id);skippingActions.delete(id); var person=remotePlayers.get(id); if(!person)return false; if(sledWatch?.playerId===id)stopWatchingSledRide(); wardrobeVisuals.removeAvatar(id); disposeBranch(person.group); remotePlayers.delete(id); forgetUnusedWardrobe(id); return true; }
  function snapPlayer(data) {
    var person=remotePlayers.get(data?.id);
    if(!person||!Number.isFinite(data.x)||!Number.isFinite(data.z)||!isOnHarborSurface(data.x,data.z))return false;
    petActions.delete(data.id);skippingActions.delete(data.id);person.targetX=data.x;person.targetZ=data.z;
    person.group.position.set(data.x,groundHeight(data.x,data.z),data.z);person.rig.position.y=0;
    person.group.rotation.y=person.targetRotation=Number.isFinite(data.rotation)?data.rotation:0;
    wake();return true;
  }
  /** Full remote snapshot: omitted players are removed, and there are no seeded placeholder people. */
  function syncPlayers(players) {
    if(disposed)return; var seen=new Set(),actionNow=performance.now()/1000;
    (Array.isArray(players)?players:[]).forEach(function(data) {
      if(!data||data.id==null||!Number.isFinite(data.x)||!Number.isFinite(data.z))return;
      var id=String(data.id); if(id===localIdentity.id||seen.has(id))return; seen.add(id);
      var identity={id:id,nickname:safeNickname(data.nickname),gender:data.gender==='female'?'female':'male',color:safeColor(data.color,'#91c6cd'),badge:(badgeById(data.badge)||badgeForGuest(id)).id};
      var person=remotePlayers.get(id);
      if(person&&(person.identity.nickname!==identity.nickname||person.identity.gender!==identity.gender||person.identity.color!==identity.color||person.identity.badge!==identity.badge)) {
        var previous=person.group.position.clone(),rotation=person.group.rotation.y;
        wardrobeVisuals.removeAvatar(id); disposeBranch(person.group); Object.assign(person,buildAvatar(identity,false)); person.group.position.copy(previous); person.group.rotation.y=rotation;
      }
      if(!person) { person=buildAvatar(identity,false); person.group.position.set(data.x,groundHeight(data.x,data.z),data.z); person.group.rotation.y=Number.isFinite(data.rotation)?data.rotation:0; person.phase=(hashId(id)%1000)/100; remotePlayers.set(id,person); }
      person.identity=identity; person.targetX=data.x; person.targetZ=data.z; person.targetRotation=Number.isFinite(data.rotation)?data.rotation:person.group.rotation.y; person.moving=!!data.moving;
      var nextEmote = data.action === 'emote' ? emoteById(data.emote) : null;
      var nextAction = data.action === 'sit' && seatById(data.seatId) ? 'sit' : data.action === 'jump' ? 'jump' : data.action==='mine'&&isNearMiningSite(data)?'mine':nextEmote ? 'emote' : 'idle';
      if(nextAction!=='idle'||data.moving){petActions.delete(id);skippingActions.delete(id);}
      var nextSeat = nextAction === 'sit' ? data.seatId : null;
      var nextActionId = (nextAction === 'jump' || nextAction === 'emote' || nextAction === 'mine') && typeof data.actionId === 'string' ? data.actionId : undefined;
      var nextProgress = Number.isFinite(data.actionProgress) ? Math.max(0, Math.min(1, data.actionProgress)) : nextAction === 'sit' ? 1 : 0;
      var nextLeaving = nextAction === 'sit' && (data.seatLeaving === true || (data.seatLeaving === undefined && person.action === 'sit' && nextSeat === person.seatId && (nextProgress < person.actionProgress || (person.seatLeaving && nextProgress === person.actionProgress))));
      if (nextAction === 'sit') {
        if (person.action !== 'sit' || nextSeat !== person.seatId || !Number.isFinite(person.seatDisplayProgress)) person.seatDisplayProgress = nextProgress;
        else if (nextLeaving && !person.seatLeaving) person.seatDisplayProgress = seatExitProgress(person.seatDisplayProgress);
      }
      // The host reconciles its whole cached roster for each individual packet.
      // Another guest's update must not restart this guest's jump clock.
      var duration = nextAction === 'jump' ? JUMP_DURATION : nextAction==='mine'?MINING_DURATION_MS/1000:nextEmote?.duration;
      var newInstance = person.action !== nextAction || person.emote !== nextEmote?.id || person.actionId !== nextActionId || (!nextActionId && nextProgress < (person.actionProgress || 0) - .02);
      if (newInstance || person.seatId !== nextSeat || person.actionProgress !== nextProgress || person.seatLeaving !== nextLeaving) {
        var alreadyShown = duration && !newInstance ? (person.actionClockProgress || 0) + Math.max(0,actionNow - person.actionReceived) / duration : 0;
        person.actionClockProgress = duration ? Math.min(1,Math.max(nextProgress,alreadyShown)) : 0;
        person.actionReceived = actionNow;
      }
      person.seatLeaving = nextLeaving;
      person.action = nextAction; person.seatId = nextSeat; person.actionProgress = nextProgress;
      person.emote = nextEmote?.id;
      person.actionId = nextActionId;
      person.running=data.running===true;
    });
    remotePlayers.forEach(function(person,id) {if(!seen.has(id))removePlayer(id);}); wake();
  }

  function groundHeight(x,z) {return groundHeightAt(x,z);}
  function peopleObstacles() {
    var result=[];
    remotePlayers.forEach(function(person) {
      result.push({x:person.group.position.x,z:person.group.position.z,radius:.52});
      if(isSledRider(person.identity.id))return;
      // Render interpolation trails the last packet. Check that newer endpoint
      // as well, including one 10Hz packet interval plus a frame for a mover.
      var moving=person.moving&&person.action!=='sit'&&person.action!=='emote'&&person.action!=='mine';
      var margin=moving?(person.running?SEA_RUN_SPEED:SEA_WALK_SPEED)*.12:0;
      if (margin || Math.hypot(person.targetX-person.group.position.x,person.targetZ-person.group.position.z)>.002)
        result.push({x:person.targetX,z:person.targetZ,radius:.52+margin,predictive:true});
    });
    if(beachLife)result.push(...beachLife.getObstacles());
    if(miningSite)result.push(...miningObstacles);
    return result;
  }
  function guestClearance(person) {return person.physical?(person.radius||0)+.50:Math.max(PLAYER_CLEARANCE,(person.radius||.52)+.50);}
  function canMovePastPeople(start,end,people) {
    return people.every(function(person) {
      var before=Math.hypot(start.x-person.x,start.z-person.z),after=Math.hypot(end.x-person.x,end.z-person.z);
      return after>=guestClearance(person)-.0001 || (before<guestClearance(person)&&after>=before-.000001);
    });
  }
  function remoteCollisionPoint(person,start,target,sweep) {
    var people=[{x:position.x,z:position.z,radius:.52},...miningObstacles];
    remotePlayers.forEach(function(other){if(other!==person)people.push({x:other.group.position.x,z:other.group.position.z,radius:.52});});
    var dx=target.x-start.x,dz=target.z-start.z,length2=dx*dx+dz*dz,fraction=1,contact=null;
    if (sweep && length2>.00000001) people.forEach(function(other) {
      var radius=guestClearance(other),sx=start.x-other.x,sz=start.z-other.z,c=sx*sx+sz*sz-radius*radius;
      if(c<-.0001)return;
      var b=2*(sx*dx+sz*dz),discriminant=b*b-4*length2*c;
      if(discriminant<0)return;
      var enter=(-b-Math.sqrt(discriminant))/(2*length2);
      if(enter>=-.000001&&enter<fraction){fraction=Math.max(0,enter-.00001);contact=other;}
    });
    var point={x:start.x+dx*fraction,z:start.z+dz*fraction};
    if(contact&&fraction<1) {
      // Keep the tangent so a peer walking around us does not remain stuck at
      // its first contact point. Only the inward component is blocked.
      var normalX=point.x-contact.x,normalZ=point.z-contact.z,normalLength=Math.hypot(normalX,normalZ);
      if(normalLength>.0001){normalX/=normalLength;normalZ/=normalLength;var remainingX=dx*(1-fraction),remainingZ=dz*(1-fraction),inward=Math.min(0,remainingX*normalX+remainingZ*normalZ);point.x+=remainingX-normalX*inward;point.z+=remainingZ-normalZ*inward;}
    }
    // A late packet may already overlap. Reconcile its visual away from the
    // occupied center rather than rendering two heads through each other.
    for(var pass=0;pass<6;pass++) {
      var changed=false;
      people.forEach(function(other) {
        var radius=guestClearance(other),px=point.x-other.x,pz=point.z-other.z,distance=Math.hypot(px,pz);
        if(distance>=radius-.0001)return;
        var sx=start.x-other.x,sz=start.z-other.z;
        if(Math.hypot(sx,sz)>.0001&&sx*px+sz*pz<0){px=sx;pz=sz;distance=Math.hypot(px,pz);}
        if(distance<.0001){var angle=(hashId(person.identity.id)%360)*Math.PI/180;px=Math.cos(angle);pz=Math.sin(angle);distance=1;}
        point.x=other.x+px/distance*(radius+.0001);point.z=other.z+pz/distance*(radius+.0001);point.reconciled=true;changed=true;
      });
      if(!changed)break;
    }
    return point;
  }
  function isWalkable(x,z) {return isStandable(x,z);}
  function publishZone() {
    nearDock = Math.abs(position.x) < 1.5 && position.z < -4.4;
    var parkArea=MINING_INSTALLATION.park.bounds,inPark=position.x>=parkArea.minX-1&&position.x<=parkArea.maxX+1&&position.z>=parkArea.minZ-1&&position.z<=parkArea.maxZ+1;
    currentZone = nearDock ? 'dock' : position.z>BEACH_BOUNDS.maxZ?'sled':inPark?'mine':HARBOR_BENCHES.some(function(item) { return Math.hypot(position.x-item.x,position.z-item.z)<1.55; }) ? 'bench' : 'shore';
    var key = currentZone + ':' + nearDock;
    if (key !== lastZoneKey) { lastZoneKey = key; notify('onZoneChange', { zone: currentZone, nearDock: nearDock }); }
  }
  function routeTo(x, z) {
    skippingActions.delete(localIdentity.id);petActions.delete(localIdentity.id);
    if (controlsLocked || isSledRider(localIdentity.id) || !isWalkable(x, z)) return false;
    var start=action==='sit'&&activeSeat?benchApproach(activeSeat):{x:position.x,z:position.z};
    var path=findHarborPath(start,{x:x,z:z},peopleObstacles());
    if (!path.length) return false;
    interruptMining();cancelEmote();
    if (action === 'sit') standUp(true);
    pendingBench = null;pendingBeach=null;
    input.x = 0; input.z = 0; clearFocus(); waypoints = path;routeGoal={x:x,z:z};blockedFor=0;
    destinationRing.position.set(x, groundHeight(x, z) + 0.015, z); destinationRing.visible = true;
    if(Math.hypot(x-position.x,z-position.z)>12&&(autoNavigationView||!cameraRig.isChanged())){var orbit=cameraRig.getState();cameraRig.frame({yaw:Math.atan2(position.x-x,position.z-z),elevation:orbit.elevation,distance:orbit.distance});autoNavigationView=true;publishView();}
    notify('onNavigationStart',{x:x,z:z});wake();return true;
  }
  function routeToEveningLookout() {
    if(isAtEveningLookout(position))return true;
    var {x,z}=EVENING_LOOKOUT;
    for(var [dx,dz] of [[0,0],[-1.4,0],[1.4,0],[0,1.4],[0,-1.4]]) {
      if(routeTo(x+dx,z+dz))return true;
    }
    return false;
  }
  function focusEveningLookout() {
    clearFocus();
    cameraRig.frame({yaw:.16,elevation:.18,distance:9.6});
    publishView();
    wake();
  }
  function setEveningDisplay(value) {
    eveningDisplay=value;
    wake();
  }
  function routeToBlockNode(id) {
    var node=blockVerificationNode(id);
    return Boolean(node && routeTo(node.approach.x,node.approach.z));
  }
  function setBlockVerification(results) {
    miningSite.setBlockVerification(results);
    wake();
  }
  function moveSafely(dx, dz) {
    var nx = position.x + dx, nz = position.z + dz;
    var people=peopleObstacles();
    people=people.map(function(p){return p.predictive?Object.assign({},p,{radius:p.radius+Math.hypot(dx,dz)}):p;});
    people=people.filter(function(p){var before=Math.hypot(position.x-p.x,position.z-p.z),after=Math.hypot(nx-p.x,nz-p.z);return before>=guestClearance(p)||after<before-.000001;});
    if (isStandable(nx,nz,people)) { position.x = nx; position.z = nz; return; }
    if (isStandable(nx,position.z,people)) position.x = nx;
    if (isStandable(position.x,nz,people)) position.z = nz;
  }
  var boatBodies = new Map(), boatBodyMaterial = null;
  function boatGeometry(color) {
    var group = new THREE.Group();
    var baseColor = new THREE.Color(color || '#ebc69a');
    var key = baseColor.getHexString(), body = boatBodies.get(key);
    if (!body) {
      var bright = baseColor.clone().lerp(new THREE.Color(0xffffff), 0.25);
      var dark = baseColor.clone().multiplyScalar(0.78);
      var shades = [baseColor, bright, dark], vertices = [], colors = [];
      function triangle(a, b, c, shade) {
        vertices.push(...a, ...b, ...c);
        var face = shades[shade];
        for (var vertex = 0; vertex < 3; vertex++) colors.push(face.r, face.g, face.b);
      }
      var a = [-0.72, 0.27, 0], b = [0.72, 0.27, 0], f1 = [-0.38, 0.12, 0.30], f2 = [0.38, 0.12, 0.30], r1 = [-0.38, 0.12, -0.30], r2 = [0.38, 0.12, -0.30], bottom = [0, -0.12, 0];
      triangle(a, f1, bottom, 0); triangle(f1, f2, bottom, 0); triangle(f2, b, bottom, 1);
      triangle(a, bottom, r1, 2); triangle(r1, bottom, r2, 0); triangle(r2, bottom, b, 1);
      triangle(a, [-0.32, 0.22, 0], f1, 1); triangle(b, f2, [0.32, 0.22, 0], 1);
      triangle(a, r1, [-0.32, 0.22, 0], 0); triangle(b, [0.32, 0.22, 0], r2, 0);
      triangle([-0.39, 0.17, 0], [0.0, 0.72, 0], [0.39, 0.17, 0], 1);
      triangle([-0.39, 0.17, 0.005], [0.0, 0.72, 0.005], [-0.01, 0.18, 0.055], 0);
      var geometry = rememberGeometry(new THREE.BufferGeometry());
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      body = { geometry: geometry, users: 0 };
      boatBodies.set(key, body);
    }
    if (!boatBodyMaterial) boatBodyMaterial = material(0xffffff, { side: THREE.DoubleSide, vertexColors: true });
    body.users++;
    group.userData.boatBodyKey = key;
    mesh(body.geometry, boatBodyMaterial, group).name = 'paper-boat-body';
    return group;
  }
  function hashId(id) {
    var text=String(id),hash=2166136261;
    for(var i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);} return hash>>>0;
  }
  function boatSlot(slot) {
    // Unique row and column pairs prevent the former modulo-4 overlap.
    var column=slot%10,row=Math.floor(slot/10);
    return {x:(column<5?-1:1)*(2.65+(column%5)*1.72),z:-8.65-row*1.65};
  }
  function allocateBoatPositions() {
    var used=new Set(),explicit=[];
    boatMap.forEach(function(boat){if(boat.explicitPosition)explicit.push(boat.target);});
    // Stable collision resolution depends on IDs, never snapshot arrival order.
    Array.from(boatMap.values()).sort(function(a,b){return a.id<b.id?-1:a.id>b.id?1:0;}).forEach(function(boat){
      if(boat.explicitPosition)return;
      var slot=hashId(boat.id)%160,point,attempts=0;
      do {
        point=boatSlot(slot);
        if(!used.has(slot)&&!explicit.some(function(p){return Math.abs(p.x-point.x)<1.6&&Math.abs(p.z-point.z)<1.2;}))break;
        attempts++;slot=attempts<160?(slot+1)%160:160+attempts-160;
      } while(attempts<100000);
      used.add(slot);boat.target.set(point.x,-0.04,point.z);
      if(!boat.animate)boat.start.copy(boat.target);
    });
  }
  /** Restore in place by default. Pass animate:true only for a freshly launched boat. */
  function addBoat(data) {
    if(!data||data.id===undefined||data.id===null)throw new Error('A boat needs a stable id.');
    var id=String(data.id);if(boatMap.has(id))return data.id;
    var seed=hashId(id),group=boatGeometry(safeColor(data.color,'#ebc69a'));group.userData.oseyBoatId=id;
    var mine=!!data.mine;
    if(mine){
      ico(0.060,1,lampGlow,group,0,0.84,0);
      var badgeTexture=canvasTexture(function(ctx,w,h){
        ctx.fillStyle='rgba(18,49,58,0.94)';ctx.strokeStyle='#e6c58c';ctx.lineWidth=3;
        ctx.fillRect(3,3,w-6,h-6);ctx.strokeRect(3,3,w-6,h-6);
        var suffix=id.match(/(?:^|[-_])(\d{1,4})$/),number=data.number==null?(suffix?suffix[1]:String(seed%999+1)):String(data.number).slice(0,8);
        ctx.fillStyle='#fff0cb';ctx.font='600 36px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('#'+number.padStart(2,'0'),w/2,h/2+1,w-14);
      },180,72);
      if(badgeTexture){var badge=new THREE.Sprite(rememberMaterial(new THREE.SpriteMaterial({map:badgeTexture,transparent:true,depthWrite:false})));badge.position.set(0,1.20,0);badge.scale.set(0.90,0.36,1);group.add(badge);}
      var ring=mesh(new THREE.RingGeometry(0.70,0.73,36),basic(0xffdda0,{transparent:true,opacity:0.23,depthWrite:false,side:THREE.DoubleSide}),group,0,-0.10,0);ring.rotation.x=-Math.PI/2;
    }
    if(data.effect===MINING_BOAT_EFFECT){
      var glow=new THREE.Group();glow.name='mining-boat-glow';group.add(glow);
      var pool=mesh(new THREE.CircleGeometry(.87,36),basic(0xe9b45b,{transparent:true,opacity:.14,depthWrite:false,side:THREE.DoubleSide}),glow,0,-.075,0);pool.rotation.x=-Math.PI/2;pool.scale.set(1.35,.68,1);
      var rim=mesh(new THREE.RingGeometry(.76,.79,36),basic(0xffd087,{transparent:true,opacity:.45,depthWrite:false,side:THREE.DoubleSide}),glow,0,-.07,0);rim.rotation.x=-Math.PI/2;rim.scale.set(1.35,.68,1);
      for(var spark=0;spark<7;spark++){var dot=ico(.028,0,basic(spark%2?0xffcb7b:0x79a8ff,{transparent:true,opacity:.7,depthWrite:false}),glow,Math.sin(spark*2.4)*.35,-.035,.45+spark*.16);dot.userData.spark=spark;}
      ico(.075,1,basic(0xffdb96),glow,0,.76,0);
    }
    var side=seed%2?-1:1,explicit=Number.isFinite(data.x)&&Number.isFinite(data.z);
    var boat={id:id,ownerId:data.ownerId,group:group,mine:mine,phase:(seed%10000)/1000,age:data.animate===true?0:3.2,animate:data.animate===true,explicitPosition:explicit,createdAt:data.createdAt==null?null:data.createdAt,start:new THREE.Vector3(side*1.62,-0.02,-6.55),target:new THREE.Vector3(explicit?data.x:0,-0.04,explicit?data.z:0),yaw:side*-0.26+(seed%20)*0.06};
    scene.add(group);boatMap.set(id,boat);allocateBoatPositions();if(!boat.animate)boat.start.copy(boat.target);
    wardrobeVisuals.attachBoat(id, group, data.ownerId);
    group.position.copy(boat.start);group.rotation.y=boat.yaw;wake();return data.id;
  }

  function focusMining(){
    if(disposed||paused||controlsLocked||cameraRig.getState().stargazing)return false;
    if(!savedMiningView)savedMiningView=cameraRig.getState();
    const portrait = camera.aspect < .78;
    focusedBoat=null;focusedMine=true;autoNavigationView=false;
    cameraRig.frame({yaw:Math.PI-(portrait?1.31:.49),elevation:portrait?.52:.46,distance:17});
    notify('onMineViewChange',true);
    publishView();wake();return true;
  }
  function setParkSafeRect(rect) {
    if(disposed)return false;
    if(rect!==null&&(!rect||![rect.left,rect.right,rect.bottom,rect.top].every(Number.isFinite)
      ||rect.left< -1||rect.right>1||rect.bottom< -1||rect.top>1||rect.left>=rect.right||rect.bottom>=rect.top))return false;
    parkSafeRect=rect===null?null:{left:rect.left,right:rect.right,bottom:rect.bottom,top:rect.top};
    wake();return true;
  }
  function readMiningInfo(id){
    if(disposed||controlsLocked||!MINING_INSTALLATION.info.some(item=>item.id===id))return false;
    notify('onMiningInfo',{id:id});return true;
  }
  function focusBoat(id) {
    id = String(id);
    if (!boatMap.has(id)) return false;
    clearFocus();focusedBoat = id;
    orbitYaw = defaultYaw; orbitElevation = 0.59;
    publishView();
    wake(); return true;
  }
  function removeBoat(id) {
    id = String(id); var boat = boatMap.get(id); if (!boat) return false;
    wardrobeVisuals.removeBoat(id);
    scene.remove(boat.group);
    boat.group.traverse(function(obj) {
      if (obj.name === 'paper-boat-body') return;
      if (obj.geometry && geometries.has(obj.geometry)) { obj.geometry.dispose(); geometries.delete(obj.geometry); }
      var mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      mats.forEach(function(mat) { if (materials.has(mat) && mat !== lampGlow) { if (mat.map && mat.map!==surfaces.feather && textures.has(mat.map)) { mat.map.dispose(); textures.delete(mat.map); } mat.dispose(); materials.delete(mat); } });
    });
    var bodyKey = boat.group.userData.boatBodyKey, body = boatBodies.get(bodyKey);
    if (body && --body.users === 0) {
      body.geometry.dispose(); geometries.delete(body.geometry); boatBodies.delete(bodyKey);
    }
    boatMap.delete(id); forgetUnusedWardrobe(boat.ownerId); allocateBoatPositions();
    if (focusedBoat === id) clearFocus();
    wake(); return true;
  }

  function cancelMining() {
    var had=Boolean(miningActive||miningRequestId||pendingMining);
    miningActive=null;miningRequestId=null;pendingMining=false;miningFinishNotified=false;lastMiningProgress=-1;
    if(action==='mine'){action='idle';activeActionId=null;actionProgress=0;notifyAction();publishPose(true);wake();}
    return had;
  }
  function interruptMining(){var id=miningActive?.actionId||miningRequestId;cancelMining();if(id)notify('onMiningCancel',{actionId:id});}
  function emitMiningRequest(){
    if(miningRequestId||miningActive)return true;
    petActions.delete(localIdentity.id);
    input.x=0;input.z=0;waypoints=[];routeGoal=null;pendingMining=false;pendingBench=null;pendingBeach=null;
    setRunning(false);runBlend=0;wasMoving=false;destinationRing.visible=false;cancelEmote();
    miningRequestId=THREE.MathUtils.generateUUID().toLowerCase();publishPose(true);
    notify('onMiningRequest',{actionId:miningRequestId});wake();return true;
  }
  function requestMining(){
    if(disposed||paused||controlsLocked||cameraRig.getState().stargazing||action==='jump')return false;
    if(miningActive||miningRequestId)return true;
    var workDistance=Math.hypot(position.x-MINING_SITE.x,position.z-MINING_SITE.z);
    if(action!=='sit'&&Math.abs(workDistance-MINING_SITE.approachRadius)<=.045&&isStandable(position.x,position.z,peopleObstacles()))return emitMiningRequest();
    var candidates=[];
    for(var i=0;i<16;i++){var angle=i*Math.PI/8;candidates.push({x:MINING_SITE.x+Math.sin(angle)*MINING_SITE.approachRadius,z:MINING_SITE.z+Math.cos(angle)*MINING_SITE.approachRadius});}
    candidates.sort(function(a,b){return Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z);});
    for(var candidate of candidates){if(isStandable(candidate.x,candidate.z,peopleObstacles())&&routeTo(candidate.x,candidate.z)){pendingMining=true;return true;}}
    pendingMining=false;notify('onNavigationBlocked');return false;
  }
  function beginMining(active){
    if(!active||active.actionId!==miningRequestId||!Number.isFinite(active.startedAt)||!Number.isFinite(active.endsAt)||active.endsAt<=active.startedAt||disposed||paused||controlsLocked||action!=='idle'||!isNearMiningSite(position)||Math.hypot(input.x,input.z)>.02)return false;
    miningActive={...active,localStartedAt:performance.now()};miningRequestId=null;pendingMining=false;miningFinishNotified=false;lastMiningProgress=-1;
    action='mine';activeActionId=active.actionId;actionProgress=0;setRunning(false);runBlend=0;
    waypoints=[];routeGoal=null;input.x=0;input.z=0;wasMoving=false;
    avatar.rotation.y=Math.atan2(MINING_SITE.x-position.x,MINING_SITE.z-position.z);
    notifyAction();publishPose(true);wake();return true;
  }
  function setInput(x, z) {
    if (photoState || controlsLocked || isSledRider(localIdentity.id) || cameraRig.getState().stargazing) return;
    x = Number.isFinite(x) ? x : 0; z = Number.isFinite(z) ? z : 0;
    var length = Math.hypot(x, z), divisor = Math.max(1, length);
    // A look finger already resting on the scene must not become a walking
    // tap after the movement thumb is released, even if it barely moved.
    if (length > .02 && pointerState) pointerState.manual = true;
    if (length > .02 && action === 'sit') standUp();
    if (length > .02) {skippingActions.delete(localIdentity.id);petActions.delete(localIdentity.id);interruptMining();cancelEmote();}
    input.x = x / divisor; input.z = z / divisor;
    if (length > 0.02) { pendingBench = null;pendingBeach=null; waypoints = [];routeGoal=null; clearFocus(); destinationRing.visible = false; }
    wake();
  }
  function setRunning(value) {
    if(controlsLocked&&value)return false;
    var next=!!value;
    if(next!==runRequested){runRequested=next;notify('onRunChange',runRequested);}
    wake();return true;
  }
  function goToZone(zone) {
    if (controlsLocked || cameraRig.getState().stargazing) return false;
    if(zone==='mining')return requestMining();
    if(zone==='sled')return routeTo(SLED_COURSE.approach.x,SLED_COURSE.approach.z);
    if (zone === 'dock') return routeToDock();
    else if (zone === 'bench') {
      var available=HARBOR_BENCHES.filter(function(item){return selectSeat(item.id);}).sort(function(a,b){return Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z);});
      var availableBench=available.length?available[0].id:null;
      if (!availableBench) {notify('onActionChange',{action:action,reason:'seat-taken'}); return false;}
      return routeToBench(availableBench);
    }
    else return routeTo(2.1, 3.3);
  }
  function routeToDock(){
    for(var point of [{x:0,z:-5.9},{x:0,z:-4.55},{x:-.72,z:-4.65},{x:.72,z:-4.65},{x:-.72,z:-6.6},{x:.72,z:-6.6}])if(routeTo(point.x,point.z))return true;
    notify('onNavigationBlocked');return false;
  }
  function isSeatOccupied(seatId) {
    var occupied = false;
    remotePlayers.forEach(function(person) { if (person.action === 'sit' && person.seatId === seatId) occupied = true; });
    return occupied;
  }
  function selectSeat(benchId) {
    return HARBOR_SEATS.filter(function(seat) { return seat.benchId === benchId && !isSeatOccupied(seat.id); })
      .sort(function(a, b) { return Math.hypot(a.x-position.x,a.z-position.z)-Math.hypot(b.x-position.x,b.z-position.z); })[0];
  }
  function routeToBench(benchId) {
    var bench = HARBOR_BENCHES.find(function(item) { return item.id === benchId; });
    var seat = selectSeat(benchId);
    if (controlsLocked || !bench || !seat || action === 'jump') return false;
    var approach=benchApproach(seat);if(!routeTo(approach.x,approach.z))return false;
    pendingBench = benchId;
    return true;
  }
  function sitOnBench(benchId) {
    if (controlsLocked || action === 'jump') return false;
    var seat = selectSeat(benchId);
    if (!seat) {pendingBench=null;routeGoal=null;notify('onActionChange', {action:action,reason:'seat-taken'}); return false; }
    var approach=benchApproach(seat);
    if(Math.hypot(position.x-approach.x,position.z-approach.z)>.075)return routeToBench(benchId);
    cancelEmote();
    pendingBench = null; waypoints = [];routeGoal=null; input.x = 0; input.z = 0; wasMoving = false;
    clearFocus(); destinationRing.visible = false;
    activeSeat = seat; seatStart = {x:position.x,z:position.z,rotation:avatar.rotation.y};
    action = 'sit'; activeActionId = null; actionProgress = 0;seatLeaving=false;seatTurnTime=0;seatExitDelay=0;setRunning(false); notifyAction(); publishPose(true); wake(); return true;
  }
  function standUp(keepRoute) {
    if (controlsLocked || action !== 'sit' || seatLeaving) return false;
    if (actionProgress <= 0) {
      action='idle';activeSeat=null;seatStart=null;seatExitDelay=0;
      if(!keepRoute){pendingBench=null;waypoints=[];routeGoal=null;}
      notifyAction();publishPose(true);wake();return true;
    }
    var approach=benchApproach(activeSeat);seatStart={x:approach.x,z:approach.z,rotation:activeSeat.rotation};
    var enteringMotion = seatMotion(actionProgress);
    actionProgress = seatExitProgress(actionProgress);
    seatExitDelay = !enteringMotion.posing && actionProgress > 0 ? .60 : 0;
    seatLeaving=true;seatTurnTime=.60;
    if(!keepRoute){pendingBench=null;waypoints=[];routeGoal=null;}
    publishInteraction();publishPose(true);wake();return true;
  }
  function jump() {
    if(cameraRig.getState().stargazing)return false;
    if (!controlsLocked && !paused) {interruptMining();cancelEmote();}
    if (controlsLocked || action !== 'idle') return false;
    skippingActions.delete(localIdentity.id);petActions.delete(localIdentity.id);pendingBench = null;pendingBeach=null; action = 'jump'; activeActionId = THREE.MathUtils.generateUUID().toLowerCase(); actionProgress = 0;localActionStartedAt=performance.now()/1000;
    notifyAction(); publishPose(true); wake(); return true;
  }
  function emote(id) {
    var definition = emoteById(id);
    if(definition&&!controlsLocked&&!paused)interruptMining();
    if (disposed || paused || controlsLocked || cameraRig.getState().stargazing || !definition || (action !== 'idle' && action !== 'emote')) return false;
    var moving = wasMoving;skippingActions.delete(localIdentity.id);petActions.delete(localIdentity.id);
    input.x=0;input.z=0;waypoints=[];routeGoal=null;pendingBench=null;pendingBeach=null;blockedFor=0;wasMoving=false;runBlend=0;
    clearFocus();destinationRing.visible=false;
    action='emote';activeEmote=id;activeActionId=THREE.MathUtils.generateUUID().toLowerCase();actionProgress=0;localActionStartedAt=performance.now()/1000;
    notifyAction();publishPose(true);
    if (moving) notify('onMoveStop',getPosition());
    wake();return true;
  }
  function cancelEmote() {
    if (action !== 'emote') return false;
    action='idle';activeEmote=null;activeActionId=null;actionProgress=0;
    notifyAction();publishPose(true);wake();return true;
  }
  function notifyAction() {
    var key = action + ':' + (activeSeat ? activeSeat.id : '') + ':' + (activeEmote || '') + ':' + (activeActionId || '');
    if (key === lastActionKey) return;
    lastActionKey = key;
    notify('onActionChange', {action:action,seatId:activeSeat ? activeSeat.id : undefined,...(activeEmote?{emote:activeEmote}:{})});
    publishInteraction();
  }
  function interactBeachLife(id){
    if(disposed||controlsLocked||cameraRig.getState().stargazing||action==='jump')return false;
    var ownPet=petActions.get(localIdentity.id);
    if(id==='dog'&&ownPet&&performance.now()/1000-ownPet.startedAt<PET_DURATION)return true;
    var root=beachLife.getTargets().find(function(item){return item.userData.oseyBeachLifeId===id;}),point=beachLife.getPosition(id);
    if(!root||!point||id==='bonfire'&&getAtmosphere()!=='night')return false;
    var radius=root.userData.interactionRadius||1.5,distance=Math.hypot(point.x-position.x,point.z-position.z);
    if(distance>(id==='dog'?.85:radius-.04)||id==='dog'&&distance<.80||action==='sit'){
      var angle=Math.atan2(position.x-point.x,position.z-point.z),candidates=[];
      for(var i=0;i<8;i++){var a=angle+i*Math.PI/4,reach=id==='dog'?.82:Math.max(1.32,radius-.20),candidate={x:point.x+Math.sin(a)*reach,z:point.z+Math.cos(a)*reach};if(isStandable(candidate.x,candidate.z,peopleObstacles()))candidates.push(candidate);}
      for(var candidate of candidates){if(routeTo(candidate.x,candidate.z)){pendingBeach=id;notify('onBeachApproach',{id:id});return true;}}
      return false;
    }
    if(elapsed-lastBeachAction<.8)return false;
    interruptMining();cancelEmote();input.x=0;input.z=0;waypoints=[];routeGoal=null;pendingBeach=null;wasMoving=false;
    var request={type:'beach-life',id:id,actionId:THREE.MathUtils.generateUUID().toLowerCase(),rotation:Math.atan2(point.x-position.x,point.z-position.z)};
    if(id==='dog')avatar.rotation.y=request.rotation;
    publishPose(true);
    if(typeof callbacks.onBeachAction==='function'){if(callbacks.onBeachAction(request)===false)return false;}
    else if(!beachLife.interact(id,{position:position,rotation:request.rotation,at:Date.now()/1000,actionId:request.actionId}))return false;
    lastBeachAction=elapsed;wake();return true;
  }
  function applyCreatureMotion(value,snapshot){
    var changed=beachLife.applyMotion(value,snapshot);
    if(changed){beachLife.update(Date.now()/1000,0,{mode:getAtmosphere(),reduced:reduced,playerPosition:position});wake();}
    return changed;
  }
  function applyBeachAction(event){
    var result=beachLife.applyAction(event);
    if(result){
      if(event.id==='dog'&&typeof event.playerId==='string') {
        var age=Math.max(0,Date.now()/1000-event.at);
        if(age<PET_DURATION)petActions.set(event.playerId,{startedAt:performance.now()/1000-age,x:event.x,z:event.z});
      }
      beachLife.update(Date.now()/1000,0,{mode:getAtmosphere(),reduced:reduced,playerPosition:position});wake();
    }return result;
  }
  function petProgressFor(id,point,currentAction,moving) {
    var pet=petActions.get(id);if(!pet)return undefined;
    var progress=(performance.now()/1000-pet.startedAt)/PET_DURATION,distance=Math.hypot(point.x-pet.x,point.z-pet.z);
    if(currentAction!=='idle'||moving||progress>=1||distance<.70||distance>1.30){petActions.delete(id);return undefined;}
    return Math.max(0,progress);
  }
  function setSkippingMode(active,attempt){
    active=!!active;if(disposed)return false;
    var readySpot=attempt?.spot?SKIPPING_SPOTS.find(function(spot){return spot.id===attempt.spot.id&&spot.x===attempt.spot.x&&spot.z===attempt.spot.z&&spot.rotation===attempt.spot.rotation;}):null;
    if(active&&attempt&&!readySpot)return false;
    if(active){
      if(!skippingMode)savedSkippingView=cameraRig.getState();
      interruptMining();cancelEmote();petActions.delete(localIdentity.id);clearFocus();pointerCancel();
      input.x=0;input.z=0;waypoints=[];routeGoal=null;pendingBeach=null;pendingBench=null;wasMoving=false;setRunning(false);runBlend=0;destinationRing.visible=false;
      skippingMode=true;controlsLocked=true;
      if(readySpot){setPose({x:readySpot.x,z:readySpot.z,rotation:readySpot.rotation,moving:false});skippingSpot={...readySpot};avatar.rotation.y=skippingSpot.rotation;cameraRig.frame({yaw:0,elevation:.34,distance:11.8});skippingSite.setAim({spot:skippingSpot,aim:0,active:true});}
      publishPose(true);
    }else{
      skippingMode=false;skippingSpot=null;skippingSite.setAim(null);controlsLocked=false;
      if(savedSkippingView)cameraRig.frame(savedSkippingView);savedSkippingView=null;
    }
    publishView();wake();return true;
  }
  function setSkippingAim(aim){if(!skippingMode||!skippingSpot)return false;skippingSite.setAim({spot:skippingSpot,aim:aim,active:true});wake();return true;}
  function applySkippingThrow(event){
    if(disposed||!skippingSite.applyEvent(event))return false;
    var age=Math.max(0,Date.now()/1000-event.at);
    if(age<event.duration){skippingActions.set(event.playerId,{...event,startedAt:performance.now()/1000-age});petActions.delete(event.playerId);}
    if(event.playerId===localIdentity.id){avatar.rotation.y=event.spot.rotation-event.aim*.45;skippingSite.setAim(null);}
    else {var person=remotePlayers.get(event.playerId);if(person)person.targetRotation=event.spot.rotation-event.aim*.45;}
    wake();return true;
  }
  function skippingProgressFor(id,currentAction,moving){
    var event=skippingActions.get(id);if(!event)return undefined;
    var age=performance.now()/1000-event.startedAt;
    if(currentAction!=='idle'||moving||age>=event.duration){skippingActions.delete(id);return undefined;}
    return age<SKIPPING_GESTURE_DURATION?Math.max(0,age/SKIPPING_GESTURE_DURATION):undefined;
  }
  function isSledRider(id) { return Boolean(sledRace?.race.riders.some(rider=>rider.playerId===id)); }
  function frameSledCamera() {
    const pair=sledRace?.race.mode==='race'||Boolean(sledRace?.race.ghost);
    sledViewport=null;
    cameraRig.frame({yaw:pair ? .32 : .66,elevation:pair ? .43 : .38,distance:pair ? 9.3 : 8.4}); publishView();
  }
  function sledCorrectionWeight(correction, age) {
    return 1 - THREE.MathUtils.smoothstep(age - correction.at, 0, SLED_CORRECTION_MS);
  }
  function reconcileSledDisplay(race) {
    const age = performance.now() - sledRace.localStart;
    const before = sampleSledRace(sledRace.race, age);
    const after = sampleSledRace(race, age);
    for (const sample of after) {
      const previous = before.find(item => item.playerId === sample.playerId);
      // A repeated acknowledgement must not prolong an existing correction.
      if (!previous || SLED_DISPLAY_FIELDS.every(field => previous[field] === sample[field])) continue;
      const active = sledRace.corrections.get(sample.playerId);
      const weight = active ? sledCorrectionWeight(active, age) : 0;
      const correction = { at: age };
      for (const field of SLED_DISPLAY_FIELDS) {
        correction[field] = previous[field] - sample[field] + weight * (active?.[field] ?? 0);
      }
      sledRace.corrections.set(sample.playerId, correction);
    }
  }
  function sampleSledDisplay(age) {
    const samples = sampleSledRace(sledRace.race, age);
    for (const sample of samples) {
      const correction = sledRace.corrections.get(sample.playerId);
      if (!correction) continue;
      const weight = sledCorrectionWeight(correction, age);
      if (weight === 0) sledRace.corrections.delete(sample.playerId);
      else for (const field of SLED_DISPLAY_FIELDS) sample[field] += correction[field] * weight;
    }
    return samples;
  }
  function applySledRace(race, elapsedMs = 0, provisional = false, reconcile = true) {
    if (disposed || !Number.isFinite(race?.startedAt) || !Array.isArray(race.riders) || !race.riders.length) return false;
    if (sledRace?.race.startedAt > race.startedAt) return false;
    if (sledRace?.race.startedAt === race.startedAt) {
      // Retain the displayed pose while converging to a revised history.
      // Fresh local input skips this step, and finish timing stays canonical.
      if (reconcile && race !== sledRace.race) reconcileSledDisplay(race);
      sledRace.race=race;
      sledRace.provisional=provisional;
      return true;
    }
    if (sledRace) clearSledRace();
    const age = Number.isFinite(elapsedMs) ? Math.max(0,elapsedMs) : 0;
    sledRace={race,localStart:performance.now()-age,reportedFinish:false,provisional,corrections:new Map()};
    if(sampleSledGhost(race.ghost,age)){
      sledGhost=buildAvatar({id:'sled-record-ghost',nickname:'도전 기록',gender:localIdentity.gender,color:'#a6d3e5'},false,true);
      sledGhost.identity={id:'sled-record-ghost'};
      sledGhost.group.name='sled-record-ghost';
      ghostBoard ??= sledSite.createGhostSled();
      updateSledGhost(age,0);
    }
    for(const rider of race.riders){petActions.delete(rider.playerId);skippingActions.delete(rider.playerId);}
    if (isSledRider(localIdentity.id)) {
      clearFocus(); if(cameraRig.getState().stargazing)setStargazing(false);
      sledView=cameraRig.getState();
      interruptMining(); cancelEmote(); miningSite.cancelPickup(); setRunning(false);
      input.x=0; input.z=0; waypoints=[]; routeGoal=null; pendingBench=null; pendingBeach=null; wasMoving=false;
      action='idle'; activeSeat=null; seatStart=null; seatLeaving=false; actionProgress=0; activeActionId=null;
      pointerCancel(); destinationRing.visible=false; frameSledCamera(); notifyAction();
    }
    wake(); return true;
  }
  function clearSledRace(startedAt) {
    if (!sledRace || (Number.isFinite(startedAt)&&sledRace.race.startedAt!==startedAt)) return false;
    const {riders}=sledRace.race;
    if(sledGhost){wardrobeVisuals.removeAvatar('sled-record-ghost');disposeBranch(sledGhost.group);sledGhost=null;ghostMaterials=new WeakSet();}
    if(ghostBoard)ghostBoard.group.visible=false;
    sledRace=null; sledFraming=0; sledViewport=null; sledSite.finishRide(elapsed);
    for(const {playerId} of riders){
      const person=playerId===localIdentity.id?localAvatar:remotePlayers.get(playerId);
      person?.rig.rotation.set(0,0,0);
    }
    if(sledView)cameraRig.frame(sledView); sledView=null;
    if(!stopWatchingSledRide())publishView();
    wake(); return true;
  }
  function watchSledRide(playerId) {
    if (disposed || !isSledRider(playerId) || isSledRider(localIdentity.id) || !remotePlayers.has(playerId)) return false;
    if (sledWatch?.playerId===playerId) return true;
    clearFocus(); if(cameraRig.getState().stargazing)setStargazing(false);
    sledWatch={playerId,view:cameraRig.getState()};
    frameSledCamera();
    // A viewer may be across the beach. Cut to the rider before following their motion.
    updateCamera(.016,true); wake(); return true;
  }
  function stopWatchingSledRide() {
    if (!sledWatch) return false;
    const previous=sledWatch.view; sledWatch=null; sledFraming=0; sledViewport=null; cameraRig.frame(previous);
    updateCamera(.016,true); publishView(); wake(); return true;
  }
  function showSledAvatar(person, sample, dt) {
    const distance=Math.hypot(sample.x-person.group.position.x,sample.z-person.group.position.z);
    person.group.position.set(sample.x,groundHeight(sample.x,sample.z),sample.z);
    person.group.rotation.y=sample.rotation;
    person.rig.rotation.set(sample.pitch*sample.seat,0,sample.lean*sample.seat*.37);
    person.rig.position.y=0;
    person.tag.position.set(0,nameTagHeight(person.identity?.id ?? localIdentity.id)-.20*sample.seat,0);
    const walking=sample.phase==='board'&&sample.seat<.001&&sample.velocity>.03&&distance<.5;
    animateAvatar(person,walking,elapsed,walking?distance:0,dt,walking?{careful:true,speed:sample.velocity}:{sled:sample});
  }
  function updateSledGhost(age, dt) {
    if(!sledGhost)return;
    const sample=sampleSledGhost(sledRace?.race.ghost,age);
    if(!sample)return;
    showSledAvatar(sledGhost,sample,dt);
    const liveId=sledRace.race.riders[0]?.playerId;
    const live=liveId===localIdentity.id?localAvatar:remotePlayers.get(liveId);
    const separation=live?Math.hypot(sample.x-live.group.position.x,sample.z-live.group.position.z):Infinity;
    const visibility=THREE.MathUtils.smoothstep(separation,.32,1.1);
    sledGhost.model.root.traverse(function(node){
      for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[]){
        if(!ghostMaterials.has(material)){
          ghostMaterials.add(material);material.transparent=true;material.depthWrite=false;
          material.color?.lerp(new THREE.Color(0xb8d9e8),.35);material.needsUpdate=true;
        }
        material.opacity=.36*visibility;
      }
    });
    ghostBoard.deck.traverse(function(node){if(node.isMesh)node.material.opacity=.32*visibility;});
    ghostBoard.group.visible=visibility>0;
    ghostBoard.group.position.set(sample.boardX,groundHeight(sample.boardX,sample.boardZ),sample.boardZ);
    ghostBoard.group.rotation.y=sample.phase==='board'?Math.PI:sample.rotation;
    ghostBoard.deck.rotation.x=sample.pitch;ghostBoard.deck.rotation.z=sample.lean*.37;
  }
  function getInteraction() {
    if(isSledRider(localIdentity.id))return {type:'sled-ride'};
    if(action==='mine')return {type:'mining',phase:miningPhase(actionProgress)};
    if(pendingMining)return {type:'walk-mining'};
    if (action === 'sit') return {type:'stand',phase:seatLeaving?'leaving':actionProgress>=1?'seated':'entering'};
    var closest = null, distance = 1.7;
    remotePlayers.forEach(function(person) {
      var next = Math.hypot(position.x-person.group.position.x, position.z-person.group.position.z);
      if (next < distance) { closest = person; distance = next; }
    });
    if(isNearMiningSite(position))return {type:'mining'};
    var verification=nearbyBlockVerificationNode(position);
    if(verification)return {type:'block-verify',id:verification.id};
    if(isAtEveningLookout(position))return {type:'evening'};
    if(isNearSledStart(position))return {type:'sled'};
    if (closest) return {type:'player',player:Object.assign({},closest.identity)};
    var exhibit=miningSite.getInfoInteraction(position);if(exhibit)return exhibit;
    var skipping=skippingSite.getInteraction(position);if(skipping)return skipping;
    var activity=beachLife.getInteraction(position);if(activity)return activity;
    var bench = HARBOR_BENCHES.find(function(item) { return Math.hypot(position.x-item.x,position.z-item.z)<1.75 && selectSeat(item.id); });
    if (bench) return {type:'bench',benchId:bench.id};
    return {type:nearDock?'dock':'walk-dock'};
  }
  function publishInteraction() {
    var context = getInteraction();
    var key = context.type + ':' + (context.player ? context.player.id : context.id||context.benchId || '') + ':' + (context.phase || '');
    if (key !== lastInteractionKey) { lastInteractionKey = key; notify('onInteractionChange',context); }
  }
  var pointerState = null,touchPointers=new Map(),pinchDistance=0;
  function publishView() {
    var changed = focusedBoat !== null || focusedMine || sledWatch!==null || cameraRig.isChanged();
    if (changed !== viewChanged) { viewChanged = changed; notify('onViewChange',changed); }
  }
  function pointerDown(event) {
    if (controlsLocked) return;
    if (event.button !== undefined && event.button !== 0 && event.button !== 2) return;
    touchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touchPointers.size>1){pointerState.multi=true;pointerState.dragged=true;var points=[...touchPointers.values()];pinchDistance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);return;}
    pointerState = { id: event.pointerId, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragged: false, manual:Math.hypot(input.x,input.z)>.02,multi:false,button:event.button||0 };
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
  }
  function pointerMove(event) {
    if (controlsLocked) return;
    if(!pointerState||!touchPointers.has(event.pointerId))return;
    touchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(touchPointers.size>1){var points=[...touchPointers.values()],distance=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y);if(pinchDistance>0)cameraRig.pinch(distance/pinchDistance);pinchDistance=distance;cameraGesture();publishView();wake();return;}
    if(pointerState.multi||pointerState.id!==event.pointerId)return;
    var dx = event.clientX - pointerState.lastX, dy = event.clientY - pointerState.lastY;
    if (Math.hypot(event.clientX - pointerState.x, event.clientY - pointerState.y) > 8) pointerState.dragged = true;
    if (pointerState.dragged) {
      cameraGesture();
      cameraRig.rotate(dx,dy);
      publishView();
      wake();
    }
    pointerState.lastX = event.clientX; pointerState.lastY = event.clientY;
  }
  function pointerUp(event) {
    if (controlsLocked) { pointerCancel(); return; }
    touchPointers.delete(event.pointerId);
    if(pointerState&&pointerState.multi){if(!touchPointers.size)pointerCancel();return;}
    if (!pointerState || pointerState.id !== event.pointerId) return;
    var clicked = !pointerState.dragged&&!pointerState.manual&&pointerState.button===0&&!cameraRig.getState().stargazing;
    pointerState = null;
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (!clicked) return;
    var rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    var sledHits = raycaster.intersectObjects(sledSite.getTargets(), true);
    if(sledHits.length){if(isNearSledStart(position))notify('onSledRequest');else goToZone('sled');return;}
    var people = []; remotePlayers.forEach(function(person) { people.push(person.group); });
    var personHits = raycaster.intersectObjects(people, true);
    if (personHits.length) {
      var personObject = personHits[0].object;
      while (personObject && !personObject.userData.oseyPlayerId) personObject = personObject.parent;
      if (personObject) notify('onPlayerSelect',personObject.userData.oseyPlayerId);
      return;
    }
    var benchHits = raycaster.intersectObjects(benchTargets, true);
    if (benchHits.length) {
      var benchObject = benchHits[0].object;
      while (benchObject && !benchObject.userData.oseyBenchId) benchObject = benchObject.parent;
      if (benchObject) routeToBench(benchObject.userData.oseyBenchId);
      return;
    }
    var verificationHits = raycaster.intersectObjects(miningSite.getBlockVerificationTargets(), true);
    for (var hit of verificationHits) {
      var station = hit.object;
      while (station && station.visible && !station.userData.oseyBlockVerificationNode) station = station.parent;
      var nodeId = station?.visible && station.userData.oseyBlockVerificationNode;
      if (!nodeId) continue;
      if (nearbyBlockVerificationNode(position)?.id === nodeId) notify('onBlockVerify', { id: nodeId });
      else routeToBlockNode(nodeId);
      return;
    }
    var infoHits=raycaster.intersectObjects(miningSite.getInfoTargets(),true);
    if(infoHits.length){var board=infoHits[0].object;while(board&&!board.userData.oseyMiningInfo)board=board.parent;if(board)readMiningInfo(board.userData.oseyMiningInfo);return;}
    var miningHits=raycaster.intersectObjects(miningSite.getTargets(),true);
    if(miningHits.length){requestMining();return;}
    var skippingHits=raycaster.intersectObjects(skippingSite.getTargets(),true);if(skippingHits.length){notify('onSkippingRequest');return;}
    var lifeHits=raycaster.intersectObjects(beachLife.getTargets(),true);
    if(lifeHits.length){var lifeObject=lifeHits[0].object;while(lifeObject&&!lifeObject.userData.oseyBeachLifeId)lifeObject=lifeObject.parent;if(lifeObject)interactBeachLife(lifeObject.userData.oseyBeachLifeId);return;}
    var boatGroups = []; boatMap.forEach(function(boat) { boatGroups.push(boat.group); });
    var boatHits = raycaster.intersectObjects(boatGroups, true);
    if (boatHits.length) {
      var object = boatHits[0].object;
      while (object && object.userData.oseyBoatId === undefined) object = object.parent;
      if (object) { notify('onBoatSelect', object.userData.oseyBoatId); }
      return;
    }
    var hits = raycaster.intersectObjects(groundTargets, false);
    if (hits.length) routeTo(hits[0].point.x, hits[0].point.z);
  }
  function pointerCancel() { pointerState = null;touchPointers.clear();pinchDistance=0; }
  function pointerCaptureLost(event) {
    if(!touchPointers.has(event.pointerId))return;
    touchPointers.delete(event.pointerId);pinchDistance=0;
    if(!touchPointers.size){pointerCancel();return;}
    // Remaining pinch fingers must be lifted before a fresh walking tap.
    if(pointerState){pointerState.multi=true;pointerState.dragged=true;}
  }
  function wheel(event) { if (controlsLocked) return; event.preventDefault();cameraRig.zoom(event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?mount.clientHeight:1));cameraGesture(); publishView(); wake(); }
  function contextMenu(event){event.preventDefault();}
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerCancel);
  canvas.addEventListener('lostpointercapture', pointerCaptureLost);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('contextmenu',contextMenu);

  function updateCamera(dt, immediate) {
    var view=cameraRig.update(dt,immediate||reduced);orbitYaw=view.yaw;orbitElevation=view.elevation;orbitDistance=view.distance;
    var focus = focusedMine?miningViewAnchor:focusedBoat !== null ? boatMap.get(focusedBoat) : null;
    // Keep a selected boat in view until the user returns to the avatar or moves.
    var distance = orbitDistance;
    var parkFrame=null;
    var viewFov=focusedMine&&camera.aspect<.8?72:58;
    if (focus) {
      desiredTarget.copy(focus.group.position); desiredTarget.y = focusedMine?miningViewAnchor.group.position.y:0.38;
      if(focusedMine){
        const cached=parkFrameCache;
        if(!cached||cached.bounds!==parkViewBounds||cached.x!==desiredTarget.x||cached.y!==desiredTarget.y||cached.z!==desiredTarget.z
          ||cached.aspect!==camera.aspect||cached.yaw!==orbitYaw||cached.elevation!==orbitElevation||cached.fov!==viewFov||cached.safeRect!==parkSafeRect)
          parkFrameCache={bounds:parkViewBounds,x:desiredTarget.x,y:desiredTarget.y,z:desiredTarget.z,aspect:camera.aspect,yaw:orbitYaw,elevation:orbitElevation,fov:viewFov,safeRect:parkSafeRect,
            frame:fitParkFrame({bounds:parkViewBounds,target:desiredTarget,aspect:camera.aspect,yaw:orbitYaw,elevation:orbitElevation,fov:viewFov,safeRect:parkSafeRect})};
        parkFrame=parkFrameCache.frame;distance=parkFrame.distance*(orbitDistance/17);
      }
      else distance=8.1;
    }
    else desiredTarget.set(position.x-Math.sin(orbitYaw)*1.35,Math.max(-.1,groundHeight(position.x,position.z)+.70),position.z-Math.cos(orbitYaw)*1.35);
    if(skippingMode&&skippingSpot){
      // Look past the right shoulder so the first skips clear the large toy head.
      desiredTarget.set(skippingSpot.x+(camera.aspect<.8?1.6:2.4),.45,skippingSpot.z+(camera.aspect<.8?2.0:-3.0));distance=camera.aspect<.8?8.8:11.8;viewFov=62;
      var casting=skippingActions.get(localIdentity.id);
      if(casting){var sample=sampleSkippingReplay(casting,Date.now()/1000-casting.at);desiredTarget.x+=(sample.x-skippingSpot.x)*.25;desiredTarget.z+=(sample.z-skippingSpot.z)*.24;distance+=sample.progress*2;}
    }
    const localSled = isSledRider(localIdentity.id);
    const rider = localSled ? localAvatar : sledWatch ? remotePlayers.get(sledWatch.playerId) : null;
    if(rider){
      const point=rider.group.position;
      const pair=sledRace?.race.mode==='race'||Boolean(sledGhost);
      const portrait=Number(camera.aspect<.8);
      const landscape=Number(camera.aspect>1&&mount.clientWidth<=(coarsePointer?.matches ? 1100 : 950)&&mount.clientHeight<=500);
      if(!sledViewport||immediate||reduced)sledViewport={portrait,landscape};
      else {
        // The viewport can rotate without resetting either the race or the lens.
        const lensEase=1-Math.exp(-dt*8);
        sledViewport.portrait=THREE.MathUtils.lerp(sledViewport.portrait,portrait,lensEase);
        sledViewport.landscape=THREE.MathUtils.lerp(sledViewport.landscape,landscape,lensEase);
      }
      const shortView=sledViewport.landscape;
      if(pair){orbitYaw-=.29*shortView;orbitElevation-=.10*shortView;}
      desiredTarget.set(point.x-(pair ? 0 : .30),point.y+.57,point.z-(pair ? .78 : 1.38));
      distance = orbitDistance + .65*sledViewport.portrait - 1.15*shortView;
      viewFov = 58 + 6*sledViewport.portrait - 7*shortView;
      const partner=sledRace?.race.riders.find(entry=>entry.playerId!==(localSled ? localIdentity.id : sledWatch.playerId));
      const partnerAvatar=(partner?.playerId===localIdentity.id ? localAvatar : remotePlayers.get(partner?.playerId))||(localSled?sledGhost:null);
      let framing=0;
      if(partnerAvatar){
        const other=partnerAvatar.group.position;
        const distanceBetween=point.distanceTo(other);
        // A wide view can hold opposite sides of the hill at the same stage of the race.
        const separation=THREE.MathUtils.lerp(distanceBetween,Math.abs(other.z-point.z),shortView);
        const closeness=1-THREE.MathUtils.smoothstep(separation,5.5,9.2);
        const aimShare=(.46+.04*shortView)*closeness;
        desiredTarget.x+=(other.x-point.x)*aimShare;
        desiredTarget.y+=(other.y-point.y)*aimShare;
        desiredTarget.z+=(other.z-point.z)*aimShare;
        const screenGap=Math.abs((other.x-point.x)*Math.cos(orbitYaw)-(other.z-point.z)*Math.sin(orbitYaw));
        const halfFrustum=Math.tan(THREE.MathUtils.degToRad(viewFov/2))*camera.aspect;
        const usableHalfFrustum=halfFrustum*(1-.13*shortView);
        const neededHalfWidth=screenGap*(.62-.10*shortView)+1-.45*shortView;
        framing=Math.min(4,Math.max(0,neededHalfWidth/usableHalfFrustum+.30*shortView-distance))*closeness;
      }
      sledFraming=THREE.MathUtils.lerp(sledFraming,framing,immediate ? 1 : 1-Math.exp(-dt*4));
      distance+=sledFraming;
    }
    if(photoState){
      orbitYaw=.06;orbitElevation=.20;viewFov=58;
      desiredTarget.set(position.x+(camera.aspect>1.6?1.1:0),groundHeight(position.x,position.z)+1.05,position.z+.65);
      distance=camera.aspect<.8?9.4:8.6;
      // Short portrait phones reserve the lower tray; lift the real subjects
      // into the remaining view instead of letting the controls cover their feet.
      if(camera.aspect<.8)desiredTarget.y-=Math.max(0,Math.min(1.8,(780-(mount.clientHeight||780))*.008));
      // Fit actual nearby friends without staging, cloning or moving them.
      var photoPoints=[avatar.position];
      remotePlayers.forEach(function(person){if(person.group.position.distanceToSquared(avatar.position)<25)photoPoints.push(person.group.position);});
      var photoDog=beachLife.getPosition('dog');
      if(photoDog&&Math.hypot(photoDog.x-position.x,photoDog.z-position.z)<5)photoPoints.push(photoDog);
      var halfAngle=Math.tan(viewFov*Math.PI/360),usableWidth=halfAngle*camera.aspect*.74;
      photoPoints.forEach(function(point){
        var dx=point.x-desiredTarget.x,dz=point.z-desiredTarget.z;
        var lateral=Math.abs(dx*Math.cos(orbitYaw)-dz*Math.sin(orbitYaw));
        var toward=dx*Math.sin(orbitYaw)+dz*Math.cos(orbitYaw);
        distance=Math.min(15,Math.max(distance,toward+(lateral+1.05)/Math.max(.1,usableWidth)));
      });
    }
    var smooth = immediate ? 1 : 1 - Math.exp(-dt * (rider ? 5.8 : 7.5));
    cameraTarget.lerp(desiredTarget, smooth);
    var horizontal = Math.cos(orbitElevation) * distance;
    desiredCamera.set(cameraTarget.x + Math.sin(orbitYaw) * horizontal, cameraTarget.y + Math.sin(orbitElevation) * distance, cameraTarget.z + Math.cos(orbitYaw) * horizontal);
    // Keep the eye above the rising dune. Apply a soft approach across the last
    // half metre, without changing the stored orbit or authored ride cameras.
    if(!rider && !focus && !photoState && !skippingMode && view.skyBlend===0 && desiredCamera.z>26){
      const clearance=groundHeight(desiredCamera.x,desiredCamera.z)+.42;
      const gap=desiredCamera.y-clearance;
      if(gap<.5)desiredCamera.y=clearance+.5*Math.exp((gap-.5)*2);
    }
    // Cartesian interpolation cuts across the orbit and temporarily zooms into
    // the head. Follow the spherical orbit while the target itself eases.
    viewDirection.copy(cameraTarget).sub(desiredCamera).normalize();
    if(view.skyBlend>0){
      skyEye.set(position.x+Math.sin(orbitYaw)*2.2,groundHeight(position.x,position.z)+1.7,position.z+Math.cos(orbitYaw)*2.2);
      skyDirection.set(-Math.sin(orbitYaw)*Math.cos(orbitElevation),Math.sin(orbitElevation),-Math.cos(orbitYaw)*Math.cos(orbitElevation));
      desiredCamera.lerp(skyEye,view.skyBlend);viewDirection.lerp(skyDirection,view.skyBlend).normalize();
    }
    camera.position.copy(desiredCamera);
    camera.lookAt(scratch.copy(camera.position).add(viewDirection));
    var fov=viewFov+(Math.max(38,Math.min(75,58*orbitDistance/10.2))-viewFov)*view.skyBlend;
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix();}
    if(parkFrame&&focusedMine&&!skippingMode&&!rider&&!photoState&&!view.stargazing&&view.skyBlend===0){
      const offsetX= -parkFrame.offsetX*parkViewportWidth/2,offsetY=parkFrame.offsetY*parkViewportHeight/2,projection=camera.view;
      if(!projection?.enabled||projection.fullWidth!==parkViewportWidth||projection.fullHeight!==parkViewportHeight
        ||Math.abs(projection.offsetX-offsetX)>.00001||Math.abs(projection.offsetY-offsetY)>.00001)
        camera.setViewOffset(parkViewportWidth,parkViewportHeight,offsetX,offsetY,parkViewportWidth,parkViewportHeight);
    }else if(camera.view?.enabled)camera.clearViewOffset();
    // Foliage can surround a mobile camera during an orbit. Keep only the
    // intersecting crown out of the sightline; the coastal trees stay in place.
    const visiblePeople=[avatar.position];
    remotePlayers.forEach(function(person){if(person.group.position.distanceToSquared(avatar.position)<49)visiblePeople.push(person.group.position);});
    foliageCrowns.forEach(function(crown) {
      crown.getWorldPosition(foliagePoint);
      foliageOffset.copy(foliagePoint).sub(camera.position);
      crown.visible=true;
      for(const point of visiblePeople){
        sightline.copy(focus ? desiredTarget : point).sub(camera.position);
        if (!focus) sightline.y += 1;
        const length = sightline.lengthSq();
        const along = length ? Math.max(0, Math.min(1, foliageOffset.dot(sightline) / length)) : 0;
        closestSightPoint.copy(camera.position).addScaledVector(sightline, along);
        if(foliagePoint.distanceToSquared(closestSightPoint)<=3.61){ crown.visible=false;break; }
        if(focus)break;
      }
    });

    viewOccluders.forEach(function(lamp) {
      // A pole right at the near plane can fill most of a phone screen.
      const skyOccluder=view.skyBlend>.85&&lamp.bounds.distanceToPoint(camera.position)<12;
      var obscures = false;
      if (!focus) {
        var sightHeights=lamp.preciseObjects?parkSightHeights:bodySightHeights;
        for (var personIndex=0;personIndex<visiblePeople.length&&!obscures;personIndex++)for (var heightIndex=0;heightIndex<sightHeights.length;heightIndex++) {
          var bodyHeight=sightHeights[heightIndex];
          lampTarget.copy(visiblePeople[personIndex]); lampTarget.y += bodyHeight;
          var range = lampTarget.distanceTo(camera.position);
          lampRay.set(camera.position, lampTarget.sub(camera.position).normalize());
          if (lampRay.intersectBox(lamp.bounds, lampHit)) {
            var hitDistance = lampHit.distanceTo(camera.position);
            if (hitDistance < range - 0.20) {
              if(!lamp.preciseObjects){obscures=true;break;}
              parkOcclusionRaycaster.set(lampRay.origin,lampRay.direction);parkOcclusionRaycaster.far=range-.20;parkOcclusionHits.length=0;
              parkOcclusionRaycaster.intersectObjects(lamp.preciseObjects,false,parkOcclusionHits);
              if(parkOcclusionHits.length){obscures=true;break;}
            }
          }
        }
      }
      if(lamp.object && lamp.bounds.distanceToPoint(camera.position)<.38) obscures=true;
      var targetFade = obscures ? 0.025 : 1;
      lamp.fade += (targetFade - lamp.fade) * (immediate ? 1 : 1 - Math.exp(-dt / 0.15));
      if(lamp.object)lamp.object.visible=!skyOccluder && lamp.fade>.04;
      lamp.materials.forEach(function(entry) { entry.material.opacity = entry.opacity * lamp.fade; entry.material.depthWrite = lamp.fade > 0.985 && entry.depthWrite; });
    });
  }
  function frame(timestamp) {
    raf = 0;
    if (disposed || paused || document.hidden || !mount.isConnected) { quality.setActive(false); return; }
    quality.setActive(true);
    var frameWorkStarted = performance.now();
    inFrame = true;
    // Finite actions retain active wall time; physical travel still has a
    // bounded budget and small collision steps after a long frame stall.
    var actionDt = lastTime ? Math.max(0.001, (timestamp - lastTime) / 1000) : 0.016;
    var dt = Math.min(0.25,actionDt),actionNow=frameWorkStarted/1000;
    // A new selection or restoration cannot inherit time before that event.
    actionDt=Math.min(actionDt,Math.max(0,actionNow-localActionStartedAt));
    lastTime = timestamp; elapsed += dt;
    const sledSamples=sledRace?sampleSledDisplay(frameWorkStarted-sledRace.localStart):[];
    const localSledSample=sledSamples.find(sample=>sample.playerId===localIdentity.id);
    var beforeX = position.x, beforeZ = position.z, hadSeatAction = action === 'sit';
    var substeps = Math.max(1,Math.ceil(dt/.04)), movementDt = dt/substeps;
    for (var movementStep = 0; movementStep < substeps; movementStep++) {
      var wadingDepth=wadingDepthAt(position.x,position.z);
      runBlend+=(Number(runRequested&&wadingDepth<.25)-runBlend)*(1-Math.exp(-movementDt/.15));
      var speed=(SEA_WALK_SPEED+(SEA_RUN_SPEED-SEA_WALK_SPEED)*runBlend)*(1-.38*wadingDepth/.72), step=movementDt*speed;
      // +x follows camera-right, +z follows screen-down, independent of avatar yaw.
      var direction = cameraRelativeDirection(input.x, input.z, orbitYaw);
      var moveX = direction.x, moveZ = direction.z;
      if (action === 'sit' || action === 'emote' || action === 'mine') { moveX = 0; moveZ = 0; }
      if (action !== 'sit' && action !== 'emote' && action !== 'mine' && Math.hypot(moveX, moveZ) < 0.01 && waypoints.length) {
        var target = waypoints[0], dx = target.x - position.x, dz = target.z - position.z, distance = Math.hypot(dx, dz);
        if (distance <= step) { if(isStandable(target.x,target.z,peopleObstacles())){position.x=target.x;position.z=target.z;waypoints.shift();if(!waypoints.length)destinationRing.visible=false;} }
        else { moveX = dx / distance; moveZ = dz / distance; }
      }
      if (Math.hypot(moveX, moveZ) > 0.04) moveSafely(moveX * step, moveZ * step);
    }
    if (pendingBench && !waypoints.length && action === 'idle') sitOnBench(pendingBench);
    if (pendingBeach && !waypoints.length && action === 'idle' && Math.hypot(position.x-beforeX,position.z-beforeZ)<.000001) {var activityId=pendingBeach;pendingBeach=null;interactBeachLife(activityId);}
    if(pendingMining&&!waypoints.length&&action==='idle')requestMining();
    var previousProgress = actionProgress;
    if(action==='mine'&&miningActive){
      actionProgress=Math.min(1,Math.max(0,(performance.now()-miningActive.localStartedAt)/(miningActive.endsAt-miningActive.startedAt)));
      for(var strike of MINING_STRIKES)if(previousProgress<strike&&actionProgress>=strike&&!reduced)notify('onActionSound',{type:'mine'});
      if(actionProgress-lastMiningProgress>.012||actionProgress>=1&&lastMiningProgress<1){lastMiningProgress=actionProgress;notify('onMiningProgress',{progress:actionProgress,phase:miningPhase(actionProgress)});}
      if(actionProgress>=1&&!miningFinishNotified){miningFinishNotified=true;publishPose(true);notify('onMiningReadyToFinish',{actionId:activeActionId});}
    } else if (action === 'emote' && !photoState) {
      actionProgress = Math.min(1,actionProgress+actionDt/emoteById(activeEmote).duration);
      if (actionProgress >= 1) cancelEmote();
    } else if (action === 'jump') {
      actionProgress = Math.min(1,actionProgress+actionDt/JUMP_DURATION);
      if (previousProgress < JUMP_TAKEOFF && actionProgress >= JUMP_TAKEOFF && actionProgress < JUMP_LANDING) notify('onActionSound', {type:'jump',surface:soundSurface()});
      if (previousProgress < JUMP_LANDING && actionProgress >= JUMP_LANDING) notify('onActionSound', {type:'land',surface:soundSurface()});
      if (actionProgress >= 1) { action='idle'; activeActionId=null; actionProgress=0; notifyAction(); }
    } else if (action === 'sit' && activeSeat) {
      var seatDt = dt;
      if (seatLeaving) {
        var restingTime = Math.min(seatExitDelay,seatDt);
        seatExitDelay -= restingTime; seatDt -= restingTime;
        actionProgress=Math.max(0,actionProgress-seatDt/SEAT_EXIT_DURATION);
      } else {
        var turningTime = Math.min(Math.max(0,.60-seatTurnTime),seatDt);
        seatTurnTime += turningTime; seatDt -= turningTime;
        actionProgress=Math.min(1,actionProgress+seatDt/SEAT_ENTRY_DURATION);
      }
      var proposedSeatMotion=seatMotion(actionProgress,seatLeaving);
      var proposedSeatPoint={x:seatStart.x+(activeSeat.x-seatStart.x)*proposedSeatMotion.offset,z:seatStart.z+(activeSeat.z-seatStart.z)*proposedSeatMotion.offset};
      if(!canMovePastPeople(position,proposedSeatPoint,peopleObstacles()))actionProgress=previousProgress;
      if (!seatLeaving && previousProgress < 1 && actionProgress >= 1) notify('onActionSound', {type:'sit'});
      var seatState = seatMotion(actionProgress,seatLeaving);
      if (seatLeaving && seatMotion(previousProgress,true).posing && !seatState.posing) notify('onActionSound',{type:'stand'});
      var seatEase = seatState.offset;
      position.x = seatStart.x + (activeSeat.x-seatStart.x)*seatEase;
      position.z = seatStart.z + (activeSeat.z-seatStart.z)*seatEase;
      var seatTurn = Math.atan2(Math.sin(activeSeat.rotation-seatStart.rotation),Math.cos(activeSeat.rotation-seatStart.rotation));
      var turnEase=Math.min(1,seatTurnTime/.24);turnEase=turnEase*turnEase*(3-2*turnEase);
      avatar.rotation.y = seatStart.rotation+seatTurn*turnEase;
      if(seatLeaving&&actionProgress<=0){action='idle';activeSeat=null;seatStart=null;seatLeaving=false;notifyAction();}
    }
    var acceptedX = position.x - beforeX, acceptedZ = position.z - beforeZ;
    var travelled = Math.hypot(acceptedX, acceptedZ), moving = action !== 'sit' && travelled > 0.000001;
    if(action==='idle'&&routeGoal&&waypoints.length&&travelled<.00001){
      blockedFor+=dt;
      if(blockedFor>.5){
        var activityRedirect=(pendingBench&&routeToBench(pendingBench))||(pendingMining&&requestMining())||(routeGoal&&Math.abs(routeGoal.x)<=1&&routeGoal.z<=-4.5&&routeGoal.z>=-6.65&&routeToDock());
        if(!activityRedirect){var reroute=findHarborPath({x:position.x,z:position.z},routeGoal,peopleObstacles());waypoints=reroute;if(!reroute.length){routeGoal=null;pendingBench=null;destinationRing.visible=false;notify('onNavigationBlocked');}}
        blockedFor=0;
      }
    }else blockedFor=0;
    if(action==='idle'&&!waypoints.length&&!pendingBench)routeGoal=null;
    var stopped = !moving && wasMoving;
    if (moving && !wasMoving) notify('onMoveStart');
    wasMoving = moving;
    var oldYaw = avatar.rotation.y;
    if (moving) {
      var desiredYaw = Math.atan2(acceptedX, acceptedZ), diff = Math.atan2(Math.sin(desiredYaw - avatar.rotation.y), Math.cos(desiredYaw - avatar.rotation.y));
      avatar.rotation.y += diff * (1 - Math.exp(-dt * 10));
    }
    if(localSledSample){
      position.set(localSledSample.x,0,localSledSample.z);
      showSledAvatar(localAvatar,localSledSample,dt);
      if(Number.isFinite(localSledSample.finishMs)&&!sledRace.reportedFinish&&!sledRace.provisional){
        sledRace.reportedFinish=true;
        notify('onSledLocalFinish',{timeMs:localSledSample.finishMs-SLED_RACE.goMs});
      }
    } else {
    avatar.position.set(position.x, groundHeight(position.x, position.z), position.z);
    var localSeatMotion = action === 'sit' ? seatMotion(actionProgress,seatLeaving) : null;
    var seatWalking = Boolean(localSeatMotion && localSeatMotion.stepping && seatTurnTime >= .60 && travelled > .000001);
    var skeletalAction = localSeatMotion ? localSeatMotion.posing ? 'sit' : 'idle' : action;
    var skeletalProgress = localSeatMotion ? localSeatMotion.poseProgress : actionProgress;
    var lift = action === 'jump' ? jumpHeight(actionProgress) : 0;
    localAvatar.rig.position.y = lift; localAvatar.tag.position.set(0,nameTagHeight(localIdentity.id) + lift - (localSeatMotion ? .18 * skeletalProgress : 0),0);
    localAvatar.tag.scale.x=action==='sit'?1.15:1.48;
    animateAvatar(localAvatar, moving || seatWalking, elapsed, moving || seatWalking ? travelled : 0, dt, {action:skeletalAction,actionProgress:skeletalProgress,pickupProgress:miningSite.pickupProgress(elapsed),petProgress:petProgressFor(localIdentity.id,position,action,moving||seatWalking),skippingProgress:skippingProgressFor(localIdentity.id,action,moving||seatWalking),...(activeEmote?{emote:activeEmote}:{}),backward:Boolean(localSeatMotion?.backward),careful:Boolean(localSeatMotion)||hadSeatAction,seatHeight:activeSeat?activeSeat.height-groundHeight(position.x,position.z):BENCH_GEOMETRY.seatSurface+.03,turn:(avatar.rotation.y-oldYaw)/dt,running:runRequested&&moving&&wadingDepthAt(position.x,position.z)<.25,speed:moving || seatWalking ? travelled/dt : 0});
    }
    remotePlayers.forEach(function(person) {
      const sledSample=sledSamples.find(sample=>sample.playerId===person.identity.id);
      if(sledSample){showSledAvatar(person,sledSample,dt);return;}
      var previousX=person.group.position.x,previousZ=person.group.position.z;
      var amount=1-Math.exp(-dt*11),gap=Math.hypot(person.targetX-previousX,person.targetZ-previousZ),teleported=gap>8;
      var anchorEmote=person.action==='emote'||person.action==='mine';
      var requestedPoint=teleported||anchorEmote?{x:person.targetX,z:person.targetZ}:{x:previousX+(person.targetX-previousX)*amount,z:previousZ+(person.targetZ-previousZ)*amount};
      var acceptedPoint=remoteCollisionPoint(person,{x:previousX,z:previousZ},requestedPoint,!teleported&&!anchorEmote);
      person.group.position.x=acceptedPoint.x;person.group.position.z=acceptedPoint.z;
      person.group.position.y=groundHeight(person.group.position.x,person.group.position.z);
      var turn=Math.atan2(Math.sin(person.targetRotation-person.group.rotation.y),Math.cos(person.targetRotation-person.group.rotation.y));
      person.group.rotation.y+=turn*(1-Math.exp(-dt*10));
      var observed=Math.hypot(person.group.position.x-previousX,person.group.position.z-previousZ);
      var remoteMoving=!teleported&&!acceptedPoint.reconciled&&observed>Math.max(0.000001,dt*0.02);
      // Packet interpolation can catch up quickly; it must not race the feet.
      var gaitSpeed=person.running?SEA_RUN_SPEED:SEA_WALK_SPEED;
      var gaitDistance=remoteMoving?Math.min(observed,gaitSpeed*dt*1.5):0;
      if (person.action === 'sit') {
        // Seat progress includes intentional turn/recovery holds. Interpolate
        // actual packets instead of inventing motion through those holds.
        var seatGap = person.actionProgress - person.seatDisplayProgress;
        person.seatDisplayProgress = Math.abs(seatGap) < .0001 ? person.actionProgress : person.seatDisplayProgress + seatGap * (1-Math.exp(-dt*22));
      }
      var remoteDuration=person.action==='jump'?JUMP_DURATION:person.action==='emote'?emoteById(person.emote)?.duration:person.action==='mine'?MINING_DURATION_MS/1000:0;
      var remoteProgress=remoteDuration?Math.min(1,(person.actionClockProgress ?? person.actionProgress)+Math.max(0,actionNow-person.actionReceived)/remoteDuration):person.action==='sit'?person.seatDisplayProgress:0;
      var remoteAction=remoteDuration&&remoteProgress>=1&&person.action!=='mine'?'idle':person.action;
      var remoteLift=remoteAction==='jump'?jumpHeight(remoteProgress):0;
      var remoteSeatMotion = remoteAction === 'sit' ? seatMotion(remoteProgress,person.seatLeaving) : null;
      person.rig.position.y=remoteLift; person.tag.position.set(0,nameTagHeight(person.identity.id) + remoteLift - (remoteSeatMotion ? .18 * remoteSeatMotion.poseProgress : 0),0);
      person.tag.scale.x=remoteAction==='sit'?1.15:1.48;
      var remoteSeat=seatById(person.seatId);
      if(remoteSeat&&remoteSeatMotion){
        var remoteApproach=benchApproach(remoteSeat),rs=remoteSeatMotion.offset;
        var remoteSeatPoint=remoteCollisionPoint(person,{x:previousX,z:previousZ},{x:remoteApproach.x+(remoteSeat.x-remoteApproach.x)*rs,z:remoteApproach.z+(remoteSeat.z-remoteApproach.z)*rs},true);
        person.group.position.set(remoteSeatPoint.x,groundHeight(remoteSeatPoint.x,remoteSeatPoint.z),remoteSeatPoint.z);
      }
      var remoteSeatTravel = remoteSeatMotion ? Math.hypot(person.group.position.x-previousX,person.group.position.z-previousZ) : 0;
      var remoteSeatWalking = Boolean(remoteSeatMotion?.stepping && remoteSeatTravel > .000001 && remoteSeatTravel < .15);
      var remoteSkeletalAction = remoteSeatMotion ? remoteSeatMotion.posing ? 'sit' : 'idle' : remoteAction;
      var remoteSkeletalDistance = remoteSeatWalking ? Math.min(remoteSeatTravel,SEAT_STEP_SPEED*dt*1.5) : remoteAction==='sit'?0:gaitDistance;
      animateAvatar(person,remoteSeatWalking || (remoteMoving&&remoteAction!=='sit'&&remoteAction!=='emote'&&remoteAction!=='mine'),elapsed+person.phase,remoteAction==='emote'||remoteAction==='mine'?0:remoteSkeletalDistance,dt,{action:remoteSkeletalAction,actionProgress:remoteSeatMotion?remoteSeatMotion.poseProgress:remoteProgress,petProgress:petProgressFor(person.identity.id,person.group.position,remoteAction,remoteMoving),skippingProgress:skippingProgressFor(person.identity.id,remoteAction,remoteMoving),...(remoteAction==='emote'?{emote:person.emote}:{}),backward:Boolean(remoteSeatMotion?.backward),careful:Boolean(remoteSeatMotion),seatHeight:remoteSeat?remoteSeat.height-groundHeight(person.group.position.x,person.group.position.z):BENCH_GEOMETRY.seatSurface+.03,turn:turn/dt,running:person.running&&remoteMoving,speed:remoteSeatWalking?remoteSkeletalDistance/dt:remoteMoving?Math.min(observed/dt,gaitSpeed):0});
    });
    sledSite.render(sledSamples,sledRace?.race.mode,elapsed,reduced);
    if(sledRace)updateSledGhost(frameWorkStarted-sledRace.localStart,dt);
    const wardrobePlayers = [{id:localIdentity.id,x:position.x,z:position.z,rotation:avatar.rotation.y,moving:wasMoving,grounded:action==='idle'&&!localSledSample,surface:soundSurface()}];
    remotePlayers.forEach(function(person) {
      const point=person.group.position;
      wardrobePlayers.push({id:person.identity.id,x:point.x,z:point.z,rotation:person.group.rotation.y,moving:person.moving,grounded:person.action==='idle'&&!isSledRider(person.identity.id),surface:wadingDepthAt(point.x,point.z)>.04?'water':Math.abs(point.x)<1.42&&point.z<1.97?'wood':'sand'});
    });
    wardrobeVisuals.update(elapsed,{paused,reduced,players:wardrobePlayers});
    publishPose(false);
    publishZone();
    publishInteraction();
    if (stopped) notify('onMoveStop', getPosition());
    boatMap.forEach(function(boat) {
      boat.age += dt;
      var progress = reduced ? 1 : Math.min(1, boat.age / 3.2), ease = 1 - Math.pow(1 - progress, 3);
      boat.group.position.lerpVectors(boat.start, boat.target, ease);
      boat.group.position.y += reduced ? 0 : Math.sin(elapsed * 1.55 + boat.phase) * 0.048;
      boat.group.rotation.z = reduced ? 0 : Math.sin(elapsed * 1.3 + boat.phase) * 0.038;
      boat.group.rotation.x = reduced ? 0 : Math.sin(elapsed * 1.1 + boat.phase) * 0.030;
      var glow=boat.group.getObjectByName('mining-boat-glow');if(glow&&!reduced)glow.children.forEach(function(child){if(child.userData.spark!==undefined){var n=child.userData.spark;child.position.y=-.035+Math.sin(elapsed*1.7+n)*.018;child.material.opacity=.4+.23*(1+Math.sin(elapsed*1.3+n))*.5;}});
      boat.group.rotation.y = boat.yaw + (reduced ? 0 : Math.sin(elapsed * 0.38 + boat.phase) * 0.10);
    });
    if (!reduced) {
      var attr = waterGeometry.attributes.position;
      for (var vertex = 0; vertex < attr.count; vertex++) {
        var vx = waterBase[vertex * 3], vz = waterBase[vertex * 3 + 2];
        attr.array[vertex * 3 + 1] = Math.sin(vx * 0.28 + elapsed * 0.5) * 0.055 + Math.cos(vz * 0.33 + elapsed * 0.6) * 0.035;
      }
      attr.needsUpdate = true;
      bloomLights.forEach(({halo},i)=>halo.scale.setScalar(1.54+Math.sin(elapsed*1.8+i)*.036));
    }
    updateCamera(dt, false);
    atmosphere.update(elapsed,dt,reduced);
    updateSunShadow();
    for(const {halo,fixture} of bloomLights)halo.material.opacity=.52*atmosphere.lanternLevel()*fixture.fade;
    marineLife.update(elapsed,dt,{reduced:reduced,mode:getAtmosphere()});
    eveningScene.update(elapsed,{position,mode:getAtmosphere(),reduced,...eveningDisplay});
    var waders=[{id:localIdentity.id||'local',x:position.x,z:position.z,moving:wasMoving}];
    remotePlayers.forEach(function(person){waders.push({id:person.identity.id,x:person.group.position.x,z:person.group.position.z,moving:person.moving});});
    wadingRipples.update(elapsed,{reduced:reduced,players:waders});
    var miners=[];
    if(action==='mine')miners.push({id:localIdentity.id||'local',position:avatar.position,actionProgress:actionProgress,actionId:activeActionId});
    remotePlayers.forEach(function(person){if(person.action==='mine')miners.push({id:person.identity.id,position:person.group.position,actionProgress:Math.min(1,(person.actionClockProgress??person.actionProgress)+Math.max(0,actionNow-person.actionReceived)/(MINING_DURATION_MS/1000)),actionId:person.actionId});});
    miningSite.update(elapsed,dt,{reduced:reduced,miners:miners,viewer:position});
    beachLife.update(Date.now()/1000,dt,{mode:getAtmosphere(),reduced:reduced,playerPosition:position});
    coast.update(elapsed,beachLife,atmosphere.lanternLevel(),reduced,position);
    skippingSite.update(Date.now()/1000,{reduced:reduced});
    updateIdentityLabels(dt);
    renderer.render(scene, camera);
    if (quality.recordFrame(timestamp, Math.max(0, performance.now() - frameWorkStarted))) applyRenderRatio();
    inFrame = false;
    raf = requestAnimationFrame(frame);
  }
  function qualityActive() { quality.setActive(!disposed && !paused && !document.hidden && mount.isConnected); }
  function wake() { qualityActive(); if (!disposed && !paused && !document.hidden && mount.isConnected && !raf && !inFrame) { lastTime = 0; raf = requestAnimationFrame(frame); } }
  function visibilityChange() { qualityActive(); if (document.hidden) { endPhoto();interruptMining();if (raf) cancelAnimationFrame(raf); raf = 0; lastTime = 0; } else wake(); }
  document.addEventListener('visibilitychange', visibilityChange);
  var resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function() { resize(); }) : null;
  if (resizeObserver) resizeObserver.observe(mount);
  var connectionObserver = typeof MutationObserver !== 'undefined' ? new MutationObserver(function() {
    qualityActive();
    if (!mount.isConnected) { if (raf) cancelAnimationFrame(raf); raf = 0; lastTime = 0; } else wake();
  }) : null;
  if (connectionObserver && document.body) connectionObserver.observe(document.body, { childList: true, subtree: true });
  function resize() {
    if (disposed) return;
    var width = Math.max(1, mount.clientWidth || 410), height = Math.max(1, mount.clientHeight || 650);
    parkViewportWidth=width;parkViewportHeight=height;
    applyRenderRatio();
    renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); wake();
  }
  function resetView() { autoNavigationView=false;if(cameraRig.getState().stargazing)setStargazing(false);clearFocus();if(savedMiningView){cameraRig.frame(savedMiningView);savedMiningView=null;}else cameraRig.reset();publishView(); wake(); }
  function setControlsLocked(value,{preserveEmote=false}={}) {
    controlsLocked = !!value;
    if (controlsLocked) {
      miningSite.cancelPickup();
      interruptMining();if(!preserveEmote&&!photoState)cancelEmote();
      setRunning(false);runBlend=0;routeGoal=null;
      var moving = wasMoving;
      input.x = 0; input.z = 0; waypoints = []; pendingBench = null;pendingBeach=null; wasMoving = false;
      pointerCancel(); destinationRing.visible = false;
      publishPose(true);
      if (moving) notify('onMoveStop', getPosition());
    }
    wake();
  }
  function setPaused(value) { if(value)endPhoto();if(value)petActions.delete(localIdentity.id); paused = !!value; qualityActive(); input.x = 0; input.z = 0; if (paused) {miningSite.cancelPickup();interruptMining();cancelEmote();setRunning(false);runBlend=0;wasMoving=false;publishPose(true);if(raf)cancelAnimationFrame(raf);raf=0;lastTime=0;}else wake();}
  function setReduced(value) { reduced = !!value; wake(); }
  function setQuality(mode) {
    if (disposed) return false;
    if (!quality.setMode(mode)) return false;
    applyRenderRatio();
    wake(); return true;
  }
  function getQualityReport() { return {...quality.getReport(),pixelRatio:renderRatio()}; }
  /** Reversible scene photography; the host owns the surrounding app input lock. */
  function beginPhoto(options={}) {
    if(disposed||paused||photoState||action==='mine'||action==='jump'||action==='sit'||isSledRider(localIdentity.id)||sledWatch||skippingMode)return false;
    var chosen=PHOTO_POSES.find(function(pose){return pose.id===options.pose;})||PHOTO_POSES[0];
    var saved={pose:getPose(),view:cameraRig.getState(),boat:focusedBoat,mine:focusedMine,mode:getAtmosphere()};
    if(saved.view.stargazing)setStargazing(false);
    setPose({x:position.x,z:position.z,rotation:.06,moving:false});
    photoState=saved;
    cameraRig.frame({yaw:.06,elevation:.20,distance:9.4});
    setPhotoPose(chosen.id);
    updateCamera(.016,true);renderer.render(scene,camera);wake();
    return true;
  }
  function setPhotoPose(id) {
    if(!photoState||!PHOTO_POSES.some(function(pose){return pose.id===id;}))return false;
    action='emote';activeEmote=id;activeActionId=THREE.MathUtils.generateUUID().toLowerCase();actionProgress=.42;localActionStartedAt=performance.now()/1000;
    input.x=0;input.z=0;waypoints=[];wasMoving=false;
    avatar.rotation.y=.06;
    animateAvatar(localAvatar,false,elapsed,0,.016,{action:'emote',emote:id,actionProgress:.42,running:false,speed:0});
    notifyAction();publishPose(true);wake();return true;
  }
  function isPhotoActive(){return Boolean(photoState);}
  function endPhoto() {
    if(!photoState)return false;
    var saved=photoState;photoState=null;
    if(!disposed){
      setPose({...saved.pose,x:position.x,z:position.z});
      focusedBoat=saved.boat!==null&&boatMap.has(saved.boat)?saved.boat:null;focusedMine=saved.mine;
      cameraRig.frame(saved.view);
      if(saved.view.stargazing)setStargazing(true);
      updateCamera(.016,true);renderer.render(scene,camera);publishView();wake();
    }
    notify('onPhotoEnd');return true;
  }
  function capturePhoto() {
    if(disposed||!photoState||document.hidden)return Promise.reject(new Error('Photo mode is not active.'));
    return new Promise(function(resolve,reject){
      var hidden=[];
      [localAvatar,...remotePlayers.values()].forEach(function(person){
        [person.tag,person.speech].forEach(function(item){if(item){hidden.push([item,item.visible]);item.visible=false;}});
      });
      try {
        updateCamera(.016,true);
        // Do not enable preserveDrawingBuffer: toBlob snapshots synchronously
        // in the same task as this explicit render, before the buffer is cleared.
        renderer.render(scene,camera);
        canvas.toBlob(function(blob){if(blob)resolve(blob);else reject(new Error('Photo capture failed.'));},'image/png');
      } catch(error){reject(error);}
      finally {hidden.forEach(function(entry){entry[0].visible=entry[1];});}
    });
  }

  /** Metadata only: the host supplies identity and transport outside this engine. */
  function getPose() {
    var pose = { x: position.x, z: position.z, rotation: avatar.rotation.y, moving: wasMoving };
    if(wasMoving&&runRequested&&wadingDepthAt(position.x,position.z)<.25)pose.running=true;
    if (action !== 'idle') Object.assign(pose,{action:action,actionProgress:actionProgress},activeSeat?{seatId:activeSeat.id}:{});
    if (action === 'sit' && seatLeaving) pose.seatLeaving = true;
    if (action === 'emote') pose.emote = activeEmote;
    if ((action === 'jump' || action === 'emote' || action === 'mine') && activeActionId) pose.actionId = activeActionId;
    return pose;
  }
  /** Ordinary snapshots clear old input/routes; live collision corrections may retain the current trip. */
  function setPose(pose, options = {}) {
    if (disposed || !pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !Number.isFinite(pose.rotation) || !isOnHarborSurface(pose.x,pose.z)) return false;
    var heldPhoto=photoState?{emote:activeEmote,actionId:activeActionId}:null;
    // A collision correction retains an explicit trip, including what should
    // happen on arrival. Capture it before canceling transient mining work.
    petActions.delete(localIdentity.id);
    var sameSkippingPose=options.preserveSkipping===true&&(!pose.action||pose.action==='idle')&&!pose.moving&&Math.hypot(pose.x-position.x,pose.z-position.z)<.01;
    if(!sameSkippingPose)skippingActions.delete(localIdentity.id);
    var heldInput=options.preserveInput?{x:input.x,z:input.z,running:runRequested,blend:runBlend,route:waypoints.slice(),goal:routeGoal,bench:pendingBench,beach:pendingBeach,mining:pendingMining}:null;
    var restoredMine=pose.action==='mine'&&miningActive&&pose.actionId===miningActive.actionId;
    if(!restoredMine)interruptMining();
    var restoredSeat=pose.action==='sit'?seatById(pose.seatId):null;
    var point=restoredSeat?restoredSeat:projectToHarbor(pose.x,pose.z);
    position.set(point.x,0,point.z);
    input.x = 0; input.z = 0; waypoints = []; pendingBench = null;pendingBeach=null; wasMoving = false;
    activeSeat = restoredSeat;
    activeEmote=pose.action==='emote'?emoteById(pose.emote)?.id || null:null;
    action = activeSeat ? 'sit' : pose.action === 'jump' ? 'jump' : restoredMine?'mine':activeEmote ? 'emote' : 'idle';
    activeActionId=(action==='jump'||action==='emote'||action==='mine')&&typeof pose.actionId==='string'?pose.actionId:null;
    actionProgress = Number.isFinite(pose.actionProgress) ? Math.max(0,Math.min(1,pose.actionProgress)) : activeSeat?1:0;
    localActionStartedAt=performance.now()/1000;
    seatLeaving=Boolean(activeSeat && pose.seatLeaving === true);seatTurnTime=.60;seatExitDelay=0;setRunning(false);runBlend=0;routeGoal=null;
    if(heldInput){input.x=heldInput.x;input.z=heldInput.z;setRunning(heldInput.running);runBlend=heldInput.blend;waypoints=heldInput.route;routeGoal=heldInput.goal;pendingBench=heldInput.bench;pendingBeach=heldInput.beach;pendingMining=heldInput.mining;}
    var approach=activeSeat?benchApproach(activeSeat):position;
    seatStart = {x:approach.x,z:approach.z,rotation:pose.rotation};
    var restoredSeatMotion = activeSeat ? seatMotion(actionProgress,seatLeaving) : null;
    if(activeSeat){position.x=approach.x+(activeSeat.x-approach.x)*restoredSeatMotion.offset;position.z=approach.z+(activeSeat.z-approach.z)*restoredSeatMotion.offset;}
    clearFocus(); destinationRing.visible = false;
    if(heldInput&&waypoints.length){destinationRing.visible=true;}
    avatar.position.set(position.x, groundHeight(position.x, position.z), position.z);
    avatar.rotation.y = sameSkippingPose&&skippingActions.has(localIdentity.id)?avatar.rotation.y:pose.rotation;
    // Accept the server position while retaining the photo-only gesture.
    if(heldPhoto){action='emote';activeEmote=heldPhoto.emote;activeActionId=heldPhoto.actionId;actionProgress=.42;activeSeat=null;avatar.rotation.y=.06;}
    localAvatar.rig.position.y=action==='jump'?jumpHeight(actionProgress):0;
    animateAvatar(localAvatar,false,elapsed,0,.016,{action:restoredSeatMotion?restoredSeatMotion.posing?'sit':'idle':action,actionProgress:restoredSeatMotion?restoredSeatMotion.poseProgress:actionProgress,...(activeEmote?{emote:activeEmote}:{}),careful:Boolean(restoredSeatMotion),seatHeight:activeSeat?activeSeat.height-groundHeight(position.x,position.z):BENCH_GEOMETRY.seatSurface+.03,running:false,speed:0});
    publishZone(); notifyAction(); publishInteraction(); publishPose(true); updateCamera(0.016, !options.preserveInput&&!cameraRig.getState().stargazing);
    renderer.render(scene, camera); wake(); return true;
  }
  function publishPose(force) {
    if(isSledRider(localIdentity.id))return;
    var pose=getPose(),semanticChanged=!lastPublishedPose||pose.moving!==lastPublishedPose.moving||pose.running!==lastPublishedPose.running||pose.action!==lastPublishedPose.action||pose.actionId!==lastPublishedPose.actionId||pose.emote!==lastPublishedPose.emote||pose.seatLeaving!==lastPublishedPose.seatLeaving||pose.seatId!==lastPublishedPose.seatId;
    // Discrete input edges must reach transport before travel samples coalesce.
    if(!force&&!semanticChanged&&elapsed-lastPoseAt<0.10)return;
    var changed=semanticChanged||Math.hypot(pose.x-lastPublishedPose.x,pose.z-lastPublishedPose.z)>0.001||Math.abs(pose.rotation-lastPublishedPose.rotation)>0.003||Math.abs((pose.actionProgress||0)-(lastPublishedPose.actionProgress||0))>.015;
    if(!force&&!changed)return;
    lastPoseAt=elapsed;lastPublishedPose=pose;notify('onPose',pose);
  }
  function getPosition() { return { x: position.x, y: groundHeight(position.x, position.z), z: position.z, zone: currentZone, nearDock: nearDock }; }
  function celebrateMiningReward(actionId) {
    if (disposed || typeof actionId !== 'string' || !miningSite.celebrateReward) return false;
    const actor=localAvatar.model.root,hand=actor.getObjectByName('OseyPickupPalm');
    const anchor={x:position.x,z:position.z};let cancelled=false;
    const pickup=hand?{actor,hand,canContinue(){
      cancelled=cancelled||disposed||paused||controlsLocked||action!=='idle'||localAvatar.model.root!==actor
        ||Math.hypot(position.x-anchor.x,position.z-anchor.z)>.025||Math.hypot(input.x,input.z)>.02||waypoints.length>0;
      return !cancelled;
    }}:null;
    const played = miningSite.celebrateReward(actionId, elapsed, reduced, pickup);
    if (played) wake();
    return played;
  }
  function destroy() {
    if (disposed) return; endPhoto();disposed = true;
    qualityActive();
    if (raf) cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', visibilityChange);
    canvas.removeEventListener('pointerdown', pointerDown); canvas.removeEventListener('pointermove', pointerMove); canvas.removeEventListener('pointerup', pointerUp); canvas.removeEventListener('pointercancel', pointerCancel); canvas.removeEventListener('lostpointercapture', pointerCaptureLost); canvas.removeEventListener('wheel', wheel);
    canvas.removeEventListener('contextmenu',contextMenu);pointerCancel();
    if (resizeObserver) resizeObserver.disconnect(); if (connectionObserver) connectionObserver.disconnect();
    wardrobeVisuals.dispose();
    avatarControllers.forEach(function(controller) { controller.dispose(); }); avatarControllers.clear();
    moonlight.shadow.dispose(); coast.dispose(); deck.dispose(); nails.dispose();
    atmosphere.dispose();marineLife.dispose();eveningScene.dispose();wadingRipples.dispose();beachLife.dispose();miningSite.dispose();skippingSite.dispose();petActions.clear();skippingActions.clear();
    geometries.forEach(function(geometry) { geometry.dispose(); }); materials.forEach(function(mat) { mat.dispose(); }); textures.forEach(function(texture) { texture.dispose(); });
    geometries.clear(); materials.clear(); textures.clear(); boatMap.clear(); boatBodies.clear(); remotePlayers.clear();
    renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
  }
  resize(); updateSunShadow(); updateCamera(0.016, true); renderer.render(scene, camera); publishZone(); publishPose(true); wake(); notify('onQualityReport', getQualityReport());
  return {setWardrobe,beginPhoto,setPhotoPose,isPhotoActive,endPhoto,capturePhoto,applySledRace,clearSledRace,watchSledRide,stopWatchingSledRide,routeToEveningLookout:routeToEveningLookout,focusEveningLookout:focusEveningLookout,setEveningDisplay:setEveningDisplay,routeToBlockNode:routeToBlockNode,setBlockVerification:setBlockVerification,setSkippingMode:setSkippingMode,setSkippingAim:setSkippingAim,applySkippingThrow:applySkippingThrow,celebrateMiningReward:celebrateMiningReward,focusMining:focusMining,setParkSafeRect:setParkSafeRect,readMiningInfo:readMiningInfo,requestMining:requestMining,beginMining:beginMining,cancelMining:cancelMining,interactBeachLife:interactBeachLife,applyBeachAction:applyBeachAction,applyCreatureMotion:applyCreatureMotion,showQuickChat:showQuickChat,clearQuickChat:clearQuickChat,setQuality:setQuality,getQualityReport:getQualityReport,setStargazing:setStargazing,adjustCamera:adjustCamera,getCameraState:cameraRig.getState, emote:emote,cancelEmote:cancelEmote,setRunning:setRunning,setAtmosphere:setAtmosphere, getAtmosphere:getAtmosphere, jump:jump, sitOnBench:sitOnBench, standUp:standUp, getInteraction:getInteraction, setLocalAvatar: setLocalAvatar, syncPlayers: syncPlayers, snapPlayer:snapPlayer, removePlayer: removePlayer, getPose: getPose, setPose: setPose, setInput: setInput, goToZone: goToZone, getPosition: getPosition, addBoat: addBoat, focusBoat: focusBoat, removeBoat: removeBoat, setPaused: setPaused, setControlsLocked: setControlsLocked, setReduced: setReduced, resetView: resetView, resize: resize, destroy: destroy };
}
