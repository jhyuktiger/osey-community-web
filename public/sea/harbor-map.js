import { HARBOR_BENCHES } from './harbor-actions.js';
import { HARBOR_TREES } from './harbor-layout.js';
import { MINING_INSTALLATION } from './mining-rules.js';
import { EVENING_LOOKOUT, isAtEveningLookout } from './evening-event.js';
import { SKIPPING_SPOTS } from './skipping-rules.js';
import { coastalShoreZ } from './shoreline.js';
import { SLED_COURSE, SLED_DECK_BACK_Z } from './sled-course.js';
import { SLED_RACE } from './sled-race.js';

const extent = { west: -36.8, east: 36.8, sea: -12.5, rear: SLED_DECK_BACK_Z + 3.5 };
const surfaceSize = 800;
const clamp = value => Math.min(1, Math.max(0, value));

export function projectHarborMap(point) {
  if (!Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return null;
  return {
    x: clamp((point.x - extent.west) / (extent.east - extent.west)),
    y: clamp((extent.rear - point.z) / (extent.rear - extent.sea)),
  };
}

const icons = {
  sled: 'M4 13h15a2 2 0 0 0 2-2M7 13l-2 4m12-4-2 4M2 17h17a3 3 0 0 0 3-3M6 10h11',
  mining: 'M6 4h8a4 4 0 0 1 0 8H8m0 0h7a4 4 0 0 1 0 8H6M8 4v16M10 2v2m4-2v2M10 20v2m4-2v2',
  bench: 'M5 7h14v6H5V7Zm-2 7h18M5 14v6m14-6v6M8 4v3m8-3v3',
  evening: 'M4 18h16M6 15h12a6 6 0 0 0-12 0Zm6-12v3M3 7l2 2m16-2-2 2',
  shore: 'M3 9c3-3 6 3 9 0s6 3 9 0M3 14c3-3 6 3 9 0s6 3 9 0M3 19c3-3 6 3 9 0s6 3 9 0',
  dock: 'M3 12l4.5 6h9l4.5-6H3ZM12 3v9M5.5 9 12 3l6.5 6H5.5Z',
  skipping: 'M4 16c2-2 4 2 6 0s4 2 6 0 3 .5 4 0M3 10c1-2 4-3 7-1m1 4 6-3m-3-3 4-2',
};

function placesForMap() {
  return [
    { id: 'sled', label: '모래언덕 썰매장', pin: '썰매장', detail: '친구와 경주', point: SLED_COURSE.approach, pinX: .45, pinY: .125 },
    { id: 'mining', label: '달빛파크', pin: '달빛파크', detail: '비트코인 체험', point: MINING_INSTALLATION.park.center, pinX: .28, pinY: .385 },
    { id: 'bench', label: '가까운 벤치', detail: '앉아서 쉬기' },
    { id: 'evening', label: '저녁 전망대', pin: '전망대', detail: '저녁 바다 보기', point: EVENING_LOOKOUT, pinX: .19, pinY: .70 },
    { id: 'dock', label: '달빛선착장', pin: '선착장', detail: '종이배 띄우기', point: { x: 0, z: -5.9 }, pinX: .48, pinY: .835 },
    { id: 'shore', label: '달빛바다', pin: '달빛바다', detail: '물가 걷기', point: { x: 2.1, z: 3.3 }, pinX: .54, pinY: .62 },
    { id: 'skipping', label: '물수제비', pin: '물수제비', detail: '동전 던지기', point: SKIPPING_SPOTS[2], pinX: .80, pinY: .705 },
  ];
}

function el(document, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function mapIcon(document, name) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  icon.setAttribute('class', 'sea-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('fill', 'none');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', icons[name]);
  icon.append(path);
  return icon;
}

function drawMap(canvas, places) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(surfaceSize, surfaceSize);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pixels = (point) => projectHarborMap(point);
  const trace = (points, close = false) => {
    ctx.beginPath();
    points.forEach(({ x, y }, index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    if (close) ctx.closePath();
  };
  const path = (points, color, width) => {
    trace(points);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  const line = (points, color, width) => path(points.map(([x, z]) => pixels({ x, z })), color, width);
  const fill = (points, color) => {
    trace(points, true);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const dot = (point, radius, color) => {
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const coastalPath = offset => Array.from({ length: 105 }, (_, i) => {
    const x = extent.west + (extent.east - extent.west) * i / 104;
    return pixels({ x, z: coastalShoreZ(x) + offset });
  });
  const hill = (x, z, width, depth, rings) => {
    const center = pixels({ x, z });
    for (let ring = rings; ring > 0; ring--) {
      const points = Array.from({ length: 69 }, (_, index) => {
        const turn = index * Math.PI * 2 / 68;
        const wobble = 1 + .06 * Math.sin(turn * 3 + x) + .04 * Math.cos(turn * 5);
        return {
          x: center.x + Math.cos(turn) * width * ring / rings * wobble,
          y: center.y + Math.sin(turn) * depth * ring / rings * wobble,
        };
      });
      fill(points, '#768f6a0a');
      path(points, '#607d6050', .00145);
    }
  };

  const water = ctx.createLinearGradient(0, .76, 0, 1);
  water.addColorStop(0, '#a9d5c8');
  water.addColorStop(.6, '#64a9ad');
  water.addColorStop(1, '#367e91');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, 1, 1);
  const sand = ctx.createLinearGradient(0, 0, 0, .82);
  sand.addColorStop(0, '#d0d7b3');
  sand.addColorStop(.47, '#e3dfb9');
  sand.addColorStop(1, '#f4e1b7');
  const edge = coastalPath(0);
  fill([{ x: 0, y: 0 }, { x: 1, y: 0 }, ...edge.reverse()], sand);
  hill(-31, 59, .245, .182, 7);
  hill(-9, SLED_COURSE.start.z - 2.5, .232, .153, 7);
  hill(17, 64, .298, .189, 7);
  hill(24, 34, .142, .10, 4);
  hill(-25, 36, .13, .09, 4);

  for (let i = 0; i < 1000; i++) {
    const x = ((i * 223 + 17) % 1009) / 1009;
    const y = ((i * i * 19 + 61) % 1013) / 1013;
    if (y > .82) continue;
    dot({ x, y }, .00065 + (i % 4) * .00030, i % 3 === 0 ? '#fffef761' : '#a2926333');
  }
  path(coastalPath(.25), '#f9edcf', .007);
  path(coastalPath(-.52), '#fff7dbd6', .003);
  path(coastalPath(-2.3), '#c9ebe281', .0018);
  path(coastalPath(-4.3), '#b7e6dc59', .0018);

  const park = MINING_INSTALLATION.park.bounds;
  const top = pixels({ x: park.minX, z: park.maxZ });
  const bottom = pixels({ x: park.maxX, z: park.minZ });
  ctx.beginPath();
  const radius = .028;
  ctx.moveTo(top.x + radius, top.y);
  ctx.arcTo(bottom.x, top.y, bottom.x, bottom.y, radius);
  ctx.arcTo(bottom.x, bottom.y, top.x, bottom.y, radius);
  ctx.arcTo(top.x, bottom.y, top.x, top.y, radius);
  ctx.arcTo(top.x, top.y, bottom.x, top.y, radius);
  ctx.closePath();
  ctx.fillStyle = '#b4c6a3';
  ctx.fill();
  ctx.strokeStyle = '#8caa8a';
  ctx.lineWidth = .002;
  ctx.stroke();
  line([[-15, 26.5], [-15.8, 32], [-10.1, 35.5], [-7.5, 38]], '#f9edcb', .026);
  line([[-14.8, 28], [-20.5, 31], [-22, 35.5]], '#f9edcb', .014);
  const pavilion = pixels(MINING_INSTALLATION.pavilion);
  dot(pavilion, .023, '#f8edd2');
  dot(pavilion, .018, '#6f9b95');
  for (const item of MINING_INSTALLATION.planters) dot(pixels(item), .006, '#789678');
  for (const item of MINING_INSTALLATION.nodes) dot(pixels(item), .006, '#f2dc9b');

  // Footpaths and compact symbols follow the physical harbor layout.
  line([[-7.5, 38], [-2.45, 42.1], [-2.45, SLED_COURSE.approach.z], [SLED_COURSE.approach.x, SLED_COURSE.approach.z]], '#f8f0cf', .012);
  line([[-15, 26.5], [-13, 21], [-8, 15], [-4, 8], [0, 1]], '#fff0cb', .021);
  line([[-28, 17], [-20, 13], [-11, 10], [0, 8], [10, 11], [22, 15], [29, 17]], '#fff0cb', .016);
  for (const tree of HARBOR_TREES) {
    dot(pixels({ x: tree.x + .24, z: tree.z - .24 }), .015, '#65806830');
    dot(pixels(tree), .015, '#6b9c7c');
    dot(pixels({ x: tree.x - .2, z: tree.z + .23 }), .009, '#90b495');
  }
  for (const bench of HARBOR_BENCHES) {
    const p = pixels(bench);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(bench.rotation);
    ctx.fillStyle = '#76694f';
    ctx.fillRect(-.013, -.003, .026, .006);
    ctx.restore();
  }

  const {minX,maxX,finishZ,starts}=SLED_RACE;
  const startZ=starts[0].z;
  const downhill=[[minX,startZ],[maxX,startZ],[maxX,finishZ],[minX,finishZ]];
  fill(downhill.map(([x,z])=>pixels({x,z})), '#c9854e60');
  line([...downhill,downhill[0]], '#b66d3e', .0028);
  line([[minX,finishZ],[maxX,finishZ]], '#fff1d3', .006);
  for(const start of starts)dot(pixels(start), .0065, '#ae6136');

  line([[0, 2.3], [0, -6.4]], '#5d6b5b5c', .042);
  line([[0, 2.3], [0, -6.4]], '#9f7451', .032);
  for (let z = 2; z > -6.4; z -= .61) line([[-1.08, z], [1.08, z]], '#d4ae79', .005);
  for (const spot of SKIPPING_SPOTS) dot(pixels(spot), .0065, '#fcf5da');
  dot(pixels(EVENING_LOOKOUT), .011, '#dca35a');

  for (const place of places) {
    if (!place.pin) continue;
    const anchor = pixels(place.point);
    const callout = { x: place.pinX, y: place.pinY };
    path([anchor, callout], '#fff9e1', .0055);
    path([anchor, callout], '#355e5e', .0016);
    dot(anchor, .0065, '#355e5e');
  }
}

function activeDestination(position, zone) {
  if (!position) return null;
  if (zone === 'sled' || position.z > 40.8) return 'sled';
  if (isAtEveningLookout(position)) return 'evening';
  if (zone === 'mine' || zone === 'mining') return 'mining';
  if (zone === 'bench' || zone === 'dock') return zone;
  if (SKIPPING_SPOTS.some(spot => Math.hypot(position.x - spot.x, position.z - spot.z) < 2)) return 'skipping';
  return position.z < 7.5 ? 'shore' : null;
}

export function createHarborMap({ position, zone = position?.zone, onDestination, document = globalThis.document }) {
  const places = placesForMap();
  const element = el(document, 'div', 'sea-harbor-map');
  const visual = el(document, 'div', 'sea-map-visual');
  const chart = el(document, 'div', 'sea-map-chart');
  const canvas = el(document, 'canvas', 'sea-map-canvas');
  canvas.width = canvas.height = surfaceSize;
  canvas.setAttribute('aria-hidden', 'true');
  chart.append(canvas);
  drawMap(canvas, places);

  const destinations = el(document, 'div', 'sea-map-destinations');
  const copy = el(document, 'p', 'sea-map-hint', '가고 싶은 곳을 선택하세요.');
  const list = el(document, 'div', 'sea-map-places');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', '이동할 장소');
  const buttons = new Map();
  const choose = place => () => onDestination(place.id);
  for (const place of places) {
    const options = [];
    if (place.pin) {
      const pin = el(document, 'button', 'sea-map-pin');
      pin.type = 'button';
      pin.setAttribute('aria-label', place.label + ' 지도에서 선택');
      pin.style.left = place.pinX * 100 + '%';
      pin.style.top = place.pinY * 100 + '%';
      const icon = el(document, 'span', 'sea-map-pin-icon');
      icon.append(mapIcon(document, place.id));
      pin.append(icon, el(document, 'span', 'sea-map-pin-label', place.pin));
      pin.addEventListener('click', choose(place));
      chart.append(pin);
      options.push(pin);
    }
    const button = el(document, 'button', 'sea-map-choice');
    button.type = 'button';
    const text = el(document, 'span', 'sea-map-choice-text');
    text.append(el(document, 'strong', '', place.label), el(document, 'small', '', place.detail));
    button.append(mapIcon(document, place.id), text);
    button.addEventListener('click', choose(place));
    list.append(button);
    options.push(button);
    buttons.set(place.id, options);
  }
  const marker = el(document, 'span', 'sea-map-self');
  marker.setAttribute('aria-hidden', 'true');
  chart.append(marker);
  const legend = el(document, 'div', 'sea-map-legend');
  legend.append(el(document, 'span', 'sea-map-legend-self', '내 위치'), el(document, 'span', 'sea-map-legend-sled', '썰매 구간'));
  visual.append(chart, legend);
  destinations.append(copy, list);
  element.append(visual, destinations);

  let lastActive;
  function setPosition(point, currentZone = point?.zone) {
    const projected = projectHarborMap(point);
    marker.hidden = !projected;
    if (projected) {
      marker.style.left = projected.x * 100 + '%';
      marker.style.top = projected.y * 100 + '%';
    }
    const active = activeDestination(point, currentZone);
    if (active === lastActive) return;
    lastActive = active;
    for (const [id, options] of buttons) {
      for (const option of options) {
        if (id === active) option.setAttribute('aria-current', 'location');
        else option.removeAttribute('aria-current');
      }
    }
  }
  setPosition(position, zone);
  return { element, setPosition };
}
