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
    title: '글로벌 성장과 상장 계획',
    aliases: ['글로벌 성장·상장 목표는 무엇을 뜻하나요?'],
    answer: '해외 사용자를 늘리고 OneAI 사업을 넓히는 한편, FBAC를 통한 합병·상장을 추진한다는 계획입니다.',
    example: '사용자 500만 명이라는 목표가 발표됐다고 해서 현재 그만큼의 사람이 이용한다는 뜻은 아닙니다. 합병·상장 계획도 완료된 결과와 구분해 읽어야 합니다.',
    scope: 'V5는 2026~2028년 성장 목표와 FBAC·SPAC 사업결합 계획을 제시합니다. 현재 출시·이용자·매출과 합병·상장 승인 상태는 공식 자료로 확인하세요. 주식 소유권·지급 조건은 대상 법인과 공식 계약에서 따로 확인해야 합니다.',
  },
};
