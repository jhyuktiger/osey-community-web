'use client';

import Link from 'next/link';
import { lessons } from '@/data/academy';
import { academyResultHref } from '@/lib/academy-return';
import { useAcademyResume } from './use-academy-resume';
import styles from './home-recent-learning.module.css';

export function HomeRecentLearning() {
  const { lastVisitedId } = useAcademyResume();
  const lesson = lessons.find(value => value.id === lastVisitedId);
  if (!lesson) return null;

  return <Link className={`home-recent-learning ${styles.link}`} href={academyResultHref(lesson.id, null, 'reading')}>
    <span className={styles.label}>최근 학습 열기 · {lesson.id}</span>
    <span className={styles.title}>{lesson.title}</span>
  </Link>;
}
