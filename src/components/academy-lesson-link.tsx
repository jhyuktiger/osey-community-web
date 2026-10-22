'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { academyResultHref, clearAcademyListPosition, continueAcademyListRestore, getAcademyReturnTarget, type AcademyLessonIntent } from '@/lib/academy-return';
import { getLearningPathContext } from '@/i18n/topic-learning';

type Props = { id: string; children: ReactNode; className?: string; intent?: AcademyLessonIntent };

export function AcademyLessonLink({ id, children, className, intent = 'page' }: Props) {
  return <Suspense fallback={<Link href={academyResultHref(id, null, intent)} className={className}>{children}</Link>}>
    <AcademyLessonTarget id={id} className={className} intent={intent}>{children}</AcademyLessonTarget>
  </Suspense>;
}

function AcademyLessonTarget({ id, children, className, intent }: Props) {
  const params = useSearchParams();
  const pathname = usePathname();
  const fromList = pathname.endsWith('/academy');
  const from = fromList && params.size ? getAcademyReturnTarget(`/academy?${params}`) : params.getAll('from').length === 1 ? params.get('from') : null;
  const learning = getLearningPathContext(`${pathname}?${params}`, 'lesson', pathname.split('/').at(-1) ?? '')?.topic;
  return <Link href={academyResultHref(id, from, intent, learning)} className={className} onNavigate={() => {
    if (fromList) clearAcademyListPosition();
    else continueAcademyListRestore(id, from);
  }}>{children}</Link>;
}
