'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';
import { getGuideReturnTarget, guideResultHref, rememberGuideListPosition } from '@/lib/guide-return';

export function GuideResultLink({ id, returnTo, children, className }: { id: string; returnTo: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  return <Link ref={ref} className={className} href={guideResultHref(id, returnTo)} prefetch={false} onNavigate={() => {
    const row = ref.current?.closest<HTMLElement>('[data-guide-id]');
    rememberGuideListPosition({ id, target: getGuideReturnTarget(returnTo), scrollY: window.scrollY, offset: row?.getBoundingClientRect().top ?? 0 });
  }}>{children}</Link>;
}
