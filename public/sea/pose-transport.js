const isTransient = pose => pose?.action === 'jump' || pose?.action === 'emote' || pose?.action === 'mine';
const semanticChange = (before, next) => !before ||
  ['action','emote','actionId','seatId','seatLeaving','moving','running'].some(key => before[key] !== next[key]) ||
  isTransient(next) && (next.actionProgress || 0) < (before.actionProgress || 0) - .02;

/** A delayed response must not replace an action selected after its request. */
export function resolveSeaPoseCorrection(current,event) {
  const player=event?.player;
  if(!player)return null;
  const requested=event.requested || (event.reason==='player-blocked'?player:null);
  if(current&&requested) {
    const currentAction=current.action||'idle',requestAction=requested.action||'idle';
    if(currentAction!==requestAction)return null;
    if(isTransient(current)&&(current.actionId!==requested.actionId||current.emote!==requested.emote))return null;
    if(currentAction==='sit'&&(current.seatId!==requested.seatId||Boolean(current.seatLeaving)!==Boolean(requested.seatLeaving)))return null;
  }
  const corrected={...player};
  if(current&&isTransient(current)&&current.action===player.action&&current.actionId===player.actionId&&current.emote===player.emote) {
    corrected.actionProgress=Math.max(current.actionProgress||0,player.actionProgress||0);
  }
  return corrected;
}

/** Action edges are immediate; only redundant travel/progress samples coalesce. */
export function createSeaPoseSender({getSocket,isVisible,now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}) {
  let lastAt=-Infinity,last=null,pending=null,timer=null;
  function reset() { if(timer!==null)cancel(timer);timer=null;pending=null;last=null;lastAt=-Infinity; }
  function send(pose,force=false) {
    const socket=getSocket();
    if(!pose || !isVisible() || !socket || socket.readyState!==1 || socket.bufferedAmount>65536){reset();return false;}
    const packet={type:'pose',x:pose.x,z:pose.z,rotation:pose.rotation,moving:Boolean(pose.moving),
      ...(pose.running?{running:true}:{}),
      ...(pose.action!==undefined?{action:pose.action}:{}),
      ...(pose.actionProgress!==undefined?{actionProgress:pose.actionProgress}:{}),
      ...(isTransient(pose)&&pose.actionId?{actionId:pose.actionId}:{}),
      ...(pose.action==='emote'&&pose.emote?{emote:pose.emote}:{}),
      ...(pose.action==='sit'&&pose.seatId!==undefined?{seatId:pose.seatId}:{}),
      ...(pose.action==='sit'&&pose.seatLeaving===true?{seatLeaving:true}:{}),
    };
    const time=now();
    if(!force && !semanticChange(last,packet) && time-lastAt<95) {
      pending=packet;
      if(timer===null)timer=schedule(()=>{timer=null;const latest=pending;pending=null;send(latest,true);},95-(time-lastAt));
      return false;
    }
    if(timer!==null)cancel(timer);timer=null;pending=null;
    try { socket.send(JSON.stringify(packet)); } catch { reset(); return false; }
    last=packet;lastAt=time;return true;
  }
  return {send,reset};
}
