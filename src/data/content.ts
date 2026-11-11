import rawGuides from './guides.json';
import rawNodes from './nodes.json';
import { faqs as editedFaqs, type SiteFaq } from './faq-catalog';
export type GuideSection = { title: string; text?: string; bullets?: string[]; table?: { headers: string[]; rows: string[][]; caption?: string } };
export type Guide = { id: string; title: string; aliases?: string[]; desc: string; stage: string; topic: string; kind: string; minutes: number; tags: string[]; lead: string; sections: GuideSection[]; source: string; sourceType?: 'presentation' | 'external'; searchScope?: 'summary'; related?: string; updatedAt: string; links?: { label: string; url: string }[] };
export const guides = rawGuides as Guide[];
export const nodes = rawNodes;
export type Faq = SiteFaq;
export const faqs: Faq[] = editedFaqs;
export const topics: Record<string, string> = { all: '전체 주제', project: '프로젝트', service: 'OneAI·구독', wallet: '가입·지갑', nodes: '노드', token: 'ODS·스테이킹', rewards: '보상 체계', account: '내 계정', sources: '자료·변경' };
export const stages: Record<string, string> = { all: '전체 단계', understand: '프로젝트 이해', start: '처음 시작', nodes: '노드 비교', economy: '경제 모델', rewards: '보상 기준', account: '계정 이용', updates: '변경 확인' };
export const participation = {
  officialSiteUrl: 'https://www.odyssey.site/',
  youtubeChannelUrl: 'https://www.youtube.com/@Osey-j7t',
  supportEmail: '0sey7ya@gmail.com',
  nodePurchaseUrl: null, stakingUrl: null, signupUrl: null, supportUrl: null,
};
