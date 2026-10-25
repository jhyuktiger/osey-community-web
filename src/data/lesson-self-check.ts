export type LessonSelfCheckCopy = {
  question: string;
  options: readonly { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
};

export const lessonSelfChecks: Partial<Record<string, LessonSelfCheckCopy>> = {
  '01': {
    question: '이 사이트에서 OSEY는 어떤 역할인가요?',
    options: [
      { id: 'ai-service', text: '여러 AI 도구를 연결하는 서비스' },
      { id: 'guide', text: 'ODYSSEY 자료를 풀어 설명하는 안내자' },
      { id: 'blockchain', text: 'AI 생태계의 기반 블록체인 네트워크' },
    ],
    correctOptionId: 'guide',
    explanation: 'OSEY는 이 사이트의 안내자입니다. 자료에서 AI 서비스 구상은 OneAI, 기반 블록체인 네트워크는 BOT Chain으로 소개됩니다.',
  },
  '02': {
    question: 'OneAI의 소개 내용을 읽을 때 무엇을 구분해야 하나요?',
    options: [
      { id: 'plan-and-availability', text: '발표된 기능 구상과 실제 이용 가능한 기능' },
      { id: 'all-available', text: '소개된 기능은 모두 지금 이용할 수 있다는 뜻' },
      { id: 'demo-is-release', text: '영상 속 개념 화면은 서비스 출시를 확인하는 근거' },
    ],
    correctOptionId: 'plan-and-availability',
    explanation: '이 페이지는 OneAI의 기능·요금·일정에 관한 계획을 설명합니다. 영상 속 화면도 개념 예시이므로, 실제 이용 가능한 기능과 출시 여부는 공식 안내로 확인하세요.',
  },
  '05': {
    question: '노드 유형을 비교할 때 무엇을 확인해야 하나요?',
    options: [
      { id: 'cash-yield', text: '컴퓨팅 파워 비율을 확정 현금 수익률로 보기' },
      { id: 'computer-purchase', text: '노드 참여를 실물 컴퓨터 구매로 보기' },
      { id: 'participation-conditions', text: '참여금액·OneAI 구독 기간·혜택의 실제 제공 조건 확인하기' },
    ],
    correctOptionId: 'participation-conditions',
    explanation: '노드마다 참여금액과 구독·혜택 조건이 다릅니다. 컴퓨팅 파워 비율은 현금 수익률이 아니며, 실제 결제 자산·구독 유지 조건·계약상 권리는 별도로 확인해야 합니다.',
  },
};
