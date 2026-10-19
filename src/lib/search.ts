// Preserve the bilingual aliases from the 2026-10-08 prototype.
const aliases: [RegExp, string][] = [
  [/odyssey|오디세이|오딧세이|\bods\b|\bodys\b/gi, ' odyssey '],
  [/one\s*ai|원에이아이/gi, ' oneai '],
  [/스테이킹|质押|ステーキング|staking/gi, ' staking '],
  [/지갑|钱包|ウォレット|billetera|cartera|dompet|wallet/gi, ' wallet '],
  [/노드|节点|ノード|\bnodos?\b|\bsimpul\b|\bnodes?\b/gi, ' node '],
  [/봇\s*체인|bot\s*chain/gi, ' botchain '],
  [/컴퓨팅\s*파워|해시(?:값)?|hash/gi, ' computing '],
  [/스왑|swap/gi, ' swap '],
];
export function normalizeQuery(raw: string): string {
  let text = raw.normalize('NFKC').toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1');
  for (const [pattern, replacement] of aliases) text = text.replace(pattern, replacement);
  return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
export function matchesQuery(text: string, query: string): boolean {
  const haystack = normalizeQuery(text);
  return normalizeQuery(query.slice(0, 160)).split(' ').filter(Boolean).every(token => haystack.includes(token));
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
    const normalized = part.segment.normalize('NFKC').toLowerCase();
    text += normalized;
    for (let i = 0; i < normalized.length; i++) offsets.push({ start: part.index, end: part.index + part.segment.length });
  }
  function replace(pattern: RegExp, replacement: string, keepFirst = false) {
    let nextText = '', cursor = 0;
    const nextOffsets: SearchOffset[] = [];
    for (const match of text.matchAll(pattern)) {
      const start = match.index, end = start + match[0].length;
      nextText += text.slice(cursor, start);
      nextOffsets.push(...offsets.slice(cursor, start));
      const value = keepFirst ? match[1] : replacement;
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
  for (const [pattern, replacement] of aliases) replace(pattern, replacement);
  replace(/[^\p{L}\p{N}]+/gu, ' ');
  replace(/\s+/g, ' ');
  const start = text.length - text.trimStart().length;
  const end = text.trimEnd().length;
  text = text.slice(start, end); offsets = offsets.slice(start, end);
  // Context-sensitive case conversion or future normalization changes must fail closed.
  return text === normalizeQuery(raw) ? { text, offsets } : null;
}
