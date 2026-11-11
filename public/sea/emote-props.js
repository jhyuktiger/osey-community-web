import { ExtrudeGeometry, Mesh, MeshStandardMaterial, Shape, Vector3 } from './vendor/three.module.js';
import { sampleChibiEmote, resolveEmoteProgress } from './chibi-emotes.js';

/** One small held prop makes the mitten-handed heart gesture unambiguous. */
export function createEmoteProps(root) {
  let heart = null, opacity = 0, closed = false, release = null, previous = null;
  const hands = [];
  root.traverse(node => { if (node.isBone && /^(?:Left|Right)Hand$/i.test(node.name.replace(/^.*[:|]/,''))) hands.push(node); });
  const point = new Vector3(), secondPoint = new Vector3(), anchor = new Vector3();
  function createHeart() {
    const shape = new Shape();
    shape.moveTo(0,-.48);
    shape.bezierCurveTo(-.20,-.28,-.56,-.02,-.48,.25);
    shape.bezierCurveTo(-.42,.50,-.16,.54,0,.30);
    shape.bezierCurveTo(.16,.54,.42,.50,.48,.25);
    shape.bezierCurveTo(.56,-.02,.20,-.28,0,-.48);
    const geometry = new ExtrudeGeometry(shape,{depth:.12,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:2,steps:1,curveSegments:12});
    geometry.translate(0,0,-.06);
    const material = new MeshStandardMaterial({color:0xd57691,roughness:.46,metalness:.04,transparent:true,opacity:0,depthWrite:false});
    heart = new Mesh(geometry,material);heart.name='OseyEmoteHeart';heart.visible=false;root.add(heart);
  }
  return {
    animate(time,reduced,motion={}) {
      if (closed) return;
      const dt=Number.isFinite(motion.dt)?Math.max(0,Math.min(.25,motion.dt)):.016;
      const progress=resolveEmoteProgress(motion.emote,motion.actionProgress,previous,dt);
      const pose=motion.action==='emote'&&motion.emote==='heart'?sampleChibiEmote('heart',progress,reduced):null;
      previous=motion.action==='emote'?{id:motion.emote,progress}:null;
      let target=pose?pose.weight/(reduced?.58:1):0;
      if (target>0&&hands.length>=2) {
        root.updateWorldMatrix(true,true);
        root.worldToLocal(hands[0].getWorldPosition(point));
        root.worldToLocal(hands[1].getWorldPosition(secondPoint));
        if (point.distanceTo(secondPoint)>.34) target=0;
      }
      if (!heart && target>.001) createHeart();
      if (!heart) return;
      if (dt===0) { release=null;opacity=target; } // Match the gait's exact paused-pose seek.
      else if (target>0) { release=null;opacity+=(target-opacity)*(1-Math.exp(-dt/.065)); }
      else {
        if (!release) release={from:opacity,elapsed:0};
        release.elapsed+=dt;
        const t=Math.min(1,release.elapsed/.15),ease=t*t*(3-2*t);
        opacity=release.from*(1-ease);
      }
      heart.visible=opacity>.015;heart.material.opacity=opacity;
      if (!heart.visible) return;
      if (target>0) {
        root.updateWorldMatrix(true,true);
        anchor.set(0,0,0);
        for (const hand of hands) { root.worldToLocal(hand.getWorldPosition(point));anchor.add(point); }
        if (hands.length) anchor.multiplyScalar(1/hands.length);else anchor.set(0,.90,.30);
        // Freeze this anchor during cancellation instead of following new arms.
        heart.position.copy(anchor);heart.position.y+=.035;heart.position.z+=.065;
      }
      const pulse=reduced?1:1+.025*Math.sin((Number.isFinite(time)?time:0)*4);
      heart.scale.setScalar(.19*Math.sqrt(opacity)*pulse);
    },
    dispose() { if (closed) return;closed=true;if(heart){heart.geometry.dispose();heart.material.dispose();heart.removeFromParent();heart=null;} },
  };
}
