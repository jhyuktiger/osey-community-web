'use client';

import { useEffect } from 'react';

export function BitcoinReadingEntry({ id, targetId = 'bitcoin-summary' }: { id: string; targetId?: 'bitcoin-summary' | 'topic-summary' | 'bitcoin-topic-list' }) {
  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const pathname = window.location.pathname;
    const previousMargin = target.style.scrollMarginBlockStart;
    const fragments = new Set(targetId === 'bitcoin-summary' ? ['#bitcoin-summary', '#bitcoin-answer'] : [`#${targetId}`]);
    let frame = 0;
    const cancel = () => cancelAnimationFrame(frame);
    const enter = (search = window.location.search, hash = window.location.hash, explicit = false) => {
      cancel();
      if (!fragments.has(hash)) return;
      const focusedAtNavigation = document.activeElement;
      const started = performance.now();
      const settle = () => {
        if (window.location.pathname !== pathname) return;
        if (window.location.search !== search || window.location.hash !== hash) {
          // A same-page Next link can commit its accepted URL after the click.
          if (explicit && performance.now() - started < 2000) frame = requestAnimationFrame(settle);
          return;
        }
        const active = document.activeElement;
        if (!explicit && active !== target) {
          if (active?.matches('input, select, textarea, button, summary, [contenteditable="true"], [role="textbox"]')) return;
          if (active !== focusedAtNavigation && active !== document.body && active?.id !== 'main-content') return;
        }
        const header = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
        const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
        target.style.scrollMarginBlockStart = `${Math.max(16, header + 16 - padding)}px`;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      // Let native hash scrolling and the shared header's route focus finish.
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(settle); });
    };
    const restore = () => enter();
    const click = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
      if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (url.origin === window.location.origin && url.pathname === pathname && fragments.has(url.hash)) enter(url.search, url.hash, true);
    };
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
      target.style.scrollMarginBlockStart = previousMargin;
      document.removeEventListener('click', click);
      window.removeEventListener('hashchange', restore);
      window.removeEventListener('popstate', restore);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('keydown', cancel, true);
      window.removeEventListener('pagehide', cancel);
    };
  }, [id, targetId]);
  return null;
}
