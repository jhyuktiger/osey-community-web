'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAcademyResume } from './use-academy-resume';
import { useRecordAcademyRecentVideo } from '@/i18n/use-academy-recent-video';

export function LessonVisit({ id }: { id: string }) {
  return <Suspense fallback={null}><CurrentLessonVisit id={id} /></Suspense>;
}

function CurrentLessonVisit({ id }: { id: string }) {
  const { recordVisit } = useAcademyResume();
  const pathname = usePathname();
  const search = useSearchParams();
  useRecordAcademyRecentVideo(id, pathname);
  const current = `${pathname}?${search.toString()}`;
  // No visit is recorded from the Suspense fallback: the real query must be
  // available before a direct media visit can clear an earlier reading path.
  useEffect(() => { recordVisit(id, current); }, [id, current, recordVisit]);
  return null;
}
