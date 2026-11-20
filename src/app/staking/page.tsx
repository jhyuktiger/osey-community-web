import type { Metadata } from 'next';
import { Info } from 'lucide-react';
import { StakingPanel } from '@/components/staking-panel';
import { SiteHelpVideo } from '@/components/site-help-video';
import { ContentDisclosure } from '@/components/content-disclosure';
import { PageIntro, GuideLink, ButtonLink } from '@/components/ui';
import '@/components/participation.css';

export const metadata: Metadata = {
  title: '스테이킹 안내',
  description: 'ODS 스테이킹의 자유형(M), 360일(2.5M), 540일(2.7M), 720일(3M)과 예치 전 확인할 조건을 안내합니다.',
};

export default function StakingPage() {
  return <div className="container participation-page">
    <PageIntro eyebrow="ODS 스테이킹 안내" title="예치 전에 기간과 기준을 확인하세요" description="ODS 스테이킹의 기간별 배수를 비교하고, 예치 전에 확인할 조건을 살펴보세요." />
    <aside className="source-note">
      <Info size={18} aria-hidden="true" />
      <div><strong>ODYSSEY 스테이킹 모델 변경 안내 기준</strong><p>30일·90일·180일 옵션은 신규 선택에서 제외됐습니다. 적용 시작일과 기존 예치 건의 처리 방식은 공식 확인이 필요합니다.</p></div>
    </aside>
    <StakingPanel />
    <SiteHelpVideo kind="staking-period" locale="ko" />

    <section className="section" aria-labelledby="staking-m-title">
      <ContentDisclosure title="M은 상황에 따라 조정되는 기준입니다" headingId="staking-m-title">
      <p className="eyebrow">기준 비율 M</p><p>변경 안내에는 기간별 배수가 나와 있습니다. 현재 적용 M과 정산 방식은 공식 운영 안내에서 확인하세요.</p>
      <dl className="participation-definition-list">
        <div><dt>기간별 배수</dt><dd>예를 들어 360일형의 2.5M은 기준 비율 M에 2.5를 곱한다는 뜻입니다.</dd></div>
      </dl>
      </ContentDisclosure>
    </section>

    <section className="section staking-checklist" aria-labelledby="staking-check-title">
      <ContentDisclosure title="이 네 가지를 함께 확인하세요" headingId="staking-check-title" count={4}>
      <p className="eyebrow">신청 전과 후</p><GuideLink id="staking-howto" />
      <ol className="staking-check-rows">
        <li><span>01</span><div><h3>예치할 자산과 수량</h3><p>ODS 표기와 실제 지원 자산을 확인하고, 예치 내역의 자산·수량이 선택한 내용과 같은지 대조하세요.</p></div></li>
        <li><span>02</span><div><h3>적용 M과 정산 기준</h3><p>신청 시점의 기준 비율, 보상 자산, 산정 시점과 실제 지급 내역을 나눠 확인하세요.</p></div></li>
        <li><span>03</span><div><h3>시작일과 만기 처리</h3><p>기간형의 시작일·종료일, 중도 해제와 만기 이후 처리를 현재 운영 안내에서 확인하세요.</p></div></li>
        <li><span>04</span><div><h3>출금 가능한 수량과 비용</h3><p>누적 보상과 출금 가능 수량은 다를 수 있습니다. 해제 조건, 수수료와 처리 상태를 각각 확인하세요.</p></div></li>
      </ol>
      </ContentDisclosure>
    </section>

    <section className="section participation-next" aria-labelledby="staking-withdraw-title">
      <div><p className="eyebrow">만기와 출금</p><h2 id="staking-withdraw-title">수수료의 적용 대상을 확인하세요</h2><p>자료의 스왑 수수료와 스테이킹 해제·출금 비용은 별도 항목입니다. 현재 출금 비용과 절차는 최신 운영 정책에서 확인해야 합니다.</p><div className="participation-guide-links"><GuideLink id="rewards-and-withdrawals" /><GuideLink id="return-pool" /><GuideLink id="staking-terms" /></div></div>
      <div className="participation-official-action"><p>이 사이트에서는 지갑 연결이나 예치·출금을 진행하지 않습니다</p><ButtonLink href="/support#official-links" secondary>공식 사이트·자료 확인</ButtonLink></div>
    </section>
  </div>;
}
