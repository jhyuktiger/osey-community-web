export type SeaInvitationKind = 'meet' | 'reply' | 'sled' | 'skip' | 'hello';
export type SeaGreeting = 'rest' | 'work' | 'quiet';

export type SeaEntryIntent = {
  requestedRoom: string | null;
  invitationKind: SeaInvitationKind | null;
  meetToken: string | null;
  replyToken: string | null;
  sledToken: string | null;
  skippingToken: string | null;
  greeting: SeaGreeting | null;
};

export type SeaArrival = {
  kind: 'invitation' | 'first-visit' | 'returning' | 'recovered';
  invitationKind: SeaInvitationKind | null;
  showFirstStep: boolean;
};

export function readSeaEntryIntent(location?: { search?: string; hash?: string }): SeaEntryIntent;
export function resolveSeaArrival(options: {
  intent: SeaEntryIntent;
  roomId: string;
  profileChosen?: boolean;
  recovered?: boolean;
}): SeaArrival;
