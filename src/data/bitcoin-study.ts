import type { MediaLanguage } from '../i18n/media-language';
import rawGuides from './bitcoin-study-guides.json' with { type: 'json' };
import { bitcoinResources, type BitcoinResource } from './bitcoin-academy.ts';

export type BitcoinStudyGuide = {
  id: string; slug: string; group: string; title: string; aliases?: string[]; summary: string;
  sections: { heading: string; paragraphs: string[] }[];
  example: string; checks: string[]; sourceIds: string[]; related: string[];
};
export const bitcoinStudyGroups = [
  { id: 'history', title: '돈과 비트코인의 역사', purpose: '돈의 기록 방식이 어떻게 바뀌었고, 비트코인이 왜 등장했는지 살펴봐요.' },
  { id: 'technology', title: '기술과 검증 원리', purpose: '서명과 거래 기록을 어떻게 확인하는지 알아봐요.' },
  { id: 'money', title: '저축과 위험 이해', purpose: '적립식 매수의 한계와 가격 변동 위험을 함께 살펴봐요.' },
  { id: 'evidence', title: '주장·자료·정책 검증', purpose: '차트·뉴스·정책의 주장을 원문과 비교해 확인해요.' },
  { id: 'practice', title: '보관·결제·커뮤니티', purpose: '보관과 백업, 결제와 환불 전에 확인할 내용을 배워요.' },
];
export const bitcoinStudyGuides = rawGuides as BitcoinStudyGuide[];
const rightsNote = '원문 링크만 제공합니다. 외부 자료의 이용 조건은 해당 출처에서 확인하세요.';
const source = (id: string, title: string, publisher: string, url: string, description: string, originalLanguage?: MediaLanguage): BitcoinResource => ({
  id, title, publisher, url, description, originalLanguage, kind: 'official', checkedAt: '2026-11-01', rightsNote,
});
export const bitcoinStudySources: BitcoinResource[] = [
  source('money-creation', 'Money creation in the modern economy (2014)', 'Bank of England', 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy', '은행 대출로 예금이 만들어지는 과정과 중앙은행 정책의 관계를 살펴봅니다.', 'en'),
  source('bitcoin-development', 'Bitcoin development', 'Bitcoin.org / Bitcoin Core', 'https://bitcoin.org/en/development', '비트코인 개발에 참여하는 방법과 코드 검토·논의 경로를 확인합니다.', 'en'),
  source('bitcoin-privacy', 'Protect your privacy', 'Bitcoin.org', 'https://bitcoin.org/en/protect-your-privacy', '공개 거래 기록이 주소와 신원을 연결할 수 있는 이유를 살펴봅니다.', 'en'),
  source('dca-definition', 'Dollar Cost Averaging', 'SEC / Investor.gov', 'https://www.investor.gov/introduction-investing/investing-basics/glossary/dollar-cost-averaging', '일정한 간격으로 같은 금액을 나누어 투자한다는 정액 분할 매수의 뜻을 확인합니다.', 'en'),
  source('sec-bitcoin-etp', 'Statement on the Approval of Spot Bitcoin ETPs (2024-01-10)', 'U.S. Securities and Exchange Commission', 'https://www.sec.gov/newsroom/speeches-statements/gensler-statement-spot-bitcoin-011023', '현물 비트코인 ETP 승인 범위와 투자 위험에 관한 SEC 위원장의 설명을 읽습니다.', 'en'),
  source('cambridge-energy', 'CBECI: Methodology', 'Cambridge Centre for Alternative Finance', 'https://ccaf.io/cbnsi/cbeci/methodology', '비트코인 전력 소비 추정치에 쓰인 채굴 장비·비용 가정과 계산 방법을 확인합니다.', 'en'),
  source('cambridge-emissions', 'Bitcoin GHG Emissions: Methodology', 'Cambridge Centre for Alternative Finance', 'https://ccaf.io/cbnsi/cbeci/ghg/methodology', '채굴 지역과 전력 구성으로 온실가스 배출량을 추정하는 방법과 한계를 살펴봅니다.', 'en'),
  source('bitcoin-taproot', 'BIP 341: Taproot', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki', 'Taproot 출력의 사용 조건과 서명 검증 규칙을 정의한 기술 제안을 읽습니다.', 'en'),
  source('rgb-project', 'RGB smart contracts', 'RGB project', 'https://rgb.tech/', 'RGB 프로젝트가 설명하는 스마트 계약의 구조와 활용 범위를 살펴봅니다.', 'en'),
  source('us-bitcoin-reserve', 'Strategic Bitcoin Reserve: Executive Order (2025-03-06)', 'The White House', 'https://www.whitehouse.gov/presidential-actions/2025/03/establishment-of-the-strategic-bitcoin-reserve-and-united-states-digital-asset-stockpile/', '미국 전략 비트코인 준비금의 설치·관리와 보유 자산 처리에 관한 행정명령을 읽습니다.', 'en'),
  source('fidelity-bitcoin-first', 'Bitcoin First Revisited (2023-10-04)', 'Fidelity Digital Assets', 'https://www.fidelitydigitalassets.com/research-and-insights/bitcoin-first-revisited', '비트코인을 다른 디지털 자산과 구분해 평가하는 Fidelity의 논거를 살펴봅니다.', 'en'),
  source('bitcoin-hd-wallets', 'BIP 32: Hierarchical Deterministic Wallets', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki', '하나의 출발점에서 여러 키를 만드는 계층적 지갑의 구조와 파생 규칙을 확인합니다.', 'en'),
  source('bitcoin-seed-phrases', 'BIP 39: Mnemonic code', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki', '복구 단어를 만들고 지갑 키 생성의 출발값으로 바꾸는 규칙을 확인합니다.', 'en'),
  source('lightning-invoices', 'BOLT 11: Invoice Protocol', 'Lightning BOLTs', 'https://github.com/lightning/bolts/blob/master/11-payment-encoding.md', '라이트닝 결제 요청에 금액·만료 시간 등을 담는 인보이스 형식을 확인합니다.', 'en'),
  source('bitcoin-businesses', 'Bitcoin for Businesses', 'Bitcoin.org', 'https://bitcoin.org/en/bitcoin-for-businesses', '사업자 관점에서 결제 수수료·취소 불가·다중서명 기능의 설명을 살펴봅니다.', 'en'),
  source('softwar-thesis', 'Softwar: A Novel Theory (2023)', 'Jason P. Lowery / DSpace@MIT', 'https://dspace.mit.edu/entities/publication/8ac6037b-efd6-4ecd-a57f-2b75c965c889', '작업증명을 국가 전략과 안보 관점에서 해석한 저자의 연구 가설을 살펴봅니다.', 'en'),
  source('my-first-bitcoin-curriculum', 'My First Bitcoin — Curriculum', 'My First Bitcoin', 'https://github.com/MyFirstBitcoin/mfb-curriculum', 'My First Bitcoin의 교육 과정 구성과 번역·버전 관리 방식을 확인합니다.', 'en'),
];
export const bitcoinAllSources = [...bitcoinResources, ...bitcoinStudySources];
export function bitcoinStudySource(id: string) {
  return bitcoinAllSources.find(item => item.id === id);
}
