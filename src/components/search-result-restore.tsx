'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { getSearchReturnTarget, takeSearchRestore, subscribeSearchRestore, searchRestoreSnapshot, searchRestoreServerSnapshot } from '@/lib/search-return';
import { searchResultWindow } from '@/lib/search-result-window';

/** Restore after route-level main focus while respecting an early reader action. */
export function SearchResultRestore({ ready, query, shown }: { ready: boolean; query: string; shown: number }) {
  const pathname = usePathname();
  const restoreVersion = useSyncExternalStore(subscribeSearchRestore, searchRestoreSnapshot, searchRestoreServerSnapshot);
  useEffect(() => {
    if (!ready) return;
    const target = getSearchReturnTarget(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    const input = document.getElementById('search-page-query');
    // A popstate can precede the router commit. The pathname dependency retries
    // after that commit; hidden retained DOM must never consume the selection.
    if (!target || pathname !== window.location.pathname || !input?.getClientRects().length) return;
    // SearchQuerySync updates its parent in an effect. Wait for that URL's
    // actual result window before consuming the pending history selection.
    if (target) {
      const params = new URLSearchParams(window.location.search);
      if ((params.get('q') || '') !== query || searchResultWindow(window.location.search) !== shown) return;
    }
    const candidates = [...document.querySelectorAll<HTMLAnchorElement>('[data-search-result-action]')].map(link => ({ id: link.id, href: link.getAttribute('href') || '' }));
    const saved = takeSearchRestore(target, candidates);
    if (!saved) return;
    const location = window.location.href;
    let frame = 0, cancelled = false;
    const hasReaderFocus = () => document.activeElement !== document.body && document.activeElement !== document.documentElement && document.activeElement?.id !== 'main-content';
    const cancel = () => { cancelled = true; cancelAnimationFrame(frame); };
    const focusChanged = () => { if (hasReaderFocus()) cancel(); };
    const events = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'popstate', 'hashchange'] as const;
    for (const event of events) window.addEventListener(event, cancel, { capture: true, passive: true });
    document.addEventListener('focusin', focusChanged);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const input = document.getElementById('search-page-query') as HTMLInputElement | null;
        if (cancelled || window.location.href !== location || hasReaderFocus() || input?.value !== query) return;
        const result = saved.id ? document.getElementById(saved.id) : document.getElementById('search-page-results-status');
        if (!result) return;
        if ('scrollY' in saved) {
          const top = window.scrollY + result.getBoundingClientRect().top - saved.offset;
          window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
        } else result.scrollIntoView({ block: 'center', behavior: 'instant' });
        result.focus({ preventScroll: true });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) window.removeEventListener(event, cancel, true);
      document.removeEventListener('focusin', focusChanged);
    };
  }, [ready, query, shown, restoreVersion, pathname]);
  return null;
}
