/** Shared public, non-economic creature clocks. All times are seconds.
 * A future clockAt holds an interaction; stopAt is a precomputed collision
 * deadline, so a sleeping room and a silent stationary guest need no timer.
 */
export const CREATURE_IDS = Object.freeze(['dog', 'crab']);
export const CREATURE_CLEARANCE = .80;
const STEP = .10, PREDICTION_LEAD = .25;
const smooth = t => t*t*(3-2*t);
const unit = t => Math.max(0,Math.min(1,t));
// Each straight leg eases to rest, then the animal turns during its pause.
// These surveyed waypoints stay clear of the shared harbor colliders and props.
const ROUTES = {
  dog: [[3.6,7],[1,8],[0,14],[4,15],[2,10]],
  crab: [[-3.5,1.85],[-2,3],[-2,10],[-4,11],[-4,8],[-2,5]],
};
const PAUSE = 1.5, SPEED = .32;
const TROT_DURATION = 1.75, TROT_DISTANCE_SHARE = .12;
const routes = Object.fromEntries(Object.entries(ROUTES).map(([id,points])=>[id,points.map(([x,z],i)=>{
  const [nextX,nextZ] = points[(i+1)%points.length];
  const dx = nextX-x, dz = nextZ-z;
  const length = Math.hypot(dx,dz), duration = length/SPEED;
  const heading = Math.atan2(dx,dz)-(id==='crab'?Math.PI/2:0);
  const trots = id==='dog' && (i===1 || i===3);
  return {a:{x,z},b:{x:nextX,z:nextZ},dx,dz,length,duration,heading,trots};
})]));
export const CREATURE_ROUTE_DURATIONS=Object.freeze(Object.fromEntries(Object.entries(routes).map(([id,legs])=>[id,legs.reduce((sum,leg)=>sum+leg.duration+PAUSE,0)])));
function routeSample(id,time){
  const legs=routes[id]||routes.crab,period=CREATURE_ROUTE_DURATIONS[id]||CREATURE_ROUTE_DURATIONS.crab;
  let phase=((time%period)+period)%period;
  for(let i=0;i<legs.length;i++){
    const leg=legs[i];
    const {heading,duration,length} = leg;
    if(phase<duration){
      const part = phase/duration;
      let progress = smooth(part), speed = 6*part*(1-part)*SPEED, nearTrot = false;
      if(leg.trots){
        // Shift part of this leg's travel into a brief trot while keeping its
        // endpoints, duration and continuous speed through both transitions.
        const trotTime = phase-(duration-TROT_DURATION)/2;
        const trot = unit(trotTime/TROT_DURATION);
        progress = progress*(1-TROT_DISTANCE_SHARE)+smooth(trot)*TROT_DISTANCE_SHARE;
        speed = speed*(1-TROT_DISTANCE_SHARE)+6*trot*(1-trot)*TROT_DISTANCE_SHARE*length/TROT_DURATION;
        nearTrot = trotTime>=-PREDICTION_LEAD && trotTime<=TROT_DURATION+PREDICTION_LEAD;
      }
      return {x:leg.a.x+leg.dx*progress,z:leg.a.z+leg.dz*progress,heading,moving:true,distance:length*progress,speed,nearTrot};
    }
    phase-=leg.duration;
    if(phase<PAUSE){
      const turn = legs[(i+1)%legs.length].heading-heading;
      return {...leg.b,heading:heading+Math.atan2(Math.sin(turn),Math.cos(turn))*smooth(phase/PAUSE),moving:false,distance:0,speed:0,nearTrot:false};
    }
    phase-=PAUSE;
  }
  return {...legs[0].a,heading:legs[0].heading,moving:false,distance:0,speed:0,nearTrot:false};
}
export function creaturePosition(id,time){const {x,z}=routeSample(id,time);return {x,z};}
export function creatureHeading(id,time){return routeSample(id,time).heading;}
export function creatureWalking(id,time){return routeSample(id,time).moving;}
export function dogGait(time){
  const {distance,speed} = routeSample('dog',time);
  return {phase:distance/.29*2*Math.PI,amount:unit(speed/.28),trot:smooth(unit((speed-.52)/.32))};
}
// The crab travels along local +X. Drive alternating support legs by the
// distance covered, so a stopped route never shuffles in place.
export function crabGait(time){
  const {distance,speed} = routeSample('crab',time);
  return {phase:distance/.16*2*Math.PI,amount:unit(speed/.24)};
}
export function readCreatureMotion(value, afterRevision = -1) {
  if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(key=>!['revision','phaseAt','clockAt','stopAt'].includes(key))) return null;
  const {revision,phaseAt,clockAt,stopAt}=value;
  if (!Number.isSafeInteger(revision)||revision<=afterRevision||revision<0||!Number.isFinite(phaseAt)||phaseAt<0||!Number.isFinite(clockAt)||clockAt<0||!(stopAt===null||(Number.isFinite(stopAt)&&stopAt>=clockAt))) return null;
  return {revision,phaseAt,clockAt,stopAt};
}
export function creatureClock(state, now) {
  return state ? state.phaseAt+Math.max(0,Math.min(now,state.stopAt??Infinity)-state.clockAt) : now;
}
export function creatureMoving(state, now) {
  return !state || (now>=state.clockAt && (state.stopAt===null || now<state.stopAt));
}
function nearestOnSegment(a,b,p) {
  const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l)):0;
  return {x:a.x+dx*t,z:a.z+dz*t};
}
function segmentDistanceSq(a,b,p) {
  const nearest=nearestOnSegment(a,b,p);
  return (nearest.x-p.x)**2+(nearest.z-p.z)**2;
}
export function planCreatureMotion(id, previous, now, guests, holdUntil = now, obstacles = []) {
  const phaseAt=creatureClock(previous,now);
  const clockAt=Math.max(now,holdUntil,previous?.clockAt??now);
  const blockers=guests.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z));
  let stopAt=null,a=routeSample(id,phaseAt);
  // Cover .25 s of travel at peak speed plus chord approximation error.
  // Reserve extra room only around the trot windows to keep normal walks and
  // nearby interactions at their usual clearance. Sweeps also cover low FPS.
  for(let step=1;(blockers.length || obstacles.length) && step<=Math.ceil(CREATURE_ROUTE_DURATIONS[id]/STEP);step++) {
    const b=routeSample(id,phaseAt+step*STEP);
    const predictionRadius = CREATURE_CLEARANCE + (a.nearTrot || b.nearTrot ? .30 : .15);
    const from=clockAt+(step-1)*STEP,to=clockAt+step*STEP;
    const blocked=blockers.some(p=>segmentDistanceSq(a,b,p)<=predictionRadius**2)||obstacles.some(obstacle=>{
      const p=obstacle.positionAt(from),q=obstacle.positionAt(to);
      return segmentDistanceSq({x:a.x-p.x,z:a.z-p.z},{x:b.x-q.x,z:b.z-q.z},{x:0,z:0})<=(.30+obstacle.radius+.10)**2;
    });
    if(blocked) {stopAt=from;break;}
    a=b;
  }
  // No packets for a no-op plan. An existing future deadline remains exact
  // rather than drifting by one sampling interval on every pose heartbeat.
  if(previous && clockAt===now && previous.clockAt<=now && previous.stopAt===null && stopAt===null) return previous;
  if(previous && previous.clockAt>now && previous.clockAt===clockAt && previous.phaseAt===phaseAt && previous.stopAt===stopAt) return previous;
  if(previous && previous.stopAt!==null && previous.stopAt<=now && stopAt===clockAt && clockAt===now) return previous;
  return {revision:(previous?.revision??0)+1,phaseAt,clockAt,stopAt};
}
/** Prevent a new guest pose from being inserted through a stopped creature.
 * Legacy overlaps can escape radially; this never moves the animal itself.
 */
export function creatureMoveBlocked(start,end,states,now) {
  return CREATURE_IDS.some(id=>{
    const p=creaturePosition(id,creatureClock(states[id],now));
    const before=(start.x-p.x)**2+(start.z-p.z)**2,after=(end.x-p.x)**2+(end.z-p.z)**2;
    if(before<CREATURE_CLEARANCE**2-1e-10) return !(after>before+1e-10 && (start.x-p.x)*(end.x-start.x)+(start.z-p.z)*(end.z-start.z)>=-1e-10);
    return segmentDistanceSq(start,end,p)<CREATURE_CLEARANCE**2-1e-10;
  });
}

/** Reserve the next three seconds of each creature's corridor before a kick.
 * A stop or resume can use only part of that corridor, so neither invalidates the ball's
 * immutable endpoint. Padding covers the ball's .09-unit roll sampling.
 */
export function creatureRollBlocked(point, states, now, start) {
  return CREATURE_IDS.some(id=>{
    const phase=creatureClock(states[id],now);
    let a=creaturePosition(id,phase),before=Infinity,after=Infinity,outward=true;
    for(let step=1;step<=30;step++){
      const b=creaturePosition(id,phase+step*.1);
      const next=segmentDistanceSq(a,b,point);
      after=Math.min(after,next);
      if(start){
        const nearest=nearestOnSegment(a,b,start),dx=start.x-nearest.x,dz=start.z-nearest.z;
        const prior=dx*dx+dz*dz;
        before=Math.min(before,prior);
        // Distance to a segment is convex along a straight kick. A nonnegative
        // initial derivative makes every initially overlapping corridor segment
        // separate monotonically; an inward/crossing kick never gains escape.
        if(prior<.66**2){if(dx*(point.x-start.x)+dz*(point.z-start.z)<-1e-10)outward=false;}
        else if(next<.66**2)outward=false;
      }
      a=b;
    }
    // Only an authoritative overlapping start gets this conservative escape.
    // Normal separated rolls keep the existing padded corridor reservation.
    if(start&&before<.66**2)return !outward||after<=before+1e-10;
    return after<.66**2;
  });
}
