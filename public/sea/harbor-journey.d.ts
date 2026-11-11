import type { QuickPhraseId } from './social-actions.js';

export const HARBOR_JOURNEY_COPY: Readonly<{
  firstVisitGoal: string; invitationArrival: string; friendGoal: string;
  friendWaiting: string; friendSent: string; friendReceived: string; friendComplete: string;
}>;
export const EXPLORE_DESTINATIONS: readonly Readonly<{ id: 'dock' | 'bench' | 'shore' | 'mining'; label: string; place: string }>[];
export function createArrivalGuidance(options?: { invited?: boolean; firstVisit?: boolean }): {
  take(options?: { profileReady?: boolean }): { kind: 'invitation' | 'first-visit'; message: string } | null;
};
export const GREETING_WINDOW_SECONDS: number;
export type FriendGreetingState = {
  status: 'waiting' | 'sent' | 'received' | 'complete';
  complete: boolean; selfGreeted: boolean; friendGreeted: boolean; completedAt: number | null;
};
export type GreetingAcknowledgement = { playerId: string; phraseId: QuickPhraseId; at: number; type?: 'quick-chat' };
export function createFriendGreetingObjective(options?: {
  /** Seconds, matching the server quick-chat timestamp. */
  now?: () => number;
  onChange?: (state: FriendGreetingState) => void;
}): {
  getState(): FriendGreetingState;
  /** Update current visible membership without accepting any greeting. */
  reconcile(context: { selfId: string; knownPlayerIds: Iterable<string> }): boolean;
  observe(event: unknown, context: { selfId: string; knownPlayerIds: Iterable<string> }): boolean;
  reset(): void;
};
