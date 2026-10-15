'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { getGuideReturnTarget, requestGuideListRestore } from '@/lib/guide-return';

export function GuideReturnLink({ children, className }: { children: ReactNode; className?: string }) {
  const pathname = usePathname();
  const [target, setTarget] = useState('/guides');
  useEffect(() => {
    const update = () => setTarget(getGuideReturnTarget(new URLSearchParams(window.location.search).get('from')));
    update();
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, [pathname]);
  return <Link href={target} className={className} onNavigate={() => {
    requestGuideListRestore(new URLSearchParams(window.location.search).get('from'));
  }}>{children}</Link>;
}
