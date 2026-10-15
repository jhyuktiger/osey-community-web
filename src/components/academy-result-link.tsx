'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { academyResultHref, getAcademyReturnTarget, rememberAcademyListPosition } from '@/lib/academy-return';

export function AcademyResultLink({ id, returnTo, children, className }: { id: string; returnTo: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  return <Link ref={ref} className={className} href={academyResultHref(id, returnTo)} prefetch={false} onNavigate={() => {
    const row = ref.current?.closest<HTMLElement>('[data-lesson-id]');
    rememberAcademyListPosition({ id, target: getAcademyReturnTarget(returnTo), scrollY: window.scrollY, offset: row?.getBoundingClientRect().top ?? 0 });
  }}>{children}</Link>;
}
