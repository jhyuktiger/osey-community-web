import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { nodeBenefitPolicy as policy } from '@/data/node-policy';
import type { SiteLocale } from './locales';
import { MediaLanguageLabel } from './media-language';
import { nodePolicyComparisonLabels } from './node-policy-comparison-labels';
import '@/components/disclosure-motion.css';
import styles from './node-policy-comparison.module.css';

export function NodePolicyComparison({ locale, id = 'node-policy-comparison', compact = false, foldSource = false }: { locale: SiteLocale; id?: string; compact?: boolean; foldSource?: boolean }) {
  const labels = nodePolicyComparisonLabels[locale];
  const source = <div className={styles.source}>
    <p>{labels.source}<br /><span className={styles.sourceName}>{labels.sourceTitle}</span></p>
    <div className={styles.sourceAction}>
      <a href={policy.sourceHref} target="_blank" rel="noopener noreferrer" data-policy-source="node-benefits-2026-11" aria-describedby={`${id}-source-meta`}>{labels.openSource}<ArrowUpRight size={16} aria-hidden="true" /></a>
      <p id={`${id}-source-meta`} className={styles.sourceMeta}><MediaLanguageLabel locale={locale} sourceLanguage="ko" /> · {labels.sourceFormat} · {labels.newTab}</p>
    </div>
  </div>;
  const originalSource = <div className={styles.source}>
    <p>{labels.originalSource}<br /><span className={styles.sourceName}>ODYSSEY [2026] No.002 · {labels.announced} <time dateTime={policy.originalNotice.announcedAt}>{policy.originalNotice.announcedAt.replaceAll('-', '.')}</time></span></p>
    <div className={styles.sourceAction}>
      <a href={policy.originalNotice.sourceHref} target="_blank" rel="noopener noreferrer" aria-describedby={`${id}-original-source-meta`}>{labels.openOriginalSource}<ArrowUpRight size={16} aria-hidden="true" /></a>
      <p id={`${id}-original-source-meta`} className={styles.sourceMeta}><MediaLanguageLabel locale={locale} sourceLanguage="ko" /> · {labels.originalSourceFormat} · {labels.newTab}</p>
    </div>
  </div>;
  return <section id={id} className={`${styles.comparison}${compact ? ` ${styles.compact}` : ''}${foldSource ? ` ${styles.folded}` : ''}`} aria-labelledby={`${id}-title`} lang={locale} data-policy-comparison data-policy-folded={foldSource || undefined}>
    <div className={styles.intro}>
      {!foldSource && <p className="eyebrow">{labels.eyebrow}</p>}
      <h2 id={`${id}-title`}>{labels.title}</h2>
      <p id={`${id}-scope`} className={styles.target}><strong>{labels.targetPrefix}<time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time>{labels.targetSuffix}</strong><br />{labels.postponedPrefix}<time dateTime={policy.originalEffectiveFrom}>{policy.originalEffectiveLabel}</time>{labels.postponedSuffix}</p>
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
      <details className={styles.context} data-disclosure-motion>
        <summary><span>{foldSource ? labels.contextAndSource : labels.context}</span><ChevronDown size={17} aria-hidden="true" data-disclosure-chevron /></summary>
        <div data-disclosure-body>
          <p>{labels.applicability}</p>
          {foldSource && source}
          <p>{labels.history}</p>
          {originalSource}
        </div>
      </details>
      {!foldSource && source}
    </div>
  </section>;
}
