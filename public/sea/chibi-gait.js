import { Object3D, Quaternion, Vector3 } from './vendor/three.module.js';
import { JUMP_TAKEOFF, JUMP_LANDING, sampleJumpPose, emoteById } from './harbor-actions.js';
import { sampleChibiEmote, resolveEmoteProgress, blendChibiEmotes } from './chibi-emotes.js';
import { createChibiMotion } from './chibi-motion.js';
import { createChibiMining, sampleChibiMining } from './chibi-mining.js';
import { sampleChibiPickup } from './chibi-pickup.js';
import { sampleChibiPet } from './chibi-pet.js';
import { sampleChibiSkipping } from './chibi-skipping.js';
import { chibiSledPose, SLED_DECK_HEIGHT, SLED_GRIP_X, SLED_GRIP_Y, SLED_GRIP_Z, SLED_SEAT_HEIGHT } from './chibi-sled.js';

const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const SIDE = new Vector3(1, 0, 0);
const WALK_STANCE = .62;
const BRISK_STANCE = .54;
const RUN_STANCE = .38;
const STOP_RELEASE = .24;
const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const smooth = value => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/** Distance drives the planted feet; the caller owns actor translation and jump height. */
export function createChibiGait(root, visual) {
  const clips = createChibiMotion();
  const bones = [];
  visual.traverse(node => { if (node.isBone) bones.push(node); });
  const rest = bones.map(node => ({ node, position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }));
  const named = name => bones.find(node => node.name.replace(/^.*[:|]/, '').toLowerCase() === name.toLowerCase());
  const hips = named('Hips') || named('Pelvis');
  const head = named('Head'), neck = named('Neck');
  // The generated rigs name their chain from pelvis to chest in this order.
  const spine = [named('Spine02'), named('Spine01'), named('Spine')].filter(Boolean);
  root.updateWorldMatrix(true, true);
  const localPosition = node => root.worldToLocal(node.getWorldPosition(new Vector3()));
  const hipRest = hips ? localPosition(hips) : null;
  const rootInverseQuaternion = root.getWorldQuaternion(new Quaternion()).invert();
  const legs = ['Left', 'Right'].map((side, index) => {
    const upper = named(side + 'UpLeg'), lower = named(side + 'Leg'), foot = named(side + 'Foot'), toe = named(side + 'ToeBase');
    if (!upper || !lower || !foot) return null;
    const h = localPosition(upper), k = localPosition(lower), a = localPosition(foot);
    const upperLength = h.distanceTo(k), lowerLength = k.distanceTo(a);
    if (upperLength < .001 || lowerLength < .001) return null;
    const axis = a.clone().sub(h).normalize();
    const bend = k.clone().sub(h).addScaledVector(axis, -k.clone().sub(h).dot(axis));
    if (bend.lengthSq() < .000001) bend.copy(FORWARD);
    return { upper, lower, foot, toe, h, a, upperLength, lowerLength, sole: [], soleSamples: [], bend: bend.normalize(), offset: index * .5,
      lowerBind: lower.position.clone(), footBind: foot.position.clone(),
      footQuaternion: rootInverseQuaternion.clone().multiply(foot.getWorldQuaternion(new Quaternion())).normalize(),
      target: a.clone(), knee: k.clone(), currentHip: h.clone() };
  }).filter(Boolean);
  const arms = ['Left', 'Right'].map((side, index) => {
    const upper = named(side + 'Arm'), lower = named(side + 'ForeArm'), hand = named(side + 'Hand');
    if (!upper || !lower) return null;
    const sign = index ? -1 : 1;
    return { upper, lower, hand, shoulder: named(side + 'Shoulder'), sign,
      seatedUpper: new Vector3(sign * .60, -.96, .28).normalize(), seatedLower: new Vector3(sign * .23, -.66, .83).normalize() };
  }).filter(Boolean);
  const shortest = legs.length ? Math.min(...legs.map(leg => leg.upperLength + leg.lowerLength)) : .4;
  // Preserve the small, measured bench approach; normal travel uses a longer
  // game stride so speed comes from covering ground rather than tiny steps.
  const hipDrop = Math.min(.026, shortest * .063);
  const bobHeight = .003;
  const carefulWalkDistance = Math.min(.435, shortest * 1.04);
  const carefulRunDistance = Math.min(.62, shortest * 1.53);
  const walkDistance = .72, runDistance = .99;
  const liftHeight = Math.min(.052, shortest * .13);
  // Measure the actual weighted sole, because the generated ankle is behind
  // the shoe. Rotating about that joint without support compensation sinks it.
  visual.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const indices = mesh.geometry.attributes.skinIndex, weights = mesh.geometry.attributes.skinWeight;
    if (!indices || !weights) return;
    mesh.skeleton.update();
    for (const leg of legs) {
      const ids = new Set(mesh.skeleton.bones.map((bone, i) => bone === leg.foot || bone === leg.toe ? i : -1));
      ids.delete(-1);
      const points = [];
      let floor = Infinity;
      for (let i = 0; i < indices.count; i++) {
        let influence = 0;
        for (let j = 0; j < 4; j++) if (ids.has(indices.array[i * 4 + j])) influence += weights.array[i * 4 + j];
        if (influence < .75) continue;
        const point = mesh.getVertexPosition(i, new Vector3());
        mesh.localToWorld(point); root.worldToLocal(point);
        floor = Math.min(floor, point.y); points.push({ point, index: i });
      }
      // The low outline supplies the heel/toe rocker without retaining a mesh.
      leg.soleSamples.push({ mesh, indices: points.map(item => item.index) });
      leg.sole.push(...points.filter(item => item.point.y < floor + .045).map(item => item.point.sub(leg.a)));
    }
  });
  for (const leg of legs) {
    if (!leg.sole.length) leg.sole.push(new Vector3(0, -.10, -.05), new Vector3(0, -.10, .14));
    leg.soleFloor = Math.min(...leg.sole.map(point => point.y));
  }
  const origin = new Vector3(), current = new Vector3(), desired = new Vector3(), worldTarget = new Vector3();
  const direction = new Vector3(), bend = new Vector3(), base = new Vector3(), axisWorld = new Vector3();
  const solePoint = new Vector3();
  const qDelta = new Quaternion(), qCurrent = new Quaternion(), qParent = new Quaternion(), qTarget = new Quaternion();
  let phase = .10, weight = 0, runWeight = 0, sitWeight = 0, turnWeight = 0, lastTime = null, disposed = false;
  let wasWalking = false, stop = null, previousJumpProgress = null;
  let previousEmote = null, displayedEmote = null, emoteTransition = null, hasPoseFrame = false;
  const hipBind = rest.find(item => item.node === hips);

  function restore() {
    for (const item of rest) { item.node.position.copy(item.position); item.node.quaternion.copy(item.quaternion); item.node.scale.copy(item.scale); }
  }
  function pointBoneAt(bone, child, target) {
    bone.getWorldPosition(origin); child.getWorldPosition(current);
    current.sub(origin).normalize();
    worldTarget.copy(target).applyMatrix4(root.matrixWorld);
    desired.copy(worldTarget).sub(origin).normalize();
    if (current.lengthSq() < .5 || desired.lengthSq() < .5) return;
    qDelta.setFromUnitVectors(current, desired);
    bone.getWorldQuaternion(qCurrent); qCurrent.premultiply(qDelta);
    bone.parent.getWorldQuaternion(qParent).invert();
    bone.quaternion.copy(qParent).multiply(qCurrent).normalize();
    bone.updateWorldMatrix(false, true);
  }
  // Bone local axes differ between the two GLBs; rotate in avatar space instead.
  function rotate(bone, axis, angle) {
    if (!bone || Math.abs(angle) < .000001) return;
    root.getWorldQuaternion(qTarget);
    axisWorld.copy(axis).applyQuaternion(qTarget).normalize();
    qDelta.setFromAxisAngle(axisWorld, angle);
    bone.getWorldQuaternion(qCurrent).premultiply(qDelta);
    bone.parent.getWorldQuaternion(qParent).invert();
    bone.quaternion.copy(qParent).multiply(qCurrent).normalize();
    bone.updateWorldMatrix(false, true);
  }
  function moveHips(x, y, z = 0) {
    if (!hips || !hipRest) return;
    worldTarget.copy(hipRest); worldTarget.x += x; worldTarget.y += y; worldTarget.z += z;
    worldTarget.applyMatrix4(root.matrixWorld);
    hips.position.copy(hips.parent.worldToLocal(worldTarget));
    hips.updateWorldMatrix(false, true);
  }
  function solveLeg(leg, bendWeight = 1, pitch = 0, maxStretch = 1, bendOrigin = leg.bend) {
    root.worldToLocal(leg.upper.getWorldPosition(leg.currentHip));
    direction.copy(leg.target).sub(leg.currentHip);
    const stretch = clamp(direction.length() / ((leg.upperLength + leg.lowerLength) * .997), 1, maxStretch);
    leg.lower.position.copy(leg.lowerBind).multiplyScalar(stretch);
    leg.foot.position.copy(leg.footBind).multiplyScalar(stretch);
    leg.upper.updateWorldMatrix(false, true);
    const upperLength = leg.upperLength * stretch, lowerLength = leg.lowerLength * stretch;
    const length = clamp(direction.length(), Math.abs(upperLength - lowerLength) + .00001, upperLength + lowerLength - .00001);
    direction.normalize();
    const along = (upperLength ** 2 - lowerLength ** 2 + length ** 2) / (2 * length);
    const out = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
    // The female bind knees angle outward/backward. Linear direction blends
    // accelerate abruptly halfway to forward; rotate the bend plane evenly.
    qDelta.setFromUnitVectors(bendOrigin, FORWARD);
    qCurrent.identity().slerp(qDelta, bendWeight);
    bend.copy(bendOrigin).applyQuaternion(qCurrent);
    bend.addScaledVector(direction, -direction.dot(bend));
    if (bend.lengthSq() < .000001) bend.copy(FORWARD).addScaledVector(direction, -FORWARD.dot(direction));
    bend.normalize();
    base.copy(leg.currentHip).addScaledVector(direction, along);
    leg.knee.copy(base).addScaledVector(bend, out);
    pointBoneAt(leg.upper, leg.lower, leg.knee);
    pointBoneAt(leg.lower, leg.foot, leg.target);
    // Keep shoe axes from the bind, with a bounded avatar-space heel/toe roll.
    root.getWorldQuaternion(qTarget);
    qDelta.setFromAxisAngle(SIDE, pitch);
    qTarget.multiply(qDelta).multiply(leg.footQuaternion);
    leg.foot.parent.getWorldQuaternion(qParent).invert();
    leg.foot.quaternion.copy(qParent).multiply(qTarget).normalize();
    leg.foot.updateWorldMatrix(false, true);
  }
  function placeWalkingLeg(leg, poseWeight, sit, tuck, run, travelSign, careful, jump, jumpGrounded) {
    const p = (phase + leg.offset) % 1;
    const stance = mix(careful ? WALK_STANCE : BRISK_STANCE, RUN_STANCE, run);
    const cycleDistance = mix(careful ? carefulWalkDistance : walkDistance, careful ? carefulRunDistance : runDistance, run);
    const amplitude = cycleDistance * stance / 2;
    let offset, height = 0, pitch = 0;
    const toeOff = mix(careful ? .28 : .30, .43, run), heelContact = mix(careful ? -.045 : -.10, -.06, run);
    if (p < stance) {
      // Constant backward sole velocity cancels the caller's translation.
      offset = amplitude - p * cycleDistance;
      const rollStart = careful ? .73 : .50;
      pitch = p < .10 ? heelContact * (1 - smooth(p / .10)) : toeOff * smooth((p / stance - rollStart) / (1 - rollStart));
    } else {
      const s = (p - stance) / (1 - stance), s2 = s * s, s3 = s2 * s;
      const tangent = -cycleDistance * (1 - stance);
      offset = (2 * s3 - 3 * s2 + 1) * -amplitude + (s3 - 2 * s2 + s) * tangent
        + (-2 * s3 + 3 * s2) * amplitude + (s3 - s2) * tangent;
      height = mix(Math.sin(Math.PI * s) ** 2 * liftHeight, Math.sin(Math.PI * s) * shortest * .26, run);
      pitch = s < .65 ? mix(toeOff, -.17, smooth(s / .65)) : mix(-.17, heelContact, smooth((s - .65) / .35));
    }
    offset *= travelSign;
    // Backward steps enter on the forefoot and release through the heel;
    // the sole compensation below preserves the same real floor contact.
    pitch *= travelSign * poseWeight * (1 - sit) * (1 - tuck);
    pitch += jump?.toePitch || 0;
    // Shift the ankle around whichever sole edge bears weight. This retains
    // contact while the heel rises, rather than locking every shoe flat.
    let support = leg.sole[0], supportY = Infinity;
    const cosine = Math.cos(pitch), sine = Math.sin(pitch);
    for (const point of leg.sole) {
      const y = point.y * cosine - point.z * sine;
      if (y < supportY) { supportY = y; support = point; }
    }
    const rockerY = leg.soleFloor - supportY;
    const rockerZ = support.z - (support.y * sine + support.z * cosine);
    leg.target.copy(leg.a);
    leg.target.x += Math.sign(leg.h.x - leg.a.x) * .018 * poseWeight;
    leg.target.z += (leg.h.z + offset - leg.a.z) * poseWeight + rockerZ;
    leg.target.y += height * poseWeight + rockerY;
    // A chibi bench needs short forward thighs and descending shins, not a human-sized sprawl.
    const sitZ = leg.h.z + leg.upperLength * 1.10;
    const sitY = leg.a.y + .14;
    leg.target.z = mix(leg.target.z, sitZ, sit);
    leg.target.y = mix(leg.target.y, sitY, sit);
    leg.target.x = mix(leg.target.x, leg.h.x + Math.sign(leg.h.x - hipRest.x) * .025, sit);
    leg.target.y += tuck * shortest * .20;
    leg.target.z += tuck * shortest * .14;
    // Bound the ankle to the actual two-bone reach; overextended targets made
    // the old solver point at unreachable ground and visibly pop the knees.
    root.worldToLocal(leg.upper.getWorldPosition(leg.currentHip));
    // Keep clearance while bending, but preserve the authored neutral ankle.
    // A permanent .997 limit pulled the female rest shoe back by 1.55 cm
    // exactly as a recovery step finished and returned to idle.
    const maxStretch = careful || sit > 0 ? 1 : 1 + .10 * Math.max(poseWeight, jump?.extension || 0);
    const reach = (leg.upperLength + leg.lowerLength) * maxStretch * (1 - .003 * Math.max(poseWeight, sit, tuck));
    const dx = leg.target.x - leg.currentHip.x, dy = leg.target.y - leg.currentHip.y;
    const zReach = Math.sqrt(Math.max(.000001, reach * reach - dx * dx - dy * dy));
    leg.target.z = clamp(leg.target.z, leg.currentHip.z - zReach, leg.currentHip.z + zReach);
    leg.pitch = pitch;
    leg.grounded = p < stance;
    leg.phase = p;
    leg.maxStretch = maxStretch;
    const kneeForward = Math.max(poseWeight, sit, tuck, jump?.kneeForward || 0);
    solveLeg(leg, kneeForward, pitch, maxStretch);
    if (jumpGrounded && (poseWeight < .01 || leg.grounded) && leg.soleSamples.length) {
      // Deep cartoon loading deforms mixed calf/shoe weights. Correct against
      // those real vertices here; rigid sole estimates alone can hover a heel.
      for (let iteration = 0; iteration < 2; iteration++) {
        root.updateWorldMatrix(true, true); root.updateMatrixWorld(true);
        let floor = Infinity;
        for (const { mesh, indices } of leg.soleSamples) {
          mesh.skeleton.update();
          for (const index of indices) {
            mesh.getVertexPosition(index, solePoint); mesh.localToWorld(solePoint); root.worldToLocal(solePoint);
            floor = Math.min(floor, solePoint.y);
          }
        }
        const correction = clamp(leg.a.y + leg.soleFloor - floor, -.020, .020);
        if (Math.abs(correction) < .0003) break;
        leg.target.y += correction;
        solveLeg(leg, kneeForward, pitch, maxStretch);
      }
    }
  }
  function beginStop() {
    // Recover the foot already in swing first, leaving its support partner
    // planted. Returning both ankles by fading the stride slides both shoes.
    const order = [...legs].sort((a, b) => Number(a.grounded) - Number(b.grounded)
      || b.phase - a.phase);
    const inFlight = order.every(leg => !leg.grounded);
    const duration = .18;
    return {
      elapsed: 0, recoverTime: inFlight ? .22 : duration * order.length,
      intensity: weight * mix(.48, 1, runWeight),
      position: hips.position.clone(), quaternion: hips.quaternion.clone(),
      // During a running flight, shorten the recovery arc and bring the
      // leading shoe down first while its partner is still clearing the sand.
      legs: order.map((leg, index) => ({
        leg, start: localPosition(leg.foot), pitch: leg.pitch || 0,
        duration: inFlight && !index ? .105 : duration,
        delay: index * (inFlight ? .04 : duration),
        lift: Math.min(inFlight ? .018 : .035, shortest * .085),
      })),
    };
  }
  function placeRecoveringLeg(item) {
    const { leg } = item;
    const t = clamp((stop.elapsed - item.delay) / item.duration, 0, 1);
    const ease = t * t * t * (t * (t * 6 - 15) + 10);
    const pitch = mix(item.pitch, 0, ease);
    leg.target.copy(item.start).lerp(leg.a, ease);
    // A short recovery step has a clear airborne arc; the other shoe remains
    // at its captured contact until it is this shoe's turn to recover.
    leg.target.y += Math.sin(Math.PI * t) ** 2 * item.lift;
    const cosine = Math.cos(pitch), sine = Math.sin(pitch);
    let supportY = Infinity;
    for (const point of leg.sole) supportY = Math.min(supportY, point.y * cosine - point.z * sine);
    leg.target.y = Math.max(leg.target.y, leg.a.y + leg.soleFloor - supportY);
    const release = smooth((stop.elapsed - stop.recoverTime) / STOP_RELEASE);
    solveLeg(leg, 1 - release, pitch, leg.maxStretch || 1);
  }
  function poseArms({
    walk = 0, sit = 0, jump = 0, run = 0, jumpCurve, armSwing = 0, forearmSwing = 0,
    breath = 0, follow, brake = 0,
  } = {}) {
    for (const arm of arms) {
      const resting = (1 - walk) * (1 - sit) * (1 - jump);
      const swing = armSwing * arm.sign;
      rotate(arm.shoulder, UP, -armSwing * .11 * walk);
      rotate(arm.shoulder, FORWARD, arm.sign * (.016 * breath - .035 * jump));
      // Allow the mittens to pass outside the wide shirt and shorts. The
      // forearm folds inward only once the hand has swung ahead of the body.
      const armZ = swing * walk + .85 * (jumpCurve?.armSwing || 0) + brake;
      const reach = smooth((armZ - .15) / .64);
      direction.set(arm.sign * (.68 + .10 * run - .20 * reach), -1 + jump * .35, armZ + .035 * breath).normalize();
      direction.lerp(arm.seatedUpper, sit).normalize();
      root.worldToLocal(arm.upper.getWorldPosition(base));
      desired.copy(base).add(direction);
      pointBoneAt(arm.upper, arm.lower, desired);
      if (arm.hand) {
        const lift = Math.max(0, jumpCurve?.armSwing || 0);
        const armY = mix(-.95, -.35, run) + lift * .75;
        const elbowZ = mix(.25, .8, run) + forearmSwing * arm.sign * walk + lift * .95
          + (follow?.elbow || 0) + .05 * breath * resting + .55 * brake;
        direction.set(arm.sign * (.45 - .30 * reach), armY, elbowZ).normalize();
        direction.lerp(arm.seatedLower, sit).normalize();
        root.worldToLocal(arm.lower.getWorldPosition(base));
        desired.copy(base).add(direction);
        pointBoneAt(arm.lower, arm.hand, desired);
        rotate(arm.hand, SIDE, -.07 * sit - .05 * jump + (follow?.wrist || 0) - .12 * arm.sign * forearmSwing * walk);
      }
    }
  }
  function poseSled(motion, reduced) {
    const pose = chibiSledPose(motion, reduced);
    restore(); root.updateWorldMatrix(true, true);
    if (!hips || !hipRest) return;
    const sit = pose.seated, hipHeight = Math.min(hipRest.y, SLED_SEAT_HEIGHT + .205);
    moveHips(-pose.lean * .11, (hipHeight - hipRest.y) * sit - pose.push * .024, pose.hipZ);
    rotate(hips, SIDE, pose.pitch * .37);
    rotate(hips, FORWARD, pose.lean * .30);
    for (const bone of spine) {
      rotate(bone, SIDE, pose.pitch * .21);
      rotate(bone, FORWARD, pose.lean * .24);
    }
    rotate(head, SIDE, -pose.pitch * .46);
    rotate(head, FORWARD, -pose.lean * .15);
    for (const leg of legs) {
      const pushing = leg.offset ? pose.push : 0;
      const feetOnDeck = leg.offset ? pose.leadingFoot : pose.trailingFoot;
      const dismountOffset = motion.phase === 'stand' && Number.isFinite(motion.boardX - motion.x) ? (motion.x - motion.boardX) * feetOnDeck : 0;
      const sign = Math.sign(leg.h.x - hipRest.x);
      const pitch = .25 * pushing;
      leg.target.copy(leg.a);
      leg.target.x = mix(leg.a.x, leg.h.x + sign * .025, feetOnDeck) + sign * .22 * pushing + dismountOffset;
      leg.target.z = mix(leg.a.z, leg.h.z + leg.upperLength * 1.16, feetOnDeck) - .24 * pushing;
      const rocker = Math.min(...leg.sole.map(point => point.y * Math.cos(pitch) - point.z * Math.sin(pitch)));
      leg.target.y += SLED_DECK_HEIGHT * feetOnDeck * (1 - pushing) + leg.soleFloor - rocker;
      solveLeg(leg, Math.max(sit, feetOnDeck), pitch, 1.015);
    }
    poseArms();
    for (const arm of arms) {
      if (!arm.hand || !pose.handsOnGrips) continue;
      const shoulder = localPosition(arm.upper), elbow = localPosition(arm.lower), hand = localPosition(arm.hand);
      const upper = shoulder.distanceTo(elbow), lower = elbow.distanceTo(hand);
      if (upper < .001 || lower < .001) continue;
      const target = hand.lerp(new Vector3(arm.sign * SLED_GRIP_X, SLED_GRIP_Y, SLED_GRIP_Z), pose.handsOnGrips);
      const aim = target.clone().sub(shoulder), reach = clamp(aim.length(), Math.abs(upper - lower) + .00001, upper + lower - .00001);
      aim.normalize();
      const plane = new Vector3(arm.sign * .67, -.78, -.30);
      plane.addScaledVector(aim, -plane.dot(aim)).normalize();
      const along = (upper ** 2 - lower ** 2 + reach ** 2) / (2 * reach);
      elbow.copy(shoulder).addScaledVector(aim, along).addScaledVector(plane, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)));
      pointBoneAt(arm.upper, arm.lower, elbow);
      pointBoneAt(arm.lower, arm.hand, target.copy(shoulder).addScaledVector(aim, reach));
      rotate(arm.hand, SIDE, -.15 * pose.handsOnGrips);
    }
  }
  function weightedSoleY(leg) {
    root.updateWorldMatrix(true, true); root.updateMatrixWorld(true);
    let floor = Infinity;
    for (const { mesh, indices } of leg.soleSamples) {
      mesh.skeleton.update();
      for (const index of indices) {
        mesh.getVertexPosition(index, solePoint); mesh.localToWorld(solePoint); root.worldToLocal(solePoint);
        floor = Math.min(floor, solePoint.y);
      }
    }
    return floor;
  }
  function blendArmDirection(bone, child, values, amount, initial = null) {
    root.worldToLocal(bone.getWorldPosition(base));
    if (initial) current.copy(initial);
    else { root.worldToLocal(child.getWorldPosition(current)); current.sub(base).normalize(); }
    desired.fromArray(values).normalize();
    qDelta.setFromUnitVectors(current, desired); qCurrent.identity().slerp(qDelta, amount);
    direction.copy(current).applyQuaternion(qCurrent);
    desired.copy(base).add(direction); pointBoneAt(bone, child, desired);
  }
  function clearEmoteHand(arm, influence) {
    if (!arm.hand) return;
    const shoulder = localPosition(arm.upper), elbow = localPosition(arm.lower), hand = localPosition(arm.hand);
    if (hand.y > shoulder.y + .04 || hand.y < hipRest.y - .20) return;
    // The real mitten extends behind its bone. Route low hands around the
    // shirt/shorts before gathering them in front; a direct angular blend
    // between two clear endpoints can otherwise cut through the clothing.
    const side = Math.abs(hand.x - hipRest.x) / .34;
    if (side >= 1) return;
    const front = .035 + .30 * Math.sqrt(1 - side * side) + .01;
    if (hand.z >= front) return;
    const target = hand.clone(); target.z = mix(hand.z, front, smooth(influence / .15));
    const upperLength = shoulder.distanceTo(elbow), lowerLength = elbow.distanceTo(hand);
    const axis = target.clone().sub(shoulder), length = Math.min(axis.length(), upperLength + lowerLength - .00001);
    axis.normalize(); target.copy(shoulder).addScaledVector(axis, length);
    const along = (upperLength ** 2 - lowerLength ** 2 + length ** 2) / (2 * length);
    const plane = elbow.clone().sub(shoulder).addScaledVector(axis, -elbow.clone().sub(shoulder).dot(axis));
    if (plane.lengthSq() < .000001) plane.set(arm.sign, 0, 0).addScaledVector(axis, -arm.sign * axis.x);
    const knee = shoulder.clone().addScaledVector(axis, along).addScaledVector(plane.normalize(), Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2)));
    const wrist = arm.hand.getWorldQuaternion(new Quaternion());
    pointBoneAt(arm.upper, arm.lower, knee); pointBoneAt(arm.lower, arm.hand, target);
    arm.hand.parent.getWorldQuaternion(qParent).invert();
    arm.hand.quaternion.copy(qParent).multiply(wrist).normalize(); arm.hand.updateWorldMatrix(false, true);
  }
  // Sample the real mitten skin, rather than assuming the wrist bone is its center.
  const petPalmSamples = [];
  visual.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const indices=mesh.geometry.attributes.skinIndex, weights=mesh.geometry.attributes.skinWeight;
    if (!indices || !weights) return;
    const handIndex=mesh.skeleton.bones.findIndex(bone => bone === named('RightHand'));
    const selected=[];
    for (let i=0;i<indices.count;i++) {
      let influence=0; for(let j=0;j<4;j++) if(indices.array[i*4+j]===handIndex) influence+=weights.array[i*4+j];
      if(influence>=.75) selected.push(i);
    }
    const stride=Math.max(1,Math.ceil(selected.length/64));
    for(let i=0;i<selected.length;i+=stride) petPalmSamples.push({mesh,index:selected[i]});
  });
  const pickupPalm=new Object3D();pickupPalm.name='OseyPickupPalm';
  const pickupHand=named('RightHand');
  if(pickupHand){
    const points=[];for(const sample of petPalmSamples)points.push(pickupHand.worldToLocal(sample.mesh.localToWorld(sample.mesh.getVertexPosition(sample.index,new Vector3()))));
    if(points.length)pickupPalm.position.copy(points.reduce((sum,p)=>sum.add(p),new Vector3()).multiplyScalar(1/points.length));
    pickupHand.add(pickupPalm);
  }
  function reachPetForehead(amount, goal=[-.10,.65,.60]) {
    const arm=arms.find(item=>item.sign<0);
    if(!arm?.hand || !petPalmSamples.length || amount<.0001) return;
    const palm=new Vector3();
    for(const sample of petPalmSamples) palm.add(root.worldToLocal(sample.mesh.localToWorld(sample.mesh.getVertexPosition(sample.index,new Vector3()))));
    palm.multiplyScalar(1/petPalmSamples.length);
    const shoulder=localPosition(arm.upper), elbow=localPosition(arm.lower), hand=localPosition(arm.hand);
    const target=hand.clone().add(new Vector3(...goal).sub(palm).multiplyScalar(amount));
    const upperLength=shoulder.distanceTo(elbow), lowerLength=elbow.distanceTo(hand);
    const axis=target.clone().sub(shoulder), length=Math.min(axis.length(),upperLength+lowerLength-.00001);
    if(length<.00001)return;
    axis.normalize();target.copy(shoulder).addScaledVector(axis,length);
    const along=(upperLength**2-lowerLength**2+length**2)/(2*length);
    const plane=elbow.clone().sub(shoulder);plane.addScaledVector(axis,-plane.dot(axis));
    if(plane.lengthSq()<.000001)plane.set(-1,0,0).addScaledVector(axis,axis.x);
    const bendPoint=shoulder.clone().addScaledVector(axis,along).addScaledVector(plane.normalize(),Math.sqrt(Math.max(0,upperLength**2-along**2)));
    const wrist=arm.hand.getWorldQuaternion(new Quaternion());
    pointBoneAt(arm.upper,arm.lower,bendPoint);pointBoneAt(arm.lower,arm.hand,target);
    arm.hand.parent.getWorldQuaternion(qParent).invert();arm.hand.quaternion.copy(qParent).multiply(wrist).normalize();arm.hand.updateWorldMatrix(false,true);
  }
  function applyEmote(pose, amount, stamp) {
    if (!pose || amount < .0001 || !hips) return;
    // Keep the animation underneath as the support pose. The same anchors
    // survive the brief emote release into a walk, jump, or seat transition.
    const support = legs.map(leg => {
      const h = localPosition(leg.upper), k = localPosition(leg.lower), target = localPosition(leg.foot);
      const axis = target.clone().sub(h).normalize(), plane = k.sub(h);
      plane.addScaledVector(axis, -plane.dot(axis));
      if (plane.lengthSq() < .000001) plane.copy(leg.bend);
      return { leg, target, plane: plane.normalize(), floor: weightedSoleY(leg) };
    });
    const hip = localPosition(hips);
    moveHips(hip.x - hipRest.x + pose.hips[0] * amount, hip.y - hipRest.y + pose.hips[1] * amount, hip.z - hipRest.z + pose.hips[2] * amount);
    rotate(hips, UP, pose.hipYaw * amount);
    rotate(hips, SIDE, pose.torsoPitch * .25 * amount); rotate(hips, FORWARD, pose.torsoRoll * .25 * amount);
    for (const bone of spine) {
      rotate(bone, SIDE, pose.torsoPitch * .25 * amount); rotate(bone, FORWARD, pose.torsoRoll * .25 * amount);
      rotate(bone, UP, pose.torsoTwist / Math.max(1, spine.length) * amount);
    }
    rotate(head, SIDE, pose.headPitch * amount); rotate(head, FORWARD, pose.headRoll * amount); rotate(head, UP, pose.headYaw * amount);
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i], target = pose.arms[arm.sign > 0 ? 0 : 1];
      rotate(arm.shoulder, FORWARD, -arm.sign * pose.shoulderDrop * amount);
      if (arm.shoulder && pose.shoulderLift) {
        worldTarget.copy(localPosition(arm.shoulder)); worldTarget.y += pose.shoulderLift * amount; worldTarget.applyMatrix4(root.matrixWorld);
        arm.shoulder.position.copy(arm.shoulder.parent.worldToLocal(worldTarget)); arm.shoulder.updateWorldMatrix(false, true);
      }
      if (!target) continue;
      const influence = amount * (target.weight ?? 1);
      // Capture the support forearm before rotating its parent. Otherwise the
      // upper arm drags the starting direction through the head/palms and the
      // second blend compounds that rotation during entry and release.
      const lowerStart = arm.hand ? localPosition(arm.hand).sub(localPosition(arm.lower)).normalize() : null;
      blendArmDirection(arm.upper, arm.lower, target.upper, influence);
      if (arm.hand) { blendArmDirection(arm.lower, arm.hand, target.lower, influence, lowerStart); rotate(arm.hand, FORWARD, target.wrist * influence); clearEmoteHand(arm, influence); }
    }
    if (pose.id === 'pet') reachPetForehead(amount * (pose.arms[1]?.weight || 0));
    if (pose.id === 'pickup') {for(let i=0;i<3;i++)reachPetForehead(amount*pose.reach,pose.target);}
    for (const item of support) {
      const { leg } = item, lift = stamp ? pose.feet[leg.offset ? 1 : 0] * amount : 0;
      leg.target.copy(item.target); leg.target.y += lift;
      const pitch = leg.pitch || 0, maxStretch = Math.max(1 + .04 * amount, leg.maxStretch || 1);
      solveLeg(leg, amount, pitch, maxStretch, item.plane);
      if (!Number.isFinite(item.floor)) continue;
      for (let iteration = 0; iteration < 2; iteration++) {
        const correction = clamp(item.floor + lift - weightedSoleY(leg), -.020, .020);
        if (Math.abs(correction) < .0003) break;
        leg.target.y += correction; solveLeg(leg, amount, pitch, maxStretch, item.plane);
      }
    }
  }
  const mining = createChibiMining(root, visual, { localPosition, pointBoneAt });
  let displayedPickup=null,pickupRelease=null,displayedMining = null, miningRelease = null, displayedPet = null, petRelease = null, displayedSkipping = null, skippingRelease = null;
  return {
    animate(elapsed, moving, reduced, motion = {}) {
      if (disposed) return;
      const now = Number.isFinite(elapsed) ? elapsed : lastTime ?? 0;
      const dt = Number.isFinite(motion.dt) ? clamp(motion.dt, 0, .25) : lastTime === null ? 0 : clamp(now - lastTime, 0, .25);
      lastTime = now;
      if (motion.sled) {
        wasWalking = false; stop = null; weight = 0; runWeight = 0; sitWeight = 0;
        previousJumpProgress = null; previousEmote = null; displayedEmote = null; emoteTransition = null;
        displayedMining = null; miningRelease = null; displayedPickup = null; pickupRelease = null;
        displayedPet = null; petRelease = null; displayedSkipping = null; skippingRelease = null;
        poseSled(motion.sled, reduced); mining.apply(null); root.updateWorldMatrix(true, true);
        return;
      }
      const action = motion.action === 'sit' || motion.action === 'jump' || motion.action === 'emote' || motion.action === 'mine' ? motion.action : 'idle';
      const progress = action === 'emote' ? resolveEmoteProgress(motion.emote, motion.actionProgress, previousEmote, dt)
        : clamp(Number.isFinite(motion.actionProgress) ? motion.actionProgress : action === 'sit' ? 1 : 0, 0, 1);
      const emote = action === 'emote' ? sampleChibiEmote(motion.emote, progress, reduced) : null;
      if(action==='idle'&&!moving&&Number.isFinite(motion.pickupProgress)){displayedPickup=sampleChibiPickup(motion.pickupProgress);pickupRelease=null;}
      else if(displayedPickup&&dt>0){
        if(!pickupRelease)pickupRelease={weight:displayedPickup.weight,elapsed:0};
        pickupRelease.elapsed+=dt;displayedPickup={...displayedPickup,weight:pickupRelease.weight*(1-smooth(pickupRelease.elapsed/.22))};
        if(pickupRelease.elapsed>=.22){displayedPickup=null;pickupRelease=null;}
      }else{displayedPickup=null;pickupRelease=null;}
      const wantsSkipping=action==='idle'&&!moving&&Number.isFinite(motion.skippingProgress);
      if(wantsSkipping){displayedSkipping=sampleChibiSkipping(motion.skippingProgress,reduced);skippingRelease=null;}
      else if(displayedSkipping&&dt>0){
        if(!skippingRelease)skippingRelease={weight:displayedSkipping.weight,elapsed:0};
        skippingRelease.elapsed+=dt;displayedSkipping={...displayedSkipping,weight:skippingRelease.weight*(1-smooth(skippingRelease.elapsed/.14))};
        if(skippingRelease.elapsed>=.14){displayedSkipping=null;skippingRelease=null;}
      }else{displayedSkipping=null;skippingRelease=null;}
      if (action === 'idle' && !moving && !wantsSkipping && Number.isFinite(motion.petProgress)) {
        displayedPet = sampleChibiPet(motion.petProgress, reduced); petRelease = null;
      } else if (displayedPet && dt > 0) {
        if (!petRelease) petRelease = { weight:displayedPet.weight, elapsed:0 };
        petRelease.elapsed += dt;
        displayedPet = { ...displayedPet, weight:petRelease.weight * (1 - smooth(petRelease.elapsed / .16)) };
        if (petRelease.elapsed >= .16) { displayedPet = null; petRelease = null; }
      } else { displayedPet = null; petRelease = null; }
      if (action === 'mine') { displayedMining = sampleChibiMining(progress, reduced); miningRelease = null; }
      else if (displayedMining && dt > 0) {
        if (!miningRelease) miningRelease = { weight:displayedMining.weight, elapsed:0 };
        miningRelease.elapsed += dt;
        displayedMining = { ...displayedMining, weight:miningRelease.weight * (1 - smooth(miningRelease.elapsed / .18)) };
        if (miningRelease.elapsed >= .18) { displayedMining = null; miningRelease = null; }
      } else { displayedMining = null; miningRelease = null; }
      const changed = previousEmote?.id !== emote?.id;
      const restarted = emote && previousEmote?.id === emote.id && (
        (typeof motion.actionId === 'string' && motion.actionId && motion.actionId !== previousEmote.actionId)
        || progress < previousEmote.progress - .0001
        || progress > previousEmote.progress + (dt + .10) / emoteById(emote.id).duration
      );
      if (dt === 0) emoteTransition = null; // An explicit paused review seek is exact.
      else if (hasPoseFrame && (changed || restarted)) emoteTransition = { from: displayedEmote, elapsed: 0 };
      if (emoteTransition) {
        emoteTransition.elapsed += dt;
        displayedEmote = blendChibiEmotes(emoteTransition.from, emote, smooth(emoteTransition.elapsed / .15));
        if (emoteTransition.elapsed >= .15) emoteTransition = null;
      } else displayedEmote = emote;
      previousEmote = emote ? { id: emote.id, progress, actionId: motion.actionId } : null;
      hasPoseFrame = true;
      const jumpStep = action === 'jump' && previousJumpProgress !== null ? progress - previousJumpProgress : 0;
      const speed = Number.isFinite(motion.speed) ? Math.max(0, motion.speed) : 1;
      const distance = Number.isFinite(motion.distance) ? Math.max(0, motion.distance) : moving ? dt * speed : 0;
      // Keep the distance clock through a moving jump. Freezing it and fading
      // to neutral left grounded shoes riding the actor until action end.
      const walking = moving && (action === 'idle' || action === 'jump') && !reduced;
      const travelSign = motion.backward === true ? -1 : 1;
      const careful = motion.careful === true || motion.backward === true;
      const previousPhase = phase;
      const canSettle = action === 'idle' || action === 'emote' || action === 'jump' && progress >= JUMP_LANDING;
      const releasedInFlight = action === 'jump' && progress >= JUMP_LANDING && (previousJumpProgress ?? 0) < JUMP_LANDING && weight > .001;
      if (!walking && (wasWalking || releasedInFlight) && canSettle && !reduced && hips) stop = beginStop();
      if (walking || !canSettle || reduced) stop = null;
      wasWalking = walking;
      if (stop) {
        stop.elapsed += dt;
        if (stop.elapsed >= stop.recoverTime + STOP_RELEASE) stop = null;
      }
      const runTarget = walking && motion.running === true ? 1 : 0;
      runWeight = reduced ? 0 : mix(runWeight, runTarget, 1 - Math.exp(-dt / .15));
      if (Math.abs(runWeight - runTarget) < .0001) runWeight = runTarget;
      if (walking) {
        const phaseStep = distance / mix(careful ? carefulWalkDistance : walkDistance, careful ? carefulRunDistance : runDistance, runWeight);
        phase = (phase + phaseStep) % 1;
        const stance = mix(WALK_STANCE, RUN_STANCE, runWeight);
        const alignStart = JUMP_LANDING - .18;
        if (action === 'jump' && stance < .5 && progress >= alignStart && (progress < JUMP_LANDING || (previousJumpProgress ?? 0) < JUMP_LANDING)) {
          // A run has intervals with neither shoe down. During late flight
          // only, guide a predicted aerial landing into the next stance. Once
          // grounded, phase again advances strictly with travel distance.
          const projected = phase + (jumpStep > 0 ? phaseStep * Math.max(0, JUMP_LANDING - progress) / jumpStep : 0);
          const p = projected % 1;
          if (p >= stance && (p + .5) % 1 >= stance) {
            const correction = Math.ceil(projected * 2) / 2 - projected;
            phase = (phase + correction * (progress >= JUMP_LANDING ? 1 : smooth((progress - alignStart) / .18))) % 1;
          }
        }
      }
      previousJumpProgress = action === 'jump' ? progress : null;
      const target = walking ? 1 : 0;
      weight = reduced ? 0 : mix(weight, target, 1 - Math.exp(-dt / .085));
      if (Math.abs(target - weight) < .0001) weight = target;
      // The world supplies sit-in progress. Retain a short release blend on standing.
      if (action === 'sit') sitWeight = smooth(progress);
      else { sitWeight *= Math.exp(-dt / .075); if (sitWeight < .0001) sitWeight = 0; }
      turnWeight = mix(turnWeight, clamp(Number.isFinite(motion.turn) ? motion.turn : 0, -3, 3), 1 - Math.exp(-dt / .12));
      if (reduced) turnWeight = 0;
      // A cancelled swing yields its weight to the next pose; two full
      // torso/arm actions must not be added on top of one another.
      const miningWeight=displayedMining?.weight||0;
      const skippingWeight=(displayedSkipping?.weight||0)*(1-miningWeight);
      const petWeight = (displayedPet?.weight || 0) * (1 - miningWeight-skippingWeight);
      const pickupWeight=(displayedPickup?.weight||0)*(1-miningWeight-skippingWeight-petWeight);
      const receivingWeight = 1 - miningWeight-skippingWeight-petWeight-pickupWeight;
      const locomotion = smooth(weight) * (1 - sitWeight) * receivingWeight;
      const sit = sitWeight * receivingWeight;
      // Bring the chest over the feet while loading/unloading the seat. The
      // bell vanishes at both endpoints, preserving the calibrated contact.
      const seatTransfer = 4 * sit * (1 - sit);
      // Hands reach the thighs before the pelvis settles, and retain that
      // support through the first part of the reverse standing motion.
      const armSit = smooth(Math.min(1, sit * 1.25));
      // Explicit game-hop poses keep a forward knee plane from loading through
      // impact; the rig's splayed bind plane is used only at straight rest.
      const jumpCurve = action === 'jump' ? sampleJumpPose(progress) : null;
      if (jumpCurve && receivingWeight < 1) for (const key of Object.keys(jumpCurve)) jumpCurve[key] *= receivingWeight;
      const airborne = jumpCurve ? clamp(jumpCurve.tuck / .65, 0, 1) : 0;
      const walk = locomotion * (1 - airborne);
      const stroll = clips.walk(phase), run = clips.run(phase);
      const shift = mix(stroll.shift, run.shift, runWeight);
      const pelvis = mix(stroll.pelvis, run.pelvis, runWeight) * travelSign;
      const chest = mix(stroll.chest, run.chest, runWeight) * travelSign;
      const armSwing = mix(stroll.arm, run.arm, runWeight) * travelSign;
      const forearmSwing = mix(stroll.forearm, run.forearm, runWeight) * travelSign;
      // Fade a glance through the first step and through the edges of a hop.
      // Cutting idle on the input event turns the head in a single frame.
      const idleEnvelope = action === 'idle' || action === 'sit' ? 1
        : action === 'jump' ? 1 - smooth(Math.min(progress, 1 - progress) / .12) : 0;
      const release = stop ? smooth((stop.elapsed - stop.recoverTime) / STOP_RELEASE) : 1;
      const idleWeight = reduced ? 0 : idleEnvelope * (1 - locomotion) * (1 - sit) * receivingWeight * release;
      const idle = idleWeight > 0 ? clips.idle(now) : null;
      const breath = (idle?.breath || 0) * idleWeight;
      const look = (idle?.look || 0) * idleWeight;
      const follow = jumpCurve && !reduced ? clips.jump(progress, receivingWeight) : null;
      const settle = stop ? clips.stop(stop.elapsed / (stop.recoverTime + STOP_RELEASE)) : null;
      const braking = stop ? stop.intensity * receivingWeight : 0;
      const brakeLean = (settle?.lean || 0) * braking;
      restore(); root.updateWorldMatrix(true, true);
      if (!hips || !hipRest) return;
      const seat = Number.isFinite(motion.seatHeight) ? clamp(motion.seatHeight, .2, .9) : .28;
      const sitPelvis = seat + .24;
      const walkDrop = careful ? -hipDrop + bobHeight * Math.cos(phase * TAU * 2) : stroll.height;
      let launchRise = 0;
      if (jumpCurve?.extension) {
        const c = Math.cos(jumpCurve.toePitch), s = Math.sin(jumpCurve.toePitch);
        for (const leg of legs) launchRise += leg.soleFloor - Math.min(...leg.sole.map(point => point.y * c - point.z * s));
        launchRise = launchRise / Math.max(1, legs.length) + shortest * .015;
      }
      const drop = mix(walkDrop, run.height, runWeight) * walk
        + (jumpCurve ? -shortest * .23 * jumpCurve.compression + launchRise * jumpCurve.extension : 0);
      if (!stop) {
        moveHips(shift * walk, mix(drop, sitPelvis - hipRest.y, sit), 0);
        rotate(hips, UP, pelvis * walk);
        rotate(hips, FORWARD, (1.7 * shift - turnWeight * .016) * walk);
        rotate(hips, SIDE, mix(.025, .13, runWeight) * walk * travelSign + .35 * (jumpCurve?.torsoLean || 0) - .045 * sit + .015 * seatTransfer);
      } else {
        // Hold the support height through the steps; rising early would put
        // a captured ankle beyond the short leg's reach and drag its sole.
        hips.position.copy(stop.position).lerp(hipBind.position, release);
        hips.quaternion.copy(stop.quaternion).slerp(hipBind.quaternion, release);
        hips.updateWorldMatrix(false, true);
      }
      // Counter-rotate the rib cage relative to the pelvis. Distribute
      // over the actual spine chain (the fallback only has one joint).
      for (const bone of spine) {
        rotate(bone, UP, ((chest - pelvis) * walk + .18 * look) / spine.length);
        rotate(bone, FORWARD, ((-4.6 * shift - turnWeight * .036) * walk + (idle?.tilt || 0) * idleWeight) / spine.length);
        rotate(bone, SIDE, (-.036 * walk - .054 * breath + .66 * (jumpCurve?.torsoLean || 0)
          + .12 * sit + .075 * seatTransfer + brakeLean) / spine.length);
      }
      rotate(neck, UP, -.30 * chest * walk + turnWeight * .02 + .32 * look);
      rotate(head, UP, -.45 * chest * walk + turnWeight * .025 + .5 * look);
      rotate(head, SIDE, mix(stroll.nod, run.nod, runWeight) * walk + .018 * breath - .35 * (jumpCurve?.torsoLean || 0)
        + .025 * sit + (idle?.chin || 0) * idleWeight + (follow?.chin || 0) + (settle?.chin || 0) * braking);
      rotate(head, FORWARD, 1.8 * shift * walk);
      if (stop) for (const item of stop.legs) placeRecoveringLeg(item);
      else for (const leg of legs) placeWalkingLeg(leg, walk, sit, airborne, runWeight, travelSign, careful, jumpCurve, jumpCurve && (progress <= JUMP_TAKEOFF || progress >= JUMP_LANDING));
      poseArms({
        walk, sit: armSit, jump: airborne, run: runWeight, jumpCurve, armSwing, forearmSwing,
        breath, follow, brake: (settle?.arm || 0) * braking,
      });
      if (displayedEmote) applyEmote(displayedEmote, displayedEmote.weight * receivingWeight, action === 'emote');
      if (displayedPet) applyEmote(displayedPet, petWeight, false);
      if (displayedSkipping) applyEmote(displayedSkipping, skippingWeight, false);
      if (displayedMining) applyEmote(displayedMining, displayedMining.weight, false);
      if(displayedPickup)applyEmote(displayedPickup,pickupWeight,false);
      mining.apply(displayedMining);
      root.updateWorldMatrix(true, true);
      if (walking && (action !== 'jump' || progress >= JUMP_LANDING) && distance > 0 && typeof motion.onFootstep === 'function') {
        for (const leg of legs) {
          const before = (previousPhase + leg.offset) % 1;
          const after = (phase + leg.offset) % 1;
          if (after >= before) continue;
          // The phase crosses zero only when this shoe enters stance. Changes
          // to stance duration during a walk/run blend are not new contacts.
          try { motion.onFootstep({ foot: leg.offset ? 'right' : 'left', running: runWeight > .5, strength: mix(.62, 1, runWeight) }); }
          catch { /* Audio is optional and must never interrupt posing. */ }
        }
      }
    },
    dispose() { if (disposed) return; disposed = true; mining.dispose(); pickupPalm.removeFromParent(); restore(); root.updateWorldMatrix(true, true); },
  };
}
