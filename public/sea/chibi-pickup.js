const clamp=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
export const PICKUP_DURATION=4.4;
export const PICKUP_CONTACT=.52;
export const PICKUP_GROUND=[-.14,.075,.36];
/** Receipt-only presentation: land, crouch, grasp, stand holding, then stow. */
export function sampleChibiPickup(progress){
  const p=clamp(Number.isFinite(progress)?progress:0);
  const down=smooth((p-.24)/.24),up=smooth((p-.58)/.22),stow=smooth((p-.80)/.12);
  const crouch=down*(1-up),weight=smooth((p-.24)/.10)*smooth((1-p)/.06);
  const held=[-.14,.075+.585*up,.36+.05*up];
  const target=held.map((value,i)=>value+([-.24,.61,.25][i]-value)*stow);
  return {id:'pickup',weight,hips:[0,-.41*crouch,.035*crouch],hipYaw:0,torsoPitch:.85*crouch,torsoRoll:0,torsoTwist:0,
    headPitch:.15*crouch,headRoll:0,headYaw:0,shoulderDrop:0,shoulderLift:0,feet:[0,0],target,reach:down,
    arms:[{upper:[.35,-.9,.24],lower:[-.2,-.8,.56],wrist:0,weight:.8},
      {upper:[-.25,-.80,.54],lower:[.1,-.5,.86],wrist:0,weight:down}]};
}
