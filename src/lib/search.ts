import { foldLatinSearchText } from '../i18n/search-normalization.ts';

// Preserve the bilingual aliases from the 2026-10-08 prototype.
const aliases: [RegExp, string][] = [
  [/odyssey|오디세이|오딧세이|\bods\b|\bodys\b/gi, ' odyssey '],
  [/one\s*ai|원에이아이/gi, ' oneai '],
  [/스테이킹|质押|ステーキング|staking/gi, ' staking '],
  [/지갑|钱包|ウォレット|billetera|cartera|dompet|wallet|\bvi\b/gi, ' wallet '],
  [/노드|节点|ノード|\bnodos?\b|\bsimpul\b|\bnodes?\b|\bnut mang\b/gi, ' node '],
  [/봇\s*체인|bot\s*chain/gi, ' botchain '],
  [/컴퓨팅\s*파워|해시(?:값)?|hash/gi, ' computing '],
  [/스왑|swap/gi, ' swap '],
];
// CJK topics may touch an episode label; other letters and digits still delimit it.
const episodeStart = /(?:(?<![\p{L}\p{N}])|(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]))/u.source;
const episodeEnd = /(?:(?![\p{L}\p{N}])|(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]))/u.source;
const episodeLabels = [
  new RegExp(`${episodeStart}${/(?:episode|episodio|ep|에피소드|エピソード)\s*[.·:_-]?\s*\d+(?:\s*[-–]\s*\d+)?/u.source}${episodeEnd}`, 'gu'),
  new RegExp(`${episodeStart}${/第\s*\d+(?:\s*[-–]\s*\d+)?\s*[集期話]/u.source}${episodeEnd}`, 'gu'),
  new RegExp(`${episodeStart}${/(?:제\s*)?\d+(?:\s*[-–]\s*\d+)?\s*편/u.source}${episodeEnd}`, 'gu'),
];
const episodeToken = /^episode\d+(?:part\d+)?$/;
function canonicalEpisode(label: string): string {
  return ` episode${label.match(/\d+/g)!.map(part => part.replace(/^0+(?=\d)/, '')).join('part')} `;
}
export function normalizeQuery(raw: string): string {
  let text = foldLatinSearchText(raw).replace(/(\d),(?=\d{3}\b)/g, '$1');
  for (const pattern of episodeLabels) text = text.replace(pattern, canonicalEpisode);
  for (const [pattern, replacement] of aliases) text = text.replace(pattern, replacement);
  return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
/** Find a normalized query token, keeping explicit episode numbers exact. */
export function findQueryToken(text: string, token: string, from = 0): number {
  let position = text.indexOf(token, from);
  if (!episodeToken.test(token)) return position;
  while (position !== -1) {
    const end = position + token.length;
    if ((position === 0 || text[position - 1] === ' ') && (end === text.length || text[end] === ' ')) return position;
    position = text.indexOf(token, position + token.length);
  }
  return -1;
}
export function queryEpisodes(raw: string): string[] {
  return [...new Set(normalizeQuery(raw.slice(0, 160)).split(' ').filter(token => episodeToken.test(token)).map(token => token.slice('episode'.length).replace('part', '-')))];
}
/** Authored article-order labels, used only after the caller identifies a course. */
export function queryReadingOrder(raw: string): { order: number; query: string } | null {
  if (queryEpisodes(raw).some(episode => episode.includes('-'))) return null;
  const orders: number[] = [];
  let query = foldLatinSearchText(raw.slice(0, 160));
  for (const pattern of [
    new RegExp(`${episodeStart}${/(?:제\s*)?(\d+)\s*편/u.source}${episodeEnd}`, 'gu'),
    new RegExp(`${episodeStart}${/(?:第\s*)?(\d+)\s*[篇课編課]/u.source}${episodeEnd}`, 'gu'),
    /(?<![\p{L}\p{N}])(?:part|lesson|leccion|pelajaran|bai|phan)\s+(\d+)(?![\p{L}\p{N}])/gu,
  ]) {
    query = query.replace(pattern, (_label, order: string) => { orders.push(Number(order)); return ' '; });
  }
  return orders.length === 1 && !queryEpisodes(query).length ? { order: orders[0], query } : null;
}
export function matchesQuery(text: string, query: string): boolean {
  const haystack = normalizeQuery(text);
  return normalizeQuery(query.slice(0, 160)).split(' ').filter(Boolean).every(token => findQueryToken(haystack, token) !== -1);
}

type SearchSection = { title: string; text?: string; bullets?: string[]; table?: { headers: string[]; rows: string[][]; caption?: string } };
export function searchableSections(sections: SearchSection[]): string {
  return sections.map(section => [section.title, section.text || '', ...(section.bullets || []), ...(section.table ? [...section.table.headers, ...section.table.rows.flat(), section.table.caption || ''] : [])].join(' ')).join(' ');
}

export type SearchOffset = { start: number; end: number };
/** Canonical search text with UTF-16 offsets back to complete original graphemes. */
export function normalizeQueryWithOffsets(raw: string): { text: string; offsets: SearchOffset[] } | null {
  let text = '';
  let offsets: SearchOffset[] = [];
  for (const part of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(raw)) {
    const normalized = foldLatinSearchText(part.segment);
    text += normalized;
    for (let i = 0; i < normalized.length; i++) offsets.push({ start: part.index, end: part.index + part.segment.length });
  }
  function replace(pattern: RegExp, replacement: string | ((match: string) => string), keepFirst = false) {
    let nextText = '', cursor = 0;
    const nextOffsets: SearchOffset[] = [];
    for (const match of text.matchAll(pattern)) {
      const start = match.index, end = start + match[0].length;
      nextText += text.slice(cursor, start);
      nextOffsets.push(...offsets.slice(cursor, start));
      const value = keepFirst ? match[1] : typeof replacement === 'function' ? replacement(match[0]) : replacement;
      const range = { start: offsets[start].start, end: offsets[keepFirst ? start : end - 1].end };
      nextText += value;
      for (let i = 0; i < value.length; i++) nextOffsets.push(range);
      cursor = end;
    }
    nextText += text.slice(cursor);
    nextOffsets.push(...offsets.slice(cursor));
    text = nextText; offsets = nextOffsets;
  }
  replace(/(\d),(?=\d{3}\b)/g, '', true);
  for (const pattern of episodeLabels) replace(pattern, canonicalEpisode);
  for (const [pattern, replacement] of aliases) replace(pattern, replacement);
  replace(/[^\p{L}\p{N}]+/gu, ' ');
  replace(/\s+/g, ' ');
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  text = text.slice(start, end); offsets = offsets.slice(start, end);
  // Context-sensitive case conversion or future normalization changes must fail closed.
  return text === normalizeQuery(raw) ? { text, offsets } : null;
}
