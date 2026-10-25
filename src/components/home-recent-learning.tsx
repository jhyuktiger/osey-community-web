'use client';

import Link from 'next/link';
import { lessons } from '@/data/academy';
import { academyResultHref } from '@/lib/academy-return';
import { selectAcademyResume } from '@/lib/academy-resume';
import { AcademyResumeLabel } from '@/i18n/academy-resume-label';
import { useAcademyResume } from './use-academy-resume';
import { useReadingProgress } from './use-reading-progress';
import styles from './home-recent-learning.module.css';

export function HomeRecentLearning() {
  const { lastVisitedId, context } = useAcademyResume();
  const { readIds } = useReadingProgress();
  const selection = selectAcademyResume(lastVisitedId, readIds, context);
  const selectedPath = Boolean(selection.topic && selection.href);
  const lesson = lessons.find(value => value.id === (selectedPath ? selection.primaryId : lastVisitedId));
  if (!lesson && !selectedPath) return null;
  const complete = selection.mode === 'path-complete';
  const label = complete ? '처음 알아보기 3편 읽음'
    : !lesson ? '선택한 학습 순서 이어가기'
    : selectedPath && selection.mode === 'next' ? `다음 이야기 읽기 · ${lesson.id}` : `최근 학습 열기 · ${lesson.id}`;
  const href = selectedPath ? selection.href! : academyResultHref(lesson!.id, null, 'reading');

  return <Link className={`home-recent-learning ${styles.link}`} href={href} data-learning-resume={selection.topic}>
    <span className={styles.label}><AcademyResumeLabel locale="ko" selection={selection}>{label}</AcademyResumeLabel></span>
    {complete ? <span className={styles.title}>참여 전 확인 목록 읽기</span> : lesson && <span className={styles.title}>{lesson.title}</span>}
  </Link>;
}
