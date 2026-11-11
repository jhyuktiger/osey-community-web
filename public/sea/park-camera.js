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
