'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Reveal only the new content disclosures; existing menus and dialogs keep their own lifecycle. */
export function DisclosureFragmentReveal() {
  const pathname = usePathname();
  const historyHref = useRef<string | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    let frame = 0;
    const cancel = () => cancelAnimationFrame(frame);
    const reveal = (hash: string, focus = true) => {
      let id: string;
      try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
      const target = document.getElementById(id);
      if (!target?.closest('[data-content-disclosure]')) return;
      for (let parent: HTMLElement | null = target; parent; parent = parent.parentElement) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
      }
      if (!focus) return;
      cancel();
      const origin = window.location.pathname + window.location.search;
      const activeAtNavigation = document.activeElement;
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => {
        if (window.location.hash !== hash || window.location.pathname + window.location.search !== origin || !target.isConnected) return;
        const active = document.activeElement;
        if (active !== activeAtNavigation && active !== target && active !== document.body && active?.id !== 'main-content') return;
        if (!target.matches('a[href], button, input, select, textarea, summary, [tabindex]')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      }); });
    };
    const restore = () => reveal(window.location.hash, historyHref.current !== window.location.href);
    const traversal = () => {
      historyHref.current = window.location.href;
      cancel();
      // Preserve the browser/reading restore offset, including an offset below a heading.
      reveal(window.location.hash, false);
    };
    const pageShow = (event: PageTransitionEvent) => { if (event.persisted) traversal(); else restore(); };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || link.target && link.target !== '_self') return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin) return;
      historyHref.current = null;
      if (url.pathname !== window.location.pathname || url.search !== window.location.search || !url.hash) return;
      // Reveal synchronously before the native/Next anchor attempts to scroll.
      reveal(url.hash, url.hash === window.location.hash);
    };
    const initialEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (!mounted.current && initialEntry?.type === 'back_forward') historyHref.current = window.location.href;
    mounted.current = true;
    restore();
    document.addEventListener('click', click, true);
    window.addEventListener('hashchange', restore);
    // Mark history traversal before the router replaces the pathname effect.
    window.addEventListener('popstate', traversal, true);
    window.addEventListener('pageshow', pageShow);
    window.addEventListener('pointerdown', cancel, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('keydown', cancel, true);
    return () => {
      cancel();
      document.removeEventListener('click', click, true);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', traversal, true);
      window.removeEventListener('pageshow', pageShow);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', cancel, true);
    };
  }, [pathname]);
  return null;
}
