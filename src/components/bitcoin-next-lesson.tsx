'use client';

import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Link from '@/i18n/document-link';
import { useBitcoinProgress } from './bitcoin-use-progress';
import styles from './bitcoin-next-lesson.module.css';

type BitcoinNextLessonProps = {
  id: string;
  href: string;
  title: string;
  final?: boolean;
};

export function BitcoinNextLesson({ id, href, title, final = false }: BitcoinNextLessonProps) {
  const { readIds, markRead } = useBitcoinProgress();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const unread = ready && !readIds.some(readId => readId === id);
  const label = unread
    ? final ? '읽음 표시하고 주제 보기' : '읽음 표시하고 다음 글'
    : final ? '주제별 더 배우기' : '다음 학습';

  return <div className={styles.next} data-bitcoin-next>
    <Link href={href} className={styles.primary} onNavigate={unread ? () => markRead(id) : undefined}>
      <div className={styles.copy}><span className={styles.action}>{label}</span><strong>{title}</strong></div>
      <ArrowRight size={20} aria-hidden="true" />
    </Link>
    {unread && <Link href={href} className={styles.secondary}>{final ? '표시하지 않고 주제 보기' : '표시하지 않고 다음 글'}</Link>}
  </div>;
}
