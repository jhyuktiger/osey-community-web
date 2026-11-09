import Link from '@/i18n/document-link';
import styles from './bitcoin-course-nav.module.css';

export function BitcoinCourseNav({ active }: { active: 'odyssey' | 'bitcoin' }) {
  return <nav className={styles.nav} aria-label="학습 과정 선택" data-academy-course-nav>
    <Link href="/academy" aria-current={active === 'odyssey' ? 'page' : undefined}>ODYSSEY 이해</Link>
    <Link href="/academy/bitcoin" aria-current={active === 'bitcoin' ? 'page' : undefined}>비트코인 기초</Link>
  </nav>;
}
