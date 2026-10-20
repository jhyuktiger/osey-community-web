import guides from '../data/guides.json' with { type: 'json' };
import faqs from '../data/faqs.json' with { type: 'json' };

export type InquiryContext = { id: string; title: string; topic: string; sourceHref: string };

/** Only published identifiers are accepted. Titles, topics and paths are never URL input. */
export function resolveInquiryContext(value: unknown): InquiryContext | null {
  if (typeof value !== 'string' || value.length > 80 || !/^(?:faq-[1-9]\d?|guide-[a-z]+(?:-[a-z]+)*)$/.test(value)) return null;
  if (value.startsWith('faq-')) {
    const index = Number(value.slice(4)) - 1;
    const faq = faqs[index];
    return faq ? { id: value, title: faq.q, topic: faq.group, sourceHref: `/support#faq-${index + 1}` } : null;
  }
  const guide = guides.find(item => item.id === value.slice(6));
  if (!guide) return null;
  const topic = ['staking-terms', 'staking-howto'].includes(guide.id) ? '스테이킹' :
    guide.topic === 'nodes' || guide.id === 'computing-power' ? '노드' :
    guide.topic === 'wallet' || guide.topic === 'service' ? '가입·구독' :
    guide.topic === 'account' || guide.topic === 'rewards' || guide.topic === 'sources' ? '계정·도움' : '프로젝트';
  return { id: value, title: guide.title, topic, sourceHref: `/guides/${guide.id}` };
}

export function inquiryContextFromSearch(search: string): InquiryContext | null {
  if (search.length > 4096) return null;
  const entries = search.replace(/^\?/, '').split('&').filter(entry => new URLSearchParams(entry).has('inquiry'));
  // Do not decode identifiers: generated handoffs use only literal ASCII, once.
  return entries.length === 1 && entries[0].startsWith('inquiry=') ? resolveInquiryContext(entries[0].slice(8)) : null;
}

export function inquiryContextHref(id: string): string {
  const context = resolveInquiryContext(id);
  return context ? `/support?inquiry=${context.id}#inquiry` : '/support#inquiry';
}

/** Reference metadata is separate from, and never written into, the user's editable text. */
export function composeInquiryBody(body: string, situation: string, context: InquiryContext | null): string {
  const message = situation.trim() ? `${body}\n\n상세 상황:\n${situation}` : body;
  return context ? `${message}\n\n참고 자료: ${context.title}\nhttps://osey.app${context.sourceHref}` : message;
}
