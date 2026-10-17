import { ArrowUpRight } from 'lucide-react';
import { nodeBenefitPolicy as policy } from '@/data/node-policy';
import styles from './node-policy-notice.module.css';

export function NodePolicyNotice() {
  return <section id="node-policy" className={styles.notice} aria-labelledby="node-policy-title">
    <div className={styles.intro}>
      <p className="eyebrow">노드 혜택 조정 · 2026.10.16 공고</p>
      <h2 id="node-policy-title">가입 시점에 따라<br />두 혜택이 줄어듭니다</h2>
      <p><strong><time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time>부터 신규 가입하는 노드</strong>에 조정 기준이 적용됩니다.</p>
    </div>
    <div className={styles.detail}>
      <table className={styles.comparison}>
        <caption>두 컴퓨팅 혜택의 가입 시점별 기준</caption>
        <thead><tr><th scope="col">혜택 항목</th><th scope="col"><time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time><br />이전 기준</th><th scope="col"><time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time><br />부터 신규 가입</th></tr></thead>
        <tbody>{policy.items.map(item => <tr key={item}><th scope="row">{item}</th><td>{policy.oldRate}</td><td>{policy.newRate}</td></tr>)}</tbody>
      </table>
      <p className={styles.retained}>두 항목을 제외한 기타 노드 혜택과 관련 규칙은 기존대로 유지됩니다.</p>
      <p className={styles.note}>각 비율은 컴퓨팅 파워 관련 항목이며 현금 수익률이 아닙니다. 실제 적용 대상과 가입 인정 시점은 최신 운영 안내를 확인하세요.</p>
      <div className={styles.source}><span>제공된 공고 · {policy.sourceLabel}</span><a href={policy.sourceHref} target="_blank" rel="noopener noreferrer">공고 원문 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a></div>
    </div>
  </section>;
}
