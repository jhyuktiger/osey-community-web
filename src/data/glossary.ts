/** Plain-language help only; project availability and source conditions remain in page copy. */
export const glossary = {
  evm: {
    term: 'EVM',
    definition: '이더리움에서 ‘스마트 계약’이라는 프로그램을 실행하는 환경입니다. 스마트 계약은 미리 정한 규칙대로 작동합니다.',
  },
  dapp: {
    term: 'DApp',
    definition: '블록체인에 연결해 일부 기능을 실행하는 앱입니다. 화면을 둘러보는 것과 지갑에서 거래를 승인하는 것은 별개입니다.',
  },
  api: {
    term: 'API',
    definition: '프로그램끼리 기능과 데이터를 주고받도록 정한 연결 규칙입니다.',
  },
  dao: {
    term: 'DAO',
    definition: '여러 사람이 블록체인 규칙을 바탕으로 함께 의견을 내고 운영하는 조직입니다. 자료에 DAO가 적혀 있어도 현재 투표권이나 배분을 보장하지는 않습니다.',
  },
  u: {
    term: 'U',
    definition: '발표자료 원문에 사용된 표시 단위입니다. 실제 결제 자산과 환산 기준은 별도 확인이 필요합니다.',
  },
  rights: {
    term: '혜택과 권리',
    definition: '자료에 나온 혜택과 권리 관련 항목을 묶어 부르는 말입니다. 실제 적용 조건과 지급 여부는 별도 확인이 필요합니다.',
  },
} as const;

export type GlossaryTerm = keyof typeof glossary;
