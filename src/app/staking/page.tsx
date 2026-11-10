import { ProjectOpeningNote } from '@/i18n/project-opening-note';
import type { Metadata } from 'next';
import { StakingPanel } from '@/components/staking-panel';
import { SiteHelpVideo } from '@/components/site-help-video';
import { PageIntro, SourceNote, GuideLink, ButtonLink } from '@/components/ui';
import '@/components/participation.css';

export const metadata: Metadata = {
  title: '스테이킹 안내',
  description: 'ODYSSEY 발표자료의 자유형·30·90·180·360일 스테이킹과 M 배수, 만기·출금 확인 사항을 읽어보세요.',
};

export default function StakingPage() {
  return <div className="container participation-page">
    <PageIntro eyebrow="ODS 스테이킹 안내" title="예치 전에 기간과 기준을 확인하세요" description="자료에 제시된 ODS 스테이킹 구조와 기간별 배수를 살펴보세요. 적용 조건과 만기·출금 사항도 확인하세요." />
    <ProjectOpeningNote locale="ko" />
    <SiteHelpVideo kind="staking-period" locale="ko" />
    <SourceNote pages="36·38">V5는 초기 일일 ODS 배출의 30%를 PoS 스테이킹 생산 항목으로 설명합니다. 이는 전체 배분 기준이며 개인의 고정 수령량이 아닙니다.</SourceNote>
    <StakingPanel />

    <section className="section participation-explainer" aria-labelledby="staking-m-title">
      <div><p className="eyebrow">기준 비율 M</p><h2 id="staking-m-title">M은 상황에 따라 조정되는 기준입니다</h2><p>V5 38쪽은 자유형 스테이킹의 일일 기준 비율 M을 시장과 가격에 따라 0.15%~0.25% 범위에서 조정하는 값으로 설명합니다.</p></div>
      <dl className="participation-definition-list">
        <div><dt>기간별 배수</dt><dd>1.0·1.3·1.6·2.0·2.5M은 적용 M에 대한 배수입니다. 현재 지급률을 확정하는 값은 아닙니다.</dd></div>
        <div><dt>자동 복리</dt><dd>자료는 전일 원금과 당일 수익을 다음 원금으로 적용하는 구조를 설명합니다. 실제 적용 자산과 방식은 운영 조건을 확인하세요.</dd></div>
        <div><dt>동적 보상</dt><dd>스테이킹의 등급 차액 보상은 별도 기준입니다. 정적 비율, VIP 가중치와 하나의 수익률로 합산하지 않습니다.</dd></div>
      </dl>
    </section>

    <section className="section staking-checklist" aria-labelledby="staking-check-title">
      <div className="participation-section-head"><div><p className="eyebrow">신청 전과 후</p><h2 id="staking-check-title">이 네 가지를 함께 확인하세요</h2></div><GuideLink id="staking-howto" /></div>
      <ol className="staking-check-rows">
        <li><span>01</span><div><h3>예치할 자산과 수량</h3><p>ODS 표기와 실제 지원 자산을 확인하고, 예치 내역의 자산·수량이 선택한 내용과 같은지 대조하세요.</p></div></li>
        <li><span>02</span><div><h3>적용 M과 정산 기준</h3><p>신청 시점의 기준 비율, 보상 자산, 산정 시점과 실제 지급 내역을 나눠 확인하세요.</p></div></li>
        <li><span>03</span><div><h3>시작일과 만기 처리</h3><p>기간형의 시작일·종료일, 중도 해제와 만기 이후 처리를 현재 운영 안내에서 확인하세요.</p></div></li>
        <li><span>04</span><div><h3>출금 가능한 수량과 비용</h3><p>누적 보상과 출금 가능 수량은 다를 수 있습니다. 해제 조건, 수수료와 처리 상태를 각각 확인하세요.</p></div></li>
      </ol>
    </section>

    <section className="section participation-next" aria-labelledby="staking-withdraw-title">
      <div><p className="eyebrow">만기와 출금</p><h2 id="staking-withdraw-title">수수료의 적용 대상을 확인하세요</h2><p>자료의 스왑 수수료와 스테이킹 해제·출금 비용은 별도 항목입니다. 현재 출금 비용과 절차는 최신 운영 정책에서 확인해야 합니다.</p><div className="participation-guide-links"><GuideLink id="rewards-and-withdrawals" /><GuideLink id="return-pool" /><GuideLink id="staking-terms" /></div></div>
      <div className="participation-official-action"><p>이 사이트에서는 지갑 연결이나 예치·출금을 진행하지 않습니다</p><ButtonLink href="/support#official-links" secondary>공식 사이트·자료 확인</ButtonLink></div>
    </section>
  </div>;
}
