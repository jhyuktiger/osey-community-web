'use client';

import Link from '@/i18n/document-link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { getAcademyReturnTarget, requestAcademyListRestore } from '@/lib/academy-return';
import { SearchReturnLink } from './search-return-link';

export function AcademyReturnLink({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  const fallback = <Suspense fallback={<Link href="/academy" className={className}>{children}</Link>}>
    <AcademyReturnTarget className={className}>{children}</AcademyReturnTarget>
  </Suspense>;
  return id ? <SearchReturnLink locale="ko" className={className} expectedPathname={`/academy/${id}`} fallback={fallback} /> : fallback;
}

function AcademyReturnTarget({ children, className }: { children: ReactNode; className?: string }) {
  const from = useSearchParams().get('from');
  const router = useRouter();
  const target = getAcademyReturnTarget(from);
  return <Link href={target} className={className} onNavigate={event => {
    if (requestAcademyListRestore(from)) {
      event.preventDefault();
      router.push(target, { scroll: false });
    }
  }}>{children}</Link>;
}
