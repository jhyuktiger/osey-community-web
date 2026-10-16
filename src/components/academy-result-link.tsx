'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { academyResultHref, getAcademyReturnTarget, rememberAcademyListPosition } from '@/lib/academy-return';
import { academySharedLessonIds } from './academy-lesson-identity';

export function AcademyResultLink({ id, returnTo, children, className, 'aria-labelledby': labelledBy }: { id: string; returnTo: string; children: ReactNode; className?: string; 'aria-labelledby'?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  return <Link ref={ref} className={className} aria-labelledby={labelledBy} href={academyResultHref(id, returnTo)} prefetch={academySharedLessonIds.has(id) ? undefined : false} onNavigate={() => {
    const row = ref.current?.closest<HTMLElement>('[data-lesson-id]');
    rememberAcademyListPosition({ id, target: getAcademyReturnTarget(returnTo), scrollY: window.scrollY, offset: row?.getBoundingClientRect().top ?? 0 });
  }}>{children}</Link>;
}
