import { emoteById } from './harbor-actions.js';
import { Quaternion, Vector3 } from './vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const arm = (upper, lower, wrist = 0) => ({ upper, lower, wrist });

/** Missing legacy clocks continue the same gesture rather than replaying it. */
export function resolveEmoteProgress(id, value, previous, dt) {
  if (Number.isFinite(value)) return clamp(value);
  const definition = emoteById(id);
  return definition && previous?.id === id ? clamp(previous.progress + Math.max(0, dt) / definition.duration) : 0;
}

/** Collapse a transition to one visible pose; never stack two full overlays. */
export function blendChibiEmotes(from, to, progress) {
  const t = clamp(progress), a = (from?.weight || 0) * (1 - t), b = (to?.weight || 0) * t, weight = a + b;
  if (weight < .000001) return null;
  const scalar = key => ((from?.[key] || 0) * a + (to?.[key] || 0) * b) / weight;
  const values = key => [0, 1, 2].slice(0, key === 'feet' ? 2 : 3).map(i => ((from?.[key]?.[i] || 0) * a + (to?.[key]?.[i] || 0) * b) / weight);
  const direction = (start, end, ratio) => {
    const first = new Vector3().fromArray(start).normalize(), last = new Vector3().fromArray(end).normalize();
    const turn = new Quaternion().setFromUnitVectors(first, last);
    return first.applyQuaternion(new Quaternion().slerp(turn, ratio)).toArray();
  };
  const arms = [0, 1].map(i => {
    const first = from?.arms[i], last = to?.arms[i];
    const wa = first ? a * (first.weight ?? 1) : 0, wb = last ? b * (last.weight ?? 1) : 0, total = wa + wb;
    if (total < .000001) return null;
    return {
      upper: first && last ? direction(first.upper, last.upper, wb / total) : [...(first || last).upper],
      lower: first && last ? direction(first.lower, last.lower, wb / total) : [...(first || last).lower],
      wrist: ((first?.wrist || 0) * wa + (last?.wrist || 0) * wb) / total, weight: total / weight,
    };
  });
  const feet = values('feet'), sharedLift = Math.min(...feet);
  return { id: to?.id || from?.id, weight, hips: values('hips'), feet: feet.map(value => Math.max(0, value - sharedLift)), arms,
    ...Object.fromEntries(['hipYaw', 'torsoPitch', 'torsoRoll', 'torsoTwist', 'headPitch', 'headRoll', 'headYaw', 'shoulderDrop', 'shoulderLift'].map(key => [key, scalar(key)])),
  };
}

/** Avatar-space directions preserve each toy rig's real proportions. */
export function sampleChibiEmote(id, progress, reduced = false) {
  const emote = emoteById(id);
  if (!emote) return null;
  const p = clamp(Number.isFinite(progress) ? progress : 0), time = p * emote.duration;
  const rhythm = frequency => reduced ? 0 : Math.sin(time * TAU * frequency);
  const pose = {
    id, weight: smooth(time / .18) * smooth((emote.duration - time) / .22) * (reduced ? .58 : 1),
    hips: [0, 0, 0], hipYaw: 0, torsoPitch: 0, torsoRoll: 0, torsoTwist: 0,
    headPitch: 0, headRoll: 0, headYaw: 0, shoulderDrop: 0, shoulderLift: 0,
    feet: [0, 0], arms: [null, null],
  };
  // Short arms and the low bob haircut leave little room above the shoulder.
  // Lower/forward elbows keep the full mittens outside the head, while the
  // hands open outward or meet around the heart without crossing each other.
  if (id === 'wave') {
    const wave = rhythm(2.1);
    pose.hips[0] = -.008; pose.headRoll = -.055; pose.shoulderLift = .008;
    pose.arms[1] = arm([-.72, -.32, .64], [-.73 + .10 * wave, .58, .72], .24 * wave);
  } else if (id === 'cheer') {
    const beat = rhythm(1.8);
    pose.hips[1] = -.010 * Math.abs(beat); pose.torsoPitch = -.025;
    pose.headPitch = -.055; pose.shoulderLift = .010;
    if (!reduced) pose.feet = [.014 * Math.max(0, beat), .014 * Math.max(0, -beat)];
    pose.arms = [arm([.74, -.32, .64], [.80, .58 + .08 * beat, .72]), arm([-.74, -.32, .64], [-.80, .58 + .08 * beat, .72])];
  } else if (id === 'dance') {
    const sway = rhythm(1.25);
    pose.hips = [.022 * sway, -.010 - .004 * Math.abs(sway), 0]; pose.hipYaw = .09 * sway;
    pose.torsoRoll = .10 * sway; pose.torsoTwist = -.085 * sway; pose.headRoll = -.07 * sway;
    pose.arms = [arm([.70, -.54 + .16 * sway, .52], [.45, .24 + .30 * sway, .85]), arm([-.70, -.54 - .16 * sway, .52], [-.45, .24 - .30 * sway, .85])];
  } else if (id === 'laugh') {
    const chuckle = rhythm(3.1);
    pose.hips[1] = -.012 - .004 * Math.abs(chuckle); pose.torsoPitch = .13 + .025 * chuckle;
    pose.headPitch = .12 + .025 * chuckle; pose.headYaw = .025 * rhythm(1.5); pose.shoulderLift = .003 * chuckle;
    pose.arms = [arm([.25, -.52, .82], [-.12, .12, .98]), arm([-.80, -.95, .75], [.10, -.25, .963])];
  } else if (id === 'heart') {
    pose.torsoPitch = .025; pose.headRoll = .08;
    pose.arms = [arm([.50, -.58, .73], [-.64, .10, .76]), arm([-.50, -.58, .73], [.64, .10, .76])];
  } else if (id === 'sad') {
    pose.hips[1] = -.014; pose.torsoPitch = .065; pose.headPitch = .16; pose.headRoll = -.04; pose.shoulderDrop = .10;
    pose.arms = [arm([.65, -.99, .08], [.43, -1, .06]), arm([-.65, -.99, .08], [-.43, -1, .06])];
  }
  return pose;
}
