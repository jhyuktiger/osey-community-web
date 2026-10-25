export type ParticipationChecklistItem = {
  id: string;
  title: string;
  links: readonly { guideId: string; section: number; label: string }[];
};

export const participationChecklist = [
  {
    id: 'address',
    title: '어느 사이트에 접속하고 누가 운영하나요?',
    links: [{ guideId: 'wallet-check', section: 1, label: '접속 주소 확인' }],
  },
  {
    id: 'network',
    title: '결제와 수수료에는 어떤 지갑·네트워크·코인을 쓰나요?',
    links: [{ guideId: 'wallet-check', section: 2, label: '지갑·네트워크 확인' }],
  },
  {
    id: 'referrer',
    title: '추천인은 언제 정하고 나중에 바꿀 수 있나요?',
    links: [{ guideId: 'signup-guide', section: 4, label: '추천인 확인 항목' }],
  },
  {
    id: 'subscription',
    title: '구독·교육을 계속 이용하려면 무엇을 유지해야 하나요?',
    links: [{ guideId: 'signup-guide', section: 5, label: '구독·교육 조건 확인' }],
  },
  {
    id: 'withdrawal',
    title: '출금 시점·수수료·중도 해제 조건은 무엇인가요?',
    links: [
      { guideId: 'rewards-and-withdrawals', section: 2, label: '출금·수수료 확인' },
      { guideId: 'staking-howto', section: 1, label: '중도 해제·만기 확인' },
    ],
  },
] as const satisfies readonly ParticipationChecklistItem[];
