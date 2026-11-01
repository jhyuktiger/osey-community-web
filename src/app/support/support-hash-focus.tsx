'use client';

import { useEffect } from 'react';

const destinations = new Set(['faq', 'inquiry', 'resources-title', 'official-links', 'site-help-videos']);

export function SupportHashFocus() {
  useEffect(() => {
    let frame = 0;
    const cancel = () => cancelAnimationFrame(frame);
    const focus = (hash: string, waitForCommit = false) => {
      cancel();
      const id = hash.slice(1);
      if (!destinations.has(id)) return;
      const pathname = window.location.pathname;
      const search = window.location.search;
      const started = performance.now();
      const focusedAtNavigation = document.activeElement;
      // Hash events can arrive after someone has already started using a field.
      if (focusedAtNavigation?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
      const settle = () => {
          if (waitForCommit && performance.now() - started >= 2000) return;
          if (window.location.pathname !== pathname || window.location.search !== search) return;
          if (window.location.hash !== hash) {
            // Next may commit a just-closed dialog's same-page link after two
            // frames, without a hashchange event. Wait only for this accepted
            // destination, and stop if the visitor starts another action.
            if (waitForCommit && performance.now() - started < 2000) frame = requestAnimationFrame(settle);
            return;
          }
          const nativeTarget = document.getElementById(id);
          const target = id === 'inquiry' ? document.getElementById('inquiry-title') : nativeTarget;
          const active = document.activeElement;
          const routeFocus = focusedAtNavigation === document.body && active?.id === 'main-content';
          // Never pull focus back from a control chosen during these frames.
          if (active !== focusedAtNavigation && active !== nativeTarget && active !== target && !routeFocus) return;
          target?.focus({ preventScroll: true });
          target?.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      // Allow native anchor navigation and Next's main-content focus to finish.
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(settle); });
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.search !== window.location.search) return;
      // Next Link prevents its native default, including repeat destinations
      // reached from the inquiry flow or a just-closed usage video dialog.
      // The queued callback still requires this destination to be committed.
      if (event.defaultPrevented && url.hash !== '#inquiry' && url.hash !== '#site-help-videos') return;
      if (destinations.has(url.hash.slice(1))) focus(url.hash, url.hash === '#site-help-videos');
    };
    const restore = () => focus(window.location.hash);
    restore();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    window.addEventListener('pointerdown', cancel, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('keydown', cancel, true);
    window.addEventListener('pagehide', cancel);
    return () => {
      cancel();
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', cancel, true);
      window.removeEventListener('pagehide', cancel);
    };
  }, []);
  return null;
}
