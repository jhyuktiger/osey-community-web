const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=value=>Number.isFinite(value);
const defaults=()=>({yaw:.32,elevation:.28,distance:10.2});
const nearestYaw=(yaw,reference)=>yaw+Math.round((reference-yaw)/(Math.PI*2))*Math.PI*2;
const yawDifference=(first,second)=>Math.atan2(Math.sin(first-second),Math.cos(first-second));

/** One displayed orbit for walking, dragging, pinch and reversible sky views. */
export function createHarborCameraRig() {
 let shown=defaults(),target=defaults(),walking=null,stargazing=false,skyBlend=0;
 function rotate(dx,dy) {
  if(!finite(dx)||!finite(dy))return false;
  target.yaw-=dx*.006;
  target.elevation=clamp(target.elevation+dy*.0045,stargazing?.22:.16,stargazing?1.38:1.05);
  return true;
 }
 function zoom(delta) {
  if(!finite(delta))return false;
  target.distance=clamp(target.distance*Math.exp(clamp(delta*.001,-8,8)),6.8,17.5);return true;
 }
 function pinch(ratio) {
  if(!finite(ratio)||ratio<=0)return false;
  target.distance=clamp(target.distance/clamp(ratio,.1,10),6.8,17.5);return true;
 }
 function setStargazing(value) {
  value=Boolean(value);if(value===stargazing)return false;
  if(value){walking={...target};target={yaw:nearestYaw(.32,shown.yaw),elevation:.56,distance:10.2};}
  else{const saved=walking||defaults();target={...saved,yaw:nearestYaw(saved.yaw,shown.yaw)};walking=null;}
  stargazing=value;return true;
 }
 function reset() { if(stargazing)setStargazing(false);target=defaults();target.yaw=nearestYaw(target.yaw,shown.yaw); }
 function preset(name) {
  const values={near:[7.8,.22],walk:[10.2,.28],wide:[16,.46]}[name];
  if(!values||stargazing)return false;
  target.distance=values[0];target.elevation=values[1];return true;
 }
 function frame(values){
  if(stargazing||!values||!finite(values.yaw)||!finite(values.elevation)||!finite(values.distance))return false;
  target={yaw:nearestYaw(values.yaw,shown.yaw),elevation:clamp(values.elevation,.16,1.05),distance:clamp(values.distance,6.8,17.5)};return true;
 }
 function update(dt,immediate=false) {
  const step=finite(dt)?clamp(dt,0,1):0;
  const weight=immediate?1:1-Math.exp(-step*14);
  if(immediate)shown={...target};
  else for(const key of ['yaw','elevation','distance'])shown[key]+=(target[key]-shown[key])*weight;
  skyBlend+=(Number(stargazing)-skyBlend)*(immediate?1:1-Math.exp(-step*4.5));
  if(Math.abs(skyBlend-Number(stargazing))<.0001)skyBlend=Number(stargazing);
  return getState();
 }
 function getState(){return {...shown,stargazing,skyBlend};}
 function isChanged(){return stargazing||Object.entries(defaults()).some(([key,value])=>Math.abs(key==='yaw'?yawDifference(target.yaw,value):target[key]-value)>.0001);}
 return {frame,rotate,zoom,pinch,preset,reset,setStargazing,update,getState,isChanged};
}
