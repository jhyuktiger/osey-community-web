'use client';

import { useEffect } from 'react';

export function SupportHashFocus() {
  useEffect(() => {
    let frame = 0;
    const focus = () => {
      cancelAnimationFrame(frame);
      // Read the hash after Next finishes its route commit and header focus.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const id = window.location.hash.slice(1);
          if (!['faq', 'inquiry', 'resources-title', 'official-links'].includes(id)) return;
          const target = document.getElementById(id);
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.search !== window.location.search) return;
      if (['#faq', '#inquiry', '#resources-title', '#official-links'].includes(url.hash)) focus();
    };
    focus();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', focus);
    window.addEventListener('popstate', focus);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', focus);
      window.removeEventListener('popstate', focus);
    };
  }, []);
  return null;
}
