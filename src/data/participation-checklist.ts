export type ParticipationChecklistItem = {
  id: string;
  title: string;
  answer: string;
  detail: string;
  currentCheck: string;
  verification: {
    status: 'pending';
    appliesTo: null;
    appliesFrom: null;
    confirmedAt: null;
  };
  links: readonly { guideId: string; section: number; label: string }[];
};

// Historical document explanations do not establish current participation terms.
const pendingVerification = { status: 'pending', appliesTo: null, appliesFrom: null, confirmedAt: null } as const;

export const participationChecklist = [
  {
    id: 'address',
    verification: pendingVerification,
    title: '어느 사이트에 접속하고 누가 운영하나요?',
    answer: '실제 가입·결제에 쓸 주소와 해당 서비스를 운영하는 곳을 공식 안내에서 확인하세요.',
    detail: '이 사이트에 연결된 주소는 ODYSSEY 공식 홈페이지입니다. 현재 가입·결제 창구로 확인된 주소는 아닙니다.',
    currentCheck: '실제 참여 주소와 해당 서비스의 운영 주체.',
    links: [{ guideId: 'wallet-check', section: 1, label: '접속 주소 확인' }],
  },
  {
    id: 'network',
    verification: pendingVerification,
    title: '결제와 수수료에는 어떤 지갑·네트워크·코인을 쓰나요?',
    answer: '이용할 서비스가 지원하는 지갑·네트워크와 결제·수수료에 쓸 코인을 공식 안내에서 확인하세요.',
    detail: '본사 Q&A(2026년 10월 기준, 제3장 2번·PDF 6쪽)는 BOT Chain·BSC 입금을 지원하며 가스용 BNB 보유를 권장한다고 설명합니다. 지원 지갑과 이용 시점의 자산·네트워크는 다시 대조하세요.',
    currentCheck: '이용할 서비스의 지원 지갑·네트워크와 결제·수수료 자산.',
    links: [{ guideId: 'wallet-check', section: 2, label: '지갑·네트워크 확인' }],
  },
  {
    id: 'referrer',
    verification: pendingVerification,
    title: '추천인은 언제 정하고 나중에 바꿀 수 있나요?',
    answer: '추천인이 꼭 필요한지, 언제 입력하는지, 가입 후 바꿀 수 있는지 확인하세요.',
    detail: '추천 보상 구조는 발표자료에 설명되어 있지만, 추천인 지정·변경 규칙은 확인되지 않았습니다.',
    currentCheck: '추천인 필수 여부, 입력 시점과 가입 후 변경 가능 여부.',
    links: [{ guideId: 'signup-guide', section: 4, label: '추천인 확인 항목' }],
  },
  {
    id: 'subscription',
    verification: pendingVerification,
    title: '구독·교육을 계속 이용하려면 무엇을 유지해야 하나요?',
    answer: '현재 계속 내야 할 요금과 필수 교육·자격 유지 기준, 구독이 끝난 뒤의 이용 조건과 처리 방식을 확인하세요.',
    detail: 'V5는 OneAI Plus 유지와 월 20달러를 제시합니다. 본사 Q&A(2026년 10월 기준, 제9장 7번·PDF 16쪽)는 노드 보유자의 교육·트레이닝·커뮤니티 참여 의무와 장기 미활동 시 자격 회수 가능성도 설명합니다.',
    currentCheck: '현행 요금, 필수 교육·자격 유지 기준과 구독 만료 후 처리.',
    links: [{ guideId: 'signup-guide', section: 5, label: '구독·교육 조건 확인' }],
  },
  {
    id: 'withdrawal',
    verification: pendingVerification,
    title: '출금 시점·수수료·중도 해제 조건은 무엇인가요?',
    answer: '넣은 금액과 보상의 출금 가능 시점·수수료, 선택한 기간의 중도 해지 조건과 만기 처리 방식을 각각 확인하세요.',
    detail: '본사 Q&A(2026년 10월 기준, 제7장 3–6번·PDF 12–13쪽)는 원금의 기간별 선형 해제와 중도 해지 불가를 구분합니다. 리워드는 출금 시점별 수수료가 다르고 USDT 동적 리워드는 T+1만 가능하므로 보상 종류별로 확인하세요.',
    currentCheck: '출금 가능 시점·수수료와 선택한 기간의 중도 해제·만기 처리.',
    links: [
      { guideId: 'rewards-and-withdrawals', section: 2, label: '출금·수수료 확인' },
      { guideId: 'staking-howto', section: 1, label: '중도 해제·만기 확인' },
    ],
  },
] as const satisfies readonly ParticipationChecklistItem[];
