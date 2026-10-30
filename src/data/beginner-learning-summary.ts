export type BeginnerLearningSummaryCopy = {
  title: string;
  answer: string;
  example: string;
  scope: string;
  roles?: string[];
  detailNotes?: string[];
};

// Plain openings distinguish V5 plans and the dated headquarters explanation;
// their original source links remain alongside the lesson.
export const beginnerLearningSummaries: Partial<Record<string, BeginnerLearningSummaryCopy>> = {
  '01': {
    title: 'ODYSSEY는 무엇을 하려는 프로젝트인가요?',
    answer: 'ODYSSEY는 AI 서비스와 교육·커뮤니티를 연결하려는 사업 구상입니다.',
    roles: [
      'OSEY는 이 사이트에서 자료를 풀어 설명하는 안내자입니다.',
      'OneAI는 자료에 제시된 AI 서비스 구상입니다.',
    ],
    example: '문서를 번역하거나 발표 자료를 만들고 싶은 사람이, 작업에 맞는 AI 도구를 찾아 쓰도록 연결한다는 구상입니다. 이런 작업을 맡는 서비스로 OneAI가 제시됩니다.',
    scope: '최신 제공 범위는 공식 안내로 확인하세요.',
    detailNotes: [
      '본사 Q&A는 BOT Chain 위의 두 번째 핵심 생태계 A2로 설명합니다.',
      'V5 발표자료와 본사 Q&A(2026년 10월 기준, 제1장 1–2번·PDF 1쪽)의 설명입니다. A2는 본사가 설명한 생태계 순서이며, 현재 서비스 제공·성과를 검증한 뜻은 아닙니다. 최신 제공 범위는 공식 안내로 확인하세요.',
    ],
  },
  '02': {
    title: 'OneAI로 어떤 일을 할 수 있나요?',
    answer: 'OneAI는 문서를 번역하거나 발표 자료와 이미지를 만들 때, 작업에 맞는 여러 AI 도구를 한곳에서 연결한다는 구상입니다.',
    example: '외국어 문서를 번역하고 그 내용을 발표 자료로 정리하는 작업이 한 예입니다. 자료는 질문에 답하기, 글·이미지·음성·동영상 만들기, 파일 분석과 작업 수행을 기능 구상으로 소개합니다.',
    scope: '발표된 기능·요금·일정의 계획을 설명하는 페이지입니다. 영상 속 화면도 개념 예시이며, 실제 이용 가능한 기능과 출시 여부는 공식 안내에서 확인하세요.',
  },
  '07': {
    title: 'OneAI·GPU·Token 허브는 어떤 역할인가요?',
    answer: 'OneAI는 사람이 쓰는 AI 서비스, GPU 클라우드는 AI 작업에 필요한 컴퓨터 자원을 연결하는 구상입니다. Token 허브는 자료마다 설명 범위가 달라 역할을 더 확인해야 합니다.',
    example: '문서를 번역하는 사람이 접하는 쪽은 OneAI이고, AI 작업을 처리할 컴퓨터 자원을 연결하는 쪽은 GPU 클라우드입니다. 이 예는 사업 구상을 풀어 설명한 것이며, 지금 이용할 수 있다는 뜻은 아닙니다.',
    scope: 'V5 기반 설명은 Token 허브를 AI 모델 API·호출 자원 연결로 풀이합니다. 본사 Q&A(2026년 10월 기준, 제4장 1번·PDF 7쪽)는 Token·생태계 앱의 유통·연결로 설명합니다. 정확한 범위와 현재 제공 여부는 공식 안내로 확인하세요.',
  },
  '08': {
    title: '글로벌 성장·상장 목표는 무엇을 뜻하나요?',
    answer: '사용자를 늘리고 OneAI 사업을 해외로 넓히며 FBAC를 통해 합병·상장을 추진한다는 계획입니다. 발표된 목표는 현재 이용자 수·매출이나 확정된 성과를 뜻하지 않습니다.',
    example: '‘사용자 500만 명을 목표로 한다’는 말은 ‘지금 500만 명이 이용한다’는 뜻이 아닙니다. 합병·상장 계획도 완료된 결과와는 구분해야 합니다.',
    scope: 'V5의 2026~2028년 성장 목표와 FBAC·SPAC 사업결합 구상입니다. 실제 출시·이용자·매출과 합병·상장 승인 상태를 확인하세요. 주식 소유권·지급은 대상 법인과 공식 계약상 권리·조건을 별도로 확인해야 합니다.',
  },
};
