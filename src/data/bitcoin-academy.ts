import type { MediaLanguage } from '../i18n/media-language';

export type BitcoinLesson = {
  id: `btc-${string}`;
  slug: string;
  title: string;
  aliases?: string[];
  summary: string;
  minutes: number;
  sections: {
    heading: string;
    steps?: { title: string; description: string }[];
    paragraphs: string[];
  }[];
  example: string;
  check: { question: string; options: string[]; correct: number; explanation: string };
  sourceIds: string[];
};

export type BitcoinResource = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  description: string;
  originalLanguage?: MediaLanguage;
  kind: 'official' | 'community';
  checkedAt: string;
  rightsNote: string;
};

// Original introductory text. External documents are linked, not reproduced.
// Stable IDs are separate from the ODYSSEY course and its saved progress.
export const bitcoinCourseTitle = '비트코인 기초';

export const bitcoinLessons: BitcoinLesson[] = [
  {
    id: 'btc-money-and-trust',
    slug: 'money-and-trust',
    title: '돈의 기록과 신뢰',
    aliases: ["돈과 신뢰는 어떤 관계일까요?", "돈을 보내면 무엇이 달라질까요?"],
    summary: '돈을 주고받을 때 누가 기록을 확인하는지부터 살펴봅니다.',
    minutes: 3,
    sections: [
      { heading: '현금 전달과 은행 송금의 차이', paragraphs: ['현금을 건네면 내 손의 돈이 상대방에게 갑니다. 은행 송금은 계좌 기록이 바뀌는 방식입니다. 디지털 정보는 쉽게 복사할 수 있어서, 같은 돈을 두 번 쓰지 않았는지 확인하는 절차가 필요합니다. 이를 이중 지불 문제라고 합니다.'] },
      { heading: '비트코인이 제안한 확인 방식', paragraphs: ['비트코인 백서는 중앙의 금융기관을 거치지 않고 전자적으로 가치를 주고받는 방법을 제안했습니다. 참여자들이 공개된 규칙과 거래 기록을 검증해 이중 지불을 막는 구조입니다. 다만 거래 상대방의 정직함이나 물건의 품질까지 보장하지는 않습니다. 결제 기록의 검증과 사람에 대한 신뢰는 구분해야 합니다.'] },
    ],
    example: '모임 장부에 같은 회비를 두 번 사용한 것으로 적으면 잔액이 맞지 않습니다. 디지털 돈도 이미 사용한 금액을 다시 쓰지 못하도록 기록을 확인해야 합니다.',
    check: { question: '이중 지불 문제는 무엇을 뜻할까요?', options: ['같은 디지털 돈을 두 번 쓰려는 문제', '한 상품의 가격을 두 번 확인하는 일', '두 사람이 장부를 함께 읽는 일'], correct: 0, explanation: '복사하기 쉬운 디지털 정보로 돈을 다루려면, 이미 사용한 돈을 다시 쓰지 못하게 해야 합니다.' },
    sourceIds: ['bitcoin-whitepaper', 'bitcoin-how-it-works'],
  },
  {
    id: 'btc-what-is-bitcoin',
    slug: 'what-is-bitcoin',
    title: '비트코인의 기본 원리',
    aliases: ["비트코인은 무엇일까요?"],
    summary: '결제 네트워크와 단위, 발행 규칙을 나누어 이해합니다.',
    minutes: 3,
    sections: [
      { heading: '네트워크와 화폐 단위', paragraphs: ['비트코인은 중앙 운영자 없이 참여자들이 함께 유지하는 결제 네트워크이자 그 안에서 사용하는 디지털 화폐입니다. BTC는 비트코인의 단위 표기입니다. 1 BTC는 100,000,000사토시로 나뉘므로, 금액을 나타낼 때 반드시 1 BTC 전체를 기준으로 할 필요는 없습니다.'] },
      { heading: '발행 한도와 가격은 별개입니다', paragraphs: ['현재 합의 규칙은 비트코인의 총발행량을 약 2,100만 BTC로 제한합니다. 새 발행량은 정해진 규칙에 따라 줄어듭니다. 그러나 공급이 제한된다는 사실이 가격 상승이나 원금 보장을 뜻하지는 않습니다. 비트코인 네트워크와 비트코인을 취급하는 회사도 서로 다른 대상입니다.'] },
    ],
    example: '1미터를 센티미터로 나누어 적듯이 BTC도 더 작은 단위로 표현할 수 있습니다. 0.00001000 BTC와 1,000사토시는 같은 금액입니다.',
    check: { question: '비트코인의 발행 한도를 어떻게 이해해야 할까요?', options: ['가격 상승을 보장하는 약속', '현재 합의 규칙에 따른 공급 제한', '어느 회사가 정하는 예금 금리'], correct: 1, explanation: '발행 규칙은 공급에 관한 규칙입니다. 시장가격이나 보유자의 수익을 보장하는 약속은 아닙니다.' },
    sourceIds: ['bitcoin-faq', 'bitcoin-safety'],
  },
  {
    id: 'btc-blocks-miners-and-nodes',
    slug: 'blocks-miners-and-nodes',
    title: '블록·채굴자·노드의 역할',
    aliases: ["블록·채굴자·노드는 무엇이 다를까요?"],
    summary: '기록을 묶는 일, 작업증명, 규칙 검증의 역할을 구분합니다.',
    minutes: 4,
    sections: [
      { heading: '채굴자는 블록을 만들기 위해 경쟁합니다', paragraphs: ['블록은 거래를 묶은 기록입니다. 각 블록은 이전 블록과 연결됩니다. 채굴자는 많은 계산을 반복해 작업증명(PoW) 조건을 만족하는 블록을 찾습니다. 유효한 블록이 채택되면 규칙에 따른 새 발행 비트코인과 거래 수수료를 받을 수 있습니다. 비트코인 자체는 코인을 맡겨 보상을 받는 스테이킹 방식으로 운영되지 않습니다.'] },
      { heading: '풀 노드는 규칙을 직접 확인합니다', paragraphs: ['풀 노드는 거래와 블록이 합의 규칙에 맞는지 직접 검증합니다. 채굴자가 만든 블록이라도 규칙에 어긋나면 받아들이지 않습니다. 풀 노드를 운영한다는 이유만으로 채굴 보상이 생기는 것은 아닙니다. 블록 생성 간격의 목표 평균은 약 10분이지만, 개별 블록이 정확히 10분마다 나오는 것은 아닙니다.'] },
    ],
    example: '기록을 제안하는 사람과 그 기록이 규칙에 맞는지 검사하는 사람을 떠올려 보세요. 채굴과 풀 노드 검증은 다른 역할이며, 같은 사람이 두 역할을 맡을 수도 있습니다. 이 사이트의 ODYSSEY 노드 상품과도 구분해 읽어야 합니다.',
    check: { question: '비트코인 풀 노드의 역할에 맞는 설명은 무엇일까요?', options: ['코인을 맡긴 사람에게 확정 이자를 지급합니다', '모든 운영자에게 채굴 보상을 지급합니다', '거래와 블록이 규칙에 맞는지 검증합니다'], correct: 2, explanation: '풀 노드는 규칙을 검증합니다. 작업증명으로 블록을 찾는 채굴이나 스테이킹 상품과 같은 뜻이 아닙니다.' },
    sourceIds: ['bitcoin-block-chain', 'bitcoin-faq', 'bitcoin-safety'],
  },
  {
    id: 'btc-wallets-and-keys',
    slug: 'wallets-and-keys',
    title: '지갑과 개인키의 역할',
    aliases: ["지갑과 개인키는 어떤 관계일까요?"],
    summary: '누가 키를 보관하는지와 복구 정보의 중요성을 배웁니다.',
    minutes: 4,
    sections: [
      { heading: '지갑은 사용 권한을 관리합니다', paragraphs: ['비트코인은 지갑 앱 안의 파일로 보관되는 것이 아니라 네트워크의 거래 기록으로 확인됩니다. 지갑은 개인키를 관리하고 거래에 서명하는 도구입니다. 받는 주소는 알려줄 수 있지만 개인키와 복구 문구는 비밀로 지켜야 합니다. 복구 문구를 알면 연결된 비트코인을 사용할 수 있는 경우가 많습니다.'] },
      { heading: '직접 보관과 위탁 보관', paragraphs: ['비수탁형 지갑은 사용자가 키를 직접 관리합니다. 기기 분실에 대비해 해당 지갑이 요구하는 백업 방식을 이해해야 하며, 복구 정보까지 잃으면 자금을 복구하지 못할 수 있습니다. 수탁형 서비스는 사업자가 키를 관리하므로 출금과 자산 보호를 그 사업자에게 의존합니다. 비밀번호 재설정과 비수탁 지갑 복구는 같은 절차가 아닙니다.'] },
    ],
    example: '휴대전화가 고장 났다는 상황을 종이에 적어 보세요. 내가 가진 것이 로그인 계정인지, 키를 복구하는 백업인지 구분해 보는 연습입니다. 실제 개인키나 복구 문구를 이 사이트에 입력하지 마세요. 다른 사람에게도 보내지 마세요.',
    check: { question: '고객센터를 자처한 사람이 복구 문구를 요청하면 어떻게 해야 할까요?', options: ['일부 단어만 보내줍니다', '보내지 않고 별도의 공식 경로로 확인합니다', '화면을 공유해 대신 입력하게 합니다'], correct: 1, explanation: '복구 문구와 개인키는 자금 사용 권한과 연결됩니다. 지원 담당자를 포함해 다른 사람에게 제공해서는 안 됩니다.' },
    sourceIds: ['bitcoin-how-it-works', 'bitcoin-wallet-security', 'bitcoin-scams'],
  },
  {
    id: 'btc-transactions-and-fees',
    slug: 'transactions-and-fees',
    title: '거래 기록과 수수료 확인',
    aliases: ["거래와 수수료는 어떻게 확인할까요?"],
    summary: '송금액과 수수료, 전파와 확인을 각각 구분합니다.',
    minutes: 4,
    sections: [
      { heading: '보내는 금액과 수수료는 다릅니다', paragraphs: ['온체인 거래는 비트코인의 기본 블록체인에 기록하는 거래입니다. 이전에 받은 금액을 사용하고 상대방에게 줄 금액과 거스름돈 등을 새로 지정합니다.', '수수료는 보내는 금액의 일정 비율로 정해지지 않습니다. 거래 데이터의 크기와 선택한 수수료율, 블록 공간의 수요에 영향을 받습니다.'] },
      {
        heading: '전파됐다고 확인된 것은 아닙니다',
        steps: [
          { title: '네트워크 전파', description: '거래는 아직 미확인 상태입니다.' },
          { title: '첫 확인', description: '블록에 포함되면 확인 수가 1이 됩니다.' },
          { title: '추가 확인', description: '후속 블록이 쌓이면 확인 수가 늘어납니다.' },
        ],
        paragraphs: ['혼잡도와 수수료율 등에 따라 기다리는 시간이 달라지며, 특정 시간 안의 포함을 보장할 수 없습니다. 이미 확인된 거래를 고객센터가 취소해 주는 구조도 아닙니다.'],
      },
      { heading: 'vB와 sat/vB 읽는 법', paragraphs: ['vB(가상 바이트)는 수수료 계산에 쓰는 거래 데이터 크기의 단위입니다. 보내는 비트코인의 양을 뜻하지는 않습니다.', 'sat는 비트코인의 작은 금액 단위인 사토시를 뜻합니다. 1 BTC는 100,000,000사토시입니다. sat/vB는 거래 크기 1 vB당 내는 사토시 수입니다. 5 sat/vB라면 1 vB마다 5사토시를 냅니다.'] },
    ],
    example: '가상의 거래 크기가 200 vB이고 수수료율이 5 sat/vB라면 수수료는 1,000사토시입니다. 송금액 자체를 곱하는 계산이 아닙니다.',
    check: { question: '같은 금액을 보내면 수수료도 항상 같을까요?', options: ['아니요. 거래 크기와 수수료율 등이 다를 수 있습니다', '네. 언제나 송금액에 비례합니다', '네. 모든 온체인 거래는 무료입니다'], correct: 0, explanation: '송금액이 같아도 사용되는 입력과 거래 구조, 선택한 수수료율에 따라 수수료가 달라질 수 있습니다.' },
    sourceIds: ['bitcoin-transactions', 'bitcoin-transaction-weight', 'bitcoin-faq', 'bitcoin-safety'],
  },
  {
    id: 'btc-lightning-payments',
    slug: 'lightning-payments',
    title: '라이트닝 결제의 구조와 조건',
    aliases: ["라이트닝 결제는 무엇이 다를까요?"],
    summary: '결제 채널과 유동성, 키를 맡기는 방식의 차이를 살펴봅니다.',
    minutes: 4,
    sections: [
      { heading: '채널로 연결된 결제 경로', paragraphs: ['라이트닝은 비트코인 위에서 동작하는 결제 프로토콜입니다. 참여자들은 결제 채널의 잔액 상태를 바꾸며, 필요할 때 기본 블록체인에서 정산할 수 있습니다. 여러 채널을 잇는 경로로도 결제할 수 있습니다. 매번 모든 결제를 새 온체인 거래로 기록하는 방식과는 다릅니다.'] },
      { heading: '잔액 외에 확인할 조건이 있습니다', paragraphs: ['결제 경로에는 보낼 방향으로 사용할 수 있는 잔액, 즉 유동성이 필요합니다. 받는 쪽의 여유와 경로 상태도 영향을 줍니다. 경로 수수료나 서비스 비용이 생길 수 있으며, 무료 또는 즉시 성공이 항상 보장되지는 않습니다. 비수탁 방식은 키와 채널 관리 책임을 확인하고, 수탁 방식은 사업자의 출금 조건과 보관 위험을 확인해야 합니다.'] },
    ],
    example: '잔액이 표시되어도 결제 경로의 한 구간에 보낼 여유가 부족하면 결제가 실패할 수 있습니다. 도로가 연결되어 있어도 필요한 방향의 통행 여유가 있어야 한다는 비유로 이해해 보세요.',
    check: { question: '라이트닝 결제에 관한 설명 중 맞는 것은 무엇일까요?', options: ['잔액만 있으면 모든 결제가 무료로 즉시 성공합니다', '모든 라이트닝 서비스는 사용자가 키를 보관합니다', '유동성·경로·보관 방식에 따라 이용 조건이 달라집니다'], correct: 2, explanation: '라이트닝도 경로와 유동성, 수수료 조건을 확인해야 합니다. 서비스가 수탁형인지 비수탁형인지도 별도로 구분해야 합니다.' },
    sourceIds: ['lightning-introduction', 'lightning-routing', 'lightning-errors', 'bitcoin-safety'],
  },
  {
    id: 'btc-risks-and-scams',
    slug: 'risks-and-scams',
    title: '손실 위험과 사기 예방',
    aliases: ["어떤 위험과 사기를 조심해야 할까요?"],
    summary: '가격 변동, 복구 불가, 사칭 요청을 구분해 확인합니다.',
    minutes: 3,
    sections: [
      { heading: '기술의 규칙이 손실을 막아주지는 않습니다', paragraphs: ['비트코인 가격은 크게 변할 수 있습니다. 키를 잃거나 잘못된 주소로 보내는 실수, 서비스의 해킹과 출금 중단도 손실로 이어질 수 있습니다. 블록체인 기록은 공개되므로 완전한 익명 거래라고 생각해서도 안 됩니다. 네트워크가 검증한다는 사실과 내가 이용하는 서비스의 안전성은 별개의 문제입니다.'] },
      { heading: '급하게 행동하도록 만드는 요청', paragraphs: ['확정 수익을 약속하거나, 먼저 보내면 더 많이 돌려준다거나, 출금을 풀기 위해 추가 입금을 요구하면 멈추고 확인하세요. 공식 담당자를 흉내 낸 계정과 가짜 사이트도 있습니다. 메시지의 링크 대신 알고 있던 공식 경로로 다시 확인하고, 개인키·복구 문구·원격제어 권한을 넘기지 마세요.'] },
    ],
    example: '“오늘 안에 보내야 계정을 복구해 준다”는 메시지를 받았다고 가정해 보세요. 급하게 답하지 말고, 기존에 확인한 공식 연락 경로로 사실을 확인하세요. 메시지에 적힌 연락처만으로 진위를 판단하지 않습니다.',
    check: { question: '출금을 풀려면 먼저 추가 입금을 하라는 메시지가 오면 무엇을 먼저 할까요?', options: ['요청을 멈추고 별도로 확인한 공식 경로로 확인합니다', '마감이 임박했으니 바로 입금합니다', '안전 확인용으로 복구 문구를 보냅니다'], correct: 0, explanation: '급한 추가 입금이나 비밀 정보 요구는 사기의 신호일 수 있습니다. 상대방이 준 링크와 연락처만으로 확인을 끝내지 마세요.' },
    sourceIds: ['bitcoin-safety', 'bitcoin-scams', 'bitcoin-wallet-security'],
  },
  {
    id: 'btc-reading-and-verifying',
    slug: 'reading-and-verifying',
    title: '자료를 읽고 직접 확인하는 법',
    summary: '원문·해설·서비스 광고를 구분하며 다음 학습을 준비합니다.',
    minutes: 3,
    sections: [
      { heading: '자료의 역할과 작성 시점을 봅니다', paragraphs: ['백서는 설계의 출발점을 이해하는 자료입니다. 현재의 세부 동작은 개발 문서와 구현, 관련 규격을 함께 봐야 합니다. 해설 글은 이해를 돕지만 작성자의 해석이 들어갈 수 있습니다. 제목만 읽지 말고 발행 주체, 작성·수정 시점, 원문 링크를 확인하세요.'] },
      { heading: '주장을 확인 가능한 질문으로 바꿉니다', paragraphs: ['“빠르고 안전하다”는 표현을 보면 무엇과 비교했는지, 어떤 조건에서 가능한지 물어보세요. 네트워크의 기능인지 특정 회사의 서비스 약속인지도 구분합니다. 외부 학습 자료의 무료 열람과 복제·번역·재배포 허가는 서로 다릅니다. 이 과정은 원문을 통째로 옮기지 않고 새로 쓴 설명과 출처 링크를 제공합니다.'] },
    ],
    example: '“라이트닝은 항상 무료”라는 문장을 보면 수수료 규격과 서비스 조건을 찾아 비교해 보세요. 근거 문서에 조건이 붙어 있다면 그 조건을 빼고 일반화하지 않습니다. 자료실의 원문에서도 같은 방식으로 조건을 확인해 보세요.',
    check: { question: '외부 자료를 무료로 읽을 수 있으면 자유롭게 옮겨도 될까요?', options: ['네. 검색되는 자료는 모두 자유 이용입니다', '아니요. 해당 자료와 제3자 콘텐츠의 이용 조건을 따로 확인해야 합니다', '네. 출처 이름만 적으면 언제나 가능합니다'], correct: 1, explanation: '열람 가능 여부와 재사용 권한은 다릅니다. 외부 페이지의 표기와 그 안에 포함된 제3자 자료의 권리는 별도로 확인해야 합니다.' },
    sourceIds: ['bitcoin-whitepaper', 'bitcoin-block-chain', 'lightning-routing'],
  },
];

const linkedSourceRights = '원문 링크만 제공합니다. 외부 자료의 이용 조건은 해당 출처에서 확인하세요.';

// "official" identifies a primary project/technical source, not a central Bitcoin authority.
export const bitcoinResources: BitcoinResource[] = [
  { id: 'bitcoin-whitepaper', title: '비트코인 백서', publisher: 'Satoshi Nakamoto', url: 'https://bitcoin.org/bitcoin.pdf', description: '전자 현금과 이중 지불 문제, 작업증명의 설계 출발점을 읽는 원문입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-how-it-works', title: '비트코인의 작동 방식', publisher: 'Bitcoin.org', url: 'https://bitcoin.org/en/how-it-works', description: '거래 기록, 개인키, 채굴의 관계를 설명하는 입문 자료입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-faq', title: '비트코인 자주 묻는 질문', publisher: 'Bitcoin.org', url: 'https://bitcoin.org/en/faq', description: '단위, 공급, 수수료와 보관 방식에 관한 질문을 더 살펴봅니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-block-chain', title: '개발 문서: 블록체인', publisher: 'Bitcoin Developer Guide', url: 'https://developer.bitcoin.org/devguide/block_chain.html', description: '합의 규칙, 작업증명과 블록 검증을 자세히 읽는 기술 자료입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-transactions', title: '개발 문서: 거래', publisher: 'Bitcoin Developer Guide', url: 'https://developer.bitcoin.org/devguide/transactions.html', description: '이전에 받은 금액을 사용하고 새 출력을 만드는 거래 구조를 설명합니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-transaction-weight', title: '기술 제안: 거래의 가상 크기', publisher: 'Bitcoin BIPs', url: 'https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki', description: '거래 무게와 가상 크기(vB)를 정의한 Segregated Witness 기술 제안입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-wallet-security', title: '지갑을 안전하게 관리하는 법', publisher: 'Bitcoin.org', url: 'https://bitcoin.org/en/secure-your-wallet', description: '지갑 백업, 기기 보안과 외부 보관 서비스의 위험을 확인합니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-safety', title: '사용 전에 알아둘 사항', publisher: 'Bitcoin.org', url: 'https://bitcoin.org/en/you-need-to-know', description: '가격 변동, 공개 기록, 확인 시간과 거래 취소의 한계를 읽습니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'bitcoin-scams', title: '비트코인 사기 유형 확인', publisher: 'Bitcoin.org', url: 'https://bitcoin.org/en/scams', description: '사칭, 가짜 사이트, 선입금 요구 등 자주 쓰이는 수법을 살펴봅니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'lightning-introduction', title: '라이트닝 규격: 개요', publisher: 'Lightning BOLTs', url: 'https://github.com/lightning/bolts/blob/master/00-introduction.md', description: '결제 채널과 기본 블록체인 정산의 관계를 설명하는 기술 원문입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'lightning-routing', title: '라이트닝 규격: 경로와 수수료', publisher: 'Lightning BOLTs', url: 'https://github.com/lightning/bolts/blob/master/07-routing-gossip.md', description: '경로 정보와 결제 중계 수수료의 규칙을 확인하는 심화 자료입니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'lightning-errors', title: '라이트닝 규격: 결제 실패 조건', publisher: 'Lightning BOLTs', url: 'https://github.com/lightning/bolts/blob/master/04-onion-routing.md', description: '채널 여유 부족, 수수료 부족 등 결제가 실패하는 조건을 확인합니다.', kind: 'official', originalLanguage: 'en', checkedAt: '2026-10-30', rightsNote: linkedSourceRights },
  { id: 'atomic-bitcoin-community', title: 'ATOMIC BITCOIN 커뮤니티 자료', publisher: 'ATOMIC BITCOIN', url: 'https://atomicbtc.notion.site/ATOMIC-ITCOIN-8808cd293d9e4fd294a03fdd590c2131', description: '사용자가 공유한 외부 학습 모음입니다. 이 사이트의 입문 과정과 별도로 열립니다.', kind: 'community', originalLanguage: 'ko-en', checkedAt: '2026-10-30', rightsNote: '해당 페이지 하단의 CC BY-SA 4.0 표기가 제3자 책·이미지·PDF까지 포괄하는지는 별도 확인이 필요합니다. 이 사이트의 자체 원고와 코드에 해당 라이선스를 적용한다는 뜻은 아닙니다.' },
];
