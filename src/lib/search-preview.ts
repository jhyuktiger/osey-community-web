import type { SearchResult } from './global-search.ts';
import { findQueryToken, normalizeQuery, normalizeQueryWithOffsets } from './search.ts';

export type SearchPreview = { text: string; ranges: { start: number; end: number }[]; leading: boolean; trailing: boolean };
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function matchingSentence(source: string, anchor: { start: number; end: number }, graphemes: { index: number; segment: string }[]): { start: number; end: number } | null {
  // Serialized table labels/cells retain their complete context and existing crop behavior.
  if (source.includes(' · ')) return null;
  const boundaries = [0];
  for (const match of source.matchAll(/[.!?。！？](?=\s|$)/gu)) {
    // Numeric dates, list labels, decimals and ellipsis dots are not sentence stops.
    if (match[0] === '.' && /[\p{N}.]/u.test(source[match.index - 1] || '')) continue;
    boundaries.push(match.index + match[0].length);
  }
  if (boundaries.length === 1) return null;
  let start = 0, end = source.length;
  for (const boundary of boundaries) {
    if (boundary <= anchor.start) start = boundary;
    if (boundary >= anchor.end) { end = boundary; break; }
  }
  while (start < anchor.start && /\s/u.test(source[start])) start++;
  while (end > anchor.end && /\s/u.test(source[end - 1])) end--;
  // Trimming whitespace must not detach a combining mark from its original cluster.
  start = graphemes.find(part => part.index + part.segment.length > start)!.index;
  const last = graphemes.findLast(part => part.index < end)!;
  end = last.index + last.segment.length;
  return Array.from(source.slice(start, end)).length <= 158 ? { start, end } : null;
}

/** A visible source excerpt, never the index's tags or synthetic page keywords. */
export function createSearchPreview(result: SearchResult, query: string): SearchPreview | null {
  const tokens = [...new Set(normalizeQuery(query.slice(0, 160)).split(' ').filter(Boolean))];
  if (!tokens.length) return null;
  const summary = normalizeQuery(`${result.title} ${result.description}`);
  const unexplained = tokens.filter(token => findQueryToken(summary, token) === -1);
  if (!unexplained.length) return null;

  let best: { source: string; ranges: SearchPreview['ranges']; score: number } | undefined;
  for (const source of result.sources || []) {
    const mapped = normalizeQueryWithOffsets(source);
    if (!mapped) continue;
    const ranges: SearchPreview['ranges'] = [];
    const found = new Set<string>();
    for (const token of tokens) {
      let from = 0, position: number;
      while ((position = findQueryToken(mapped.text, token, from)) !== -1) {
        const start = mapped.offsets[position].start;
        const end = mapped.offsets[position + token.length - 1].end;
        if (findQueryToken(normalizeQuery(source.slice(start, end)), token) !== -1) {
          ranges.push({ start, end }); found.add(token);
        }
        from = position + token.length;
      }
    }
    const missingHits = unexplained.filter(token => found.has(token)).length;
    if (!missingHits) continue;
    const score = missingHits * (tokens.length + 1) + found.size;
    if (!best || score > best.score) best = { source, ranges, score };
  }
  if (!best) return null;
  const { source } = best;
  const ranges = best.ranges.sort((a, b) => a.start - b.start || a.end - b.end);
  // Center on a hit that actually explains something missing from title/description.
  const anchor = ranges.find(range => unexplained.some(token => findQueryToken(normalizeQuery(source.slice(range.start, range.end)), token) !== -1))!;
  const graphemes = [...segmenter.segment(source)];
  const anchorIndex = graphemes.findIndex(part => part.index + part.segment.length > anchor.start);
  // Reserve two Unicode characters for possible cropped-edge ellipses.
  let left = anchorIndex, right = anchorIndex, length = 0;
  const max = 158;
  while (right < graphemes.length && graphemes[right].index < anchor.end) {
    length += Array.from(graphemes[right].segment).length; right++;
  }
  if (length > max) return null;
  while (left > 0 || right < graphemes.length) {
    const before = anchorIndex - left;
    const after = right - anchorIndex;
    const takeLeft = left > 0 && (right === graphemes.length || before < Math.min(44, after));
    const next = takeLeft ? graphemes[left - 1] : graphemes[right];
    const size = Array.from(next.segment).length;
    if (length + size > max) break;
    length += size;
    if (takeLeft) left--; else right++;
  }
  const sentence = matchingSentence(source, anchor, graphemes);
  const start = sentence?.start ?? graphemes[left].index;
  const end = sentence?.end ?? (right < graphemes.length ? graphemes[right].index : source.length);
  const visibleRanges: SearchPreview['ranges'] = [];
  for (const range of ranges) {
    // Never mark a cropped fragment of a canonical alias or long source word.
    if (range.start < start || range.end > end) continue;
    const value = { start: range.start - start, end: range.end - start };
    const previous = visibleRanges.at(-1);
    if (previous && value.start <= previous.end) previous.end = Math.max(previous.end, value.end);
    else visibleRanges.push(value);
  }
  if (!visibleRanges.length) return null;
  return { text: source.slice(start, end), ranges: visibleRanges, leading: start > 0, trailing: end < source.length };
}
