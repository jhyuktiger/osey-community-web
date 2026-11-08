'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { academyResultHref, getAcademyReturnTarget, rememberAcademyListPosition } from '@/lib/academy-return';
import { academySharedLessonIds } from './academy-lesson-identity';

export function AcademyResultLink({ id, returnTo, readingAnchor, children, className, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy }: { id: string; returnTo: string; readingAnchor?: string; children: ReactNode; className?: string; 'aria-labelledby'?: string; 'aria-describedby'?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const readingHref = academyResultHref(id, returnTo, 'reading');
  const href = readingAnchor ? `${readingHref.replace(/#.*$/u, '')}#${encodeURIComponent(readingAnchor)}` : readingHref;
  return <Link ref={ref} className={className} aria-labelledby={labelledBy} aria-describedby={describedBy} href={href} prefetch={academySharedLessonIds.has(id) ? undefined : false} onNavigate={() => {
    const row = ref.current?.closest<HTMLElement>('[data-lesson-id]');
    rememberAcademyListPosition({ id, target: getAcademyReturnTarget(returnTo), scrollY: window.scrollY, offset: row?.getBoundingClientRect().top ?? 0 });
  }}>{children}</Link>;
}
