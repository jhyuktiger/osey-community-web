import { isOnHarborSurface, isStandable, PLAYER_CLEARANCE } from './harbor-layout.js';

export const MEET_INVITE_TTL_MS = 15 * 60 * 1000;

export function isMeetInviteToken(token) {
  return typeof token === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token);
}

/** Keep the landing local to the shared spot, including if the host moved away. */
export function findMeetArrival(anchor, people) {
  if (!isOnHarborSurface(anchor.x, anchor.z)) return null;
  for (const radius of [PLAYER_CLEARANCE + .04, 1.65, 2, 2.4, 2.8]) {
    for (let step = 0; step < 24; step++) {
      const angle = step * Math.PI / 12;
      const x = anchor.x + Math.cos(angle) * radius, z = anchor.z + Math.sin(angle) * radius;
      if (!isStandable(x, z, people)) continue;
      // Keep the two spots on one stretch of surface, including at the dock.
      // A seated host may be inside a bench collider.
      const count = Math.ceil(radius / .24);
      if (Array.from({ length: count - 1 }, (_, index) => (index + 1) / count)
        .some(t => !isOnHarborSurface(anchor.x + (x - anchor.x) * t, anchor.z + (z - anchor.z) * t))) continue;
      const rotation = (Math.atan2(anchor.x - x, anchor.z - z) + 2 * Math.PI) % (2 * Math.PI);
      return { x, z, rotation };
    }
  }
  return null;
}
