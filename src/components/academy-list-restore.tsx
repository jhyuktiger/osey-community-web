'use client';

import { useEffect, useRef } from 'react';
import { getAcademyReturnTarget, takeAcademyListRestore, type AcademyListPosition } from '@/lib/academy-return';

export function AcademyListRestore({ ready }: { ready: boolean }) {
  const position = useRef<AcademyListPosition | null>(null);
  useEffect(() => {
    if (!ready) return;
    const currentTarget = () => getAcademyReturnTarget(`${window.location.pathname}${window.location.search}`);
    position.current ??= takeAcademyListRestore(currentTarget());
    if (!position.current) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const saved = position.current;
        position.current = null;
        if (!saved || currentTarget() !== saved.target) return;
        const row = document.querySelector<HTMLElement>(`[data-lesson-id="${saved.id}"]`);
        const top = row ? window.scrollY + row.getBoundingClientRect().top - saved.offset : saved.scrollY;
        window.scrollTo({ top: Math.max(0, Math.min(100000, top)), behavior: 'instant' });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return null;
}
