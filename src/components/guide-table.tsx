'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import styles from './guide-table.module.css';

type Overflow = { left: boolean; right: boolean };

export function GuideTable({ children, label, compact = false }: { children: ReactNode; label: string; compact?: boolean }) {
  const regionRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const [overflow, setOverflow] = useState<Overflow>({ left: false, right: false });
  const hasOverflow = overflow.left || overflow.right;

  useEffect(() => {
    const region = regionRef.current;
    if (!region) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const maximum = region.scrollWidth - region.clientWidth;
      const position = Math.min(Math.max(region.scrollLeft, 0), Math.max(maximum, 0));
      const next = {
        left: maximum > 1 && position > .5,
        right: maximum > 1 && maximum - position > .5,
      };
      setOverflow(previous => previous.left === next.left && previous.right === next.right ? previous : next);
    };

    measure();
    region.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);

    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resizeObserver?.observe(region);
    const table = region.querySelector('table');
    if (table) resizeObserver?.observe(table);
    const mutationObserver = new MutationObserver(measure);
    mutationObserver.observe(region, { childList: true, subtree: true, characterData: true });

    const fonts = document.fonts;
    void fonts?.ready.then(measure);
    fonts?.addEventListener('loadingdone', measure);
    fonts?.addEventListener('loadingerror', measure);

    return () => {
      active = false;
      region.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      resizeObserver?.disconnect();
      mutationObserver.disconnect();
      fonts?.removeEventListener('loadingdone', measure);
      fonts?.removeEventListener('loadingerror', measure);
    };
  }, [children]);

  const direction = overflow.left && overflow.right ? '좌우로' : overflow.left ? '왼쪽으로' : '오른쪽으로';

  return <div className={styles.frame}>
    {hasOverflow && <div className={styles.hint} id={hintId} data-guide-table-hint>
      <span aria-hidden="true">{overflow.left && overflow.right ? '← →' : overflow.left ? '←' : '→'}</span>
      <span>{direction} 스크롤해 나머지 열을 확인하세요.</span>
    </div>}
    <div className={styles.edges} data-overflow-left={overflow.left || undefined} data-overflow-right={overflow.right || undefined}>
      <div ref={regionRef} className={`guide-table-scroll ${styles.scroll}`} data-compact={compact || undefined} role="region" tabIndex={0} aria-label={label} aria-describedby={hasOverflow ? hintId : undefined}>
        {children}
      </div>
    </div>
  </div>;
}
