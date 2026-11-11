'use client';

import { useLayoutEffect, useRef } from 'react';
import { getAcademyReturnTarget, takeAcademyListRestore, type AcademyListPosition } from '@/lib/academy-return';

export function AcademyListRestore({ ready, alignInitialFragment = false }: { ready: boolean; alignInitialFragment?: boolean }) {
  const position = useRef<AcademyListPosition | null>(null);
  useLayoutEffect(() => {
    if (!ready) return;
    const currentTarget = () => getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    const target = currentTarget();
    const saved = position.current ??= takeAcademyListRestore(target);
    const { pathname, hash } = window.location;
    const focusedAtNavigation = document.activeElement;
    const controls = 'input, textarea, select, button, summary, [contenteditable="true"], [role="textbox"]';
    let focusTarget: HTMLElement | null;

    if (saved) {
      if (target !== saved.target) { position.current = null; return; }
      const row = document.querySelector<HTMLElement>(saved.videoKey
        ? `[data-published-videos] [data-video-key="${saved.videoKey}"]`
        : `[data-academy-results] [data-lesson-id="${saved.id}"]`);
      const top = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.scrollY;
      // Restore before React captures the named title pair for the route transition.
      window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
      focusTarget = row?.querySelector<HTMLAnchorElement>('a[href]') ?? null;
    } else {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      // The document timing remains back_forward during later client links.
      if (alignInitialFragment && navigation?.type === 'back_forward') return;
      if (hash !== '#curriculum-title' && hash !== '#academy-published-videos-title') return;
      if (focusedAtNavigation?.matches(controls)) return;
      focusTarget = document.getElementById(hash.slice(1));
      // Static HTML starts with all readings. URL filters can shorten the list
      // above a direct video fragment during hydration, especially in WebKit.
      // Keep this alignment before React captures the route transition.
      if (alignInitialFragment) focusTarget?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    if (!focusTarget) { position.current = null; return; }
    const canRestoreFocus = () => {
      const active = document.activeElement;
      return active === focusTarget || active === document.body || active === document.documentElement || active?.id === 'main-content'
        || (!saved && active === focusedAtNavigation && !active?.matches(controls));
    };
    let frame = requestAnimationFrame(() => {
      // The shared header focuses main on a route change. Resume keyboard
      // navigation from the saved row or explicit list heading after that.
      frame = requestAnimationFrame(() => {
        position.current = null;
        if (window.location.pathname !== pathname || currentTarget() !== target || window.location.hash !== hash) return;
        if (!canRestoreFocus() || !focusTarget.getClientRects().length) return;
        focusTarget.focus({ preventScroll: true });
      });
    });
    const cancel = () => { position.current = null; cancelAnimationFrame(frame); };
    const focusChanged = () => { if (!canRestoreFocus()) cancel(); };
    const events = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'pagehide', 'popstate', 'hashchange'] as const;
    for (const event of events) window.addEventListener(event, cancel, { capture: true, passive: true });
    document.addEventListener('focusin', focusChanged);
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) window.removeEventListener(event, cancel, true);
      document.removeEventListener('focusin', focusChanged);
    };
  }, [ready, alignInitialFragment]);
  return null;
}
