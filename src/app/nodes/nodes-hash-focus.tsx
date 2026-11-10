'use client';

import { useEffect } from 'react';

const destinations = new Set(['node-selection-title', 'node-comparison-title', 'bot-computing-schedule', 'node-policy', 'node-reference-details']);

export function NodesHashFocus() {
  useEffect(() => {
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      const hash = window.location.hash;
      const focusedAtNavigation = document.activeElement;
      // Allow native navigation and query-based selection restoration to finish.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const id = hash.slice(1);
          if (window.location.hash !== hash || !destinations.has(id)) return;
          const target = document.getElementById(id);
          // A user may already have moved to the next control during these frames.
          if (document.activeElement !== focusedAtNavigation && document.activeElement !== target) return;
          if (!target) return;
          // A canonical notice fragment must also work while its supporting
          // reference is folded. Native details remain usable without hydration.
          for (let parent = target.parentElement; parent; parent = parent.parentElement) {
            if (parent instanceof HTMLDetailsElement) parent.open = true;
          }
          if (target instanceof HTMLDetailsElement) target.open = true;
          if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    };
    const repeatAnchor = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element
        ? event.target.closest<HTMLAnchorElement>('a[href^="#"]')
        : null;
      if (anchor && destinations.has(anchor.hash.slice(1))) reveal();
    };
    reveal();
    document.addEventListener('click', repeatAnchor);
    window.addEventListener('hashchange', reveal);
    window.addEventListener('popstate', reveal);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('click', repeatAnchor);
      window.removeEventListener('hashchange', reveal);
      window.removeEventListener('popstate', reveal);
    };
  }, []);
  return null;
}
