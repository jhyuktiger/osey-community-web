'use client';

import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { lessons } from '@/data/academy';
import { selectAcademyResume } from '@/lib/academy-resume';
import { academyResultHref } from '@/lib/academy-return';
import { AcademyResumeLabel } from '@/i18n/academy-resume-label';
import { useReadingProgress } from './use-reading-progress';
import { useAcademyResume } from './use-academy-resume';
import { AcademyFirstVideoLink, AcademyRecentVideoLink } from './academy-video-shortcuts';
import styles from './academy-resume.module.css';

export function AcademyResume({ children }: { children?: ReactNode }) {
  const { readIds } = useReadingProgress();
  const { lastVisitedId, context, storageAvailable } = useAcademyResume();
  const selection = selectAcademyResume(lastVisitedId, readIds, context);
  const lesson = lessons.find(value => value.id === selection.primaryId);
  const label = selection.topic && !lesson ? '선택한 학습 순서 이어가기'
    : selection.mode === 'resume' ? `최근 학습 열기 · ${lesson?.id}`
    : selection.mode === 'next' ? `다음 이야기 읽기 · ${lesson?.id}` : '입문 3편 시작하기';

  return <div className={`academy-resume ${styles.actions}`} data-learning-resume={selection.topic}>
    {selection.mode === 'path-complete' ? <>
      <p className={styles.complete} role="status">처음 알아보기 3편 읽음</p>
      <Link prefetch={false} className="button" href={selection.href!}>참여 전 확인 목록 읽기<ArrowRight size={18} aria-hidden="true" /></Link>
    </> : selection.mode === 'complete' ? <>
      <p className={styles.complete} role="status">8편 읽음</p>
      <Link prefetch={false} className="button" href="/start#participation-checklist">참여 전 확인 목록 읽기<ArrowRight size={18} aria-hidden="true" /></Link>
    </> : <>
      <Link prefetch={false} className="button" href={selection.href ?? academyResultHref(selection.primaryId ?? '01', null, 'reading', selection.mode === 'start' ? 'overview' : null)}><AcademyResumeLabel locale="ko" selection={selection}>{label}</AcademyResumeLabel><ArrowRight size={18} aria-hidden="true" /></Link>
      {selection.mode !== 'start' && lesson && <p className={`academy-resume-title ${styles.title}`} aria-live="polite" aria-atomic="true">{lesson.title}</p>}
    </>}
    <div className={styles.videoAlternatives}>
      <AcademyRecentVideoLink fallbackToFirst />
    </div>
    <details className={styles.more} data-academy-entry-options>
      <summary>전체 목록 보기<ChevronDown size={17} aria-hidden="true" /></summary>
      <div className={styles.moreContent}>
        {selection.mode === 'complete' && <Link prefetch={false} className={`text-link ${styles.secondary}`} href={academyResultHref('01', null, 'reading')}>첫 이야기 다시 읽기<ArrowRight size={15} aria-hidden="true" /></Link>}
        {selection.sequentialId && <Link prefetch={false} className={`text-link ${styles.secondary}`} href={academyResultHref(selection.sequentialId, null, 'reading')}>순서대로 읽기 · {selection.sequentialId}<ArrowRight size={15} aria-hidden="true" /></Link>}
        <AcademyFirstVideoLink onlyWhenRecent />
        {children}
      </div>
    </details>
    {!storageAvailable && <p className={styles.storageNote} role="status">최근 학습 기록은 현재 탭에서만 유지됩니다.</p>}
  </div>;
}
