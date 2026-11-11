import type { SkippingResult } from './skipping-rules.js';

export type SkippingChallengeThrow = Pick<SkippingResult,
  'version' | 'spot' | 'aim' | 'power' | 'angle' | 'spin' | 'seed' | 'distance' | 'bounces' | 'duration' | 'quality'>;
export type SkippingChallenge = {
  token: string;
  expiresAt: number;
  original: SkippingChallengeThrow;
  response: SkippingChallengeThrow | null;
  isOwner: boolean;
  canAttempt: boolean;
};

export function isSkippingChallengeToken(value: unknown): value is string;
export function readChallengeThrow(value: unknown): SkippingChallengeThrow | null;
export function readSkippingChallenge(value: unknown): SkippingChallenge | null;
