import { nodeBenefitPolicy as policy } from '../data/node-policy';
import { nodePolicyComparisonLabels } from './node-policy-comparison-labels';
import type { SiteLocale } from './locales';

export function FaqPolicyLine({ locale, className }: { locale: SiteLocale; className?: string }) {
  const labels = nodePolicyComparisonLabels[locale];
  return <span className={className} data-faq-policy title={labels.items.join(' · ')}>
    {labels.targetPrefix}<time dateTime={policy.effectiveFrom}>{policy.effectiveLabel}</time>{labels.targetSuffix}
    <strong> · {policy.oldRate} → {policy.newRate}</strong><br />
    {labels.postponedPrefix}<time dateTime={policy.originalEffectiveFrom}>{policy.originalEffectiveLabel}</time>{labels.postponedSuffix}
  </span>;
}
