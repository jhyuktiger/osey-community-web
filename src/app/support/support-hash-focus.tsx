'use client';

import { useEffect } from 'react';

const destinations = new Set(['faq', 'inquiry', 'resources-title', 'official-links']);

export function SupportHashFocus() {
  useEffect(() => {
    let frame = 0;
    const focus = (hash: string) => {
      cancelAnimationFrame(frame);
      const id = hash.slice(1);
      if (!destinations.has(id)) return;
      const focusedAtNavigation = document.activeElement;
      // Hash events can arrive after someone has already started using a field.
      if (focusedAtNavigation?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
      // Allow native anchor navigation and Next's main-content focus to finish.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (window.location.hash !== hash) return;
          const nativeTarget = document.getElementById(id);
          const target = id === 'inquiry' ? document.getElementById('inquiry-title') : nativeTarget;
          const active = document.activeElement;
          const routeFocus = focusedAtNavigation === document.body && active?.id === 'main-content';
          // Never pull focus back from a control chosen during these frames.
          if (active !== focusedAtNavigation && active !== nativeTarget && active !== target && !routeFocus) return;
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.search !== window.location.search) return;
      // Next Link prevents its native default, including a repeat of #inquiry.
      // The queued callback still requires this destination to be committed.
      if (event.defaultPrevented && url.hash !== '#inquiry') return;
      if (destinations.has(url.hash.slice(1))) focus(url.hash);
    };
    const restore = () => focus(window.location.hash);
    restore();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
    };
  }, []);
  return null;
}
