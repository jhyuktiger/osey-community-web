import { Box3, BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from './vendor/three.module.js';
import { MINING_STRIKES } from './mining-rules.js';

const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };


// A small turn around the shaft presents the head's broad side to the beach
// camera. Both ends still share the eye; the pointed tip retains its contact.
const HEAD_YAW = Math.atan(.10 / .320);
const SHAFT_LENGTH = 1.01;
const LOWER_GRIP_Y = .07;
const GRIP_SPACING = .115;

/** A cross-head through a real eye, with a long pick and short chisel. */
function forgedPickHead() {
  // x, centre height, half height, half depth. The broad shoulders give the
  // silhouette enough weight to remain legible at the normal mobile camera.
  const sections = [
    [-.320,.490,.0008,.0008], [-.288,.541,.008,.010],
    [-.230,.588,.016,.018], [-.155,.621,.024,.026],
    [-.080,.632,.031,.033], [0,.624,.046,.047],
    [.080,.622,.032,.034], [.152,.600,.026,.041],
    [.205,.566,.016,.053], [.235,.544,.006,.062],
  ];
  const bevel = [[-.68,-1],[.68,-1],[1,-.68],[1,.68],[.68,1],[-.68,1],[-1,.68],[-1,-.68]];
  const positions = [], indices = [], chamfers = [], cosine=Math.cos(HEAD_YAW),sine=Math.sin(HEAD_YAW);
  for (const [x,y,height,depth] of sections) for (const [dy,dz] of bevel) positions.push(x+sine*dz*depth,y+dy*height,-x*Math.tan(HEAD_YAW)+cosine*dz*depth);
  for (let section=0;section<sections.length-1;section++) for (let side=0;side<8;side++) {
    const a=section*8+side,b=section*8+(side+1)%8,c=a+8,d=b+8;
    (side%2?chamfers:indices).push(a,b,c,b,d,c);
  }
  for (let side=1;side<7;side++) {
    indices.push(0,side+1,side);
    const end=(sections.length-1)*8;indices.push(end,end+side,end+side+1);
  }
  const surface = faces => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));geometry.setIndex(faces);geometry.computeVertexNormals();return geometry;
  };
  return {body:surface(indices),edge:surface(chamfers)};
}

/** One bounded three-stroke cycle; the server owns the eight-second action clock. */
export function sampleChibiMining(progress, reduced = false) {
  const p = clamp(Number.isFinite(progress) ? progress : 0);
  let lift = .32, bodyLoad = .68;
  if (!reduced) for (const strike of MINING_STRIKES) {
    const age = p - strike;
    if (age < -.16 || age >= .105) continue;
    if (age < -.075) lift = .32 + .68 * smooth((age + .16) / .085);
    else if (age < -.04) lift = 1;
    // An eased acceleration makes the point arrive with intent. The previous
    // symmetrical ease slowed it to a hover just before every contact.
    else if (age < 0) lift = 1 - Math.pow(clamp((age + .04) / .04), 3);
    else if (age < .008) lift = 0;
    else if (age < .025) lift = .13 * smooth((age - .008) / .017);
    else if (age < .045) lift = .13 - .05 * smooth((age - .025) / .020);
    else lift = .08 + .24 * smooth((age - .045) / .060);
    // Weight travels before the hands on the downstroke and remains planted
    // through the rebound. The tool and torso no longer seesaw in lockstep.
    bodyLoad = age < -.055 ? 1 - lift : age < 0 ? smooth((age + .055) / .055)
      : age < .025 ? 1 : 1 - .32 * smooth((age - .025) / .080);
  }
  const drawnBack = lift * (2 - lift);
  return {
    id:'mine', weight:smooth(p / .055) * smooth((1 - p) / .085), lift,
    hips:[.012 * bodyLoad, -.012 - .035 * bodyLoad, .012 * bodyLoad],
    hipYaw:.05 - .09 * bodyLoad, torsoPitch:.065 + .13 * bodyLoad * (1 - lift) - .22 * drawnBack, torsoRoll:-.025 * lift, torsoTwist:-.055 + .09 * bodyLoad,
    headPitch:-.04 - .26 * drawnBack, headRoll:0, headYaw:0, shoulderDrop:0, shoulderLift:0,
    feet:[0, 0], arms:[null, null],
  };
}

/** A fixed-length two-hand tool, solved against each normalized production rig. */
export function createChibiMining(root, visual, helpers) {
  const localPosition = helpers.localPosition, pointBoneAt = helpers.pointBoneAt;
  const bones = [];
  visual.traverse(node => { if (node.isBone) bones.push(node); });
  const named = name => bones.find(node => node.name.replace(/^.*[:|]/, '').toLowerCase() === name.toLowerCase());
  const arms = ['Left', 'Right'].map((side, index) => {
    const upper = named(side + 'Arm'), lower = named(side + 'ForeArm'), hand = named(side + 'Hand');
    if (!upper || !lower || !hand) return null;
    const shoulder = localPosition(upper), elbow = localPosition(lower), wrist = localPosition(hand);
    const palmPoints = [];
    visual.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      const id = mesh.skeleton.bones.indexOf(hand), indices = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
      mesh.skeleton.update();
      for (let i = 0; i < indices.count; i++) {
        let influence = 0;
        for (let j = 0; j < 4; j++) if (indices.array[i * 4 + j] === id) influence += weights.array[i * 4 + j];
        if (influence > .60) palmPoints.push(hand.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i, new Vector3()))));
      }
    });
    const palmLocal = palmPoints.length ? new Box3().setFromPoints(palmPoints).getCenter(new Vector3()) : new Vector3(0, 5, 0);
    const palmLength = root.worldToLocal(hand.localToWorld(palmLocal.clone())).distanceTo(wrist);
    return { upper, lower, hand, sign:index ? -1 : 1, length1:shoulder.distanceTo(elbow), length2:elbow.distanceTo(wrist), palmLocal, palmLength };
  }).filter(Boolean);
  const tool = new Group(); tool.name = 'OseyMiningPickaxe'; tool.visible = false;
  const wood = new MeshStandardMaterial({ color:0xb98750, roughness:.78, transparent:true, opacity:0 });
  const steel = new MeshStandardMaterial({ color:0x3d5463, metalness:.68, roughness:.38, flatShading:true, transparent:true, opacity:0 });
  const edge = new MeshStandardMaterial({color:0x9aacb7,metalness:.72,roughness:.30,transparent:true,opacity:0});
  const gripMaterial = new MeshStandardMaterial({ color:0x273d4a, roughness:.88, transparent:true, opacity:0 });
  const materials = [wood, steel, edge, gripMaterial], geometries = [];
  const mesh = (geometry, material, x=0, y=0, z=0) => { geometries.push(geometry); const part = new Mesh(geometry, material); part.position.set(x,y,z); tool.add(part); return part; };
  mesh(new CylinderGeometry(.023,.027,SHAFT_LENGTH,12,24),wood,0,SHAFT_LENGTH/2,0).name='OseyMiningWoodHandle';
  const headMountY = SHAFT_LENGTH - .678;
  const forged=forgedPickHead(),pickHead=mesh(forged.body,steel,0,headMountY,0);pickHead.rotation.y=Math.PI/2;pickHead.name='OseyMiningForgedHead';pickHead.userData.oseyMiningPickHead=true;
  const chamfer=mesh(forged.edge,edge,0,headMountY,0);chamfer.rotation.y=Math.PI/2;chamfer.name='OseyMiningHeadChamfers';
  const eye=mesh(new CylinderGeometry(.047,.050,.112,10),steel,0,SHAFT_LENGTH-.062,0);eye.scale.z=.84;eye.name='OseyMiningHandleEye';
  mesh(new CylinderGeometry(.024,.024,.014,12),wood,0,SHAFT_LENGTH,0).name='OseyMiningHandleWedge';
  // The short sleeve supports both palms and leaves the wood visible above them.
  mesh(new CylinderGeometry(.028,.028,.26,12,16),gripMaterial,0,.135,0).name='OseyMiningGripWrap';
  for(const y of [.025,.085,.145,.205,.255])mesh(new CylinderGeometry(.0286,.0286,.003,12),wood,0,y,0);
  const grips = arms.map(arm => {
    const grip = new Object3D(); grip.name = 'OseyMiningGrip' + (arm.sign > 0 ? 'Left' : 'Right');
    grip.position.y = LOWER_GRIP_Y + (arm.sign > 0 ? GRIP_SPACING : 0); tool.add(grip);
    return grip;
  });
  tool.userData.oseyMiningTool = true;
  tool.userData.oseyMiningHeadYaw=HEAD_YAW;
  const q = new Quaternion(), parentQ = new Quaternion(), rootQ = new Quaternion(), target = new Vector3(), point = new Vector3(), axis = new Vector3(), plane = new Vector3();
  const shoulder = new Vector3(), elbow = new Vector3(), wrist = new Vector3(), desiredWrist = new Vector3(), palmDirection = new Vector3();
  let disposed = false;
  return {
    apply(pose) {
      if (disposed) return;
      const weight = pose?.weight || 0;
      tool.visible = false;
      if (weight < .0001 || arms.length < 2) { tool.removeFromParent(); for(const arm of arms)arm.supportQuaternion=null; return; }
      if (tool.parent !== root) root.add(tool);
      const lift = pose.lift;
      // Both palms keep one purchase: the shaft rotates only around the
      // character's left-right axis, in a vertical forward working plane.
      const pitch = 1.25 - 1.29 * lift;
      // Lift the lower palm with the shaft while keeping the tail in front of the shirt.
      const lowerPalmY = .66 + .245 * lift ** 1.25;
      const lowerPalmZ = .32 - .01 * lift;
      tool.position.set(.10,lowerPalmY-LOWER_GRIP_Y*Math.cos(pitch),lowerPalmZ-LOWER_GRIP_Y*Math.sin(pitch));
      tool.quaternion.setFromAxisAngle(new Vector3(1,0,0),pitch);
      tool.updateWorldMatrix(true,true);
      let maximumGap = 0;
      for (let i=0;i<arms.length;i++) {
        const arm=arms[i], before=arm.hand.getWorldQuaternion(new Quaternion());
        shoulder.copy(localPosition(arm.upper)); elbow.copy(localPosition(arm.lower)); wrist.copy(localPosition(arm.hand));
        root.worldToLocal(grips[i].getWorldPosition(target));
        // The far wrist aims slightly toward the shared shaft as it turns;
        // the actual weighted palm center remains the grip target.
        palmDirection.set(arm.sign < 0 ? .35 * lift ** 3 : 0,arm.sign < 0 ? -.15 * lift ** 3 : 0,1).normalize();
        // Reach around the head on the lift and through the grip on contact.
        palmDirection.lerp(target.clone().sub(shoulder).normalize(),.94+.06*(1-lift)**2).normalize();
        desiredWrist.copy(target).addScaledVector(palmDirection,-arm.palmLength);
        // Move the entry/release hands in front of the shirt before gathering.
        const armWeight=weight;
        const gather=smooth((armWeight-.35)/.65), forward=smooth(armWeight/.35);
        const heldZ=desiredWrist.z;
        desiredWrist.x=wrist.x+(desiredWrist.x-wrist.x)*gather;
        desiredWrist.y=wrist.y+(desiredWrist.y-wrist.y)*gather;
        desiredWrist.z=wrist.z+(Math.max(.33,heldZ)-wrist.z)*forward;
        desiredWrist.z+=(heldZ-desiredWrist.z)*gather;
        axis.copy(desiredWrist).sub(shoulder);
        const length=Math.min(axis.length(),arm.length1+arm.length2-.00001);axis.normalize();
        desiredWrist.copy(shoulder).addScaledVector(axis,length);
        const along=(arm.length1**2-arm.length2**2+length**2)/(2*length);
        // Route both elbows outside the ribcage, leaving the forward hands clear.
        plane.set(arm.sign,-.55,.42).addScaledVector(axis,-plane.dot(axis)).normalize();
        const supportPlane=elbow.clone().sub(shoulder);supportPlane.addScaledVector(axis,-supportPlane.dot(axis));
        if(supportPlane.lengthSq()>.000001){
          supportPlane.normalize();q.setFromUnitVectors(supportPlane,plane);
          plane.copy(supportPlane).applyQuaternion(new Quaternion().slerp(q,armWeight));
        }
        point.copy(shoulder).addScaledVector(axis,along).addScaledVector(plane,Math.sqrt(Math.max(0,arm.length1**2-along**2)));
        pointBoneAt(arm.upper,arm.lower,point);pointBoneAt(arm.lower,arm.hand,desiredWrist);
        // Blend from the support wrist captured before IK rotates its parent.
        root.getWorldQuaternion(rootQ);before.premultiply(rootQ.clone().invert());
        q.setFromUnitVectors(arm.palmLocal.clone().normalize(),palmDirection);
        const reference=arm.supportQuaternion || q;
        if(before.dot(reference)<0)before.set(-before.x,-before.y,-before.z,-before.w);
        arm.supportQuaternion=before.clone();
        // Preserve the quaternion branch through release. Re-selecting the
        // shortest path each frame flips the mitten when endpoints pass 180°.
        before.set(before.x*(1-armWeight)+q.x*armWeight,before.y*(1-armWeight)+q.y*armWeight,before.z*(1-armWeight)+q.z*armWeight,before.w*(1-armWeight)+q.w*armWeight).normalize();
        rootQ.multiply(before);
        arm.hand.parent.getWorldQuaternion(parentQ).invert();arm.hand.quaternion.copy(parentQ).multiply(rootQ).normalize();arm.hand.updateWorldMatrix(false,true);
        point.copy(arm.palmLocal);arm.hand.localToWorld(point);root.worldToLocal(point);
        maximumGap=Math.max(maximumGap,point.distanceTo(target));
      }
      // The prop appears only after both mittens have actually reached its grips.
      const opacity=smooth((weight-.35)/.65)*smooth((.060-maximumGap)/.025);
      for(const material of materials)material.opacity=opacity;
      tool.visible=opacity>.015;
    },
    dispose() { if(disposed)return;disposed=true;for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();tool.removeFromParent(); },
  };
}
