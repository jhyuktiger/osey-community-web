'use client';

import { useLayoutEffect } from 'react';
import { getAcademyReturnTarget, takeAcademyListRestore } from '@/lib/academy-return';

export function AcademyListRestore({ ready, alignInitialFragment = false }: { ready: boolean; alignInitialFragment?: boolean }) {
  useLayoutEffect(() => {
    if (!ready) return;
    const currentTarget = () => getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const saved = takeAcademyListRestore(currentTarget());
    if (!saved) {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      // The document timing remains back_forward during later client links.
      if (alignInitialFragment && navigation?.type === 'back_forward') return;
      const hash = window.location.hash;
      if (hash !== '#curriculum-title' && hash !== '#academy-published-videos-title') return;
      const controls = 'input, textarea, select, button, summary, [contenteditable="true"], [role="textbox"]';
      const focusedAtNavigation = document.activeElement;
      if (focusedAtNavigation?.matches(controls)) return;
      const heading = document.getElementById(hash.slice(1));
      if (!heading) return;
      // Static HTML starts with all readings. URL filters can shorten the list
      // above a direct video fragment during hydration, especially in WebKit.
      // Keep this alignment before React captures the route transition.
      if (alignInitialFragment) heading.scrollIntoView({ block: 'start', behavior: 'instant' });
      const pathname = window.location.pathname;
      const target = currentTarget();
      let frame = requestAnimationFrame(() => {
        // The shared header first focuses main for the route. Explicit list
        // fragments then establish the keyboard position without moving it.
        frame = requestAnimationFrame(() => {
          if (window.location.pathname !== pathname || currentTarget() !== target || window.location.hash !== hash) return;
          const active = document.activeElement;
          if (active !== heading) {
            if (active?.matches(controls)) return;
            if (active !== focusedAtNavigation && active !== document.body && active?.id !== 'main-content') return;
          }
          heading.focus({ preventScroll: true });
        });
      });
      const cancel = () => cancelAnimationFrame(frame);
      window.addEventListener('pointerdown', cancel, { passive: true });
      window.addEventListener('touchstart', cancel, { passive: true });
      window.addEventListener('wheel', cancel, { passive: true });
      window.addEventListener('keydown', cancel, true);
      window.addEventListener('pagehide', cancel);
      return () => {
        cancel();
        window.removeEventListener('pointerdown', cancel);
        window.removeEventListener('touchstart', cancel);
        window.removeEventListener('wheel', cancel);
        window.removeEventListener('keydown', cancel, true);
        window.removeEventListener('pagehide', cancel);
      };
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
