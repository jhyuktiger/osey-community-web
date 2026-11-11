export type BadgeId = 'moon' | 'star' | 'wave' | 'shell' | 'crab' | 'sun';
export type QuickPhraseId = 'hello' | 'walk' | 'seat' | 'nice' | 'thanks' | 'stars';
export type SeaBadge = Readonly<{ id: BadgeId; emoji: string; label: string }>;
export type QuickPhrase = Readonly<{ id: QuickPhraseId; label: string }>;
export const BADGES: readonly SeaBadge[];
export const QUICK_PHRASES: readonly QuickPhrase[];
export function badgeById(id: unknown): SeaBadge | undefined;
export function phraseById(id: unknown): QuickPhrase | undefined;
export function badgeForGuest(id: string): SeaBadge;
