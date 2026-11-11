import { sampleSkippingReplay } from './skipping-rules.js';

export function isSkippingChallengeToken(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

/** Keep only the fields needed to show the score and replay the original flight. */
export function readChallengeThrow(value) {
  if (!value || ![1, 2].includes(value.version) || !sampleSkippingReplay(value, 0)) return null;
  if (!Number.isInteger(value.seed) || value.seed < 0 || value.seed > 0xffffffff ||
      !['perfect', 'great', 'good', 'soft'].includes(value.quality)) return null;
  const { version, spot: { id, x, z, rotation }, aim, power, angle, spin, seed, distance, bounces, duration, quality } = value;
  return {
    version, spot: { id, x, z, rotation }, aim, power, ...(version === 2 ? { angle, spin } : {}),
    seed, distance, bounces, duration, quality,
  };
}

export function readSkippingChallenge(value) {
  if (!value || !isSkippingChallengeToken(value.token) || !Number.isSafeInteger(value.expiresAt)) return null;
  const original = readChallengeThrow(value.original);
  const response = readChallengeThrow(value.response);
  if (!original || (value.response != null && !response) ||
      (response && (response.seed !== original.seed || response.version !== original.version))) return null;
  return {
    token: value.token,
    expiresAt: value.expiresAt,
    original,
    response,
    isOwner: value.isOwner === true,
    canAttempt: value.canAttempt === true && value.isOwner !== true && !response,
  };
}
