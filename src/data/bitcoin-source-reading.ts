import { bitcoinLessons } from './bitcoin-academy.ts';
import { bitcoinStudyGuides } from './bitcoin-study.ts';

export function bitcoinSourceReadings(sourceId: string): { title: string; href: string }[] {
  const readings: { title: string; href: string }[] = [];
  const seen = new Set<string>();
  for (const [entries, route, fragment] of [
    [bitcoinLessons, '/academy/bitcoin/', '#bitcoin-summary'],
    [bitcoinStudyGuides, '/academy/bitcoin/topics/', '#topic-summary'],
  ] as const) {
    for (const entry of entries) {
      if (!entry.sourceIds.includes(sourceId)) continue;
      const href = `${route}${entry.slug}${fragment}`;
      if (seen.has(href)) continue;
      seen.add(href);
      readings.push({ title: entry.title, href });
    }
  }
  return readings;
}
