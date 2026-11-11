import { MINING_INSTALLATION } from './mining-rules.js';

export const BLOCK_VERIFICATION_NODES = Object.freeze([
  { id: 'node-7', label: 'A' },
  { id: 'node-3', label: 'B' },
].map(({ id, label }) => {
  const node = MINING_INSTALLATION.nodes.find(item => item.id === id);
  return Object.freeze({
    ...node, label, interactionRadius: 1.65,
    approach: Object.freeze({ x: node.x, z: node.z + (label === 'A' ? 1.1 : -1.1) }),
  });
}));

export function blockVerificationNode(nodeId) {
  return BLOCK_VERIFICATION_NODES.find(node => node.id === nodeId);
}

export function nearbyBlockVerificationNode(position) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return;
  return BLOCK_VERIFICATION_NODES.find(node => Math.hypot(position.x - node.x, position.z - node.z) <= node.interactionRadius);
}

export function readBlockVerification(value) {
  if (value?.type !== 'block-verification' || !Array.isArray(value.results)) return;
  const { roundId, endsAt, results } = value;
  if (roundId === null && endsAt === 0 && !results.length) return { type: 'block-verification', roundId, endsAt, results: [] };
  if (typeof roundId !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(roundId)) return;
  if (!Number.isSafeInteger(endsAt) || endsAt <= 0 || results.length < 1 || results.length > BLOCK_VERIFICATION_NODES.length) return;
  const nodes = new Set(), players = new Set(), checked = [];
  for (const result of results) {
    const node = blockVerificationNode(result?.nodeId), playerId = result?.playerId;
    if (!node || typeof playerId !== 'string' || !/^[a-f0-9]{64}$/.test(playerId) || result.verdict !== 'valid' || nodes.has(node.id) || players.has(playerId)) return;
    nodes.add(node.id);
    players.add(playerId);
    checked.push({ nodeId: node.id, playerId, verdict: 'valid' });
  }
  return { type: 'block-verification', roundId, endsAt, results: checked };
}
