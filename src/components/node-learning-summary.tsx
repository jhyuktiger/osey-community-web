import Link from '@/i18n/document-link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { nodeLearningSummary as summary } from '@/data/node-learning-summary';
import { nodeBenefitPolicy as policy } from '@/data/node-policy';
import { BeginnerLearningSummary } from './beginner-learning-summary';
import { TermHelp } from './term-help';
import beginnerStyles from './beginner-learning-summary.module.css';
import styles from './node-learning-summary.module.css';

export function NodeLearningSummary() {
  return <div className={styles.summary} data-node-learning-summary>
    <BeginnerLearningSummary id="05" summary={summary} />
    <section className={styles.section} aria-labelledby="node-learning-policy-title" data-node-policy-change>
      <h3 className={styles.heading} id="node-learning-policy-title">{summary.policyTitle}</h3>
      <p className={styles.scope}><strong><time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time></strong><br />{summary.policyScope}</p>
      <p className={styles.scope}>당초 <time dateTime={policy.originalEffectiveFrom}>{policy.originalEffectiveLabel}</time>에서 연기됐습니다.</p>
      <ul className={styles.policyItems} aria-label={summary.policyItemsLabel}>
        {policy.items.map(item => <li key={item}><span>{item}</span><strong>{policy.oldRate} → {policy.newRate}</strong></li>)}
      </ul>
      <p className={styles.retained}>{summary.retained}</p>
      <div className={styles.source}>
        <span>{policy.sourceLabel}</span>
        <a href={policy.sourceHref} target="_blank" rel="noopener noreferrer">시행 연기 공지 원문 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a>
      </div>
    </section>
    <section className={styles.section} aria-labelledby="node-learning-conditions-title">
      <h3 className={styles.heading} id="node-learning-conditions-title">{summary.conditionsTitle}</h3>
      <ul className={styles.conditions}>
        {summary.conditions.map(condition => <li key={condition}>{condition}</li>)}
      </ul>
      <TermHelp terms={['dao', 'rights']} />
    </section>
    <details className={beginnerStyles.details} data-technical-details>
      <summary>자료의 상세 설명</summary>
      <div className={styles.overview}>
        <p>{summary.history}</p>
        <div className={styles.source}><span>{policy.originalNotice.sourceLabel}</span><a href={policy.originalNotice.sourceHref} target="_blank" rel="noopener noreferrer">2026.10.16 조정 공고 원문 보기<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">새 탭에서 열림</span></a></div>
        {summary.overview.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        <Link href="/guides/node-basics" className="text-link">노드 유형·조건 자세히 보기<ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
    </details>
  </div>;
}
