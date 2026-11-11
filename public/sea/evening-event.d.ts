export type EveningVariant = 'cygnus' | 'lyra' | 'cassiopeia';
export type EveningOccurrence = { date: string; startsAt: number; endsAt: number; variant: EveningVariant };
export type EveningSchedule = { now: number; active: EveningOccurrence | null; next: EveningOccurrence };
export type EveningMemory = { id: string; date: string; variant: EveningVariant; createdAt: number };
export type EveningState = { schedule: EveningSchedule; waitingUntil: number | null; memories: EveningMemory[] };

export const EVENING_LOOKOUT: Readonly<{ x: number; z: number; radius: number }>;
export const EVENING_VARIANTS: Readonly<Record<EveningVariant, Readonly<{ label: string; color: string; stars: readonly (readonly [number, number])[]; lines: readonly (readonly [number, number])[] }>>>;
export function eveningSchedule(now?: number): EveningSchedule;
export function isAtEveningLookout(point: { x: number; z: number } | null | undefined): boolean;
