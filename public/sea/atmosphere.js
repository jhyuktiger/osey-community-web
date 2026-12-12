import { createCoastalShore, COASTAL_SHORE_GLSL } from './shoreline.js';

/** A small, texture-free coastal environment. The caller retains its ground and wave geometry. */
export function createCoastalAtmosphere(THREE, options) {
  'use strict';
  options = options || {};
  var scene = options.scene, camera = options.camera, renderer = options.renderer;
  if (!THREE || !scene || !camera) throw new Error('The coastal atmosphere needs Three.js, a scene and a camera.');
  var water = options.water, originalWater = water && water.material;
  var root = new THREE.Group(); root.name = 'coastal-atmosphere'; scene.add(root);
  var geometries = new Set(), materials = new Set(), disposed = false;
  var mode = 'sunset', transition = null, animationTime = 0;
  var stargazing = false, gazeAmount = 0;
  const savedEnvironmentIntensity=scene.environmentIntensity;
  var savedBackground = scene.background, savedFog = scene.fog;
  var savedFogColor = savedFog && savedFog.color && savedFog.color.clone();
  var savedFogDensity = savedFog && savedFog.density;
  var savedExposure = renderer && renderer.toneMappingExposure;
  var hidden = (options.legacySkyObjects || []).filter(Boolean).map(function(object) {
    var record = { object: object, visible: object.visible }; object.visible = false; return record;
  });
  var sand = (options.sandMaterials || []).filter(function(material) { return material && material.color; }).map(function(material) {
    return { material: material, color: material.color.clone() };
  });
  var lights = [options.hemisphere, options.keyLight, options.fillLight].filter(Boolean).map(function(light) {
    return { light: light, color: light.color.clone(), intensity: light.intensity,
      groundColor: light.groundColor && light.groundColor.clone(), position: light.position.clone() };
  });
  var lanternLights = (options.lanternLights || []).filter(Boolean).map(function(light) { return { light: light, intensity: light.intensity }; });
  var haloMaterials = new Map();
  (options.lampHalos || []).forEach(function(object) {
    var list = object && (Array.isArray(object.material) ? object.material : [object.material]);
    if (list) list.forEach(function(material) { if (material && !haloMaterials.has(material)) haloMaterials.set(material, material.opacity); });
  });
  if (!scene.fog) scene.fog = new THREE.FogExp2(0xd8c9b4, 0.008);
  scene.background = new THREE.Color();

  function geometry(value) { geometries.add(value); return value; }
  function material(value) { materials.add(value); return value; }
  function color(hex) { return new THREE.Color(hex); }
  function mesh(name, geo, mat, parent) {
    var object = new THREE.Mesh(geometry(geo), mat); object.name = name;
    (parent || root).add(object); return object;
  }
  var palettes = {
    day: {
      top: '#3188d4', horizon: '#a3e3fc', haze: '#f4ead2', cloud: '#fff8e5',
      sun: '#fff4d1', sunDirection: [-0.34, 0.49, -0.81], sunStrength: 0.85, moon: 0,
      deep: '#096c99', shallow: '#2fcbba', reflection: '#f7edca', reflectionStrength: 0.48,
      sand: '#f6dfb2', sandDark: '#cfaa7c', foam: '#eaf3df',
      farCoast: '#93c5cf', midCoast: '#609da2', nearCoast: '#317e7f',
      ambient: '#d7e7ef', ground: '#c3b89a', ambientIntensity: 1.65,
      key: '#fff1d1', keyIntensity: 2.7, fill: '#c7e0f2', fillIntensity: 0.9,
      fog: '#c9dbd8', fogDensity: 0.006, exposure: 1.08, stars: 0, lantern: 0.07, halo: 0.1,
      cloudOpacity: 0.63, shoreOpacity: 0.72,
    },
    sunset: {
      top: '#5b65a9', horizon: '#ff996d', haze: '#ffe4a5', cloud: '#ffcfb9',
      sun: '#fff1c7', sunDirection: [-0.34, 0.093, -0.934], sunStrength: 1.0, moon: 0,
      deep: '#265885', shallow: '#43b9ae', reflection: '#ffd283', reflectionStrength: 1.1,
      sand: '#ffddac', sandDark: '#cb986c', foam: '#fff2d3',
      farCoast: '#af8696', midCoast: '#8a798e', nearCoast: '#596586',
      ambient: '#d4dee6', ground: '#b7a286', ambientIntensity: 1.24,
      key: '#ffbd77', keyIntensity: 2.65, fill: '#c7dced', fillIntensity: 0.8,
      fog: '#f0ad8c', fogDensity: 0.007, exposure: 1.0, stars: 0, lantern: 0.86, halo: 0.8,
      cloudOpacity: 0.58, shoreOpacity: 0.62,
    },
    night: {
      top: '#090f38', horizon: '#465caa', haze: '#859bdb', cloud: '#9d9be2',
      sun: '#fff0ce', sunDirection: [-0.35, 0.121, -0.923], sunStrength: 0.6, moon: 1,
      deep: '#102855', shallow: '#196885', reflection: '#d3e1dc', reflectionStrength: 0.64,
      sand: '#b1b8cf', sandDark: '#747eab', foam: '#b4e4ff',
      farCoast: '#403f7c', midCoast: '#242e62', nearCoast: '#192a4e',
      ambient: '#b9caff', ground: '#7e8e8d', ambientIntensity: 0.95,
      key: '#a4c1ff', keyIntensity: 1.45, fill: '#b4cbdc', fillIntensity: 0.68,
      fog: '#384380', fogDensity: 0.0085, exposure: 0.94, stars: 0.8, lantern: 1.48, halo: 1.1,
      cloudOpacity: 0.28, shoreOpacity: 0.5,
    },
  };
  var colorKeys = ['top', 'horizon', 'haze', 'cloud', 'sun', 'deep', 'shallow', 'reflection', 'sand', 'sandDark', 'foam',
    'farCoast', 'midCoast', 'nearCoast', 'ambient', 'ground', 'key', 'fill', 'fog'];
  var numberKeys = ['sunStrength', 'moon', 'reflectionStrength', 'ambientIntensity', 'keyIntensity', 'fillIntensity',
    'fogDensity', 'exposure', 'stars', 'lantern', 'halo', 'cloudOpacity', 'shoreOpacity'];
  function palette(source) {
    var value = {};
    colorKeys.forEach(function(key) { value[key] = color(source[key]); });
    numberKeys.forEach(function(key) { value[key] = source[key]; });
    value.sunDirection = new THREE.Vector3().fromArray(source.sunDirection).normalize(); return value;
  }
  var targets = { day: palette(palettes.day), sunset: palette(palettes.sunset), night: palette(palettes.night) };
  function copyPalette(source) {
    var value = {};
    colorKeys.forEach(function(key) { value[key] = source[key].clone(); });
    numberKeys.forEach(function(key) { value[key] = source[key]; });
    value.sunDirection = source.sunDirection.clone(); return value;
  }
  var current = copyPalette(targets.sunset);
  var commonNoise = `
    float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise21(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + 1.0), f.x), f.y);
    }
  `;
  var skyUniforms = {
    uTop: { value: current.top.clone() }, uHorizon: { value: current.horizon.clone() }, uHaze: { value: current.haze.clone() },
    uCloud: { value: current.cloud.clone() }, uSun: { value: current.sun.clone() }, uSunDirection: { value: current.sunDirection.clone() },
    uSunStrength: { value: current.sunStrength }, uMoon: { value: 0 }, uCloudOpacity: { value: current.cloudOpacity }, uTime: { value: 0 },
  };
  var skyMaterial = material(new THREE.ShaderMaterial({
    uniforms: skyUniforms, toneMapped: false, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDirection;
      void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uHaze, uCloud, uSun, uSunDirection;
      uniform float uTime, uSunStrength, uMoon, uCloudOpacity;
      varying vec3 vDirection;
      ${commonNoise}
      void main() {
        vec3 direction = normalize(vDirection);
        float elevation = direction.y;
        vec3 sky = mix(uHorizon, uTop, smoothstep(-0.016, 0.36, elevation));
        float sunDistance = length(direction - uSunDirection);
        float warmAir = exp(-sunDistance * 4.0) * exp(-abs(elevation - uSunDirection.y) * 2.0);
        sky = mix(sky, uHaze, warmAir * mix(0.79, 0.16, uMoon));
        float horizonMist = exp(-abs(elevation + 0.015) * 18.0);
        sky = mix(sky, uHaze, horizonMist * mix(0.22, 0.06, uMoon));
        // Wind-stretched cloud banks sit above the horizon, with a clear upper sky.
        vec2 cloudPoint = direction.xz / max(0.12, elevation + 0.17);
        cloudPoint = cloudPoint * vec2(2.4, 6.2) + vec2(uTime * 0.003, 0.0);
        float n = noise21(cloudPoint) * 0.62 + noise21(cloudPoint * 2.1 + 17.0) * 0.27 + noise21(cloudPoint * 4.2) * 0.11;
        float cloudBank = smoothstep(0.45, 0.68, n) * smoothstep(0.035, 0.14, elevation) * (1.0 - smoothstep(0.40, 0.68, elevation));
        sky = mix(sky, uCloud, cloudBank * uCloudOpacity);
        float halo = exp(-sunDistance * 19.0) * 0.18 + exp(-sunDistance * 64.0) * 0.20;
        float diskRadius = mix(0.036, 0.030, uMoon);
        float disk = 1.0 - smoothstep(diskRadius * 0.90, diskRadius, sunDistance);
        // A tiny tonal variation gives the moon a quiet surface rather than a bulb.
        float lunarTone = 0.90 + 0.10 * noise21(direction.xz * 430.0);
        sky += uSun * halo * uSunStrength * 1.65;
        sky = mix(sky, uSun * mix(1.85, lunarTone * 1.6, uMoon), disk * (1.0 - cloudBank * 0.58));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  var sky = mesh('coastal-sky', new THREE.SphereGeometry(112, 36, 20), skyMaterial);
  sky.frustumCulled = false; sky.renderOrder = -100;

  var starPositions = [], starSizes = [], starPhases = [], starTints = [];
  for (var i = 0; i < 920; i++) {
    var angle = i * 2.399963229728653;
    // Independent height strata avoid correlating golden-angle azimuth with
    // its complementary fraction, which puts every star on one visible arc.
    var height = 0.07 + ((i + .5) / 920) * 0.91;
    var radius = Math.sqrt(1 - height * height) * 106;
    starPositions.push(Math.cos(angle) * radius, height * 106, Math.sin(angle) * radius);
    starSizes.push(2.0 + Math.pow((i * 0.754877666) % 1, 3) * 1.8);
    starPhases.push(((i * 0.569840291) % 1) * Math.PI * 2);
    starTints.push((i * 0.438579021) % 1);
  }
  var starGeometry = geometry(new THREE.BufferGeometry());
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  starGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(starSizes, 1));
  starGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(starPhases, 1));
  starGeometry.setAttribute('aTint', new THREE.Float32BufferAttribute(starTints, 1));
  var starMaterial = material(new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uStargazing: { value: 0 },
      uPixelRatio: { value: renderer && renderer.getPixelRatio ? Math.min(1.8, renderer.getPixelRatio()) : 1 } },
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float aSize, aPhase, aTint;
      uniform float uTime, uStargazing, uPixelRatio; varying float vBrightness, vTint;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (1.0 + uStargazing * 0.16);
        // Small, independent changes remain far from a blinking or flashing field.
        vBrightness = 0.88 + 0.07 * sin(uTime * (0.23 + aTint * 0.11) + aPhase);
        vTint = aTint;
      }`,
    fragmentShader: `uniform float uOpacity, uStargazing; varying float vBrightness, vTint;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float alpha = (1.0 - smoothstep(0.08, 0.5, r)) * uOpacity * vBrightness * (1.0 + uStargazing * 0.12);
        vec3 tint = mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.91, 0.76), vTint * 0.72);
        gl_FragColor = vec4(tint, alpha);
        #include <colorspace_fragment>
      }`,
  }));
  // Keep opacity observable like an ordinary PointsMaterial; the shader uses the same value.
  starMaterial.opacity = 0;
  var stars = new THREE.Points(starGeometry, starMaterial); stars.name = 'coastal-starfield'; stars.renderOrder = -99; stars.frustumCulled = false; root.add(stars);

  // A fixed asterism, rather than a screen overlay: the bowl and bent handle
  // stay in the same part of the night sky while a visitor looks around.
  // The initial sky camera looks at yaw .32 / altitude .56. Keep all seven
  // lights within its narrow portrait field, with generous margins.
  var dipperForward = new THREE.Vector3(-Math.sin(.32)*Math.cos(.56),Math.sin(.56),-Math.cos(.32)*Math.cos(.56));
  var dipperRight = new THREE.Vector3(Math.cos(.32),0,-Math.sin(.32));
  var dipperUp = dipperRight.clone().cross(dipperForward).normalize();
  var dipperPattern = [[-.18,.10],[-.12,.055],[-.055,.045],[.01,.02],[.025,-.055],[.115,-.06],[.12,.025]];
  var dipperPoints = dipperPattern.map(function(point) { return dipperForward.clone().addScaledVector(dipperRight,point[0]).addScaledVector(dipperUp,point[1]).normalize().multiplyScalar(106); });
  var dipperGeometry = geometry(new THREE.BufferGeometry());
  dipperGeometry.setAttribute('position',new THREE.Float32BufferAttribute(dipperPoints.flatMap(function(point){return point.toArray();}),3));
  dipperGeometry.setAttribute('aSize',new THREE.Float32BufferAttribute([7.4,7.0,7.5,6.8,7.3,7.5,8.0],1));
  dipperGeometry.setAttribute('aPhase',new THREE.Float32BufferAttribute([.2,1.8,2.7,.9,3.4,2.1,4.2],1));
  dipperGeometry.setAttribute('aTint',new THREE.Float32BufferAttribute([.24,.18,.14,.22,.15,.28,.35],1));
  var dipper = new THREE.Points(dipperGeometry,starMaterial);dipper.name='coastal-big-dipper';dipper.renderOrder=-98;dipper.frustumCulled=false;root.add(dipper);
  var dipperLineGeometry = geometry(new THREE.BufferGeometry());
  var dipperEdges = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]];
  dipperLineGeometry.setAttribute('position',new THREE.Float32BufferAttribute(dipperEdges.flatMap(function(edge){return dipperPoints[edge[0]].toArray().concat(dipperPoints[edge[1]].toArray());}),3));
  var dipperLineMaterial = material(new THREE.LineBasicMaterial({color:0xb3cef1,transparent:true,opacity:0,depthWrite:false,fog:false,toneMapped:false}));
  var dipperGuide = new THREE.LineSegments(dipperLineGeometry,dipperLineMaterial);dipperGuide.name='coastal-big-dipper-guide';dipperGuide.renderOrder=-99;dipperGuide.frustumCulled=false;root.add(dipperGuide);

  var waterUniforms = {
    uDeep: { value: current.deep.clone() }, uShallow: { value: current.shallow.clone() },
    uHorizon: { value: current.horizon.clone() }, uReflection: { value: current.reflection.clone() },
    uSunDirection: { value: current.sunDirection.clone() }, uReflectionStrength: { value: current.reflectionStrength },
    uTime: { value: 0 }, uFogDensity: { value: current.fogDensity }, uLantern: { value: current.lantern },
  };
  var waterMaterial = material(new THREE.ShaderMaterial({
    uniforms: waterUniforms, side: THREE.DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true,
    vertexShader: `varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        // Keep the caller's swell buffer, with much smaller motion in the wash.
        float swellScale = mix(0.23, 0.65, smoothstep(0.0, 12.0, -worldPosition.z));
        worldPosition.y = modelMatrix[3].y + position.y * swellScale;
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }`,
    fragmentShader: `
      uniform vec3 uDeep, uShallow, uHorizon, uReflection, uSunDirection;
      uniform float uTime, uReflectionStrength, uFogDensity, uLantern;
      varying vec3 vWorldPosition;
      ${commonNoise}
      ${COASTAL_SHORE_GLSL}
      void main() {
        vec2 p = vWorldPosition.xz;
        float t = uTime;
        // Analytic surface normals remain smooth even with the caller's coarse swell mesh.
        float nx = cos(p.x * 1.17 + p.y * 0.43 + t * 0.43) * 0.040 + sin(p.x * 2.6 - p.y * 1.2 + t * 0.32) * 0.012;
        float nz = sin(p.y * 1.34 + p.x * 0.18 + t * 0.37) * 0.048 + cos(p.y * 3.1 - p.x * 0.9 - t * 0.24) * 0.014;
        // Short, wind-driven ripples break up the long swell at grazing angles.
        float gust = noise21(p * vec2(.42, 1.95) + vec2(-t*.24, t*.33));
        nz += (gust-.5)*.092;
        vec3 normal = normalize(vec3(nx, 1.0, nz));
        vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
        float fresnel = pow(1.0 - max(dot(viewDirection, normal), 0.0), 3.0);
        float shoreDistance = max(0.0, coastalShoreZ(p.x) - p.y);
        float shallows = exp(-shoreDistance * 0.23);
        float sandRipples = sin(p.y * 3.6 + sin(p.x * 0.44) * 0.7 - t * 0.11) * 0.015;
        vec3 sea = mix(uDeep, uShallow, shallows * (0.84 + sandRipples));
        // At grazing angles the upper sky remains visible between bright waves.
        float crest = noise21(p * vec2(1.6, 8.) + vec2(t*.17, t*.45));
        float streak = smoothstep(.56,.98,crest) * smoothstep(.15,.55,shallows);
        sea = mix(sea, uHorizon, fresnel * .36);
        sea += uShallow * (.13 * streak + .08 * sin(p.y*3.1 + nx*22. + t*.36) * shallows);
        // Warm broken reflections align with the two real pier lanterns.
        vec2 delta = p - vec2(-1.4,-6.8);
        float trail = exp(-abs(delta.x+nx*6.0)*3.3-abs(delta.y)*.8);
        delta = p - vec2(1.4,-2.6);
        trail += exp(-abs(delta.x+nx*4.0)*3.5-abs(delta.y)*1.35);
        // Stretch reflections toward the viewer, even when orbiting the pier.
        vec2 bearing = normalize(cameraPosition.xz-p + vec2(.0001));
        vec2 across = vec2(-bearing.y,bearing.x);
        vec2 cape = p - vec2(-16.9,-24.);
        float lateral = abs(dot(cape,across) + (crest-.5)*1.26);
        float reach = max(0.,dot(cape,bearing));
        float behind = smoothstep(-.8,.3,dot(cape,bearing));
        sea *= 1. - .33*behind*exp(-.11*lateral*lateral - .49*reach);
        trail += 1.6 * exp(-lateral*2.9 - reach*.24)*behind;
        vec2 hull = p - vec2(2.8,-19.);
        float wake = abs(dot(hull,across) + (crest-.5)*.66);
        sea *= 1. - .57*exp(-1.5*wake*wake-abs(dot(hull,bearing))*1.42);
        sea += vec3(1.,.52,.15) * trail * crest * uLantern;
        float swell = sin(p.y * 1.2 + p.x * 0.22 - t * 0.29) * 0.5 + 0.5;
        float ribbons = pow(swell, 7.0) * (0.45 + 0.55 * noise21(p * vec2(0.45, 2.3)));
        sea += uShallow * ribbons * 0.13;
        vec3 reflectedLight = reflect(-uSunDirection, normal);
        float specular = pow(max(dot(reflectedLight, viewDirection), 0.0), 145.0);
        float broadReflection = pow(max(dot(reflectedLight, viewDirection), 0.0), 12.0) * 0.10;
        float brokenLight = 0.17 + 0.83 * smoothstep(0.3, 0.8, noise21(p * vec2(1.8, 7.5) + vec2(0.0, t * 0.11)));
        sea += uReflection * (specular * 1.8 + broadReflection) * brokenLight * uReflectionStrength;
        float sparkle = smoothstep(.84, .97, crest) * smoothstep(.62, .89, gust);
        sea += uReflection * sparkle * (.30 + fresnel) * (1.0 - .66 * uLantern);
        float distanceToCamera = length(cameraPosition - vWorldPosition);
        float fog = 1.0 - exp(-uFogDensity * uFogDensity * distanceToCamera * distanceToCamera);
        sea = mix(sea, uHorizon, fog * 0.62);
        // Nearshore water admits a little submerged color; the distant ocean remains opaque.
        float waterAlpha = mix(1.0, 0.68, exp(-shoreDistance * 0.10) * (1.0 - fresnel));
        gl_FragColor = vec4(sea, waterAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  if (water) water.material = waterMaterial;

  var headlands = new THREE.Group(); headlands.name = 'coastal-headlands'; root.add(headlands);
  var farCoast = material(new THREE.MeshBasicMaterial({ color: current.farCoast, side: THREE.DoubleSide }));
  var midCoast = material(new THREE.MeshBasicMaterial({ color: current.midCoast, side: THREE.DoubleSide }));
  var nearCoast = material(new THREE.MeshBasicMaterial({ color: current.nearCoast, side: THREE.DoubleSide }));
  function coastline(name, x, z, width, profile, mat) {
    var points = profile.map(function(height, index) { return new THREE.Vector3(index / (profile.length - 1) * width, height, 0); });
    var outline = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.28).getPoints((profile.length - 1) * 5);
    var shape = new THREE.Shape(); shape.moveTo(0, -1.1);
    outline.forEach(function(point) { shape.lineTo(point.x, point.y); });
    shape.lineTo(width, -1.1); shape.closePath();
    var coast = mesh(name, new THREE.ShapeGeometry(shape), mat, headlands); coast.position.set(x, -0.17, z);
    return coast;
  }
  coastline('far-western-coast', -105, -85, 107, [0, 1.1, 2.7, 3.6, 2.8, 4.0, 3.4, 2.2, 1.8, 0.8, 0], farCoast);
  coastline('far-eastern-coast', 0, -88, 110, [0, 0.8, 1.1, 2.7, 4.0, 3.3, 2.3, 3.0, 1.4, 0.6, 0], farCoast);
  coastline('middle-western-headland', -72, -64, 58, [-0.3, 1.2, 2.6, 4.6, 5.2, 4.3, 3.1, 2.8, 1.0, 0.25, -0.3], midCoast);
  coastline('middle-eastern-island', 13, -68, 48, [-0.3, 0.4, 1.0, 2.5, 3.8, 3.5, 3.9, 2.5, 1.1, 0.2, -0.3], midCoast);
  coastline('eastern-headland', 27, -45, 55, [-0.3, 0.5, 1.3, 2.4, 3.7, 5.5, 6.0, 4.7, 3.0, 1.8, 0.2], nearCoast);
  coastline('western-headland', -91, -43, 50, [0, 1.1, 2.9, 4.2, 4.0, 3.2, 2.0, 1.2, 0.5, -0.3], nearCoast);

  var surfUniforms = { uTime: { value: 0 }, uColor: { value: current.foam.clone() }, uOpacity: { value: current.shoreOpacity },
    uSand: { value: current.sand.clone() }, uSandWet: { value: current.sandDark.clone() }, uShallow: { value: current.shallow.clone() } };
  var surfMaterial = material(new THREE.ShaderMaterial({
    uniforms: surfUniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float aSurface, aAcross, aStrength, aWetness;
      varying vec2 vShorePosition; varying float vSurface, vAcross, vStrength, vWetness;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0); vShorePosition = p.xz;
        vWetness = aWetness; vSurface = aSurface; vAcross = aAcross; vStrength = aStrength;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform float uTime, uOpacity; uniform vec3 uColor, uSand, uSandWet, uShallow;
      varying vec2 vShorePosition; varying float vSurface, vAcross, vStrength, vWetness;
      ${commonNoise}
      ${COASTAL_SHORE_GLSL}
      void main() {
        vec2 p = vShorePosition;
        float shore = coastalShoreZ(p.x);
        vec3 surfaceColor; float alpha;
        if (vSurface < 0.5) {
          float dry = smoothstep(shore - .12, 1.2, p.y);
          float grain = noise21(p * 26.0) * 0.025 - 0.0125;
          float damp = clamp(vWetness, 0., 1.);
          float facets = noise21(p * vec2(6.0, 19.0) + vec2(0.,uTime*.12));
          float skim = 1.0 - smoothstep(.0, .52, abs(damp - .77));
          surfaceColor = mix(uSandWet * .57, uSand, dry) * (1.0 + grain);
          surfaceColor *= 1.0 - .32 * damp;
          surfaceColor += mix(uShallow, uColor, .53) * skim * (.08 + .21 * facets);
          float bottom = 1.0 - smoothstep(shore-1.65, shore-.1, p.y);
          float ripple = noise21(p*vec2(3.1,4.9) + vec2(uTime*.15, uTime*.22));
          surfaceColor += uShallow * bottom * smoothstep(.36,.5,ripple) * (1.0-smoothstep(.5,.62,ripple)) * .24;
          // Feather on top of the existing sand, beyond the covered box edge.
          alpha = 1.0 - smoothstep(0.87, 1.37, p.y);
        } else {
          float edge = smoothstep(0.0, 0.14, vAcross) * (1.0 - smoothstep(0.70, 1.0, vAcross));
          float lace = noise21(vec2(p.x * 1.3, p.y * 6.0 - uTime * 0.18));
          if (vSurface < 1.5) {
            surfaceColor = mix(uShallow, uColor, 0.08);
            alpha = edge * vStrength * (.16 + lace * .31);
          } else {
            surfaceColor = uColor;
            float gaps = smoothstep(0.29, 0.66, lace + sin(p.x * 0.41 + uTime * 0.18) * 0.08);
            alpha = edge * (.36 + .64 * gaps) * vStrength * uOpacity * 1.25;
          }
        }
        gl_FragColor = vec4(surfaceColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  var shore = createCoastalShore(THREE);
  shore.surfGeometry.setAttribute('aWetness',new THREE.BufferAttribute(new Float32Array(shore.surfGeometry.attributes.position.count),1));
  var lastShoreTime = 0;
  var seabedMaterial=material(surfMaterial.clone());seabedMaterial.uniforms=surfUniforms;seabedMaterial.depthWrite=true;seabedMaterial.forceSinglePass=true;
  var wetSand = mesh('coastal-wet-sand', shore.sandGeometry, seabedMaterial); wetSand.renderOrder = -2;
  var surf = mesh('coastal-shore-surf', shore.surfGeometry, surfMaterial); surf.renderOrder = 2; surf.frustumCulled = false;

  function applyViewing() {
    var nightGaze = gazeAmount * Math.min(1, current.stars / 0.8);
    skyUniforms.uTop.value.copy(current.top).multiplyScalar(1 - nightGaze * 0.18);
    skyUniforms.uCloudOpacity.value = current.cloudOpacity * (1 - nightGaze * 0.66);
    starMaterial.uniforms.uStargazing.value = nightGaze;
    dipperLineMaterial.opacity = nightGaze * .20;
    dipperGuide.visible = nightGaze > .001;
  }

  const keyOffset = new THREE.Vector3();
  function apply() {
    var p = current;
    skyUniforms.uTop.value.copy(p.top); skyUniforms.uHorizon.value.copy(p.horizon); skyUniforms.uHaze.value.copy(p.haze);
    skyUniforms.uCloud.value.copy(p.cloud); skyUniforms.uSun.value.copy(p.sun); skyUniforms.uSunDirection.value.copy(p.sunDirection);
    skyUniforms.uSunStrength.value = p.sunStrength; skyUniforms.uMoon.value = p.moon; skyUniforms.uCloudOpacity.value = p.cloudOpacity;
    waterUniforms.uDeep.value.copy(p.deep); waterUniforms.uShallow.value.copy(p.shallow); waterUniforms.uHorizon.value.copy(p.horizon);
    waterUniforms.uReflection.value.copy(p.reflection); waterUniforms.uSunDirection.value.copy(p.sunDirection);
    waterUniforms.uReflectionStrength.value = p.reflectionStrength; waterUniforms.uFogDensity.value = p.fogDensity; waterUniforms.uLantern.value = p.lantern;
    surfUniforms.uColor.value.copy(p.foam); surfUniforms.uOpacity.value = p.shoreOpacity;
    surfUniforms.uSand.value.copy(p.sand); surfUniforms.uSandWet.value.copy(p.sandDark); surfUniforms.uShallow.value.copy(p.shallow);
    farCoast.color.copy(p.farCoast); midCoast.color.copy(p.midCoast); nearCoast.color.copy(p.nearCoast);
    starMaterial.opacity = p.stars; starMaterial.uniforms.uOpacity.value = p.stars; stars.visible = p.stars > 0.001;
    dipper.visible = stars.visible;
    applyViewing();
    scene.background.copy(p.horizon);
    if(scene.environment)scene.environmentIntensity=.32-.23*p.moon;
    if (scene.fog && scene.fog.color) { scene.fog.color.copy(p.fog); if ('density' in scene.fog) scene.fog.density = p.fogDensity; }
    if (renderer) renderer.toneMappingExposure = p.exposure;
    sand.forEach(function(record, index) { record.material.color.copy(index === 0 ? p.sand : p.sandDark); });
    if (options.hemisphere) {
      options.hemisphere.color.copy(p.ambient); options.hemisphere.groundColor.copy(p.ground); options.hemisphere.intensity = p.ambientIntensity;
    }
    if (options.keyLight) {
      options.keyLight.color.copy(p.key); options.keyLight.intensity = p.keyIntensity;
      options.keyLight.position.copy(p.sunDirection).multiplyScalar(35); options.keyLight.position.y = Math.max(10, options.keyLight.position.y);
    }
    if(options.keyLight) keyOffset.copy(options.keyLight.position);
    if (options.fillLight) { options.fillLight.color.copy(p.fill); options.fillLight.intensity = p.fillIntensity; }
    lanternLights.forEach(function(record) { record.light.intensity = record.intensity * p.lantern; });
    haloMaterials.forEach(function(opacity, value) { value.opacity = opacity * p.halo; });
  }
  function setMode(value, immediate) {
    if (disposed || !Object.prototype.hasOwnProperty.call(targets, value)) return false;
    if (mode === value && !immediate) return true;
    mode = value;
    if (immediate) { current = copyPalette(targets[value]); transition = null; apply(); }
    else transition = { from: copyPalette(current), to: targets[value], elapsed: 0 };
    return true;
  }
  function setStargazing(value) {
    if (disposed) return false;
    stargazing = Boolean(value); return true;
  }
  function update(elapsed, dt, reduced) {
    if (disposed) return;
    if (transition) {
      transition.elapsed += Number.isFinite(dt) ? Math.max(0, dt) : 0;
      var t = reduced ? 1 : Math.min(1, transition.elapsed / 1.2);
      var blend = t * t * (3 - 2 * t);
      colorKeys.forEach(function(key) { current[key].lerpColors(transition.from[key], transition.to[key], blend); });
      numberKeys.forEach(function(key) { current[key] = transition.from[key] + (transition.to[key] - transition.from[key]) * blend; });
      current.sunDirection.lerpVectors(transition.from.sunDirection, transition.to.sunDirection, blend).normalize();
      if (t >= 1) { current = copyPalette(transition.to); transition = null; }
      apply();
    }
    var gazeTarget = stargazing ? 1 : 0;
    var gazeStep = reduced ? 1 : (Number.isFinite(dt) ? Math.max(0, dt) / 0.7 : 0);
    gazeAmount += Math.max(-gazeStep, Math.min(gazeStep, gazeTarget - gazeAmount));
    applyViewing();
    if (!reduced && Number.isFinite(elapsed)) animationTime = Math.max(0, elapsed);
    skyUniforms.uTime.value = animationTime; waterUniforms.uTime.value = animationTime; surfUniforms.uTime.value = animationTime;
    starMaterial.uniforms.uTime.value = animationTime;
    if (renderer?.getPixelRatio) starMaterial.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    if (animationTime !== lastShoreTime) { shore.update(animationTime); lastShoreTime = animationTime; }
    sky.position.copy(camera.position); stars.position.copy(camera.position);dipper.position.copy(camera.position);dipperGuide.position.copy(camera.position);
  }
  function dispose() {
    if (disposed) return; disposed = true;
    root.removeFromParent();
    if (water && water.material === waterMaterial) water.material = originalWater;
    hidden.forEach(function(record) { record.object.visible = record.visible; });
    sand.forEach(function(record) { record.material.color.copy(record.color); });
    lights.forEach(function(record) {
      record.light.color.copy(record.color); record.light.intensity = record.intensity; record.light.position.copy(record.position);
      if (record.groundColor) record.light.groundColor.copy(record.groundColor);
    });
    lanternLights.forEach(function(record) { record.light.intensity = record.intensity; });
    haloMaterials.forEach(function(opacity, value) { value.opacity = opacity; });
    scene.environmentIntensity=savedEnvironmentIntensity;
    scene.background = savedBackground; scene.fog = savedFog;
    if (savedFog) { if (savedFogColor) savedFog.color.copy(savedFogColor); if (savedFogDensity !== undefined) savedFog.density = savedFogDensity; }
    if (renderer) renderer.toneMappingExposure = savedExposure;
    geometries.forEach(function(value) { value.dispose(); }); materials.forEach(function(value) { value.dispose(); });
    geometries.clear(); materials.clear();
  }
  apply(); update(0, 0, true);
  return { keyOffset, lanternLevel:()=>current.lantern, setMode: setMode, getMode: function() { return mode; }, setStargazing: setStargazing, update: update, dispose: dispose };
}
