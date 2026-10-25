export type ParticipationChecklistItem = {
  id: string;
  title: string;
  links: readonly { guideId: string; section: number; label: string }[];
};

export const participationChecklist = [
  {
    id: 'address',
    title: '현재 접속 주소와 운영 주체',
    links: [{ guideId: 'wallet-check', section: 1, label: '접속 주소 확인' }],
  },
  {
    id: 'network',
    title: '지원 네트워크와 결제·수수료 자산',
    links: [{ guideId: 'wallet-check', section: 2, label: '지갑·네트워크 확인' }],
  },
  {
    id: 'referrer',
    title: '추천인 적용 기준과 변경 가능 여부',
    links: [{ guideId: 'signup-guide', section: 4, label: '추천인 확인 항목' }],
  },
  {
    id: 'subscription',
    title: '구독·교육·유지 조건',
    links: [{ guideId: 'signup-guide', section: 5, label: '구독·교육 조건 확인' }],
  },
  {
    id: 'withdrawal',
    title: '출금·수수료·중도 인출 조건',
    links: [
      { guideId: 'rewards-and-withdrawals', section: 2, label: '출금·수수료 확인' },
      { guideId: 'staking-howto', section: 1, label: '중도 해제·만기 확인' },
    ],
  },
] as const satisfies readonly ParticipationChecklistItem[];
