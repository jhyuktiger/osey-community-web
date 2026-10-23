/** Editorial estimate for summary text, not a measurement of a reader or video. */
export function estimateReadingMinutes(text: string): number | null {
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
  const characters = text.match(cjk)?.length || 0;
  const words = text.replace(cjk, ' ').match(/[\p{L}\p{N}]+/gu)?.length || 0;
  return characters || words ? Math.max(1, Math.ceil(characters / 400 + words / 180)) : null;
}

export function formatVideoDuration(seconds: unknown): string | null {
  if (typeof seconds !== 'number' || !Number.isSafeInteger(seconds) || seconds <= 0) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const tail = String(seconds % 60).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`;
}
import type { Lesson } from '../data/academy.ts';
import { nodeLearningSummary as summary } from '../data/node-learning-summary.ts';
import { nodeBenefitPolicy as policy } from '../data/node-policy.ts';

export function academyReadingMinutes(lesson: Pick<Lesson, 'id' | 'points' | 'summary'>): number | null {
  const text = lesson.id === '05'
    ? [...summary.overview, summary.policyTitle, policy.effectiveLabel, summary.policyScope, ...policy.items,
      policy.oldRate, policy.newRate, summary.retained, summary.conditionsTitle, ...summary.conditions].join(' ')
    : [...lesson.points, lesson.summary].join(' ');
  return estimateReadingMinutes(text);
}

