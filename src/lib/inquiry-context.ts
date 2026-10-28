import guides from '../data/guides.json' with { type: 'json' };
import faqs from '../data/faqs.json' with { type: 'json' };
import nodes from '../data/nodes.json' with { type: 'json' };
import { lessons } from '../data/academy.ts';
import { getPublishedVideos } from './academy-videos.ts';
import { resolveFaq } from '../data/faq-catalog.ts';

export type InquiryContext = { id: string; title: string; topic: string; sourceHref: string; videoUrl?: string; selection?: boolean };

const stakingPeriods = [
  { days: 0, label: '자유형' }, { days: 30, label: '30일' }, { days: 90, label: '90일' },
  { days: 180, label: '180일' }, { days: 360, label: '360일' },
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
    return period ? { id: value, title: `스테이킹 기간 · ${period.label}`, topic: '스테이킹', sourceHref: `/staking?period=${period.days}#staking-selection-title`, selection: true } : null;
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
  if (context?.videoUrl) {
    const referenceLabel = '참고 영상:';
    const pageLabel = '학습 페이지:';
    return `${message}\n\n${referenceLabel} ${context.title}\n${pageLabel} https://osey.app${context.sourceHref}\nYouTube: ${context.videoUrl}`;
  }
  if (context?.selection) return `${message}\n\n선택한 조건: ${context.title}\nhttps://osey.app${context.sourceHref}`;
  return context ? `${message}\n\n참고 자료: ${context.title}\nhttps://osey.app${context.sourceHref}` : message;
}
