const clamp=value=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
export const SKIPPING_GESTURE_DURATION=1.15;
export const SKIPPING_RELEASE_TIME=.42;
// A low sidearm throw keeps the mitten below the large toy head.
const KEYS=[
 [0,[-.70,-.76,.20],[-.30,-.70,.58],0,0],
 [.18,[-.86,-.46,-.20],[-.56,-.40,-.54],-.15,-.02],
 [.32,[-.91,-.40,-.16],[-.68,-.22,-.49],-.24,-.035],
 [.42,[-.56,-.44,.78],[-.23,-.14,.97],.04,-.02],
 [.62,[-.44,-.46,.82],[.46,-.22,.86],.20,-.01],
 [.90,[-.64,-.68,.40],[.20,-.66,.70],.07,0],
 [1.15,[-.70,-.76,.20],[-.30,-.70,.58],0,0],
];
export function sampleChibiSkipping(progress,reduced=false){
 const p=clamp(progress),t=p*SKIPPING_GESTURE_DURATION;let index=0;
 while(index<KEYS.length-2&&t>KEYS[index+1][0])index++;
 const a=KEYS[index],b=KEYS[index+1],mix=smooth((t-a[0])/(b[0]-a[0]));
 const blend=(x,y)=>x+(y-x)*mix;
 const upper=a[1].map((v,i)=>blend(v,b[1][i])),lower=a[2].map((v,i)=>blend(v,b[2][i]));
 const twist=blend(a[3],b[3])*(reduced?.55:1);
 return {id:'skipping',weight:smooth(t/.15)*smooth((SKIPPING_GESTURE_DURATION-t)/.20),
  hips:[0,blend(a[4],b[4])*(reduced?.5:1),.01],hipYaw:twist*.45,
  torsoPitch:.055,torsoRoll:0,torsoTwist:twist,headPitch:.035,headRoll:0,headYaw:0,shoulderDrop:0,shoulderLift:0,
  feet:[0,0],arms:[{upper:[.58,-.79,.16],lower:[.28,-.79,.52],wrist:0},{upper,lower,wrist:0}]};
}
