import type { MiningActive } from './mining-rules.js';
export type MiningState = { available: boolean; active: MiningActive | null; status: 'idle' | 'starting' | 'active' | 'finishing' | 'reward'; progress: number; phase: 'work' | 'found' | 'validate' | 'complete' };
export type MiningServerState = { available: boolean; active?: MiningActive; completedActionId?: string };
export function miningBoatFields(available: boolean, checked: boolean): { useMiningGlow?: true };
export function publicBoatEffect(boat: unknown): 'mining-glow' | undefined;
export function createMiningController(options: {
  request: (body: { action: 'start' | 'finish' | 'cancel'; actionId: string; collectCoin?: true }) => Promise<{ mining: MiningServerState }>;
  beginMining: (active: MiningActive) => boolean;
  allowRepeat?: boolean;
  endMining?: () => void;
  onChange?: (state: MiningState) => void;
  onError?: (error: Error) => void;
  onReward?: (reward: { actionId: string }) => void;
}): {
  getState(): MiningState;
  getRevision(): number;
  sync(mining?: MiningServerState, expectedRevision?: number): void;
  start(request: { actionId: string }): Promise<boolean>;
  finish(request: { actionId: string }): Promise<boolean>;
  cancel(request?: { actionId?: string }): boolean;
  progress(value: { progress: number; phase: string }): void;
};
