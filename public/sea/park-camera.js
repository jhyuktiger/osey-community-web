/** Perspective fit of a bounded park; zoom remains relative to this overview. */
export function fitParkView({bounds,target,aspect,yaw,elevation,fov,minimum=17}={}) {
  if(!bounds?.min||!bounds?.max||!target||![aspect,yaw,elevation,fov,target.x,target.y,target.z,...['x','y','z'].flatMap(axis=>[bounds.min[axis],bounds.max[axis]])].every(Number.isFinite)||aspect<=0||fov<=0||fov>=160)return minimum;
  const sy=Math.sin(yaw),cy=Math.cos(yaw),se=Math.sin(elevation),ce=Math.cos(elevation),tanV=Math.tan(fov*Math.PI/360),tanH=tanV*aspect;
  let distance=minimum;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const dx=x-target.x,dy=y-target.y,dz=z-target.z,depth=dx*sy*ce+dy*se+dz*cy*ce,right=dx*cy-dz*sy,up=-dx*sy*se+dy*ce-dz*cy*se;
    distance=Math.max(distance,depth+Math.abs(right)/(tanH*.90),depth+Math.abs(up)/(tanV*.74));
  }
  return distance+.08;
}

const defaultSafeRect = Object.freeze({ left: -.96, right: .96, bottom: -.92, top: .92 });
function validSafeRect(rect) {
  return rect && [rect.left, rect.right, rect.bottom, rect.top].every(Number.isFinite)
    && rect.left >= -1 && rect.right <= 1 && rect.bottom >= -1 && rect.top <= 1
    && rect.left < rect.right && rect.bottom < rect.top;
}

/** Fit the projected span, then move its center into a cached HUD-safe rectangle. */
export function fitParkFrame({ bounds, target, aspect, yaw, elevation, fov, minimum = 17, safeRect } = {}) {
  const floor = Number.isFinite(minimum) && minimum > 0 ? minimum : 17;
  const fallback = { distance: floor, offsetX: 0, offsetY: 0 };
  if (!bounds?.min || !bounds?.max || !target
    || ![aspect, yaw, elevation, fov, target.x, target.y, target.z, ...['x', 'y', 'z'].flatMap(axis => [bounds.min[axis], bounds.max[axis]])].every(Number.isFinite)
    || aspect <= 0 || fov <= 0 || fov >= 160
    || ['x', 'y', 'z'].some(axis => bounds.min[axis] > bounds.max[axis])) return fallback;

  const rect = validSafeRect(safeRect) ? safeRect : defaultSafeRect;
  const sy = Math.sin(yaw), cy = Math.cos(yaw), se = Math.sin(elevation), ce = Math.cos(elevation);
  const tanV = Math.tan(fov * Math.PI / 360), tanH = tanV * aspect;
  const points = [];
  let nearest = 0;
  for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
    const dx = x - target.x, dy = y - target.y, dz = z - target.z;
    const depth = dx * sy * ce + dy * se + dz * cy * ce;
    points.push({ depth, right: dx * cy - dz * sy, up: -dx * sy * se + dy * ce - dz * cy * se });
    nearest = Math.max(nearest, depth);
  }
  function extents(distance) {
    // Including the anchor keeps the span monotonic even for an outside target.
    let left = 0, right = 0, bottom = 0, top = 0;
    for (const point of points) {
      const depth = distance - point.depth;
      const x = point.right / (depth * tanH), y = point.up / (depth * tanV);
      left = Math.min(left, x); right = Math.max(right, x);
      bottom = Math.min(bottom, y); top = Math.max(top, y);
    }
    return { left, right, bottom, top };
  }
  const fits = projected => projected.right - projected.left <= rect.right - rect.left && projected.top - projected.bottom <= rect.top - rect.bottom;
  let low = Math.max(floor, nearest + .1), high = low;
  for (let step = 0; step < 48 && !fits(extents(high)); step++) high = high * 2 + 1;
  if (!Number.isFinite(high) || !fits(extents(high))) return fallback;
  for (let step = 0; step < 32; step++) {
    const middle = (low + high) / 2;
    if (fits(extents(middle))) high = middle; else low = middle;
  }
  const distance = high + .08, projected = extents(distance);
  return {
    distance,
    offsetX: (rect.left + rect.right - projected.left - projected.right) / 2,
    offsetY: (rect.bottom + rect.top - projected.bottom - projected.top) / 2,
  };
}
