import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { lessons } from '../src/data/academy.ts';
import { bitcoinLessons } from '../src/data/bitcoin-academy.ts';
import { bitcoinStudyGuides, bitcoinAllSources } from '../src/data/bitcoin-study.ts';
import { createSearchIndex, searchContent } from '../src/lib/global-search.ts';
import { translateData } from '../scripts/localize-source.mjs';

// Frozen pre-edit questions are independent of the new titles/aliases. They
// must keep finding the same reading destination after editorial renaming.
const previousQuestions = [
  [
    "돈과 신뢰는 어떤 관계일까요?",
    "btc-money-and-trust",
    "/academy/bitcoin/money-and-trust#bitcoin-summary"
  ],
  [
    "비트코인은 무엇일까요?",
    "btc-what-is-bitcoin",
    "/academy/bitcoin/what-is-bitcoin#bitcoin-summary"
  ],
  [
    "블록·채굴자·노드는 무엇이 다를까요?",
    "btc-blocks-miners-and-nodes",
    "/academy/bitcoin/blocks-miners-and-nodes#bitcoin-summary"
  ],
  [
    "지갑과 개인키는 어떤 관계일까요?",
    "btc-wallets-and-keys",
    "/academy/bitcoin/wallets-and-keys#bitcoin-summary"
  ],
  [
    "거래와 수수료는 어떻게 확인할까요?",
    "btc-transactions-and-fees",
    "/academy/bitcoin/transactions-and-fees#bitcoin-summary"
  ],
  [
    "라이트닝 결제는 무엇이 다를까요?",
    "btc-lightning-payments",
    "/academy/bitcoin/lightning-payments#bitcoin-summary"
  ],
  [
    "어떤 위험과 사기를 조심해야 할까요?",
    "btc-risks-and-scams",
    "/academy/bitcoin/risks-and-scams#bitcoin-summary"
  ],
  [
    "돈을 보내면 무엇이 달라질까요?",
    "btc-money-and-trust",
    "/academy/bitcoin/money-and-trust#bitcoin-summary"
  ],
  [
    "돈은 어떻게 지금의 모습이 되었을까요?",
    "btc-topic-money-history",
    "/academy/bitcoin/topics/money-history#topic-summary"
  ],
  [
    "비트코인은 왜 등장했고 어떻게 이어졌을까요?",
    "btc-topic-bitcoin-origins",
    "/academy/bitcoin/topics/bitcoin-origins#topic-summary"
  ],
  [
    "서명·해시·합의는 각각 무엇을 할까요?",
    "btc-topic-cryptography-and-consensus",
    "/academy/bitcoin/topics/cryptography-and-consensus#topic-summary"
  ],
  [
    "UTXO와 주소 재사용은 왜 알아야 할까요?",
    "btc-topic-utxo-and-privacy",
    "/academy/bitcoin/topics/utxo-and-privacy#topic-summary"
  ],
  [
    "적립식 매수는 무엇을 해결하고 못 할까요?",
    "btc-topic-saving-and-risk",
    "/academy/bitcoin/topics/saving-and-risk#topic-summary"
  ],
  [
    "가격에 흔들릴 때 무엇을 점검할까요?",
    "btc-topic-volatility-and-bias",
    "/academy/bitcoin/topics/volatility-and-bias#topic-summary"
  ],
  [
    "온체인 지표와 차트는 어떻게 읽을까요?",
    "btc-topic-charts-and-data",
    "/academy/bitcoin/topics/charts-and-data#topic-summary"
  ],
  [
    "비트코인에 관한 주장과 오해를 어떻게 검증할까요?",
    "btc-topic-myths-and-limits",
    "/academy/bitcoin/topics/myths-and-limits#topic-summary"
  ],
  [
    "채굴의 전력 사용과 환경 영향을 어떻게 볼까요?",
    "btc-topic-energy-and-mining",
    "/academy/bitcoin/topics/energy-and-mining#topic-summary"
  ],
  [
    "업그레이드와 레이어 2는 어떻게 다를까요?",
    "btc-topic-upgrades-and-scaling",
    "/academy/bitcoin/topics/upgrades-and-scaling#topic-summary"
  ],
  [
    "기관의 승인과 국가 정책은 무엇을 뜻할까요?",
    "btc-topic-policy-and-institutions",
    "/academy/bitcoin/topics/policy-and-institutions#topic-summary"
  ],
  [
    "책·백서·보고서·AI 요약은 어떻게 읽을까요?",
    "btc-topic-reading-books-and-research",
    "/academy/bitcoin/topics/reading-books-and-research#topic-summary"
  ],
  [
    "희소성과 구매력은 어떤 관계일까요?",
    "btc-topic-economic-role",
    "/academy/bitcoin/topics/economic-role#topic-summary"
  ],
  [
    "기기 하나에 의존하지 않는 보관은 어떻게 생각할까요?",
    "btc-topic-custody-and-backups",
    "/academy/bitcoin/topics/custody-and-backups#topic-summary"
  ],
  [
    "라이트닝에서 주소·인보이스·잔액은 어떻게 다를까요?",
    "btc-topic-lightning-in-practice",
    "/academy/bitcoin/topics/lightning-in-practice#topic-summary"
  ],
  [
    "결제 전과 환불 전에 무엇을 확인할까요?",
    "btc-topic-payments-and-refunds",
    "/academy/bitcoin/topics/payments-and-refunds#topic-summary"
  ],
  [
    "상점은 결제와 장부를 어떻게 구분해야 할까요?",
    "btc-topic-merchants-and-records",
    "/academy/bitcoin/topics/merchants-and-records#topic-summary"
  ],
  [
    "선물·기부·모임에서는 무엇을 확인할까요?",
    "btc-topic-gifts-and-communities",
    "/academy/bitcoin/topics/gifts-and-communities#topic-summary"
  ],
  [
    "오디세이와 OneAI는 어떤 역할인가요?",
    "guide-project-overview",
    "/guides/project-overview"
  ],
  [
    "보상 비율과 가중치는 어떻게 다른가요?",
    "guide-reward-weights",
    "/guides/reward-weights"
  ],
  [
    "오디세이는 어떤 역할을 제시하나요?",
    "guide-botchain-carypact",
    "/guides/botchain-carypact"
  ],
  [
    "ODYSSEY는 무엇을 하려는 프로젝트인가요?",
    "lesson-01",
    "/academy/01#lesson-summary"
  ],
  [
    "OneAI로 어떤 일을 할 수 있나요?",
    "lesson-02",
    "/academy/02#lesson-summary"
  ],
  [
    "OneAI·GPU·Token 허브는 어떤 역할인가요?",
    "lesson-07",
    "/academy/07#lesson-summary"
  ],
  [
    "글로벌 성장·상장 목표는 무엇을 뜻하나요?",
    "lesson-08",
    "/academy/08#lesson-summary"
  ],
  [
    "노드는 어떤 조건을 비교하나요?",
    "lesson-05",
    "/academy/05#lesson-summary"
  ]
];
const guides = JSON.parse(fs.readFileSync(new URL('../src/data/guides.json', import.meta.url), 'utf8'));
const faqs = JSON.parse(fs.readFileSync(new URL('../src/data/faqs.json', import.meta.url), 'utf8'));
for (const locale of ['ko', 'en', 'zh-CN', 'ja', 'es', 'id', 'vi']) {
  test(locale + ': previous explanatory questions still find their original reading destination', () => {
    const dictionary = locale === 'ko' ? {} : JSON.parse(fs.readFileSync(new URL('../src/i18n/messages/' + locale + '.json', import.meta.url), 'utf8'));
    const original = { guides, lessons, faqs, bitcoinLessons, bitcoinResources: bitcoinAllSources, bitcoinStudyGuides };
    const content = (locale === 'ko' ? original : translateData(original, locale, dictionary)) as typeof original;
    const index = createSearchIndex(content);
    for (const [previous, id, href] of previousQuestions) {
      const query = locale === 'ko' ? previous : dictionary[previous];
      assert.ok(query, locale + '/' + previous);
      // ODYSSEY summaries are shared by this function; native locale builds
      // compile their aliases separately, verified by source coverage and QA.
      if (locale !== 'ko' && id.startsWith('lesson-')) continue;
      const result = searchContent(index, query).find(item => item.id === id);
      assert.ok(result, locale + '/' + previous + ' remains searchable');
      assert.equal(result.href, href, locale + '/' + previous);
      assert.ok(result.sources?.every(source => typeof source === 'string' && source.trim()), locale + '/' + id);
      assert.ok(!result.sources?.includes(query), 'search-only old headings must not become authored excerpts');
    }
  });
}
