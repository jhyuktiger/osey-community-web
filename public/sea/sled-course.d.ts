import type { HarborPoint } from './harbor-layout.js';

export const SLED_COURSE: Readonly<{
  id: 'moonlight-dune'; start: Readonly<HarborPoint>; approach: Readonly<HarborPoint>;
  finish: Readonly<HarborPoint>;
}>;
export type SledRideOrigin = HarborPoint & { rotation: number };
export type SledDirection = -1 | 0 | 1;
export type SledRideSample = {
  x: number; z: number; rotation: number; pitch: number; lean: number;
  phase: 'board' | 'push' | 'slide' | 'brake' | 'stand' | 'done';
  progress: number; seat: number; velocity: number; boardX: number; boardZ: number;
};
export const SLED_SLOPE: Readonly<{ minX: number; maxX: number; finishZ: number }>;
export const SLED_DECK_BACK_Z: number;
export function sledDownhillGrade(x: number, z: number): number;
export function duneTerrainHeight(x: number, z: number): number;
export function isNearSledStart(point: HarborPoint): boolean;
