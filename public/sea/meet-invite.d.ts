import type { HarborObstacle, HarborPoint } from './harbor-layout.js';

export const MEET_INVITE_TTL_MS: number;
export function isMeetInviteToken(token: unknown): token is string;
export function findMeetArrival(anchor: HarborPoint, people: HarborObstacle[]): (HarborPoint & { rotation: number }) | null;
