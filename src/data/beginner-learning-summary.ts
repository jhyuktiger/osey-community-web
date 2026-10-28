export type BeginnerLearningSummaryCopy = {
  title: string;
  answer: string;
  example: string;
  scope: string;
};

// Plain openings distinguish V5 plans and the dated headquarters explanation;
// their original source links remain alongside the lesson.
export const beginnerLearningSummaries: Partial<Record<string, BeginnerLearningSummaryCopy>> = {
  '01': {
    title: 'ODYSSEY는 무엇을 하려는 프로젝트인가요?',
    answer: 'ODYSSEY는 사람들이 AI 서비스를 배우고 이용하도록 교육·커뮤니티와 AI 서비스를 연결하려는 사업 구상입니다. 본사 Q&A는 BOT Chain 위의 두 번째 핵심 생태계 A2로 설명합니다. OSEY는 이 사이트에서 자료를 풀어 설명하는 안내자이고, OneAI는 자료에 제시된 AI 서비스 구상입니다.',
    example: '문서를 번역하거나 발표 자료를 만들고 싶은 사람이, 작업에 맞는 AI 도구를 찾아 쓰도록 연결한다는 구상입니다. 이런 작업을 맡는 서비스로 OneAI가 제시됩니다.',
    scope: 'V5 발표자료와 본사 Q&A(2026년 10월 기준, 제1장 1–2번·PDF 1쪽)의 설명입니다. A2는 본사가 설명한 생태계 순서이며, 현재 서비스 제공·성과를 검증한 뜻은 아닙니다. 최신 제공 범위는 공식 안내로 확인하세요.',
  },
  '02': {
    title: 'OneAI로 어떤 일을 할 수 있나요?',
    answer: 'OneAI는 문서를 번역하거나 발표 자료와 이미지를 만들 때, 작업에 맞는 여러 AI 도구를 한곳에서 연결한다는 구상입니다.',
    example: '외국어 문서를 번역하고 그 내용을 발표 자료로 정리하는 작업이 한 예입니다. 자료는 질문에 답하기, 글·이미지·음성·동영상 만들기, 파일 분석과 작업 수행을 기능 구상으로 소개합니다.',
    scope: '발표된 기능·요금·일정의 계획을 설명하는 페이지입니다. 영상 속 화면도 개념 예시이며, 실제 이용 가능한 기능과 출시 여부는 공식 안내에서 확인하세요.',
  },
};
