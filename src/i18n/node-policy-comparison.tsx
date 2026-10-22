import { ArrowUpRight } from 'lucide-react';
import { nodeBenefitPolicy as policy } from '@/data/node-policy';
import type { SiteLocale } from './locales';
import { nodePolicyComparisonLabels } from './node-policy-comparison-labels';
import styles from './node-policy-comparison.module.css';

export function NodePolicyComparison({ locale, id = 'node-policy-comparison', compact = false }: { locale: SiteLocale; id?: string; compact?: boolean }) {
  const labels = nodePolicyComparisonLabels[locale];
  return <section id={id} className={`${styles.comparison}${compact ? ` ${styles.compact}` : ''}`} aria-labelledby={`${id}-title`} lang={locale} data-policy-comparison>
    <div className={styles.intro}>
      <p className="eyebrow">{labels.eyebrow}</p>
      <h2 id={`${id}-title`}>{labels.title}</h2>
      <p className={styles.target}><strong>{labels.targetPrefix}<time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time>{labels.targetSuffix}</strong></p>
      <p className={styles.announced}>{labels.announced} <time dateTime={policy.announcedAt}>{policy.announcedAt.replaceAll('-', '.')}</time></p>
    </div>
    <div className={styles.detail}>
      <ul className={styles.rows}>
        {labels.items.map(item => <li key={item} className={styles.row}>
          <h3>{item}</h3>
          <dl className={styles.rates}>
            <div><dt>{labels.before.replace('{date}', policy.effectiveLabel)}</dt><dd>{policy.oldRate}</dd></div>
            <div><dt>{labels.after.replace('{date}', policy.effectiveLabel)}</dt><dd>{policy.newRate}</dd></div>
          </dl>
        </li>)}
      </ul>
      <p className={styles.retained}>{labels.retained}</p>
      <p className={styles.note}>{labels.rateNote}</p>
      <details className={styles.context}>
        <summary>{labels.context}</summary>
        <p>{labels.applicability}</p>
      </details>
      <div className={styles.source}>
        <span>{labels.source}<br /><span className={styles.sourceName}>ODYSSEY [2026] No.002 · <time dateTime={policy.announcedAt}>{policy.announcedAt.replaceAll('-', '.')}</time></span></span>
        <a href={policy.sourceHref} target="_blank" rel="noopener noreferrer" data-policy-source="node-benefits-2026-11">{labels.openSource}<ArrowUpRight size={16} aria-hidden="true" /><span className="sr-only">{labels.newTab}</span></a>
      </div>
    </div>
  </section>;
}
