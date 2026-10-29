'use client';

import { useLayoutEffect } from 'react';
import { getAcademyReturnTarget, takeAcademyListRestore } from '@/lib/academy-return';

export function AcademyListRestore({ ready, alignInitialFragment = false }: { ready: boolean; alignInitialFragment?: boolean }) {
  useLayoutEffect(() => {
    if (!ready) return;
    const currentTarget = () => getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const saved = takeAcademyListRestore(currentTarget());
    if (!saved) {
      if (!alignInitialFragment) return;
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      if (navigation?.type === 'back_forward') return;
      // Static HTML starts with all readings. URL filters can shorten the list
      // above a direct video fragment during hydration, especially in WebKit.
      const hash = window.location.hash;
      if (hash !== '#curriculum-title' && hash !== '#academy-published-videos-title') return;
      if (document.activeElement?.matches('input, textarea, select, button, summary, [contenteditable="true"]')) return;
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start', behavior: 'instant' });
      return;
    }
    if (currentTarget() !== saved.target) return;
    const row = document.querySelector<HTMLElement>(saved.videoKey
      ? `[data-published-videos] [data-video-key="${saved.videoKey}"]`
      : `[data-lesson-id="${saved.id}"]`);
    const top = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.scrollY;
    // Restore inside the route commit, before React captures the named title pair.
    window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
  }, [ready, alignInitialFragment]);
  return null;
}
