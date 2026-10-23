import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import styles from './search-empty-actions.module.css';

export function SearchEmptyActions({ onNavigate }: { onNavigate?: (destination: 'faq' | 'inquiry') => void }) {
  return <div className={styles.actions} data-search-empty-actions>
    <Link href="/support#faq" className="text-link" onNavigate={() => onNavigate?.('faq')}>도움말 보기<ArrowUpRight size={16} aria-hidden="true" /></Link>
    <Link href="/support#inquiry" className="text-link" onNavigate={() => onNavigate?.('inquiry')}>문의 작성<ArrowUpRight size={16} aria-hidden="true" /></Link>
  </div>;
}
