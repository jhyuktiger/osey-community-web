/** Shared rules for an educational beach game. No cryptocurrency is transferred. */
export const SKIPPING_VERSION = 2;
export const SKIPPING_DURATION = 4.8;
export const SKIPPING_WINDUP = .42;
export const SKIPPING_ATTEMPT_MS = 30000;
export const SKIPPING_PRACTICE_ATTEMPT_MS = 90000;
export const SKIPPING_DAILY_LIMIT = 3;
export const SKIPPING_SPOTS = Object.freeze([12,15,18,21,24,27].map((x,index)=>Object.freeze({id:'skip-'+index,x,z:2.4,rotation:Math.PI})));
const clamp=(value,low=0,high=1)=>Math.max(low,Math.min(high,value));
export function skippingInput(value) {
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const {aim,power,angle,spin}=value;
  if(typeof aim!=='number'||typeof power!=='number'||!Number.isFinite(aim)||!Number.isFinite(power)||aim< -1||aim>1||power<0||power>1)return null;
  const hasAngle=Object.hasOwn(value,'angle'),hasSpin=Object.hasOwn(value,'spin');
  if(!hasAngle&&!hasSpin)return {aim,power};
  if(!hasAngle||!hasSpin||typeof angle!=='number'||typeof spin!=='number'||!Number.isFinite(angle)||!Number.isFinite(spin)||angle<0||angle>1||spin<0||spin>1)return null;
  return {aim,power,angle,spin};
}
export function skippingDayKey(now=Date.now()) {
  return new Date(now+9*3600000).toISOString().slice(0,10);
}
export function skippingWeekKey(now=Date.now()) {
  const day=new Date(skippingDayKey(now)+'T00:00:00Z'),weekday=day.getUTCDay();
  day.setUTCDate(day.getUTCDate()-((weekday+6)%7));return day.toISOString().slice(0,10);
}
export function skippingSeed(dayKey) {
  let seed=2166136261;for(const char of String(dayKey)+':skip-v1'){seed^=char.charCodeAt(0);seed=Math.imul(seed,16777619);}return seed>>>0;
}
/** The server validates the input and owns this fixed, versioned result. */
export function resolveSkippingThrow(value,seed) {
  const input=skippingInput(value);
  if(!input||!Number.isInteger(seed)||seed<0||seed>0xffffffff)return null;
  const accuracy=clamp(1-Math.abs(input.power-.76)/.76),direction=1-.06*Math.abs(input.aim);
  const variation=((seed%997)/996-.5)*.8;
  const skill='angle' in input ? clamp(1-Math.abs(input.angle-.5)*2)*.45+input.spin*.55 : 1;
  const score=accuracy*(.35+.65*skill);
  const distance=Math.round(Math.max(3,(7+55*Math.pow(accuracy,1.35)+input.power*9)*direction*(.45+.55*skill)+variation)*10)/10;
  const bounces=3+Math.round(score*4);
  return {version:'angle' in input?SKIPPING_VERSION:1,...input,seed,distance,bounces,duration:SKIPPING_DURATION,quality:score>=.95?'perfect':score>=.75?'great':score>=.45?'good':'soft'};
}
/** A bounded analytical replay, independent of frame rate or client physics. */
/** The beach uses a compressed display scale so every recorded throw fits a useful camera. */
export const SKIPPING_RENDER_DISTANCE_SCALE = .38;
export const SKIPPING_FIRST_IMPACT_DISTANCE = 4.2;
function replayAnchor(result) {
  if(!result||!Number.isFinite(result.distance)||result.distance<0||result.distance>100||!Number.isInteger(result.bounces)||result.bounces<3||result.bounces>7||!skippingInput(result)||!Number.isFinite(result.duration)||result.duration<3||result.duration>8)return null;
  const parsed=skippingInput(result);
  if(result.version===2&&(!parsed||!('angle' in parsed))||result.version!==undefined&&result.version!==1&&result.version!==2||result.version===1&&parsed&&'angle' in parsed)return null;
  const spot=SKIPPING_SPOTS.find(point=>point.id===result.spot?.id);
  if(!spot||![result.spot.x,result.spot.z,result.spot.rotation].every(Number.isFinite)||Math.abs(result.spot.x-spot.x)>1e-6||Math.abs(result.spot.z-spot.z)>1e-6||Math.abs(result.spot.rotation-spot.rotation)>1e-6)return null;
  return spot;
}
function replayFlight(result){return Math.max(.5,result.duration-SKIPPING_WINDUP-.45);}
function replayTravel(result,u){
  const segment=u*result.bounces;
  return segment<=1?.60+(SKIPPING_FIRST_IMPACT_DISTANCE-.60)*segment:SKIPPING_FIRST_IMPACT_DISTANCE+result.distance*SKIPPING_RENDER_DISTANCE_SCALE*(segment-1)/(result.bounces-1);
}
/** One shared graphic replay for the world, impact effects and spectator clients. */
export function sampleSkippingReplay(result,age) {
  const spot=replayAnchor(result);if(!spot||!Number.isFinite(age))return null;
  const u=clamp((age-SKIPPING_WINDUP)/replayFlight(result));
  const phase=Math.min(result.bounces-1,Math.floor(u*result.bounces));
  const part=u>=1?1:u*result.bounces-phase,travel=replayTravel(result,u);
  // With the shore camera facing the sea, positive aim is screen-right.
  const angle=spot.rotation-result.aim*.45;
  const amplitude=(result.version===2?.32+result.angle*.32:.48)*Math.pow(.74,phase),start=phase===0?.72*(1-part):0;
  const visible=age>=SKIPPING_WINDUP&&age<result.duration;
  return {x:spot.x+Math.sin(angle)*travel,y:.025+start+Math.max(0,Math.sin(Math.PI*part))*amplitude,z:spot.z+Math.cos(angle)*travel,
    travel,phase,bounce:phase,progress:u,visible,airborne:visible&&u<1,done:age>=result.duration,spin:Math.max(0,age-SKIPPING_WINDUP)*(result.version===2?10+result.spin*16:18)};
}
export function skippingImpactPoints(result) {
  if(!replayAnchor(result))return [];
  return Array.from({length:result.bounces},(_,i)=>{
    const age=SKIPPING_WINDUP+replayFlight(result)*(i+1)/result.bounces,p=sampleSkippingReplay(result,age);
    return {x:p.x,z:p.z,age};
  });
}
