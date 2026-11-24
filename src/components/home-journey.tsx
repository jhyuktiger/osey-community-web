import Link from '@/i18n/document-link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { IntentLink } from './intent-link';
import { homeLearningActionLabels } from '@/i18n/home-learning-actions';
import type { SiteLocale } from '@/i18n/locales';
import styles from './home-journey.module.css';

// This introduces the guide order; it does not represent completed learning.
export function HomeJourney({ locale = 'ko' }: { locale?: SiteLocale }) {
  const text = homeLearningActionLabels[locale];
  return (
    <nav className={styles.journey} aria-labelledby="home-journey-title" data-home-journey>
      <details className={styles.disclosure} data-home-journey-details>
      <summary><h2 id="home-journey-title">{text.order}</h2><ChevronDown size={17} aria-hidden="true" /></summary>
      <div className={styles.contents}>
      <p>순서대로 읽거나 필요한 항목을 눌러보세요.</p>
      <ol className={styles.steps}>
        <li><IntentLink href="/about"><span className={styles.number} data-journey-step aria-hidden="true">1</span><span>프로젝트 이해</span><ArrowRight size={16} aria-hidden="true" /></IntentLink></li>
        <li><Link href="/academy/01?learning=overview#lesson-summary"><span className={styles.number} data-journey-step aria-hidden="true">2</span><span>입문 3편 읽기</span><ArrowRight size={16} aria-hidden="true" /></Link></li>
        <li><Link href="/start#participation-checklist"><span className={styles.number} data-journey-step aria-hidden="true">3</span><span>참여 조건 안내</span><ArrowRight size={16} aria-hidden="true" /></Link></li>
      </ol>
      <IntentLink href="/start" className={styles.guide}>{text.guide}<ArrowRight size={16} aria-hidden="true" /></IntentLink>
      </div>
      </details>
    </nav>
  );
}

export function HomeJourneyWord() {
  return <span className={styles.word}>여정</span>;
}
