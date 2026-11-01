import type { SiteHelpVideoKind } from '@/i18n/site-help-video-media';

export const siteHelpVideoSeries = [
  'source-check', 'term-help', 'node-comparison', 'staking-period',
  'academy-learning', 'search-inquiry', 'language-device',
] as const;

type SiteHelpVideoContent = {
  title: string;
  description: string;
  guideHref: string;
  guideLabel: string;
};

export const helpVideos: Record<SiteHelpVideoKind, SiteHelpVideoContent> = {
  walkthrough: {
    title: '사이트 이용 방법',
    description: '처음 시작하기, 입문 3편, 참여 전 확인 목록 순서로 살펴보세요.',
    guideHref: '/start',
    guideLabel: '처음 시작하기',
  },
  'wallet-safety': {
    title: '지갑을 연결하기 전에 확인하세요',
    description: '복구 문구와 개인키는 공유하지 말고, 접속 주소와 지갑 주소를 확인하세요.',
    guideHref: '/guides/wallet-check',
    guideLabel: '지갑·주소 확인',
  },
  'source-check': {
    title: '출처와 원문 확인하기',
    description: '설명의 출처 표시와 자료 이름·쪽수를 확인하고, 원문 PDF를 여는 방법을 살펴보세요.',
    guideHref: '/guides/reading-sources#section-1',
    guideLabel: '자료 출처 안내 읽기',
  },
  'term-help': {
    title: '어려운 용어 뜻 보기',
    description: 'EVM·DApp 같은 용어 옆의 뜻 버튼을 눌러, 읽던 자리에서 설명을 확인해 보세요.',
    guideHref: '/about#ecosystem',
    guideLabel: '생태계 설명 읽기',
  },
  'node-comparison': {
    title: '원하는 노드만 비교하기',
    description: '비교할 노드를 고르고 다른 조건을 확인하는 방법입니다. 영상의 11월 1일 일정은 2026년 11월 8일로 연기됐습니다. 컴퓨팅 파워 혜택은 현금 수익률과 다릅니다.',
    guideHref: '/nodes#node-selection-title',
    guideLabel: '노드 비교해 보기',
  },
  'staking-period': {
    title: '스테이킹 기간별 조건 보기',
    description: '기간을 눌러 자료상 배수를 비교하고, 원금 해제와 중도 해지 조건을 확인해 보세요. 예치 신청 화면은 아닙니다.',
    guideHref: '/staking#staking-selection-title',
    guideLabel: '기간별 조건 확인',
  },
  'academy-learning': {
    title: 'Academy에서 학습하기',
    description: '입문 3편에서 전체 8편으로 이어 읽고, 영상·요약과 읽음 표시를 이용하는 방법입니다. 비트코인 기초 학습은 따로 살펴볼 수 있어요.',
    guideHref: '/academy#curriculum-title',
    guideLabel: '학습 가이드 보기',
  },
  'search-inquiry': {
    title: '검색하고 문의하기',
    description: '단어로 영상·가이드를 찾고, 보던 조건을 담아 문의 이메일을 작성하는 흐름을 살펴보세요.',
    guideHref: '/search',
    guideLabel: '통합 검색 열기',
  },
  'language-device': {
    title: '언어 바꾸고 화면 살펴보기',
    description: '7개 언어로 화면을 바꾸고 PC·모바일에서 이용하는 모습을 살펴보세요. 현재 이 사용법 영상의 음성은 한국어입니다.',
    guideHref: '/start',
    guideLabel: '처음 시작하기',
  },
};
