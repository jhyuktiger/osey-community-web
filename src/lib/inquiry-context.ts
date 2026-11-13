import guides from '../data/guides.json' with { type: 'json' };
import faqs from '../data/faqs.json' with { type: 'json' };
import nodes from '../data/nodes.json' with { type: 'json' };
import { lessons } from '../data/academy.ts';
import { getPublishedVideos } from './academy-videos.ts';
import { resolveFaq } from '../data/faq-catalog.ts';
import { getLearningTopicForContent } from '../i18n/learning-path-context.ts';

export type InquiryContext = { id: string; title: string; topic: string; sourceHref: string; videoUrl?: string; selection?: boolean; searchQuery?: string; returnHref?: string };

const stakingPeriods = [
  { days: 0, label: '자유형' }, { days: 360, label: '360일' },
  { days: 540, label: '540일' }, { days: 720, label: '720일' },
  { days: 30, label: '30일', retired: true }, { days: 90, label: '90일', retired: true },
  { days: 180, label: '180일', retired: true },
];

/** Only published identifiers are accepted. Titles, topics and paths are never URL input. */
export function resolveInquiryContext(value: unknown): InquiryContext | null {
  if (typeof value !== 'string' || value.length > 80 || !/^(?:faq-[1-9]\d?|qa-[a-z0-9]+(?:-[a-z0-9]+)*|guide-[a-z]+(?:-[a-z]+)*|video-\d{2}(?:-[1-9]\d*)?|nodes-[a-z]+(?:-[a-z]+)*|staking-\d{1,3})$/.test(value)) return null;
  if (value.startsWith('nodes-')) {
    const ids = value.slice(6).split('-');
    const selected = nodes.filter(node => ids.includes(node.id));
    // Exactly one catalog-ordered occurrence of every requested ID is required.
    if (!selected.length || selected.map(node => node.id).join('-') !== ids.join('-')) return null;
    return { id: value, title: `노드 비교 · ${selected.map(node => node.ko).join(' · ')}`, topic: '노드', sourceHref: `/nodes?nodes=${selected.map(node => node.id).join(',')}#node-comparison-title`, selection: true };
  }
  if (value.startsWith('staking-')) {
    const period = stakingPeriods.find(item => String(item.days) === value.slice(8));
    if (!period) return null;
    const title = period.retired ? `기존 안내 기간 · ${period.label}` : `스테이킹 기간 · ${period.label}`;
    return { id: value, title, topic: '스테이킹', sourceHref: `/staking?period=${period.days}#staking-selection-title`, selection: true };
  }
  if (value.startsWith('video-')) {
    const video = getPublishedVideos(lessons).find(item => item.key === value.slice(6));
    if (!video) return null;
    const topic = video.lessonId === '05' ? '노드' : video.lessonId === '04' ? '스테이킹' : video.lessonId === '06' ? '계정·도움' : '프로젝트';
    return { id: value, title: video.title, topic, sourceHref: video.href, videoUrl: video.youtubeUrl };
  }
  if (value.startsWith('faq-')) {
    const faq = faqs.find(item => item.id === value);
    return faq ? { id: value, title: faq.q, topic: faq.group, sourceHref: `/support#${value}` } : null;
  }
  if (value.startsWith('qa-')) {
    const faq = resolveFaq(value);
    return faq ? { id: value, title: faq.q, topic: faq.group, sourceHref: `/support#${faq.id}` } : null;
  }
  const guide = guides.find(item => item.id === value.slice(6));
  if (!guide) return null;
  const topic = ['staking-terms', 'staking-howto'].includes(guide.id) ? '스테이킹' :
    guide.topic === 'nodes' || guide.id === 'computing-power' ? '노드' :
    guide.topic === 'wallet' || guide.topic === 'service' ? '가입·구독' :
    guide.topic === 'account' || guide.topic === 'rewards' || guide.topic === 'sources' ? '계정·도움' : '프로젝트';
  return { id: value, title: guide.title, topic, sourceHref: `/guides/${guide.id}` };
}

function literalParameter(search: string, name: string): string | null {
  const entries = search.replace(/^\?/, '').split('&').filter(entry => new URLSearchParams(entry).has(name));
  return entries.length === 1 && entries[0].startsWith(`${name}=`) ? entries[0].slice(name.length + 1) : null;
}

function boundedSearchQuery(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const query = value.replace(/[\u0000-\u001f\u007f-\u009f\s]+/g, ' ').trim().slice(0, 160).replace(/[\uD800-\uDBFF]$/, '');
  return query ? query.toWellFormed() : null;
}

export function inquirySearchHref(value: unknown): string {
  const query = boundedSearchQuery(value);
  return query ? `/support?${new URLSearchParams({ inquiry_q: query })}#inquiry` : '/support#inquiry';
}

function contentReference(context: InquiryContext) {
  if (context.id.startsWith('guide-')) return { kind: 'guide' as const, id: context.id.slice(6) };
  if (context.id.startsWith('video-')) return { kind: 'lesson' as const, id: context.id.slice(6, 8) };
  return null;
}

function validAnchor(context: InquiryContext, anchor: string): boolean {
  const reference = contentReference(context);
  if (reference?.kind === 'guide') {
    const count = guides.find(guide => guide.id === reference.id)?.sections.length ?? 0;
    return /^section-[1-9]\d*$/.test(anchor) && Number(anchor.slice(8)) <= count;
  }
  return reference?.kind === 'lesson' && (anchor === 'lesson-summary' || context.sourceHref.endsWith(`#${anchor}`));
}

function withReturnContext(context: InquiryContext, search: string): InquiryContext {
  const reference = contentReference(context);
  if (!reference) return context;
  const params = new URLSearchParams(search);
  const topic = literalParameter(search, 'inquiry_learning');
  const anchor = literalParameter(search, 'inquiry_anchor');
  // Return tokens are literal, singular and tied to this published content. A
  // malformed token drops the whole optional return context, never the source.
  if (params.has('inquiry_learning') && (!topic || !getLearningTopicForContent(topic, reference.kind, reference.id)) || params.has('inquiry_anchor') && (!anchor || !validAnchor(context, anchor))) return context;
  if (!topic && !anchor) return context;
  const path = context.sourceHref.split(/[?#]/, 1)[0];
  return { ...context, returnHref: `${path}${topic ? `?learning=${topic}` : ''}${anchor ? `#${anchor}` : ''}` };
}

export function inquiryContextFromSearch(search: string): InquiryContext | null {
  if (search.length > 4096) return null;
  const params = new URLSearchParams(search);
  if (params.has('inquiry_q')) {
    if (params.has('inquiry')) return null;
    const raw = literalParameter(search, 'inquiry_q');
    if (raw === null) return null;
    try {
      const query = boundedSearchQuery(decodeURIComponent(raw.replace(/\+/g, ' ')));
      return query ? { id: 'search-query', title: query, topic: '', sourceHref: `/search?${new URLSearchParams({ q: query })}`, searchQuery: query } : null;
    } catch { return null; }
  }
  // Do not decode identifiers: generated handoffs use only literal ASCII, once.
  const context = resolveInquiryContext(literalParameter(search, 'inquiry'));
  return context ? withReturnContext(context, search) : null;
}

export function inquiryContextHref(id: string, current?: string): string {
  const context = resolveInquiryContext(id);
  if (!context) return '/support#inquiry';
  const params = new URLSearchParams({ inquiry: context.id });
  if (current && current.length <= 4096 && current.startsWith('/') && !current.startsWith('//') && !/[\\\u0000-\u001f\u007f]/.test(current) && !/%(?![\da-f]{2})/i.test(current)) {
    const url = new URL(current, 'https://osey.app');
    const reference = contentReference(context);
    const expectedPath = context.sourceHref.split(/[?#]/, 1)[0];
    if (reference && url.origin === 'https://osey.app' && url.pathname === expectedPath && current.split(/[?#]/, 1)[0] === expectedPath) {
      const topic = literalParameter(url.search, 'learning');
      if (topic && getLearningTopicForContent(topic, reference.kind, reference.id)) params.set('inquiry_learning', topic);
      const anchor = url.hash.slice(1);
      if (validAnchor(context, anchor)) params.set('inquiry_anchor', anchor);
    }
  }
  return `/support?${params}#inquiry`;
}

/** A same-page search reference is metadata; attaching it keeps the written draft. */
export function isSamePageInquirySearchHandoff(current: string, destination: string): boolean {
  try {
    const from = new URL(current, 'https://osey.app');
    const to = new URL(destination, 'https://osey.app');
    return from.origin === to.origin && from.pathname === to.pathname && /^(?:\/(?:en|zh-CN|ja|es|id|vi))?\/support\/?$/.test(to.pathname) && to.hash === '#inquiry' && Boolean(inquiryContextFromSearch(to.search)?.searchQuery);
  } catch { return false; }
}

export function withoutInquiryContext(search: string): string {
  const params = new URLSearchParams(search);
  for (const key of ['inquiry', 'inquiry_q', 'inquiry_learning', 'inquiry_anchor']) params.delete(key);
  return params.size ? `?${params}` : '';
}

/** Reference metadata is separate from, and never written into, the user's editable text. */
export function composeInquiryBody(body: string, situation: string, context: InquiryContext | null): string {
  const message = situation.trim() ? `${body}\n\n상세 상황:\n${situation}` : body;
  if (context?.searchQuery) return `${message}\n\n검색어: ${context.searchQuery}`;
  if (context?.videoUrl) {
    const referenceLabel = '참고 영상:';
    const pageLabel = '학습 페이지:';
    return `${message}\n\n${referenceLabel} ${context.title}\n${pageLabel} https://osey.app${context.sourceHref}\nYouTube: ${context.videoUrl}`;
  }
  if (context?.selection) return `${message}\n\n선택한 조건: ${context.title}\nhttps://osey.app${context.sourceHref}`;
  return context ? `${message}\n\n참고 자료: ${context.title}\nhttps://osey.app${context.sourceHref}` : message;
}
