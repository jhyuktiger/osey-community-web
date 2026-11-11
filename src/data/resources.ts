import previews from './resource-previews.json';
import type { MediaLanguage } from '@/i18n/media-language';

export const accountGuideNotice = '예전 가입·입금 화면을 담은 참고 자료입니다. 가입하거나 송금하기 전에 지원 네트워크, 결제 자산, 최소 금액을 공식 안내에서 확인하세요.';

const labels: Record<string, { title: string; sourceLabel: string; originalLanguage: MediaLanguage }> = {
  'odyssey-v5': {
    title: 'ODYSSEY 사업 발표자료 V5',
    sourceLabel: '제공된 ODYSSEY 발표자료',
    originalLanguage: 'ko-en',
  },
  'account-guide': {
    title: '계정 등록·활성화 가이드',
    sourceLabel: '제공된 ODYSSEY 계정 안내',
    originalLanguage: 'ko',
  },
  'headquarters-qa': {
    title: 'ODYSSEY 본사 시장 백문백답 · 2026년 10월 기준',
    sourceLabel: '제공된 ODYSSEY 본사 Q&A · 20쪽',
    originalLanguage: 'ko',
  },
};

export const sourceResources = previews.map(resource => ({
  ...resource,
  ...labels[resource.id],
  type: 'PDF',
  status: '제공된 원문',
}));

// PDF positions in the supplied October 2026 headquarters Q&A. V5 citations
// remain separate because they document the earlier publication.
export const headquartersGuidePages: Record<string, number> = {
  'botchain-carypact': 1, 'project-overview': 1,
  'wallet-check': 6, 'signup-guide': 6,
  'node-basics': 15, 'node-purchase': 15, 'node-conditions': 16,
  'staking-terms': 12, 'staking-howto': 12,
  'rewards-and-withdrawals': 13, 'vip-rewards': 10, 'update-check': 15, 'reading-sources': 1,
};

export const headquartersLessonPages: Record<string, number> = {
  '01': 1, '02': 7, '03': 9, '04': 12, '05': 15, '06': 14, '07': 7, '08': 17,
};
