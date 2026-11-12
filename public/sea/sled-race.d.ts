import type { HarborPoint } from './harbor-layout.js';
import type { SledDirection, SledRideOrigin, SledRideSample } from './sled-course.js';
export type { SledDirection };
export type SledInput = { at: number; direction: SledDirection };
export type SledRider = {
  playerId: string;
  slot: 0 | 1;
  from: SledRideOrigin;
  start?: Readonly<HarborPoint>;
  inputs: SledInput[];
};
export type SledRace = { startedAt: number; mode: 'solo' | 'race'; courseRevision?: 1 | 2; riders: SledRider[] };
export type SledRaceSample = SledRideSample & { playerId: string; slot: 0 | 1; finishMs: number | null };
export const SLED_COURSE_REVISION: 2;
export const SLED_RACE: Readonly<{
  starts: readonly [Readonly<HarborPoint>, Readonly<HarborPoint>];
  minX: number; maxX: number; finishZ: number;
  goMs: number; pushMs: number; afterFinishMs: number; maxMs: number;
}>;
export function sampleSledRace(race: SledRace, elapsedMs: number): SledRaceSample[];
