'use client';

import Link from 'next/link';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { lessons } from '@/data/academy';
import { selectAcademyResume } from '@/lib/academy-resume';
import { academyResultHref } from '@/lib/academy-return';
import { useReadingProgress } from './use-reading-progress';
import { useAcademyResume } from './use-academy-resume';
import styles from './academy-resume.module.css';

export function AcademyResume() {
  const { readIds } = useReadingProgress();
  const { lastVisitedId, storageAvailable } = useAcademyResume();
  const selection = selectAcademyResume(lastVisitedId, readIds);
  const lesson = lessons.find(value => value.id === selection.primaryId);
  const label = selection.mode === 'resume' ? `최근 학습 열기 · ${lesson?.id}`
    : selection.mode === 'next' ? `다음 이야기 읽기 · ${lesson?.id}` : '첫 번째 이야기 읽기';

  return <div className={`academy-resume ${styles.actions}`}>
    {selection.mode === 'complete' ? <>
      <p className={styles.complete} role="status">8편 읽음</p>
      <Link className="button" href="/start#participation-checklist">참여 전 확인 목록 읽기<ArrowRight size={18} aria-hidden="true" /></Link>
      <Link className={`text-link ${styles.secondary}`} href={academyResultHref('01', null, 'reading')}>첫 이야기 다시 읽기<ArrowRight size={15} aria-hidden="true" /></Link>
    </> : <>
      <Link className="button" href={academyResultHref(selection.primaryId ?? '01', null, 'reading')}>{label}<ArrowRight size={18} aria-hidden="true" /></Link>
      {selection.mode !== 'start' && <p className={`academy-resume-title ${styles.title}`} aria-live="polite" aria-atomic="true">{lesson?.title}</p>}
      {selection.sequentialId && <Link className={`text-link ${styles.secondary}`} href={academyResultHref(selection.sequentialId, null, 'reading')}>순서대로 읽기 · {selection.sequentialId}<ArrowRight size={15} aria-hidden="true" /></Link>}
    </>}
    <a className={`text-link ${styles.listJump}`} href="#curriculum-title">학습 목록 보기<ArrowDown size={15} aria-hidden="true" /></a>
    {!storageAvailable && <p className={styles.storageNote} role="status">최근 학습 기록은 현재 탭에서만 유지됩니다.</p>}
  </div>;
}
