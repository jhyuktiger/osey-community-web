import type { SledRace, SledRaceSample } from './sled-race.js';
export type SledRecord = { courseRevision: 2; recordedAt: number; timeMs: number; riderSlot: 0 | 1; race: SledRace };
export type SledGhost = { token: string; expiresAt: number; record: SledRecord };
export type SledChallenge = SledGhost & { isOwner: boolean };
export function isSledChallengeToken(value: unknown): value is string;
export function readSledRecord(value: unknown): SledRecord | null;
export function readSledChallenge(value: unknown): SledChallenge | null;
export function sampleSledGhost(ghost: unknown, elapsedMs: number): SledRaceSample | null;
