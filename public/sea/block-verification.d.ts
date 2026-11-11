import type { HarborPoint } from './harbor-layout.js';

export type BlockVerificationNodeId = 'node-7' | 'node-3';
export type BlockVerificationNode = Readonly<HarborPoint & {
  id: BlockVerificationNodeId;
  label: 'A' | 'B';
  radius: number;
  interactionRadius: number;
  approach: Readonly<HarborPoint>;
}>;
export type BlockVerificationResult = { nodeId: BlockVerificationNodeId; playerId: string; verdict: 'valid' };
export type BlockVerification = { type: 'block-verification'; roundId: string | null; endsAt: number; results: BlockVerificationResult[] };
export const BLOCK_VERIFICATION_NODES: readonly BlockVerificationNode[];
export function blockVerificationNode(nodeId: unknown): BlockVerificationNode | undefined;
export function nearbyBlockVerificationNode(position: unknown): BlockVerificationNode | undefined;
export function readBlockVerification(value: unknown): BlockVerification | undefined;
