'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { academyResultHref, clearAcademyListPosition, continueAcademyListRestore, getAcademyReturnTarget } from '@/lib/academy-return';

export function AcademyLessonLink({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return <Suspense fallback={<Link href={`/academy/${id}`} className={className}>{children}</Link>}>
    <AcademyLessonTarget id={id} className={className}>{children}</AcademyLessonTarget>
  </Suspense>;
}

function AcademyLessonTarget({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const params = useSearchParams();
  const fromList = usePathname().endsWith('/academy');
  const from = fromList && params.size ? getAcademyReturnTarget(`/academy?${params}`) : params.get('from');
  return <Link href={from ? academyResultHref(id, from) : `/academy/${id}`} className={className} onNavigate={() => {
    if (fromList) clearAcademyListPosition();
    else continueAcademyListRestore(id, from);
  }}>{children}</Link>;
}
