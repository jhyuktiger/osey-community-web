'use client';

import { useLayoutEffect } from 'react';
import { getAcademyReturnTarget, takeAcademyListRestore } from '@/lib/academy-return';

export function AcademyListRestore({ ready }: { ready: boolean }) {
  useLayoutEffect(() => {
    if (!ready) return;
    const currentTarget = () => getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const saved = takeAcademyListRestore(currentTarget());
    if (!saved || currentTarget() !== saved.target) return;
    const row = document.querySelector<HTMLElement>(saved.videoKey
      ? `[data-published-videos] [data-video-key="${saved.videoKey}"]`
      : `[data-lesson-id="${saved.id}"]`);
    const top = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.scrollY;
    // Restore inside the route commit, before React captures the named title pair.
    window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
  }, [ready]);
  return null;
}
