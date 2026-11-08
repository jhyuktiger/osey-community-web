'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { projectGuideEntryHref } from '@/lib/project-guide-return';

/** Keep a usable canonical SSR link; capture only this accepted click's page state. */
export function ProjectGuideLink({ guideId, className, children }: { guideId: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [href, setHref] = useState(() => projectGuideEntryHref(guideId));
  const currentHref = () => projectGuideEntryHref(guideId, `${location.pathname}${location.search}${location.hash}`);
  const refresh = () => setHref(currentHref());
  useEffect(() => {
    const update = () => setHref(projectGuideEntryHref(guideId, `${location.pathname}${location.search}${location.hash}`));
    update();
    window.addEventListener('popstate', update); window.addEventListener('hashchange', update); window.addEventListener('pageshow', update);
    return () => { window.removeEventListener('popstate', update); window.removeEventListener('hashchange', update); window.removeEventListener('pageshow', update); };
  }, [guideId]);
  return <Link href={href} prefetch={false} className={className} data-project-guide-entry onFocus={refresh} onPointerDown={refresh} onMouseEnter={refresh} onNavigate={event => {
    const next = currentHref();
    if (next !== href) { event.preventDefault(); router.push(next); }
  }}>{children}</Link>;
}
