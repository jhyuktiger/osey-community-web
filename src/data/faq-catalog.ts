import legacyQuestions from './faqs.json' with { type: 'json' };
import headquartersQuestions from './headquarters-faqs.json' with { type: 'json' };

export type FaqSource = { chapter: number; number: number; page: number };
export type SiteFaq = {
  id: string; group: string; q: string; a: string; related: string;
  detail?: string; caution?: string; inquiry?: boolean;
  aliases: string[]; legacyIds?: string[]; sourceIds: string[];
  sources: FaqSource[]; lessons: string[]; featured?: boolean;
  status?: 'document' | 'planned' | 'check';
  searchScope?: 'summary'; searchDescription?: string;
};
type LegacyFaq = { id: string; group: string; q: string; a: string; related: string; inquiry?: boolean };

// Stored legacy identities never depend on display order. Keep original titles,
// groups and URL semantics available to old inquiry handoffs.
export const legacyFaqs: readonly LegacyFaq[] = legacyQuestions;
const legacyTargets: Readonly<Record<string, string>> = {
  'faq-1': 'qa-project-structure',
  'faq-2': 'qa-faq-01-02',
  'faq-4': 'qa-faq-10-06',
  'faq-6': 'qa-faq-04-08',
  'faq-9': 'qa-node-price-supply',
  'faq-10': 'qa-node-price-supply',
  'faq-11': 'qa-node-benefit-comparison',
  'faq-13': 'qa-faq-07-01',
  'faq-14': 'qa-faq-07-01',
  'faq-15': 'qa-staking-principal-release',
};

export const faqGroupOrder = ['프로젝트', 'OneAI·구독', '가입·구독', '노드', 'ODS·채굴', '스테이킹', '추천·VIP', '상장·계획', '계정·도움'];

/** Merge old entry points into answers, keeping site-only help independent. */
export function buildFaqCatalog(legacy: readonly LegacyFaq[], edited: readonly SiteFaq[], targets: Readonly<Record<string, string>>): SiteFaq[] {
  const answers = edited.map(item => ({ ...item, aliases: [...item.aliases], legacyIds: [...(item.legacyIds || [])] }));
  const byId = new Map(answers.map(item => [item.id, item]));
  const siteHelp: SiteFaq[] = [];
  for (const item of legacy) {
    const targetId = targets[item.id];
    const answer = targetId ? byId.get(targetId) : null;
    if (targetId && !answer) throw new Error(`Unpublished FAQ alias target: ${item.id}`);
    if (answer) {
      answer.legacyIds.push(item.id);
      answer.aliases.push(item.q);
    } else {
      siteHelp.push({ ...item, aliases: [], sourceIds: [], sources: [], lessons: [] });
    }
  }
  return [...answers, ...siteHelp];
}

// The November 16 notice confirms the first BOT allocation. Keep the October
// Q&A intact as the source for the separately dated ODS and benefit explanations.
const currentQuestions = (headquartersQuestions as SiteFaq[]).map(item => item.id !== 'qa-node-benefit-start' ? item : {
  ...item,
  status: 'document' as const,
  a: 'ODYSSEY 글로벌 운영부의 2026년 11월 16일 공지에 따르면 11월 15일까지 노드 청약을 완료한 사용자가 1차 지급 대상입니다. BOT 컴퓨팅 파워는 11월 16일 일괄 지급하며, 보상은 11월 17일부터 발생합니다.',
  searchDescription: '11월 15일까지 노드 청약을 완료한 사용자가 1차 지급 대상입니다.',
  detail: '보상 시작일은 현금 출금일과 다릅니다. 후속 지급 일정은 11월 8일 005호 공지의 표에서 확인할 수 있습니다. 표 이후 집계·지급 주기는 본사 확인 후 안내합니다.' + '\n\n' + '2026년 10월 본사 Q&A의 기존 설명: ' + item.a + ' ' + (item.detail || ''),
  aliases: [...item.aliases, 'BOT 지급 일정', 'BOT 컴퓨팅 파워 지급 일정', 'BOT 연산력', '수익 배분 일정', 'BOT 보상 시작일', 'BOT 지급 내역', 'BOT DApp 지급 내역', '구매 인정', '11월 15일', '11월 16일', '11월 17일', '2026.11.15', '2026.11.16', '2026.11.17', 'ODYSSEY[2026]005'],
});
export const faqs = buildFaqCatalog(legacyFaqs, currentQuestions, legacyTargets);
const byId = new Map(faqs.flatMap(item => [item.id, ...(item.legacyIds || [])].map(id => [id, item] as const)));

/** Browser fragments and inquiry parameters may only name published answers. */
export function resolveFaq(value: unknown): SiteFaq | null {
  if (typeof value !== 'string' || value.length > 80 || !/^(?:faq-[1-9]\d?|qa-[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(value)) return null;
  return byId.get(value) || null;
}

// Prioritize the questions raised by each curriculum; answers and source
// eligibility remain in the catalog. Guide-only recommendations keep their order.
const lessonQuestionOrder: Readonly<Record<string, readonly string[]>> = {
  '01': ['qa-project-structure', 'qa-faq-01-02', 'qa-faq-02-01'],
  '02': ['qa-faq-04-02', 'qa-faq-04-03', 'qa-faq-04-07'],
  '03': ['qa-ods-supply-schedule', 'qa-faq-05-02', 'qa-faq-06-02'],
  '04': ['qa-faq-07-01', 'qa-staking-principal-release', 'qa-reward-withdrawal'],
  '05': ['qa-node-price-supply', 'qa-node-benefit-comparison', 'qa-faq-09-07'],
  '06': ['qa-faq-08-01', 'qa-faq-08-02', 'qa-faq-05-10'],
  '07': ['qa-faq-04-01', 'qa-faq-04-02', 'qa-project-structure'],
  '08': ['qa-faq-10-06', 'qa-faq-10-01', 'qa-faq-10-02'],
};

export function getRelatedFaqs({ guideId, lessonId }: { guideId?: string; lessonId?: string }, limit = 3): SiteFaq[] {
  if (!guideId && !lessonId) return [];
  const priority = lessonId ? lessonQuestionOrder[lessonId] || [] : [];
  const rank = (id: string) => { const position = priority.indexOf(id); return position < 0 ? priority.length : position; };
  return faqs.filter(item => item.sources.length && ((guideId && item.related === guideId) || (lessonId && item.lessons.includes(lessonId))))
    .sort((a, b) => rank(a.id) - rank(b.id) || Number(!!b.featured) - Number(!!a.featured)).slice(0, Math.max(0, Math.min(5, limit)));
}
