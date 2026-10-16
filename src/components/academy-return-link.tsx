'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { getAcademyReturnTarget, requestAcademyListRestore } from '@/lib/academy-return';

export function AcademyReturnLink({ children, className }: { children: ReactNode; className?: string }) {
  return <Suspense fallback={<Link href="/academy" className={className}>{children}</Link>}>
    <AcademyReturnTarget className={className}>{children}</AcademyReturnTarget>
  </Suspense>;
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
