import { EVENING_LOOKOUT, EVENING_VARIANTS, eveningSchedule } from './evening-event.js';
import { COASTAL_SHORE_GLSL } from './shoreline.js';

export function createEveningScene(THREE, { scene, camera, groundHeightAt, renderer }) {
  const { x, z } = EVENING_LOOKOUT;
  const marker = new THREE.Group();
  marker.name = 'evening-lookout';
  marker.position.set(x, groundHeightAt(x, z), z);
  const slate = new THREE.MeshStandardMaterial({ color: 0x596c73, roughness: .84 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xdfba78, roughness: .54, metalness: .26, emissive: 0x503a1d, emissiveIntensity: .28 });
  const stoneGeometry = new THREE.CylinderGeometry(.34, .36, .045, 24);
  const bezelGeometry = new THREE.RingGeometry(.246, .266, 28);
  const needleGeometry = new THREE.CircleGeometry(.122, 4);
  for (const offset of [-.76, .76]) {
    const stone = new THREE.Mesh(stoneGeometry, slate);
    stone.position.set(offset, .027, 0);
    marker.add(stone);
    const bezel = new THREE.Mesh(bezelGeometry, brass);
    bezel.position.set(offset, .052, 0);
    bezel.rotation.x = -Math.PI / 2;
    marker.add(bezel);
    const needle = new THREE.Mesh(needleGeometry, brass);
    needle.position.set(offset, .053, 0);
    needle.rotation.x = -Math.PI / 2;
    needle.scale.set(.55, 1.2, 1);
    marker.add(needle);
  }
  scene.add(marker);

  const tideGeometry = new THREE.PlaneGeometry(23, 15);
  tideGeometry.rotateX(-Math.PI / 2);
  const tideMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uLookoutX: { value: x } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `
      varying vec2 vWater;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWater = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec2 vWater;
      uniform float uTime, uLookoutX;
      uniform vec3 uColor;
      ${COASTAL_SHORE_GLSL}
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        float depth = coastalShoreZ(vWater.x) - vWater.y;
        float width = 1.0 - smoothstep(3.5, 11.3, abs(vWater.x - uLookoutX));
        float wash = smoothstep(.06, .60, depth) * (1.0 - smoothstep(7.0, 12.7, depth));
        float curve = depth * 2.1 + sin(vWater.x * .62) * .64 + sin(vWater.x * .27 - uTime * .47) * .55;
        float crest = .5 + .5 * sin(curve + uTime * .92);
        float ribbon = pow(crest, 9.0);
        float drift = .42 + .58 * pow(.5 + .5 * sin(vWater.x * 1.8 + depth * 1.9 + uTime * .48), 2.0);
        vec2 grain = vec2(vWater.x * 5.0, depth * 10.0);
        float scatter = hash(floor(grain));
        float fleck = (1.0 - smoothstep(.10, .40, length(fract(grain) - .5))) * step(.61, scatter);
        float shimmer = .56 + .44 * sin(scatter * 6.28 + uTime * 1.3);
        float alpha = width * wash * (ribbon * drift * .68 + pow(crest, 2.4) * .10 + fleck * shimmer * (.13 + .60 * ribbon));
        gl_FragColor = vec4(mix(uColor, vec3(.63, .94, 1.0), ribbon * .38), alpha);
        #include <colorspace_fragment>
      }`,
  });
  const tide = new THREE.Mesh(tideGeometry, tideMaterial);
  tide.name = 'evening-luminous-water';
  tide.position.set(x, -.165, -7.3);
  tide.renderOrder = 3;
  tide.visible = false;
  scene.add(tide);

  const sky = new THREE.Group();
  sky.name = 'evening-constellations';
  sky.visible = false;
  scene.add(sky);
  const starMaterial = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: Math.min(2, renderer?.getPixelRatio?.() || 1) } },
    transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: `
      attribute float aSize;
      uniform float uPixelRatio;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio;
      }`,
    fragmentShader: `
      void main() {
        float r = length(gl_PointCoord - .5);
        float alpha = (1.0 - smoothstep(.08, .49, r)) * .94;
        gl_FragColor = vec4(mix(vec3(.47, .73, 1.0), vec3(1.0), 1.0 - smoothstep(.06, .27, r)), alpha);
        #include <colorspace_fragment>
      }`,
  });
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0xb2dcff, opacity: .55, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  // Keep the patterns fixed in the night sky, low enough to see the wash below.
  const yaw = .28, elevation = .128;
  const forward = new THREE.Vector3(-Math.sin(yaw) * Math.cos(elevation), Math.sin(elevation), -Math.cos(yaw) * Math.cos(elevation));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const up = right.clone().cross(forward).normalize();
  const patterns = {};
  const patternGeometry = [];
  for (const [id, { stars, lines }] of Object.entries(EVENING_VARIANTS)) {
    const points = stars.map(([across, high]) => forward.clone().addScaledVector(right, across).addScaledVector(up, high).normalize().multiplyScalar(105));
    const starGeometry = new THREE.BufferGeometry().setFromPoints(points);
    starGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(points.map((_, index) => index ? 10 : 13), 1));
    const lineGeometry = new THREE.BufferGeometry().setFromPoints(lines.flatMap(([a, b]) => [points[a], points[b]]));
    patternGeometry.push(starGeometry, lineGeometry);
    const lamps = new THREE.Points(starGeometry, starMaterial);
    const guide = new THREE.LineSegments(lineGeometry, lineMaterial);
    lamps.frustumCulled = guide.frustumCulled = false;
    lamps.renderOrder = -96;
    guide.renderOrder = -97;
    const pattern = new THREE.Group();
    pattern.name = id;
    pattern.visible = false;
    pattern.add(lamps, guide);
    sky.add(pattern);
    patterns[id] = pattern;
  }

  let variant = null, previewVariant = null;
  function update(elapsed, { position, mode, reduced, showcase, preview = false, previewOccurrence }) {
    if (preview && !previewOccurrence && !previewVariant) {
      const { active, next } = eveningSchedule();
      previewVariant = (active || next).variant;
    }
    if (!preview) previewVariant = null;
    const choice = preview ? previewOccurrence?.variant ?? previewVariant : showcase?.variant;
    const nearby = position && Math.hypot(position.x - x, position.z - z) <= 7;
    const visible = Boolean(nearby && mode === 'night' && Object.hasOwn(patterns, choice));
    sky.visible = tide.visible = visible;
    if (!visible) return;
    if (choice !== variant) {
      if (variant) patterns[variant].visible = false;
      variant = choice;
      patterns[variant].visible = true;
      tideMaterial.uniforms.uColor.value.set(EVENING_VARIANTS[variant].color);
    }
    tideMaterial.uniforms.uTime.value = reduced ? 0 : elapsed;
    starMaterial.uniforms.uPixelRatio.value = Math.min(2, renderer?.getPixelRatio?.() || 1);
    sky.position.copy(camera.position);
  }

  function dispose() {
    scene.remove(marker, tide, sky);
    for (const geometry of [stoneGeometry, bezelGeometry, needleGeometry, tideGeometry, ...patternGeometry]) geometry.dispose();
    for (const material of [slate, brass, tideMaterial, starMaterial, lineMaterial]) material.dispose();
  }
  return { update, dispose };
}
