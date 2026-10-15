'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { getGuideReturnTarget, requestGuideListRestore } from '@/lib/guide-return';

export function GuideReturnLink({ children, className }: { children: ReactNode; className?: string }) {
  return <Suspense fallback={<Link href="/guides" className={className}>{children}</Link>}>
    <GuideReturnTarget className={className}>{children}</GuideReturnTarget>
  </Suspense>;
}

function GuideReturnTarget({ children, className }: { children: ReactNode; className?: string }) {
  const from = useSearchParams().get('from');
  const target = getGuideReturnTarget(from);
  return <Link href={target} className={className} onNavigate={() => {
    requestGuideListRestore(from);
  }}>{children}</Link>;
}
