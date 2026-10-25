export type ParticipationChecklistItem = {
  id: string;
  title: string;
  answer: string;
  currentCheck: string;
  links: readonly { guideId: string; section: number; label: string }[];
};

export const participationChecklist = [
  {
    id: 'address',
    title: '어느 사이트에 접속하고 누가 운영하나요?',
    answer: '이 사이트에 연결된 주소는 ODYSSEY 공식 홈페이지입니다. 현재 가입·결제 창구로 확인된 주소는 아닙니다.',
    currentCheck: '실제 참여 주소와 해당 서비스의 운영 주체.',
    links: [{ guideId: 'wallet-check', section: 1, label: '접속 주소 확인' }],
  },
  {
    id: 'network',
    title: '결제와 수수료에는 어떤 지갑·네트워크·코인을 쓰나요?',
    answer: '결제 자산과 수수료용 자산은 각각 확인할 항목입니다. 현재 지원 지갑·네트워크·자산 목록은 확인되지 않았습니다.',
    currentCheck: '이용할 서비스의 지원 지갑·네트워크와 결제·수수료 자산.',
    links: [{ guideId: 'wallet-check', section: 2, label: '지갑·네트워크 확인' }],
  },
  {
    id: 'referrer',
    title: '추천인은 언제 정하고 나중에 바꿀 수 있나요?',
    answer: '추천 보상 구조는 발표자료에 설명되어 있지만, 추천인 지정·변경 규칙은 확인되지 않았습니다.',
    currentCheck: '추천인 필수 여부, 입력 시점과 가입 후 변경 가능 여부.',
    links: [{ guideId: 'signup-guide', section: 4, label: '추천인 확인 항목' }],
  },
  {
    id: 'subscription',
    title: '구독·교육을 계속 이용하려면 무엇을 유지해야 하나요?',
    answer: 'V5 발표자료는 OneAI Plus 유지와 월 20달러 요금을 제시합니다. 현재 요금·교육 조건으로 확인된 내용은 아닙니다.',
    currentCheck: '현행 요금, 필수 교육·자격 유지 기준과 구독 만료 후 처리.',
    links: [{ guideId: 'signup-guide', section: 5, label: '구독·교육 조건 확인' }],
  },
  {
    id: 'withdrawal',
    title: '출금 시점·수수료·중도 해제 조건은 무엇인가요?',
    answer: '누적 보상과 지금 출금할 수 있는 수량은 구분해 읽어야 합니다. 현재 출금·해제 조건은 확인되지 않았습니다.',
    currentCheck: '출금 가능 시점·수수료와 선택한 기간의 중도 해제·만기 처리.',
    links: [
      { guideId: 'rewards-and-withdrawals', section: 2, label: '출금·수수료 확인' },
      { guideId: 'staking-howto', section: 1, label: '중도 해제·만기 확인' },
    ],
  },
] as const satisfies readonly ParticipationChecklistItem[];
