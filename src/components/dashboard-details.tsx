import Link from '@/i18n/document-link';
import { ArrowUpRight } from 'lucide-react';
import { GuideLink } from '@/components/ui';
export function DashboardDetails() {
  return <>
    <section className="section demo-team" aria-labelledby="demo-team-title"><div className="demo-section-head"><div><p className="eyebrow">REFERRAL & TEAM / DEMO</p><h2 id="demo-team-title">추천·팀 관리 구성</h2></div><span className="demo-label">실적 미조회</span></div><p>실제 추천인 정보나 개인·팀 실적을 수집하지 않습니다. 아래는 연동 후 확인할 항목의 구조입니다.</p><dl className="demo-balances"><div><dt>추천인 정보</dt><dd><span>--</span><small>계정 권한 확인 후 조회</small></dd></div><div><dt>개인 인정 실적</dt><dd><span>--</span><small>적용 기간과 인정 기준</small></dd></div><div><dt>팀 인정 실적</dt><dd><span>--</span><small>접근 권한이 있는 집계 정보</small></dd></div><div><dt>VIP 등급</dt><dd><span>--</span><small>현재 적용 기준과 변경 이력</small></dd></div></dl><GuideLink id="vip-rewards" /><GuideLink id="reward-weights" /></section>
    <section className="section demo-history" aria-labelledby="demo-history-title"><p className="eyebrow">ACTIVITY & SUPPORT / DEMO</p><h2 id="demo-history-title">활동·보상 이력과 지원</h2><div className="demo-history-columns"><div><h3>조회할 활동 내역</h3><p>노드 적용, 스테이킹 처리, 보상 정산, 출금 처리의 날짜·상태·기준을 각각 확인하는 영역입니다.</p><div className="demo-empty"><strong>활동 이력 미연결</strong><p>실제 거래나 지급 내역이 없습니다. 샘플 거래도 생성하지 않습니다.</p></div></div><div><h3>궁금한 내역 확인하기</h3><p>서비스와 발생 단계, 화면 상태를 대조하고 확인할 질문을 정리하세요.</p><Link href="/support#inquiry" className="resource-link"><span>문의 준비 가이드</span><ArrowUpRight size={18} aria-hidden="true" /></Link><Link href="/support#faq" className="resource-link"><span>자주 묻는 질문</span><ArrowUpRight size={18} aria-hidden="true" /></Link><GuideLink id="rewards-and-withdrawals" /></div></div></section>
  </>;
}
