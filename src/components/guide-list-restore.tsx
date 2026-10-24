'use client';

import { useEffect, useRef } from 'react';
import { getGuideReturnTarget, takeGuideListRestore, type GuideListPosition } from '@/lib/guide-return';

export function GuideListRestore({ ready }: { ready: boolean }) {
  const position = useRef<GuideListPosition | null>(null);
  useEffect(() => {
    if (!ready) return;
    const currentTarget = () => getGuideReturnTarget(`${window.location.pathname}${window.location.search}`);
    position.current ??= takeGuideListRestore(currentTarget());
    if (!position.current) return;
    const location = window.location.href;
    const hasReaderFocus = () => document.activeElement !== document.body &&
      document.activeElement !== document.documentElement && document.activeElement?.id !== 'main-content';
    let frame = 0;
    const cancel = () => {
      position.current = null;
      cancelAnimationFrame(frame);
    };
    const focusChanged = () => { if (hasReaderFocus()) cancel(); };
    const events = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'popstate', 'hashchange'] as const;
    for (const event of events) window.addEventListener(event, cancel, { capture: true, passive: true });
    document.addEventListener('focusin', focusChanged);
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const saved = position.current;
        position.current = null;
        if (!saved || window.location.href !== location || currentTarget() !== saved.target || hasReaderFocus()) return;
        const row = document.querySelector<HTMLElement>(`[data-guide-id="${saved.id}"]`);
        const top = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.scrollY;
        window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
        // Continue keyboard order at the recorded result after route-level main focus.
        row?.querySelector<HTMLAnchorElement>('h3 a[href]')?.focus({ preventScroll: true });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) window.removeEventListener(event, cancel, true);
      document.removeEventListener('focusin', focusChanged);
    };
  }, [ready]);
  return null;
}
