/** Plain-language help only; project availability and source conditions remain in page copy. */
export const glossary = {
  evm: {
    term: 'EVM',
    definition: '이더리움에서 스마트 계약의 코드를 실행하는 가상 실행 환경입니다.',
  },
  dapp: {
    term: 'DApp',
    definition: '블록체인 같은 분산 네트워크의 스마트 계약과 사용자 화면을 연결한 앱입니다.',
  },
  api: {
    term: 'API',
    definition: '프로그램끼리 기능과 데이터를 주고받도록 정한 연결 규칙입니다.',
  },
  dao: {
    term: 'DAO',
    definition: '구성원이 공동 목표를 위해 블록체인 기반 규칙으로 운영하는 조직입니다. 이 자료의 DAO 표기가 현재 투표권이나 배분을 보장하지는 않습니다.',
  },
  u: {
    term: 'U',
    definition: '발표자료 원문에 사용된 표시 단위입니다. 실제 결제 자산과 환산 기준은 별도 확인이 필요합니다.',
  },
  rights: {
    term: '권익',
    definition: '자료에 제시된 혜택과 권리 관련 항목을 가리킵니다. 실제 적용 조건과 지급 여부는 별도 확인이 필요합니다.',
  },
} as const;

export type GlossaryTerm = keyof typeof glossary;
