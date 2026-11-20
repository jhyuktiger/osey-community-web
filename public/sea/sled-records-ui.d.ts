import type { SledRecord, SledChallenge } from './sled-records.js';
export function formatSledRecordTime(value: unknown): string;
export function renderSledRecords(options: {
  body: HTMLElement; footer: HTMLElement; best?: SledRecord | null; challenge?: SledChallenge | null;
  result?: { results?: {playerId:string;timeMs:number|null;isPersonalBest?:boolean}[]; ghost?:{timeMs:number;deltaMs:number|null} } | null;
  playerId?: string; busy?: boolean; error?: string | null;
  onShare?: () => void; onStart?: () => void; onRetry?: () => void;
}): void;
