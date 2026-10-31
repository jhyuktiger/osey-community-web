export const helpVideos = {
  walkthrough: {
    title: '사이트 이용 방법',
    description: '처음 시작하기, 입문 3편, 참여 전 확인 목록 순서로 살펴보세요.',
    src: '/media/site-walkthrough-v1.mp4',
    poster: '/media/site-walkthrough-v1.webp',
    durationSeconds: 22,
    guideHref: '/start',
    guideLabel: '처음 시작하기',
  },
  'wallet-safety': {
    title: '지갑을 연결하기 전에 확인하세요',
    description: '복구 문구와 개인키는 공유하지 말고, 접속 주소와 지갑 주소를 확인하세요.',
    src: '/media/wallet-safety-v1.mp4',
    poster: '/media/wallet-safety-v1.webp',
    durationSeconds: 20,
    guideHref: '/guides/wallet-check',
    guideLabel: '지갑·주소 확인',
  },
} as const;
