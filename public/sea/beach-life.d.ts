import type {CompanionId,CompanionAsset,CompanionRig} from './beach-companion-assets.js';
export type BeachLifeId = 'volleyball' | 'dog' | 'crab' | 'sandcastle' | 'bonfire';
export type BeachLifeAction = 'kick' | 'pet' | 'greet' | 'build' | 'warm';
export type BeachLifeEvent = { type: 'beach-life'; id: BeachLifeId; action: BeachLifeAction; actionId: string; at: number; x: number; z: number; rotation: number; endX?:number; endZ?:number; playerId?: string; stage?:number };
export type BeachLifeAnchor = Readonly<{ id: BeachLifeId; action: BeachLifeAction; x: number; z: number; radius: number; obstacle?: number }>;
export const BEACH_LIFE_COPY: Readonly<Record<BeachLifeId, Readonly<{ label: string; caption: string }>>>;
export const BEACH_LIFE_ANCHORS: readonly BeachLifeAnchor[];
export type BeachLifeSample = {id?: unknown; at?: number; x?: number; z?: number; rotation?: number;endX?:number;endZ?:number};
export type BeachLifeSampleOptions = {isStandable?: (x:number,z:number)=>boolean;reduced?:boolean;pathTime?:number};
export function beachLifePosition(id: BeachLifeId, time: number, event?: BeachLifeSample | null, options?: BeachLifeSampleOptions): {x:number;z:number};
export function beachLifePosition(id: unknown, time: number, event?: BeachLifeSample | null, options?: BeachLifeSampleOptions): {x:number;z:number} | null;
export function createBeachLife(THREE: unknown, options: {scene: unknown; groundHeightAt?: (x:number,z:number)=>number; isStandable?: (x:number,z:number)=>boolean; companionAssets?:Partial<Record<CompanionId,CompanionAsset>>; loadCompanionAsset?:(url:string,id:CompanionId,signal?:AbortSignal)=>Promise<unknown>; onCompanionReady?:(id:CompanionId,rig:CompanionRig)=>void}): {
  assetsReady:Promise<void>;
  update(time: number, dt: number, options?: Record<string,unknown>): void;
  getInteraction(position: {x:number;z:number}): {id:BeachLifeId;type:'beach-life';label:string;caption:string} | null;
  interact(id: unknown, options: {position:{x:number;z:number};rotation?:number;at?:number;actionId?:string}): BeachLifeEvent | false;
  applyAction(event: unknown): boolean;
  applyMotion(value:unknown,snapshot?:boolean):boolean;
  getTargets(): unknown[];
  getPosition(id: unknown): {x:number;y:number;z:number} | null;
  getObstacles(): {id:BeachLifeId;x:number;z:number;radius:number;physical?:boolean}[];
  dispose(): void;
};

export function beachBallRollPosition(time:number,event:{at:number;x:number;z:number},end:{x:number;z:number}):{x:number;z:number};
