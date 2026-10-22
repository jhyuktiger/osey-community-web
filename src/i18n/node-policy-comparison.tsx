import { ArrowUpRight } from 'lucide-react';
import { nodeBenefitPolicy as policy } from '@/data/node-policy';
import type { SiteLocale } from './locales';
import { MediaLanguageLabel } from './media-language';
import { nodePolicyComparisonLabels } from './node-policy-comparison-labels';
import styles from './node-policy-comparison.module.css';

export function NodePolicyComparison({ locale, id = 'node-policy-comparison', compact = false }: { locale: SiteLocale; id?: string; compact?: boolean }) {
  const labels = nodePolicyComparisonLabels[locale];
  return <section id={id} className={`${styles.comparison}${compact ? ` ${styles.compact}` : ''}`} aria-labelledby={`${id}-title`} lang={locale} data-policy-comparison>
    <div className={styles.intro}>
      <p className="eyebrow">{labels.eyebrow}</p>
      <h2 id={`${id}-title`}>{labels.title}</h2>
      <p id={`${id}-scope`} className={styles.target}><strong>{labels.targetPrefix}<time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time>{labels.targetSuffix}</strong></p>
    </div>
    <div className={styles.detail}>
      <table className={styles.rates} aria-labelledby={`${id}-title`} aria-describedby={`${id}-scope`}>
        <colgroup><col /><col className={styles.rateColumn} span={2} /></colgroup>
        <thead><tr><th scope="col">{labels.benefit}</th><th scope="col">{labels.before}</th><th scope="col">{labels.after}</th></tr></thead>
        <tbody>{labels.items.map(item => <tr key={item}>
          <th scope="row">{item}</th>
          <td>{policy.oldRate}</td><td>{policy.newRate}</td>
        </tr>)}</tbody>
      </table>
      <p className={styles.retained}>{labels.retained}</p>
      <p className={styles.note}>{labels.rateNote}</p>
      <details className={styles.context}>
        <summary>{labels.context}</summary>
        <p>{labels.applicability}</p>
      </details>
      <div className={styles.source}>
        <p>{labels.source}<br /><span className={styles.sourceName}>ODYSSEY [2026] No.002 · {labels.announced} <time dateTime={policy.announcedAt}>{policy.announcedAt.replaceAll('-', '.')}</time></span></p>
        <div className={styles.sourceAction}>
          <a href={policy.sourceHref} target="_blank" rel="noopener noreferrer" data-policy-source="node-benefits-2026-11" aria-describedby={`${id}-source-meta`}>{labels.openSource}<ArrowUpRight size={16} aria-hidden="true" /></a>
          <p id={`${id}-source-meta`} className={styles.sourceMeta}><MediaLanguageLabel locale={locale} sourceLanguage="ko" /> · {labels.sourceFormat} · {labels.newTab}</p>
        </div>
      </div>
    </div>
  </section>;
}
