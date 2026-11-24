import type { ParticipationChecklistItem } from '@/data/participation-checklist';
import type { SiteLocale } from '@/i18n/locales';
import { participationEvidenceLabels } from '@/i18n/participation-evidence-labels';
import styles from './participation-condition-evidence.module.css';

export function ParticipationConditionEvidence({ locale, item }: { locale: SiteLocale; item: ParticipationChecklistItem }) {
  const labels = participationEvidenceLabels[locale];
  return <div className={styles.evidence} data-checklist-evidence-status={item.verification.status}>
    <dl>
      <div data-checklist-applicability><dt>{labels.applicability}</dt><dd>{labels.pending}</dd></div>
      <div data-checklist-confirmed-at><dt>{labels.confirmedAt}</dt><dd>{labels.unconfirmed}</dd></div>
    </dl>
    <p data-checklist-historical-source><strong>{labels.historicalSource}</strong>{item.detail}</p>
  </div>;
}
