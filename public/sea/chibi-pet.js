const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };

export const PET_DURATION = 3.2;

/** A low, planted reach: bend first, stroke the forehead, then stand back up. */
export function sampleChibiPet(progress, reduced = false) {
  const p = clamp(Number.isFinite(progress) ? progress : 0), time = p * PET_DURATION;
  // Lower first, reach second; withdraw the mitten before standing up. Two
  // unhurried strokes replace the former constant wrist/forearm flutter.
  const contact=smooth((time-.60)/.20)*smooth((2.55-time)/.25);
  const stroke = reduced ? 0 : Math.sin(Math.max(0,time-.60)*Math.PI*2)*contact;
  const reach=smooth((time-.17)/.46)*smooth((PET_DURATION-time)/.70);
  return {
    id:'pet', weight:smooth(time / .55) * smooth((PET_DURATION - time) / .55),
    hips:[0, -.062, .022], hipYaw:0, torsoPitch:.26, torsoRoll:-.018, torsoTwist:0,
    headPitch:.12, headRoll:-.020, headYaw:0, shoulderDrop:.015, shoulderLift:0,
    feet:[0, 0],
    arms:[
      {upper:[.35, -.92, .18], lower:[.16, -.93, .32], wrist:0,weight:.85},
      {upper:[-.27, -.60, .76], lower:[.08, -.10 + stroke * .035, .99 + stroke * .025], wrist:stroke * .015,weight:reach},
    ],
  };
}
