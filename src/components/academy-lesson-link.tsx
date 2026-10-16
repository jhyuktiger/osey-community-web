'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { academyResultHref, continueAcademyListRestore } from '@/lib/academy-return';

export function AcademyLessonLink({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return <Suspense fallback={<Link href={`/academy/${id}`} className={className}>{children}</Link>}>
    <AcademyLessonTarget id={id} className={className}>{children}</AcademyLessonTarget>
  </Suspense>;
}

function AcademyLessonTarget({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const from = useSearchParams().get('from');
  return <Link href={from ? academyResultHref(id, from) : `/academy/${id}`} className={className} onNavigate={() => continueAcademyListRestore(id, from)}>{children}</Link>;
}
