export type BeginnerLearningSummaryCopy = {
  title: string;
  aliases?: readonly string[];
  answer: string;
  example?: string;
  scope: string;
  roles?: string[];
  detailNotes?: string[];
};

// Plain openings distinguish V5 plans and the dated headquarters explanation;
// their original source links remain alongside the lesson.
export const beginnerLearningSummaries: Partial<Record<string, BeginnerLearningSummaryCopy>> = {
  '01': {
    title: 'ODYSSEY와 OneAI',
    aliases: ['ODYSSEY는 무엇을 하려는 프로젝트인가요?'],
    answer: 'ODYSSEY는 AI 서비스와 교육·커뮤니티를 연결하려는 프로젝트입니다. OneAI는 그 안에서 사용자가 AI 도구를 활용하도록 돕는 서비스로 소개됩니다.',
    example: '번역이 필요하면 번역 도구를, 발표 자료를 만들려면 문서·이미지 제작 도구를 찾아 쓰는 방식입니다.',
    scope: '실제 이용 가능한 기능과 제공 범위는 공식 안내에서 확인하세요.',
    detailNotes: [
      '본사 Q&A는 ODYSSEY를 BOT Chain 위의 두 번째 핵심 생태계 A2로 설명합니다.',
      'V5 발표자료와 본사 Q&A(2026년 10월 기준, 제1장 1–2번·PDF 1쪽)의 설명입니다. A2는 본사가 설명한 생태계 순서이며, 현재 서비스 제공·성과를 검증한 뜻은 아닙니다.',
    ],
  },
  '02': {
    title: 'OneAI의 주요 기능',
    aliases: ['OneAI로 어떤 일을 할 수 있나요?'],
    answer: 'OneAI는 여러 AI 도구를 한곳에서 연결해 쓰는 서비스를 목표로 합니다.',
    example: '외국어 문서를 번역한 뒤 발표 자료로 정리하는 식입니다. 질문에 답하기, 글·이미지·음성·동영상 만들기, 파일 분석과 작업 수행이 주요 기능으로 제시돼 있습니다.',
    scope: '기능·요금·일정은 발표된 계획이며, 영상의 서비스 화면은 개념 예시입니다. 실제 출시 여부와 제공 범위는 공식 안내에서 확인하세요.',
  },
  '07': {
    title: 'OneAI·GPU·Token 허브의 역할',
    aliases: ['OneAI·GPU·Token 허브는 어떤 역할인가요?'],
    answer: '발표자료는 OneAI를 사용자가 이용할 AI 서비스로, GPU 클라우드를 컴퓨터 연산 자원을 연결할 서비스로 소개합니다.',
    scope: 'Token 허브는 V5와 본사 Q&A의 설명 범위가 다릅니다. 정확한 역할과 현재 제공 여부는 공식 안내에서 확인하세요.',
    detailNotes: [
      'V5 기반 설명은 Token 허브를 AI 모델 API·호출 자원 연결로 풀이합니다. 본사 Q&A(2026년 10월 기준, 제4장 1번·PDF 7쪽)는 Token·생태계 앱의 유통·연결로 설명합니다.',
      '이 내용은 사업 계획에 관한 설명이며, 현재 서비스 제공 여부를 확인한 뜻은 아닙니다.',
    ],
  },
  '08': {
    title: '글로벌 사업 방향',
    aliases: ['오디세이는 해외 사업을 어떻게 넓히려 하나요?'],
    answer: '해외 사용자를 늘리고 지역 거점과 OneAI 사업을 확대한다는 구상입니다.',
    example: '발표자료에서 사용자 수를 읽을 때는 향후 목표와 실제 이용 현황을 구분하세요.',
    scope: '발표자료는 작성 당시의 사업 방향을 설명합니다. 서비스 출시 여부와 이용 조건은 최신 공식 안내에서 확인하세요.',
  },
};
