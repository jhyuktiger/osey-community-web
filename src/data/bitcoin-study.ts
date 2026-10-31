import rawGuides from './bitcoin-study-guides.json' with { type: 'json' };
import { bitcoinResources, type BitcoinResource } from './bitcoin-academy.ts';

export type BitcoinStudyGuide = {
  id: string; slug: string; group: string; title: string; summary: string;
  sections: { heading: string; paragraphs: string[] }[];
  example: string; checks: string[]; sourceIds: string[]; related: string[];
};
export const bitcoinStudyGroups = [
  { id: 'history', title: '돈과 비트코인의 역사' },
  { id: 'technology', title: '기술과 검증 원리' },
  { id: 'money', title: '저축과 위험 이해' },
  { id: 'evidence', title: '주장·자료·정책 검증' },
  { id: 'practice', title: '보관·결제·커뮤니티' },
];
export const bitcoinStudyGuides = rawGuides as BitcoinStudyGuide[];
const rightsNote = '원문 링크만 제공합니다. 외부 자료의 이용 조건은 해당 출처에서 확인하세요.';
const description = '발행 주체의 원문에서 설명의 범위와 작성 시점을 확인하세요.';
const source = (id: string, title: string, publisher: string, url: string): BitcoinResource => ({
  id, title, publisher, url, description, kind: 'official', checkedAt: '2026-11-01', rightsNote,
});
export const bitcoinStudySources: BitcoinResource[] = [
  source('money-creation', 'Money creation in the modern economy (2014)', 'Bank of England', 'https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy'),
  source('bitcoin-development', 'Bitcoin development', 'Bitcoin.org / Bitcoin Core', 'https://bitcoin.org/en/development'),
  source('bitcoin-privacy', 'Protect your privacy', 'Bitcoin.org', 'https://bitcoin.org/en/protect-your-privacy'),
  source('dca-definition', 'Dollar Cost Averaging', 'SEC / Investor.gov', 'https://www.investor.gov/introduction-investing/investing-basics/glossary/dollar-cost-averaging'),
  source('sec-bitcoin-etp', 'Statement on the Approval of Spot Bitcoin ETPs (2024-01-10)', 'U.S. Securities and Exchange Commission', 'https://www.sec.gov/newsroom/speeches-statements/gensler-statement-spot-bitcoin-011023'),
  source('cambridge-energy', 'CBECI: Methodology', 'Cambridge Centre for Alternative Finance', 'https://ccaf.io/cbnsi/cbeci/methodology'),
  source('cambridge-emissions', 'Bitcoin GHG Emissions: Methodology', 'Cambridge Centre for Alternative Finance', 'https://ccaf.io/cbnsi/cbeci/ghg/methodology'),
  source('bitcoin-taproot', 'BIP 341: Taproot', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki'),
  source('rgb-project', 'RGB smart contracts', 'RGB project', 'https://rgb.tech/'),
  source('us-bitcoin-reserve', 'Strategic Bitcoin Reserve: Executive Order (2025-03-06)', 'The White House', 'https://www.whitehouse.gov/presidential-actions/2025/03/establishment-of-the-strategic-bitcoin-reserve-and-united-states-digital-asset-stockpile/'),
  source('fidelity-bitcoin-first', 'Bitcoin First Revisited (2023-10-04)', 'Fidelity Digital Assets', 'https://www.fidelitydigitalassets.com/research-and-insights/bitcoin-first-revisited'),
  source('bitcoin-hd-wallets', 'BIP 32: Hierarchical Deterministic Wallets', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki'),
  source('bitcoin-seed-phrases', 'BIP 39: Mnemonic code', 'Bitcoin BIPs', 'https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki'),
  source('lightning-invoices', 'BOLT 11: Invoice Protocol', 'Lightning BOLTs', 'https://github.com/lightning/bolts/blob/master/11-payment-encoding.md'),
  source('bitcoin-businesses', 'Bitcoin for Businesses', 'Bitcoin.org', 'https://bitcoin.org/en/bitcoin-for-businesses'),
  source('softwar-thesis', 'Softwar: A Novel Theory (2023)', 'Jason P. Lowery / DSpace@MIT', 'https://dspace.mit.edu/entities/publication/8ac6037b-efd6-4ecd-a57f-2b75c965c889'),
  source('my-first-bitcoin-curriculum', 'My First Bitcoin — Curriculum', 'My First Bitcoin', 'https://github.com/MyFirstBitcoin/mfb-curriculum'),
];
export const bitcoinAllSources = [...bitcoinResources, ...bitcoinStudySources];
export function bitcoinStudySource(id: string) {
  return bitcoinAllSources.find(item => item.id === id);
}
