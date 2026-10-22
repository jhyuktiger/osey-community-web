'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useRef, type ReactNode } from 'react';
import { academyResultHref, clearAcademyListPosition, continueAcademyListRestore, getAcademyReturnTarget, rememberAcademyListPosition, type AcademyLessonIntent } from '@/lib/academy-return';
import { getLearningPathContext } from '@/i18n/topic-learning';

type Props = { id: string; children: ReactNode; className?: string; intent?: AcademyLessonIntent; videoKey?: string };

export function AcademyLessonLink({ id, children, className, intent = 'page', videoKey }: Props) {
  return <Suspense fallback={<Link href={academyResultHref(id, null, intent, null, videoKey)} className={className}>{children}</Link>}>
    <AcademyLessonTarget id={id} className={className} intent={intent} videoKey={videoKey}>{children}</AcademyLessonTarget>
  </Suspense>;
}

function AcademyLessonTarget({ id, children, className, intent, videoKey }: Props) {
  const ref = useRef<HTMLAnchorElement>(null);
  const params = useSearchParams();
  const pathname = usePathname();
  const fromList = pathname.endsWith('/academy');
  const from = fromList && (params.size || videoKey) ? getAcademyReturnTarget(`/academy?${params}`) : params.getAll('from').length === 1 ? params.get('from') : null;
  const learning = getLearningPathContext(`${pathname}?${params}`, 'lesson', pathname.split('/').at(-1) ?? '')?.topic;
  const href = academyResultHref(id, from, intent, learning, videoKey);
  const rememberNavigation = () => {
    if (fromList) {
      const row = ref.current?.closest<HTMLElement>('[data-published-videos] [data-video-key]');
      if (videoKey && row?.dataset.videoKey === videoKey) {
        rememberAcademyListPosition({ id, videoKey, target: getAcademyReturnTarget(from), scrollY: window.scrollY, offset: row.getBoundingClientRect().top });
      } else clearAcademyListPosition();
    } else continueAcademyListRestore(id, from);
  };
  // Both directions of same-page video navigation use native anchors so the
  // return to the primary player does not depend on a stale router hash.
  const current = `${pathname}${params.size ? `?${params}` : ''}`;
  if (videoKey && href.split('#')[0] === current) {
    return <a ref={ref} href={href} className={className} onClick={event => {
      if (!event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) rememberNavigation();
    }}>{children}</a>;
  }
  return <Link ref={ref} href={href} className={className} onNavigate={rememberNavigation}>{children}</Link>;
}
