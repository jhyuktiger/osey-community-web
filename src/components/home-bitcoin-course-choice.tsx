'use client';

import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { bitcoinLessons } from '@/data/bitcoin-academy';
import { selectBitcoinResume } from '@/lib/bitcoin-progress';
import { useBitcoinProgress } from './bitcoin-use-progress';
import styles from '@/app/page.module.css';

export function HomeBitcoinCourseChoice() {
  const progress = useBitcoinProgress();
  const hasProgress = progress.lastVisitedId !== null || progress.readIds.length > 0;
  const nextId = selectBitcoinResume(progress);
  const next = hasProgress ? bitcoinLessons.find(lesson => lesson.id === nextId) : null;
  const href = next ? `/academy/bitcoin/${next.slug}#bitcoin-summary`
    : hasProgress ? '/academy/bitcoin#bitcoin-topic-list' : '/academy/bitcoin';
  const description = next ? '이어 읽기' + ' · ' + next.title
    : hasProgress ? '8편 읽음 · 주제별 더 배우기' : '돈·지갑·거래를 8편의 글로 배워요';

  return <Link href={href} className={styles.bitcoinChoice}>
    <span><strong>비트코인 기초</strong><span>{description}</span></span>
    <ArrowRight size={20} aria-hidden="true" />
  </Link>;
}
