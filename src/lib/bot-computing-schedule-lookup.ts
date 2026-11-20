import { botComputingSchedule } from '../data/bot-computing-schedule.ts';

type ScheduleRow = (typeof botComputingSchedule.rows)[number];
export type BotComputingScheduleLookupResult =
  | { status: 'matched'; row: ScheduleRow }
  | { status: 'invalid' }
  | { status: 'unpublished' };

/** Match a calendar date to the source table, without calculating another cycle. */
export function lookupBotComputingSchedule(value: unknown): BotComputingScheduleLookupResult {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/u.test(value)) return { status: 'invalid' };
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return { status: 'invalid' };

  const row = botComputingSchedule.rows.find(period =>
    (period.subscriptionStart === null || value >= period.subscriptionStart) && value <= period.subscriptionEnd);
  return row ? { status: 'matched', row } : { status: 'unpublished' };
}
