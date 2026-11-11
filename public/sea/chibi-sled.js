export const SLED_DECK_HEIGHT = .105;
export const SLED_SEAT_HEIGHT = .215;
export const SLED_GRIP_X = .315;
export const SLED_GRIP_Y = .515;
export const SLED_GRIP_Z = .18;

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : 0));
const ease = value => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };

/** Actor-relative joint targets, in units of the normalized 1.75-high avatar. */
export function chibiSledPose({ phase, progress, seat, lean }, reduced) {
  const seated = clamp(seat, 0, 1);
  const p = clamp(progress, 0, 1);
  const push = phase === 'push' ? Math.sin(Math.PI * p) ** 2 : 0;
  const transfer = 4 * seated * (1 - seated);
  const handsOnGrips = phase === 'stand' ? 1 - ease(p / .48) : ease(seated * 1.28);
  return {
    seated, push, handsOnGrips,
    leadingFoot: phase === 'stand' ? 1 - ease((p - .13) / .42) : seated,
    trailingFoot: phase === 'stand' ? 1 - ease((p - .33) / .51) : seated,
    lean: clamp(lean, -.32, .32) * (reduced ? .62 : 1) * seated,
    pitch: .13 * seated + .16 * transfer + .19 * push,
    hipZ: -.045 * seated + .055 * transfer + .045 * push,
  };
}
