// Preserve the bilingual aliases from the 2026-10-08 prototype.
const aliases: [RegExp, string][] = [
  [/odyssey|오디세이|오딧세이|\bods\b|\bodys\b/gi, ' odyssey '],
  [/one\s*ai|원에이아이/gi, ' oneai '],
  [/스테이킹|staking/gi, ' staking '],
  [/지갑|wallet/gi, ' wallet '],
  [/노드|\bnode\b/gi, ' node '],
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
