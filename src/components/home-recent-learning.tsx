'use client';

import Link from '@/i18n/document-link';
import { ArrowRight } from 'lucide-react';
import { HomeContinuationCopy } from '@/i18n/home-content-panel';
import { lessons } from '@/data/academy';
import { selectHomeAcademyContinuation } from '@/lib/academy-resume';
import { AcademyResumeLabel } from '@/i18n/academy-resume-label';
import { useAcademyResume } from './use-academy-resume';
import { useReadingProgress } from './use-reading-progress';
import styles from './home-recent-learning.module.css';

export function HomeRecentLearning({ home = false, guideTitles }: { home?: boolean; guideTitles?: Readonly<Record<string, string>> }) {
  const { lastVisitedId, context } = useAcademyResume();
  const { readIds } = useReadingProgress();
  const target = selectHomeAcademyContinuation(lastVisitedId, readIds, context);
  const { selection } = target;
  if (selection.mode === 'start') return null;
  const lesson = target.kind === 'lesson' ? lessons.find(value => value.id === target.id) : null;
  const label = target.kind === 'checklist' ? '처음 알아보기 3편 읽음'
    : target.kind === 'library' ? '8편 읽음'
    : !lesson ? '선택한 학습 순서 이어가기'
    : selection.mode === 'next' ? `다음 이야기 읽기 · ${lesson.id}` : `최근 학습 열기 · ${lesson.id}`;

  if (home) return <Link className={`home-recent-learning ${styles.home}`} href={target.href} data-learning-resume={selection.topic}>
    <HomeContinuationCopy locale="ko" target={target}>{target.kind === 'checklist' ? '참여 전 확인 목록 읽기'
      : target.kind === 'library' ? '전체 학습 목록' : lesson?.title || (target.kind === 'guide' ? guideTitles?.[target.id] : null) || '선택한 학습 순서 이어가기'}</HomeContinuationCopy>
    <ArrowRight size={18} aria-hidden="true" />
  </Link>;

  return <Link className={`home-recent-learning ${styles.link}`} href={target.href} data-learning-resume={selection.topic}>
    <span className={styles.label}><AcademyResumeLabel locale="ko" selection={selection}>{label}</AcademyResumeLabel></span>
    {target.kind === 'checklist' ? <span className={styles.title}>참여 전 확인 목록 읽기</span>
      : target.kind === 'library' ? <span className={styles.title}>전체 학습 목록</span>
      : lesson && <span className={styles.title}>{lesson.title}</span>}
  </Link>;
}
