'use client';

import { useEffect } from 'react';

/** Keep native fragment links usable while settling Next's route/header focus. */
export function AcademyReadingEntry({ id }: { id: string }) {
  useEffect(() => {
    let frame = 0;
    const pathname = window.location.pathname;
    const targets = new Map(Array.from(document.querySelectorAll<HTMLElement>('#lesson-summary, [data-supplementary-video]'), target => [
      `#${target.id}`, { target, previousMargin: target.style.scrollMarginBlockStart },
    ]));
    if (!targets.size) return;
    const cancel = () => cancelAnimationFrame(frame);
    const focus = (search = window.location.search, hash = window.location.hash) => {
      cancel();
      const entry = targets.get(hash);
      if (!entry) return;
      const { target } = entry;
      const focusedAtNavigation = document.activeElement;
      if (focusedAtNavigation?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
      // Both native hash focus and the header's route effect must finish first.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (window.location.pathname !== pathname || window.location.search !== search || window.location.hash !== hash) return;
          const active = document.activeElement;
          if (active !== focusedAtNavigation && active !== target && active !== document.body && active?.id !== 'main-content') return;
          const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
          const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          // html supplies the shared header offset; add only missing clearance.
          target.style.scrollMarginBlockStart = `${Math.max(16, header + 16 - padding)}px`;
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    };
    const restore = () => focus();
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      // Repeating a native reading or supplementary-video shortcut focuses it again.
      if (url.origin === window.location.origin && url.pathname === pathname && targets.has(url.hash)) focus(url.search, url.hash);
    };
    restore();
    document.addEventListener('click', click);
    window.addEventListener('hashchange', restore);
    window.addEventListener('popstate', restore);
    window.addEventListener('pointerdown', cancel, { passive: true });
    window.addEventListener('keydown', cancel);
    return () => {
      cancel();
      targets.forEach(({ target, previousMargin }) => { target.style.scrollMarginBlockStart = previousMargin; });
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, [id]);
  return null;
}
