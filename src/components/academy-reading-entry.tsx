'use client';

import { useEffect } from 'react';
import { ACADEMY_FRAGMENT_EVENT } from '@/lib/academy-lesson-navigation';

/** Keep native fragment links usable while settling Next's route/header focus. */
export function AcademyReadingEntry({ id }: { id: string }) {
  useEffect(() => {
    let frame = 0;
    let navigationFrame = 0;
    const pathname = window.location.pathname;
    const targets = new Map(Array.from(document.querySelectorAll<HTMLElement>('#lesson-summary, [data-supplementary-video], [data-academy-video-anchor], [data-project-reading-update]'), target => [
      `#${target.id}`, { target, previousMargin: target.style.scrollMarginBlockStart },
    ]));
    if (!targets.size) return;
    const cancel = () => cancelAnimationFrame(frame);
    const focus = (search = window.location.search, hash = window.location.hash, explicitIntent = false) => {
      cancel();
      const entry = targets.get(hash);
      if (!entry) return;
      const { target } = entry;
      const focusedAtNavigation = document.activeElement;
      if (!explicitIntent && focusedAtNavigation?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
      const started = performance.now();
      const settle = () => {
          if (window.location.pathname !== pathname) return;
          if (window.location.search !== search || window.location.hash !== hash) {
            // Next may commit a hash-only search result after the first two
            // frames. Only deliberate links wait; later input still cancels.
            if (explicitIntent && performance.now() - started < 2000) frame = requestAnimationFrame(settle);
            return;
          }
          const active = document.activeElement;
          if (!explicitIntent && active !== focusedAtNavigation && active !== target && active !== document.body && active?.id !== 'main-content') return;
          const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
          const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          // html supplies the shared header offset; add only missing clearance.
          target.style.scrollMarginBlockStart = `${Math.max(16, header + 16 - padding)}px`;
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      // Both native hash focus and the header's route effect must finish first.
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(settle); });
    };
    const restore = () => focus();
    // Next search links can push a same-page hash without a native hashchange.
    // Observe the accepted URL independently of cancellable destination focus.
    const observeNavigation = (search: string, hash: string) => {
      cancelAnimationFrame(navigationFrame);
      const started = performance.now();
      const settle = () => {
        if (window.location.pathname !== pathname) return;
        if (window.location.search !== search || window.location.hash !== hash) {
          if (performance.now() - started < 2000) navigationFrame = requestAnimationFrame(settle);
          return;
        }
        window.dispatchEvent(new Event(ACADEMY_FRAGMENT_EVENT));
      };
      navigationFrame = requestAnimationFrame(settle);
    };
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      // A deliberate fragment link also wins over a search dialog returning
      // focus to its opener. Restore events still protect active input, and any
      // subsequent pointer/key input cancels this scheduled destination focus.
      if (url.origin === window.location.origin && url.pathname === pathname && targets.has(url.hash)) {
        observeNavigation(url.search, url.hash);
        focus(url.search, url.hash, true);
      }
    };
    restore();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    window.addEventListener('pointerdown', cancel, { passive: true });
    // Cancel before an Enter handler can synchronously activate an anchor;
    // bubbling cancellation would erase that same key's destination focus.
    window.addEventListener('keydown', cancel, true);
    return () => {
      cancel();
      cancelAnimationFrame(navigationFrame);
      targets.forEach(({ target, previousMargin }) => { target.style.scrollMarginBlockStart = previousMargin; });
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel, true);
    };
  }, [id]);
  return null;
}
