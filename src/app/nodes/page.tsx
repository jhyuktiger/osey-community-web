import { ProjectOpeningNote } from '@/i18n/project-opening-note';
import type { Metadata } from 'next';
import { ChevronDown } from 'lucide-react';
import { NodesPanel } from '@/components/nodes-panel';
import { SiteHelpVideo } from '@/components/site-help-video';
import { NodePolicyNotice } from '@/components/node-policy-notice';
import { BotComputingScheduleNotice } from '@/components/bot-computing-schedule-notice';
import { TermHelp } from '@/components/term-help';
import { PageIntro, SourceNote, GuideLink, ButtonLink } from '@/components/ui';
import '@/components/participation.css';
import '@/components/disclosure-motion.css';
import { NodesHashFocus } from './nodes-hash-focus';
import styles from './nodes.module.css';

export const metadata: Metadata = {
  title: '노드 비교',
  description: '신규 가입 노드의 두 컴퓨팅 혜택을 각각 25%에서 20%로 조정하는 시행일이 2026년 11월 1일에서 11월 8일로 연기됐습니다. 네 가지 노드의 가격과 구독·혜택을 함께 비교합니다.',
};

export default function NodesPage() {
  return <div className={`container participation-page ${styles.page}`}>
    <NodesHashFocus />
    <PageIntro eyebrow="ODYSSEY 노드 안내" title="네 가지 노드 조건부터 비교하세요" description="자료는 노드를 참여금액과 혜택 조건이 다른 네 가지 참여 유형으로 설명합니다." />
    <ProjectOpeningNote locale="ko" />
    <nav className={styles.taskNav} aria-label="노드 안내 바로가기">
      <a href="#node-selection-title">노드 선택</a>
      <a href="#node-comparison-title">선택한 노드 비교</a>
    </nav>
    <NodesPanel />
    <details id="node-reference-details" tabIndex={-1} className={styles.reference} data-disclosure-motion>
      <summary id="node-reference-summary"><span>BOT 지급 일정·혜택 공고·비교 기준</span><ChevronDown size={17} aria-hidden="true" data-disclosure-chevron /></summary>
      <div className={styles.referenceContent} data-disclosure-body>
        <BotComputingScheduleNotice locale="ko" foldSchedule />
        <NodePolicyNotice foldSource />
        <TermHelp terms={['u', 'rights', 'dao']} />
        <SourceNote pages="39">가격·구독·유형별 혜택의 기본 자료입니다. 두 컴퓨팅 혜택의 가입 시점별 변경은 위 공고와 함께 읽으세요. 현재 판매 조건이나 지급 완료를 뜻하지 않습니다.</SourceNote>
      </div>
    </details>
    <SiteHelpVideo kind="node-comparison" locale="ko" />

    <section className="section participation-explainer" aria-labelledby="node-rights-title">
      <div><p className="eyebrow">혜택을 확인하는 방법</p><h2 id="node-rights-title">비율과 가중치를 나눠 보세요</h2><p>가입 시점별 25%·20% 컴퓨팅 파워 혜택과 거래 수수료 배당 가중치는 서로 다른 항목입니다. 주식 인센티브의 조건도 따로 확인하세요.</p></div>
      <dl className="participation-definition-list">
        <div><dt>컴퓨팅 파워</dt><dd>Odyssey와 BOT의 파워 관련 항목입니다. 참여 금액에 대한 현금 지급률로 합산하지 않습니다.</dd></div>
        <div><dt>배당 가중치</dt><dd>100%·150%·200%는 배분에 적용하는 상대 가중치입니다. 노드 가격에 곱한 현금이 지급된다는 뜻이 아닙니다.</dd></div>
        <div><dt>주식 인센티브</dt><dd>주식 종류, 기준 가치, 교부 주체와 지급 시점은 표만으로 확정할 수 없습니다.</dd></div>
      </dl>
    </section>

    <section className="section participation-preparation" aria-labelledby="node-preparation-title">
      <div className="participation-section-head"><div><p className="eyebrow">이용 전 확인</p><h2 id="node-preparation-title">기초 안내·조건·공식 주소를 차례로 확인하세요</h2></div></div>
      <ol className="participation-step-list">
        <li><span>01</span><div><h3>기초 안내 읽기</h3><p>노드와 보상 구조를 먼저 이해하고, 학습 자료에서 궁금한 항목을 찾아보세요.</p><ButtonLink href="/academy" secondary>OSEY와 학습하기</ButtonLink></div></li>
        <li><span>02</span><div><h3>구독과 혜택 조건 확인</h3><p>V5는 OneAI Plus 자격 동시 유지를 설명합니다. 포함 구독의 등급·시작일·만료 후 조건을 함께 확인하세요.</p><GuideLink id="oneai-overview" /></div></li>
        <li><span>03</span><div><h3>공식 서비스와 운영 안내 대조</h3><p>실제 결제 자산, 네트워크, 구매 반영 절차와 문의 창구를 최신 안내에서 확인하세요.</p><GuideLink id="node-purchase" /></div></li>
      </ol>
      <SourceNote pages="21·39·48–51">구독 유지와 주식 관련 설명은 발표자료 기준입니다. 실제 적용·교부 조건과 의무 교육 여부는 운영 안내에서 확인합니다.</SourceNote>
    </section>

    <section className="section participation-next" aria-labelledby="node-next-title">
      <div><h2 id="node-next-title">참여 전에 안내를 더 읽어보세요</h2><p>노드와 VIP 기준은 별도로 확인하고, 구매 전후에 필요한 항목을 정리해 두세요.</p><div className="participation-guide-links"><GuideLink id="node-conditions" /><GuideLink id="vip-rewards" /></div></div>
      <div className="participation-official-action"><p>이 사이트에서는 노드 구매를 진행하지 않습니다</p><ButtonLink href="/support#official-links" secondary>공식 사이트·자료 확인</ButtonLink></div>
    </section>
  </div>;
}
