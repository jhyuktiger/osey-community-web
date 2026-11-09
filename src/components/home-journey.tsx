import Link from '@/i18n/document-link';
import { IntentLink } from './intent-link';
import styles from './home-journey.module.css';

// This introduces the guide order; it does not represent completed learning.
export function HomeJourney() {
  return (
    <nav className={styles.journey} aria-label="처음 이용하는 순서">
      <div className={styles.track} aria-hidden="true">
        <span className={styles.line} data-journey-line />
      </div>
      <ol className={styles.steps}>
        <li><IntentLink href="/about">프로젝트 이해</IntentLink></li>
        <li><Link href="/academy/01?learning=overview#lesson-summary">입문 3편 읽기</Link></li>
        <li><Link href="/start#participation-checklist">참여 조건 안내</Link></li>
      </ol>
    </nav>
  );
}

export function HomeJourneyWord() {
  return <span className={styles.word}>여정</span>;
}
