import type { SeaEntryIntent } from './entry-intent.js';

export type SeaEntryCopy = {
  eyebrow: string;
  title: readonly [string, string];
  description: readonly [string, string];
  enterLabel: string;
  note: string;
};

export function getSeaEntryCopy(intent?: Pick<SeaEntryIntent, 'invitationKind'> | null): SeaEntryCopy;
