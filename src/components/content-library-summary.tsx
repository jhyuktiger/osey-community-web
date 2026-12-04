import Link from '@/i18n/document-link';
import { guides } from '@/data/content';
import styles from './content-library-summary.module.css';

export function ContentLibrarySummary() {
  return <div className={styles.summary} role="group" aria-label="ODYSSEY 학습 자료 둘러보기">
    <div className={styles.counts}>
      <Link href="/support#resources-title">공식 자료·링크 확인</Link>
      <Link href="/guides">가이드 <strong>{guides.length}개</strong></Link>
    </div>
  </div>;
}
