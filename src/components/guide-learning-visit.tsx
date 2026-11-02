'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useAcademyResume } from './use-academy-resume';

/** Only a validated topic path updates Academy continuation; ordinary guides do not. */
export function GuideLearningVisit({ id }: { id: string }) {
  return <Suspense fallback={null}><CurrentGuideVisit id={id} /></Suspense>;
}

function CurrentGuideVisit({ id }: { id: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { recordGuideVisit } = useAcademyResume();
  const current = `${pathname}?${search.toString()}`;
  useEffect(() => { recordGuideVisit(id, current); }, [id, current, recordGuideVisit]);
  return null;
}
